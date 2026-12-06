export function formatStorageBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = safe;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const decimals = unit === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unit]}`;
}

export function storagePercent(usedBytes: number, quotaBytes: number): number {
  if (!Number.isFinite(quotaBytes) || quotaBytes <= 0) return 100;
  const used = Number.isFinite(usedBytes) && usedBytes > 0 ? usedBytes : 0;
  return Math.min(100, Math.max(0, (used / quotaBytes) * 100));
}

export function storageTone(percent: number, warningPercent = 80): "ok" | "warning" | "limit" {
  if (percent >= 100) return "limit";
  if (percent >= warningPercent) return "warning";
  return "ok";
}
