import mongoose from "mongoose";

const hostSchema = new mongoose.Schema({
  hostId: { type: String, unique: true, required: true },
  name: String,
  totalCores: Number,
  totalVcpu: Number,
  totalRamGb: Number,
  status: { type: String, default: "active" }, // active | powered_off
});

const userSchema = new mongoose.Schema({
  email: { type: String, unique: true, required: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["admin", "tenant"], default: "tenant" },
  tenantId: { type: String, required: true },
});

const vmSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    tenantId: { type: String, required: true },
    hostId: { type: String, required: true },
    vcpu: { type: Number, required: true },
    ramGb: { type: Number, required: true },
    osImage: { type: String, required: true },
    status: {
      type: String,
      enum: ["Running", "Stopped", "Terminated"],
      default: "Running",
    },
  },
  { timestamps: true }
);

const eventSchema = new mongoose.Schema({
  vmId: { type: mongoose.Schema.Types.ObjectId, ref: "VM", required: true },
  vmName: String,
  tenantId: String,
  type: {
    type: String,
    enum: ["START", "STOP", "MIGRATE", "TERMINATE"],
    required: true,
  },
  fromHostId: String,
  toHostId: String,
  vcpu: Number,
  ramGb: Number,
  timestamp: { type: Date, default: Date.now },
});

export const Host = mongoose.model("Host", hostSchema);
export const User = mongoose.model("User", userSchema);
export const VM = mongoose.model("VM", vmSchema);
export const Event = mongoose.model("Event", eventSchema);