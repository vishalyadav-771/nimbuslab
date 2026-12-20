import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { SYSTEM_CONFIG } from "./config.js";
import { Host, User, VM, Event } from "./models.js";

dotenv.config();
const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "*" }));
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || "nimbuslab-dev-secret-change-in-prod";
let currentPolicy = SYSTEM_CONFIG.DEFAULT_POLICY; // "Best-Fit" or "First-Fit"

// ── 1. Auto-seed the 4 physical hosts on startup ──────────────────────────────
async function seedHosts() {
  const count = await Host.countDocuments();
  if (count === 0) {
    const totalVcpu = SYSTEM_CONFIG.CORES_PER_HOST * SYSTEM_CONFIG.CPU_OVERCOMMIT;
    const hosts = [];
    for (let i = 1; i <= SYSTEM_CONFIG.PHYSICAL_HOSTS; i++) {
      hosts.push({
        hostId: `host-${i}`,
        name: `Host ${i}`,
        totalCores: SYSTEM_CONFIG.CORES_PER_HOST,
        totalVcpu,
        totalRamGb: SYSTEM_CONFIG.RAM_GB_PER_HOST,
        status: "active",
      });
    }
    await Host.insertMany(hosts);
    console.log("Seeded 4 physical hosts into MongoDB Atlas!");
  }
}

// ── 2. Helpers: live host stats & Best-Fit / First-Fit placement ──────────────
async function getHostStats() {
  const hosts = await Host.find().sort({ hostId: 1 });
  const runningVms = await VM.find({ status: "Running" });

  return hosts.map((host) => {
    const hostVms = runningVms.filter((vm) => vm.hostId === host.hostId);
    const usedVcpu = hostVms.reduce((sum, vm) => sum + vm.vcpu, 0);
    const usedRamGb = hostVms.reduce((sum, vm) => sum + vm.ramGb, 0);

    return {
      hostId: host.hostId,
      name: host.name,
      status: host.status,
      totalCores: host.totalCores,
      totalVcpu: host.totalVcpu,
      totalRamGb: host.totalRamGb,
      usedVcpu,
      freeVcpu: host.totalVcpu - usedVcpu,
      usedRamGb,
      freeRamGb: host.totalRamGb - usedRamGb,
      runningVmCount: hostVms.length,
    };
  });
}

function pickHost(hostStats, reqVcpu, reqRamGb, policy, excludeHostId = null) {
  const eligible = hostStats.filter(
    (h) =>
      h.status === "active" &&
      h.hostId !== excludeHostId &&
      h.freeVcpu >= reqVcpu &&
      h.freeRamGb >= reqRamGb
  );

  if (eligible.length === 0) {
    const hasRam = hostStats.some(
      (h) => h.status === "active" && h.hostId !== excludeHostId && h.freeRamGb >= reqRamGb
    );
    if (!hasRam) return { error: `No host has ${reqRamGb} GB free RAM` };
    return { error: `No host has ${reqVcpu} free vCPU` };
  }

  if (policy === "Best-Fit") {
    eligible.sort((a, b) => a.freeRamGb - b.freeRamGb || a.freeVcpu - b.freeVcpu);
  }
  return { host: eligible[0] };
}

// ── 3. Auth middleware (Tenant Isolation) ─────────────────────────────────────
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Login required" });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access only" });
  }
  next();
}

// ── 4. Public routes (Home & Mandatory /health) ───────────────────────────────
app.get("/", (req, res) => {
  res.send("Welcome to NimbusLab API!");
});

app.get("/health", (req, res) => {
  res.json({
    roll_no: process.env.ROLL_NO || "25B01010771",
    problem: 1,
    commit: (process.env.RENDER_GIT_COMMIT || "local").slice(0, 7),
  });
});

// ── 5. Auth routes ────────────────────────────────────────────────────────────
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, role, tenantId } = req.body;
    if (!email || !password || !tenantId) {
      return res.status(400).json({ error: "email, password, and tenantId are required" });
    }
    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ error: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      email,
      passwordHash,
      role: role === "admin" ? "admin" : "tenant",
      tenantId,
    });

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role, tenantId: user.tenantId },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.status(201).json({ token, user: { email: user.email, role: user.role, tenantId: user.tenantId } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: "Invalid email or password" });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "Invalid email or password" });

    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role, tenantId: user.tenantId },
      JWT_SECRET,
      { expiresIn: "7d" }
    );
    res.json({ token, user: { email: user.email, role: user.role, tenantId: user.tenantId } });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 6. Hosts & Placement Policy ───────────────────────────────────────────────
