"use client";

export function Gauge({ value = 0, label = "Batch efficiency", sublabel = "Estimate" }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 74;
  const circumference = Math.PI * r;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox="0 0 180 110"
        className="w-48 h-auto"
        role="img"
        aria-label={`${label}: ${clamped}%`}
      >
        <path
          d="M 16 94 A 74 74 0 0 1 164 94"
          fill="none"
          stroke="#DDF3E9"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 16 94 A 74 74 0 0 1 164 94"
          fill="none"
          stroke="#168568"
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
        <text
          x="90"
          y="78"
          textAnchor="middle"
          fontSize="26"
          fontWeight="700"
          fill="#252D29"
          className="font-heading tabular-nums-strict"
        >
          {Math.round(clamped)}%
        </text>
        <text x="90" y="98" textAnchor="middle" fontSize="11" fill="#66736C">
          {sublabel}
        </text>
      </svg>
      <p className="text-sm font-medium text-charcoal mt-1">{label}</p>
    </div>
  );
}
