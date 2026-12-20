import { useEffect, useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function App() {
  const [hosts, setHosts] = useState([]);
  const [vms, setVms] = useState([]);
  const [events, setEvents] = useState([]);
  const [bills, setBills] = useState({ vmBills: [], tenantTotals: {} });
  const [policy, setPolicy] = useState("Best-Fit");
  const [osImages, setOsImages] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Create VM form state
  const [name, setName] = useState("");
  const [tenantId, setTenantId] = useState("team-alpha");
  const [vcpu, setVcpu] = useState(4);
  const [ramGb, setRamGb] = useState(8);
  const [osImage, setOsImage] = useState("Ubuntu 24.04 LTS");

  // Migration target host per VM
  const [migrateTargets, setMigrateTargets] = useState({});

  async function loadAll() {
    try {
      const [hRes, vRes, eRes, bRes] = await Promise.all([
        fetch(`${API_URL}/api/hosts`),
        fetch(`${API_URL}/api/vms`),
        fetch(`${API_URL}/api/events`),
        fetch(`${API_URL}/api/bills`),
      ]);
      const hData = await hRes.json();
      const vData = await vRes.json();
      const eData = await eRes.json();
      const bData = await bRes.json();

      setHosts(hData.hosts || []);
      setPolicy(hData.policy || "Best-Fit");
      setOsImages(hData.osImages || []);
      setVms(vData.vms || []);
      setEvents(eData.events || []);
      setBills(bData || { vmBills: [], tenantTotals: {} });
    } catch {
      setError("Could not connect to backend. Is your server running on port 5000?");
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function switchPolicy(newPolicy) {
    setError("");
    setMessage("");
    const res = await fetch(`${API_URL}/api/policy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ policy: newPolicy }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error);
    setPolicy(data.policy);
    setMessage(`Placement policy switched to ${data.policy}`);
  }

  async function createVm(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    const res = await fetch(`${API_URL}/api/vms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, tenantId, vcpu: Number(vcpu), ramGb: Number(ramGb), osImage }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Failed to create VM");
    setMessage(`Created "${data.vm.name}" on ${data.placedOn} using ${data.policyUsed}`);
    setName("");
    loadAll();
  }

  async function vmAction(id, action) {
    setError("");
    setMessage("");
    const res = await fetch(`${API_URL}/api/vms/${id}/${action}`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) return setError(data.error || `Failed to ${action} VM`);
    setMessage(`VM ${action} successful`);
    loadAll();
  }

  async function migrateVm(vmId) {
    setError("");
    setMessage("");
    const targetHostId = migrateTargets[vmId];
    if (!targetHostId) return setError("Pick a target host first");
    const res = await fetch(`${API_URL}/api/vms/${vmId}/migrate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetHostId }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error || "Migration failed");
    setMessage(`Migrated VM from ${data.fromHostId} → ${data.toHostId}`);
    loadAll();
  }

  const box = { border: "1px solid #d1d5db", borderRadius: 8, padding: 14, background: "#fff" };
  const btn = { padding: "5px 10px", marginRight: 6, cursor: "pointer", borderRadius: 4, border: "1px solid #9ca3af" };

  return (
    <div style={{ fontFamily: "system-ui, sans-serif", maxWidth: 1100, margin: "0 auto", padding: 20, background: "#f9fafb", minHeight: "100vh", color: "#111827" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 20 }}>
        <div>
          <h1 style={{ margin: 0 }}>NimbusLab Console</h1>
          <small style={{ color: "#4b5563" }}>Mini IaaS Simulator — 4 Hosts • 16 Cores (24 vCPU) • 32 GB RAM</small>
        </div>
        <div>
          <strong>Placement Policy: </strong>
          <button style={{ ...btn, background: policy === "Best-Fit" ? "#2563eb" : "#fff", color: policy === "Best-Fit" ? "#fff" : "#111" }} onClick={() => switchPolicy("Best-Fit")}>
            Best-Fit
          </button>
          <button style={{ ...btn, background: policy === "First-Fit" ? "#2563eb" : "#fff", color: policy === "First-Fit" ? "#fff" : "#111" }} onClick={() => switchPolicy("First-Fit")}>
            First-Fit
          </button>
          <button style={btn} onClick={loadAll}>Refresh</button>
        </div>
      </header>

      {error && <div style={{ background: "#fee2e2", color: "#991b1b", padding: 10, borderRadius: 6, marginBottom: 14 }}>Error: {error}</div>}
      {message && <div style={{ background: "#dcfce7", color: "#166534", padding: 10, borderRadius: 6, marginBottom: 14 }}>{message}</div>}

      {/* 1. Host Dashboard */}
      <h2>Physical Hosts</h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 24 }}>
        {hosts.map((h) => (
          <div key={h.hostId} style={box}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <strong>{h.name} ({h.hostId})</strong>
              <span style={{ fontSize: 12, color: h.status === "active" ? "#16a34a" : "#6b7280" }}>{h.status}</span>
            </div>
            <p style={{ fontSize: 13, margin: "8px 0 4px" }}>Physical: {h.totalCores} cores / {h.totalRamGb} GB RAM</p>
            <p style={{ fontSize: 13, margin: "4px 0" }}>
              vCPU: <strong>{h.usedVcpu}</strong> used / <strong>{h.freeVcpu}</strong> free (of {h.totalVcpu})
            </p>
            <div style={{ background: "#e5e7eb", height: 8, borderRadius: 4, overflow: "hidden" }}>
              <div style={{ width: `${(h.usedVcpu / h.totalVcpu) * 100}%`, background: "#2563eb", height: "100%" }} />
            </div>
            <p style={{ fontSize: 13, margin: "8px 0 4px" }}>
              RAM: <strong>{h.usedRamGb}</strong> GB used / <strong>{h.freeRamGb}</strong> GB free
            </p>
            <div style={{ background: "#e5e7eb", height: 8, borderRadius: 4, overflow: "hidden" }}>
              <div style={{ width: `${(h.usedRamGb / h.totalRamGb) * 100}%`, background: "#059669", height: "100%" }} />
            </div>
          </div>
        ))}
      </div>

      {/* 2. Create VM Form */}
      <h2>Create Virtual Machine</h2>
      <form onSubmit={createVm} style={{ ...box, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end", marginBottom: 24 }}>
        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          VM Name
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="python-lab-1" style={{ padding: 6, marginTop: 4 }} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          Tenant ID
          <input required value={tenantId} onChange={(e) => setTenantId(e.target.value)} style={{ padding: 6, marginTop: 4 }} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          vCPU
          <input required type="number" min="1" max="24" value={vcpu} onChange={(e) => setVcpu(e.target.value)} style={{ padding: 6, width: 70, marginTop: 4 }} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          RAM (GB)
          <input required type="number" min="1" max="32" value={ramGb} onChange={(e) => setRamGb(e.target.value)} style={{ padding: 6, width: 80, marginTop: 4 }} />
        </label>
        <label style={{ display: "flex", flexDirection: "column", fontSize: 13 }}>
          OS Image
          <select value={osImage} onChange={(e) => setOsImage(e.target.value)} style={{ padding: 6, marginTop: 4 }}>
            {(osImages.length ? osImages : ["Ubuntu 24.04 LTS", "Debian 12", "Alpine Linux 3.19", "Windows Server 2022"]).map((img) => (
              <option key={img} value={img}>{img}</option>
            ))}
          </select>
        </label>
        <button type="submit" style={{ ...btn, background: "#16a34a", color: "#fff", border: "none", padding: "8px 14px" }}>
          Create VM
        </button>
      </form>

      {/* 3. Virtual Machines List */}
      <h2>Virtual Machines ({vms.length})</h2>
      <div style={{ ...box, overflowX: "auto", marginBottom: 24 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left", borderBottom: "1px solid #d1d5db" }}>
              <th style={{ padding: 8 }}>Name</th>
              <th>Tenant</th>
              <th>Host</th>
              <th>Size</th>
              <th>Image</th>
              <th>Status</th>
              <th>Actions & Migrate</th>
            </tr>
          </thead>
          <tbody>
            {vms.map((vm) => (
              <tr key={vm._id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                <td style={{ padding: 8 }}>{vm.name}</td>
                <td>{vm.tenantId}</td>
                <td>{vm.hostId}</td>
                <td>{vm.vcpu} vCPU / {vm.ramGb} GB</td>
                <td>{vm.osImage}</td>
                <td><strong>{vm.status}</strong></td>
                <td>
                  {vm.status === "Running" && (
                    <>
                      <button style={btn} onClick={() => vmAction(vm._id, "stop")}>Stop</button>
                      <button style={btn} onClick={() => vmAction(vm._id, "terminate")}>Terminate</button>
                      <select
                        value={migrateTargets[vm._id] || ""}
                        onChange={(e) => setMigrateTargets({ ...migrateTargets, [vm._id]: e.target.value })}
                        style={{ padding: 4, marginRight: 4 }}
                      >
                        <option value="">Target host...</option>
                        {hosts.filter((h) => h.hostId !== vm.hostId).map((h) => (
                          <option key={h.hostId} value={h.hostId}>{h.hostId}</option>
                        ))}
                      </select>
                      <button style={btn} onClick={() => migrateVm(vm._id)}>Migrate</button>
                    </>
                  )}
                  {vm.status === "Stopped" && (
                    <>
                      <button style={btn} onClick={() => vmAction(vm._id, "start")}>Start</button>
                      <button style={btn} onClick={() => vmAction(vm._id, "terminate")}>Terminate</button>
                    </>
                  )}
                  {vm.status === "Terminated" && <span style={{ color: "#6b7280" }}>—</span>}
                </td>
              </tr>
            ))}
            {vms.length === 0 && (
              <tr><td colSpan="7" style={{ padding: 12, color: "#6b7280" }}>No VMs yet. Create one above!</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* 4. Billing & Event Log */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
        <div style={box}>
          <h3 style={{ marginTop: 0 }}>Billing (₹3/vCPU-hr + ₹0.50/GB-hr)</h3>
          <p style={{ fontSize: 13, color: "#4b5563" }}>
            Tenant totals:{" "}
            {Object.entries(bills.tenantTotals || {}).map(([t, total]) => (
              <span key={t} style={{ marginRight: 10 }}><strong>{t}:</strong> ₹{total}</span>
            ))}
          </p>
          <ul style={{ fontSize: 13, paddingLeft: 18 }}>
            {(bills.vmBills || []).map((b) => (
              <li key={b.vmId}>
                <strong>{b.vmName}</strong> ({b.tenantId}): {b.totalHours} hrs → <strong>₹{b.totalCost}</strong>
              </li>
            ))}
          </ul>
        </div>

        <div style={box}>
          <h3 style={{ marginTop: 0 }}>Event Log</h3>
          <ul style={{ fontSize: 13, paddingLeft: 18, maxHeight: 220, overflowY: "auto" }}>
            {events.map((ev) => (
              <li key={ev._id}>
                <strong>{ev.type}</strong> — {ev.vmName} ({ev.tenantId}){" "}
                {ev.fromHostId && ev.toHostId ? `(${ev.fromHostId} → ${ev.toHostId})` : ev.toHostId ? `(on ${ev.toHostId})` : ""}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}