app.get("/api/hosts", async (req, res) => {
  try {
    const data = await getHostStats();
    res.json({
      hosts: data,
      policy: currentPolicy,
      osImages: SYSTEM_CONFIG.OS_IMAGES,
      rates: {
        vcpuPerHour: SYSTEM_CONFIG.RATE_VCPU_PER_HOUR,
        ramGbPerHour: SYSTEM_CONFIG.RATE_RAM_GB_PER_HOUR,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/policy", (req, res) => {
  const { policy } = req.body;
  if (!["Best-Fit", "First-Fit"].includes(policy)) {
    return res.status(400).json({ error: "Policy must be Best-Fit or First-Fit" });
  }
  currentPolicy = policy;
  res.json({ policy: currentPolicy });
});

// ── 7. VMs (List, Create, Lifecycle, Migrate) ─────────────────────────────────
app.get("/api/vms", async (req, res) => {
  try {
    const filter = req.query.tenantId ? { tenantId: req.query.tenantId } : {};
    const vms = await VM.find(filter).sort({ createdAt: -1 });
    res.json({ vms });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/vms", async (req, res) => {
  try {
    const { name, tenantId, vcpu, ramGb, osImage } = req.body;
    if (!name || !tenantId || !vcpu || !ramGb || !osImage) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const hostStats = await getHostStats();
    const result = pickHost(hostStats, Number(vcpu), Number(ramGb), currentPolicy);
    if (result.error) return res.status(400).json({ error: result.error });

    const vm = await VM.create({
      name,
      tenantId,
      hostId: result.host.hostId,
      vcpu: Number(vcpu),
      ramGb: Number(ramGb),
      osImage,
      status: "Running",
    });

    await Event.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      type: "START",
      toHostId: vm.hostId,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
    });

    res.status(201).json({ vm, placedOn: result.host.hostId, policyUsed: currentPolicy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Stop a running VM (frees CPU/RAM, stays on its host)
app.post("/api/vms/:id/stop", async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ error: "VM not found" });
    if (vm.status !== "Running") return res.status(400).json({ error: "VM is not Running" });

    vm.status = "Stopped";
    await vm.save();

    await Event.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      type: "STOP",
      fromHostId: vm.hostId,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
    });

    res.json({ vm });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Restart a stopped VM (auto-migrates if original host is full)
app.post("/api/vms/:id/start", async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ error: "VM not found" });
    if (vm.status !== "Stopped") return res.status(400).json({ error: "Only Stopped VMs can be started" });

    const hostStats = await getHostStats();
    const originalHost = hostStats.find((h) => h.hostId === vm.hostId);
    let targetHostId = vm.hostId;
    let migrated = false;

    if (
      !originalHost ||
      originalHost.status !== "active" ||
      originalHost.freeVcpu < vm.vcpu ||
      originalHost.freeRamGb < vm.ramGb
    ) {
      const result = pickHost(hostStats, vm.vcpu, vm.ramGb, currentPolicy, vm.hostId);
      if (result.error) {
        return res.status(400).json({
          error: `Original host full and cannot auto-migrate: ${result.error}`,
        });
      }
      targetHostId = result.host.hostId;
      migrated = true;
    }

    const oldHostId = vm.hostId;
    vm.hostId = targetHostId;
    vm.status = "Running";
    await vm.save();

    if (migrated) {
      await Event.create({
        vmId: vm._id,
        vmName: vm.name,
        tenantId: vm.tenantId,
        type: "MIGRATE",
        fromHostId: oldHostId,
        toHostId: targetHostId,
        vcpu: vm.vcpu,
        ramGb: vm.ramGb,
      });
    }

    await Event.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      type: "START",
      toHostId: targetHostId,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
    });

    res.json({ vm, migrated, hostId: targetHostId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Terminate a VM permanently
app.post("/api/vms/:id/terminate", async (req, res) => {
  try {
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ error: "VM not found" });
    if (vm.status === "Terminated") return res.status(400).json({ error: "VM already terminated" });

    vm.status = "Terminated";
    await vm.save();

    await Event.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      type: "TERMINATE",
      fromHostId: vm.hostId,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
    });

    res.json({ vm });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Live Migration (moves a Running VM to targetHostId if it has room)
app.post("/api/vms/:id/migrate", async (req, res) => {
  try {
    const { targetHostId } = req.body;
    const vm = await VM.findById(req.params.id);
    if (!vm) return res.status(404).json({ error: "VM not found" });
    if (vm.status !== "Running") return res.status(400).json({ error: "Only Running VMs can be migrated" });
    if (vm.hostId === targetHostId) return res.status(400).json({ error: "VM is already on that host" });

    const hostStats = await getHostStats();
    const target = hostStats.find((h) => h.hostId === targetHostId);
    if (!target || target.status !== "active") return res.status(400).json({ error: "Target host not available" });
    if (target.freeRamGb < vm.ramGb) {
      return res.status(400).json({ error: `Target host ${targetHostId} does not have ${vm.ramGb} GB free RAM` });
    }
    if (target.freeVcpu < vm.vcpu) {
      return res.status(400).json({ error: `Target host ${targetHostId} does not have ${vm.vcpu} free vCPU` });
    }

    const fromHostId = vm.hostId;
    vm.hostId = targetHostId;
    await vm.save();

    await Event.create({
      vmId: vm._id,
      vmName: vm.name,
      tenantId: vm.tenantId,
      type: "MIGRATE",
      fromHostId,
      toHostId: targetHostId,
      vcpu: vm.vcpu,
      ramGb: vm.ramGb,
    });

    res.json({ vm, fromHostId, toHostId: targetHostId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 8. Event Log & Billing (calculated strictly from Running periods) ─────────
app.get("/api/events", async (req, res) => {
  try {
    const filter = req.query.tenantId ? { tenantId: req.query.tenantId } : {};
    const events = await Event.find(filter).sort({ timestamp: -1 }).limit(100);
    res.json({ events });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/bills", async (req, res) => {
  try {
    const filter = req.query.tenantId ? { tenantId: req.query.tenantId } : {};
    const events = await Event.find(filter).sort({ timestamp: 1 });
    const now = new Date();

    const byVm = {};
    for (const ev of events) {
      const id = String(ev.vmId);
      if (!byVm[id]) {
        byVm[id] = {
          vmId: id,
          vmName: ev.vmName,
          tenantId: ev.tenantId,
          vcpu: ev.vcpu,
          ramGb: ev.ramGb,
          runningStart: null,
          totalHours: 0,
        };
      }
      if (ev.type === "START") {
        byVm[id].runningStart = ev.timestamp;
      } else if ((ev.type === "STOP" || ev.type === "TERMINATE") && byVm[id].runningStart) {
        const hrs = (ev.timestamp - byVm[id].runningStart) / (1000 * 60 * 60);
        byVm[id].totalHours += Math.max(0, hrs);
        byVm[id].runningStart = null;
      }
    }

    const byTenant = {};
    const vmBills = Object.values(byVm).map((item) => {
      if (item.runningStart) {
        const hrs = (now - item.runningStart) / (1000 * 60 * 60);
        item.totalHours += Math.max(0, hrs);
      }
      const vcpuCost = item.totalHours * item.vcpu * SYSTEM_CONFIG.RATE_VCPU_PER_HOUR;
      const ramCost = item.totalHours * item.ramGb * SYSTEM_CONFIG.RATE_RAM_GB_PER_HOUR;
      const totalCost = Number((vcpuCost + ramCost).toFixed(4));

      if (!byTenant[item.tenantId]) byTenant[item.tenantId] = 0;
      byTenant[item.tenantId] = Number((byTenant[item.tenantId] + totalCost).toFixed(4));

      return {
        vmId: item.vmId,
        vmName: item.vmName,
        tenantId: item.tenantId,
        vcpu: item.vcpu,
        ramGb: item.ramGb,
        totalHours: Number(item.totalHours.toFixed(4)),
        totalCost,
      };
    });

    res.json({ vmBills, tenantTotals: byTenant });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── 9. Connect DB & Start Server ──────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(async () => {
    console.log("Connected to MongoDB Atlas");
    await seedHosts();
    app.listen(PORT, () =>
      console.log(`NimbusLab backend running on port ${PORT}`)
    );
  })
  .catch((err) => console.error("MongoDB connection error:", err));