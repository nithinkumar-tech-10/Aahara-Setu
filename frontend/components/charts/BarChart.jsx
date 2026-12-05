"use client";

export function BarChart({
  data = [],
  series = [{ key: "value", label: "Value", color: "#168568" }],
  height = 220,
  unit = "",
  ariaLabel = "Bar chart",
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-secondary border border-dashed border-border-subtle rounded-xl">
        No chart data available yet.
      </div>
    );
  }

  const width = 560;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const allValues = data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0));
  const maxVal = Math.max(10, ...allValues);

  const groupWidth = chartW / data.length;
  const barGap = 4;
  const barWidth = Math.max(
    8,
    Math.min(28, (groupWidth * 0.72 - barGap * (series.length - 1)) / series.length)
  );

  return (
    <div className="space-y-3">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={ariaLabel}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + chartH * (1 - t);
          const labelVal = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E3E9E5"
                strokeDasharray={t === 0 ? undefined : "3 3"}
              />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" fontSize="10" fill="#66736C">
                {labelVal}
              </text>
            </g>
          );
        })}

        {data.map((item, gIdx) => {
          const totalGroupBarsW =
            series.length * barWidth + (series.length - 1) * barGap;
          const groupStartX =
            padLeft + gIdx * groupWidth + (groupWidth - totalGroupBarsW) / 2;

          return (
            <g key={item.label || gIdx}>
              {series.map((s, sIdx) => {
                const val = Number(item[s.key]) || 0;
                const barH = Math.max(2, (val / maxVal) * chartH);
                const x = groupStartX + sIdx * (barWidth + barGap);
                const y = padTop + chartH - barH;
                return (
                  <rect
                    key={s.key}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barH}
                    rx="4"
                    fill={s.color}
                  >
                    <title>{`${item.label} — ${s.label}: ${val}${unit}`}</title>
                  </rect>
                );
              })}
              <text
                x={padLeft + gIdx * groupWidth + groupWidth / 2}
                y={height - 10}
                textAnchor="middle"
                fontSize="11"
                fill="#66736C"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>

      {series.length > 1 ? (
        <div className="flex flex-wrap items-center gap-4 text-xs text-secondary">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
