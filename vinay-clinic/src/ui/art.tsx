type Size = { size?: number };

export const Mark = ({ size = 40 }: Size) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden className="shrink-0">
    <rect width="48" height="48" rx="15" fill="var(--accent)" />
    <path d="M10 27h28c0 7.2-4.6 11.5-9.4 12.6v1.9h-9.2v-1.9C14.6 38.5 10 34.2 10 27Z" fill="var(--on-accent)" />
    <path d="M22.5 24.5C15 23 12.5 16.5 13.5 9.5c7 .6 11.5 5.8 9 15Z" fill="var(--leaf)" />
    <path d="M25.5 24.5c-1-6.5 3-11.5 10-12 .6 7-3.5 11.7-10 12Z" fill="var(--on-accent)" opacity=".75" />
  </svg>
);

export const CalendarArt = ({ size = 120 }: Size) => (
  <svg width={size * 1.3} height={size} viewBox="0 0 156 120" aria-hidden>
    <rect x="30" y="22" width="88" height="86" rx="16" fill="var(--s1)" stroke="var(--edge)" strokeWidth="2" />
    <path d="M30 46V38a16 16 0 0 1 16-16h56a16 16 0 0 1 16 16v8Z" fill="var(--accent)" />
    <path d="M52 14v14M96 14v14" stroke="var(--edge)" strokeWidth="6" strokeLinecap="round" />
    {[62, 82].flatMap((y) => [44, 66, 88].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="14" height="12" rx="4" fill={x === 66 && y === 62 ? "var(--accent)" : "var(--s3)"} />))}
    <path className="leaf-sway" d="M122 108c-13-4-17-16-12-29 13 4 18 16 12 29Z" fill="var(--leaf)" />
  </svg>
);

export const QueueArt = ({ size = 120 }: Size) => (
  <svg width={size * 1.5} height={size} viewBox="0 0 180 120" aria-hidden>
    <path d="M14 104h152" stroke="var(--edge)" strokeWidth="2" strokeLinecap="round" />
    {[30, 78, 126].map((x, i) => (
      <g key={x}><path d={`M${x} 72h26v10H${x}zM${x + 4} 82v22M${x + 22} 82v22`} fill="var(--s3)" stroke="var(--s3)" strokeWidth="4" strokeLinejoin="round" />
        <rect x={x - 1} y="38" width="28" height="30" rx="9" fill={i === 0 ? "var(--accent)" : "var(--s3)"} /></g>
    ))}
    <path className="leaf-sway" d="M43 36c-9-3-11-12-8-20 8 2 12 9 8 20Z" fill="var(--leaf)" />
  </svg>
);

export const ScrollArt = ({ size = 120 }: Size) => (
  <svg width={size * 1.3} height={size} viewBox="0 0 156 120" aria-hidden>
    <rect x="34" y="14" width="80" height="94" rx="14" fill="var(--s1)" stroke="var(--edge)" strokeWidth="2" />
    <path d="M50 38h30M50 54h48M50 70h40" stroke="var(--s3)" strokeWidth="6" strokeLinecap="round" />
    <g className="leaf-sway"><path d="M116 106c-18-3-24-19-18-37 17 3 25 18 18 37Z" fill="var(--accent)" /><path d="M116 106c-6-12-11-22-15-31" stroke="var(--leaf)" strokeWidth="2" fill="none" /></g>
  </svg>
);

export const JarArt = ({ size = 120 }: Size) => (
  <svg width={size * 1.3} height={size} viewBox="0 0 156 120" aria-hidden>
    <rect x="50" y="30" width="56" height="78" rx="16" fill="var(--s1)" stroke="var(--edge)" strokeWidth="2" />
    <path d="M51 66h54v26a15 15 0 0 1-15 15H66a15 15 0 0 1-15-15Z" fill="var(--accent)" />
    <rect x="46" y="16" width="64" height="16" rx="8" fill="var(--s3)" />
    <path className="leaf-sway" d="M78 98c-11-4-14-14-10-25 10 3 15 12 10 25Z" fill="var(--leaf)" />
  </svg>
);

export const SpeechArt = ({ size = 120 }: Size) => (
  <svg width={size * 1.4} height={size} viewBox="0 0 168 120" aria-hidden>
    <path d="M24 34a16 16 0 0 1 16-16h56a16 16 0 0 1 16 16v20a16 16 0 0 1-16 16H52L34 84V69a16 16 0 0 1-10-15Z" fill="var(--accent)" />
    <path d="M68 78h42a24 24 0 0 0 14-24h6a14 14 0 0 1 14 14v18a14 14 0 0 1-8 12v14l-16-12H82a14 14 0 0 1-14-14Z" fill="var(--s3)" />
    <path className="leaf-sway" d="M68 60c-10-3-13-14-9-25 10 3 14 13 9 25Z" fill="var(--leaf)" />
  </svg>
);

const SERVICE = [
  <g key="a"><circle cx="60" cy="60" r="34" fill="none" stroke="var(--accent)" strokeWidth="8" /><path className="leaf-sway" d="M60 82c-15-5-19-22-13-40 16 4 23 21 13 40Z" fill="var(--leaf)" /></g>,
  <g key="b"><path d="M28 60a32 32 0 1 0 10-23" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" /><path d="M24 26v18h18" fill="none" stroke="var(--accent)" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" /><path className="leaf-sway" d="M62 78c-12-4-15-17-10-31 12 3 17 16 10 31Z" fill="var(--leaf)" /></g>,
  <g key="c"><path d="M60 18c16 20 26 33 26 47a26 26 0 0 1-52 0c0-14 10-27 26-47Z" fill="var(--accent)" /><path className="leaf-sway" d="M60 84c-9-3-12-14-8-25 9 3 14 13 8 25Z" fill="var(--leaf)" /></g>,
  <g key="d"><path d="M24 58h72c0 21-14 34-28 36H52C38 92 24 79 24 58Z" fill="var(--accent)" /><path d="M72 52 88 20" stroke="var(--edge)" strokeWidth="9" strokeLinecap="round" /><path className="leaf-sway" d="M48 54c-12-4-15-17-10-31 12 3 17 16 10 31Z" fill="var(--leaf)" /></g>,
];
export const ServiceArt = ({ index, size = 72 }: Size & { index: number }) => <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden>{SERVICE[index % SERVICE.length]}</svg>;
