// Hand-drawn inline SVG weather icons (no emoji, no icon library).
export default function WeatherIcon({ kind, size = 40, className = '' }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 64 64',
    fill: 'none',
    className,
    'aria-hidden': true,
  };
  const sun = (
    <g stroke="#fbbf24" strokeWidth="3.4" strokeLinecap="round">
      <circle cx="32" cy="32" r="11" fill="#fcd34d" stroke="none" />
      {Array.from({ length: 8 }).map((_, i) => {
        const a = (i * Math.PI) / 4;
        const x1 = 32 + Math.cos(a) * 16;
        const y1 = 32 + Math.sin(a) * 16;
        const x2 = 32 + Math.cos(a) * 21;
        const y2 = 32 + Math.sin(a) * 21;
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />;
      })}
    </g>
  );
  const cloud = (fill = '#e2e8f0') => (
    <path
      d="M20 46h26a10 10 0 0 0 1.8-19.8A15 15 0 0 0 18.6 30 8.5 8.5 0 0 0 20 46Z"
      fill={fill}
    />
  );
  const drops = (ys = [52, 58]) => (
    <g stroke="#60a5fa" strokeWidth="3.2" strokeLinecap="round">
      {[24, 33, 42].map((x) =>
        ys.map((y) => <line key={`${x}-${y}`} x1={x} y1={y - 4} x2={x - 2} y2={y} />),
      )}
    </g>
  );

  switch (kind) {
    case 'sun':
      return <svg {...common}>{sun}</svg>;
    case 'moon':
      return (
        <svg {...common}>
          <path
            d="M44 40A17 17 0 1 1 24 18a13.5 13.5 0 0 0 20 22Z"
            fill="#fde68a"
          />
          <circle cx="47" cy="17" r="2.2" fill="#e0f2fe" />
          <circle cx="53" cy="27" r="1.6" fill="#e0f2fe" />
        </svg>
      );
    case 'partly':
      return (
        <svg {...common}>
          <g transform="translate(-8,-10) scale(0.78)">{sun}</g>
          {cloud('#f1f5f9')}
        </svg>
      );
    case 'cloud':
      return (
        <svg {...common}>
          <path
            d="M24 34h24a8 8 0 0 0 1.4-15.8A13 13 0 0 0 24.4 22 7 7 0 0 0 24 34Z"
            fill="#cbd5e1"
            opacity="0.75"
          />
          {cloud('#f1f5f9')}
        </svg>
      );
    case 'fog':
      return (
        <svg {...common}>
          {cloud('#e2e8f0')}
          <g stroke="#94a3b8" strokeWidth="3.2" strokeLinecap="round">
            <line x1="20" y1="53" x2="46" y2="53" />
            <line x1="24" y1="59" x2="42" y2="59" />
          </g>
        </svg>
      );
    case 'drizzle':
      return (
        <svg {...common}>
          {cloud()}
          {drops([54])}
        </svg>
      );
    case 'rain':
      return (
        <svg {...common}>
          {cloud('#cbd5e1')}
          {drops([53, 60])}
        </svg>
      );
    case 'snow':
      return (
        <svg {...common}>
          {cloud()}
          <g fill="#bae6fd">
            {[24, 33, 42].map((x) =>
              [53, 59].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.1" />),
            )}
          </g>
        </svg>
      );
    case 'storm':
      return (
        <svg {...common}>
          {cloud('#94a3b8')}
          <path d="M34 44 27 56h6l-3 8 10-13h-6l4-7Z" fill="#facc15" />
        </svg>
      );
    default:
      return <svg {...common}>{cloud()}</svg>;
  }
}
