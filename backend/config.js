export const SYSTEM_CONFIG = {
  PHYSICAL_HOSTS: 4,
  CORES_PER_HOST: 16,
  RAM_GB_PER_HOST: 32,
  CPU_OVERCOMMIT: 1.5, // 24 vCPU per host; RAM is never overcommitted
  DEFAULT_POLICY: "Best-Fit", // Admin can switch to "First-Fit"
  RATE_VCPU_PER_HOUR: 3, // ₹3 per vCPU-hour
  RATE_RAM_GB_PER_HOUR: 0.5, // ₹0.50 per GB-hour
  OS_IMAGES: [
    "Ubuntu 24.04 LTS",
    "Debian 12",
    "Alpine Linux 3.19",
    "Windows Server 2022",
  ],
};