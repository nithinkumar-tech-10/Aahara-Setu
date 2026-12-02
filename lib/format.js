/**
 * Shared formatting, safety-window, and CSV export helpers.
 */

export const OTP_LENGTH = 4;
export const SAFETY_WINDOW_MS = 2.5 * 60 * 60 * 1000; // 2 hours 30 minutes

export function formatNumber(num) {
  return new Intl.NumberFormat("en-IN").format(Math.round(Number(num) || 0));
}

export function formatInr(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function deriveSafetyCountdown(cookedAtIso, nowMs = Date.now()) {
  const cookedMs = new Date(cookedAtIso).getTime();
  if (Number.isNaN(cookedMs)) {
    return {
      remainingMs: 0,
      progress: 0,
      formatted: "00:00:00",
      zone: "red",
      expired: true,
      minutesLeft: 0,
    };
  }

  const elapsedMs = Math.max(0, nowMs - cookedMs);
  const remainingMs = Math.max(0, SAFETY_WINDOW_MS - elapsedMs);
  const expired = remainingMs <= 0;
  const progress = Math.max(0, Math.min(1, remainingMs / SAFETY_WINDOW_MS));

  const totalSec = Math.floor(remainingMs / 1000);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const formatted = `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;

  let zone = "green";
  if (remainingMs <= 30 * 60 * 1000) {
    zone = "red";
  } else if (remainingMs <= 75 * 60 * 1000) {
    zone = "amber";
  }

  return {
    remainingMs,
    progress,
    formatted,
    zone,
    expired,
    minutesLeft: Math.ceil(remainingMs / 60000),
  };
}

export function downloadCsv(filename, headers, rows) {
  const escapeCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escapeCell).join(","),
    ...rows.map((r) => r.map(escapeCell).join(",")),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

