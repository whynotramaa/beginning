export const Mark = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="6 6 36 36" aria-hidden className="mark shrink-0">
    <path d="M10 27h28c0 7.2-4.6 11.5-9.4 12.6v1.9h-9.2v-1.9C14.6 38.5 10 34.2 10 27Z" fill="var(--accent-text)" />
    <path d="M22.5 24.5C15 23 12.5 16.5 13.5 9.5c7 .6 11.5 5.8 9 15Z" fill="var(--accent-text)" />
    <path d="M25.5 24.5c-1-6.5 3-11.5 10-12 .6 7-3.5 11.7-10 12Z" fill="var(--leaf)" />
  </svg>
);
