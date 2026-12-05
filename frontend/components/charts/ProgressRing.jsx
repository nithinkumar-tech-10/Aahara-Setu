"use client";

export function ProgressRing({
  progress = 1,
  zone = "green",
  centerText = "02:30:00",
  subText = "2h 30m window",
  size = 112,
}) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = c * (1 - clamped);

  const stroke =
    zone === "red" ? "#DC2626" : zone === "amber" ? "#D97706" : "#168568";

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 104 104" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle cx="52" cy="52" r={r} fill="none" stroke="#E3E9E5" strokeWidth="8" />
        <circle
          cx="52"
          cy="52"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="font-heading text-sm font-bold text-charcoal tabular-nums-strict">
          {centerText}
        </span>
        {subText ? <span className="text-[10px] text-secondary">{subText}</span> : null}
      </div>
    </div>
  );
}
