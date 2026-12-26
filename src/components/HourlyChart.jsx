// Hand-drawn SVG temperature curve for the next 24 hours,
// with precipitation-probability bars underneath.
export default function HourlyChart({ hours, formatTemp }) {
  if (!hours.length) return null;
  const W = 880;
  const H = 190;
  const PAD_X = 26;
  const TOP = 34;
  const BOTTOM = 46;
  const temps = hours.map((h) => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const span = Math.max(max - min, 2);
  const x = (i) => PAD_X + (i * (W - PAD_X * 2)) / (hours.length - 1);
  const y = (t) => TOP + (1 - (t - min) / span) * (H - TOP - BOTTOM);

  const line = hours.map((h, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(h.temp).toFixed(1)}`).join(' ');
  const area = `${line} L${x(hours.length - 1).toFixed(1)},${H - BOTTOM + 14} L${x(0).toFixed(1)},${H - BOTTOM + 14} Z`;

  return (
    <div className="hourly-scroll">
      <svg className="hourly-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Hourly temperature chart">
        <defs>
          <linearGradient id="tempFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5B74C9" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#5B74C9" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* precipitation probability bars */}
        {hours.map((h, i) =>
          h.precip > 0 ? (
            <rect
              key={`p${i}`}
              x={x(i) - 7}
              y={H - 30 - (h.precip / 100) * 26}
              width="14"
              height={(h.precip / 100) * 26}
              rx="3"
              fill="#8FA3E8"
              opacity="0.75"
            />
          ) : null,
        )}

        <path d={area} fill="url(#tempFill)" />
        <path d={line} fill="none" stroke="#46548C" strokeWidth="3" strokeLinecap="round" />

        {hours.map((h, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(h.temp)} r={i === 0 ? 5 : 3.2} fill={i === 0 ? '#111318' : '#F6F3EC'} stroke="#46548C" strokeWidth="1.6" />
            {(i % 3 === 0 || i === 0) && (
              <>
                <text x={x(i)} y={y(h.temp) - 12} textAnchor="middle" className="chart-temp">
                  {formatTemp(h.temp)}
                </text>
                <text x={x(i)} y={H - 8} textAnchor="middle" className="chart-hour">
                  {i === 0 ? 'Now' : h.label}
                </text>
                {h.precip > 0 && (
                  <text x={x(i)} y={H - 34} textAnchor="middle" className="chart-precip">
                    {h.precip}%
                  </text>
                )}
              </>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
