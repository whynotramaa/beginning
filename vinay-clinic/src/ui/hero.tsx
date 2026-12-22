"use client";

import { useEffect, useRef, useState } from "react";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function Glow() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const draw = () => {
      const w = Math.ceil(canvas.clientWidth / 4), h = Math.ceil(canvas.clientHeight / 4);
      if (!w || !h) return;
      canvas.width = w;
      canvas.height = h;
      const g = canvas.getContext("2d")!;
      g.fillStyle = getComputedStyle(canvas).color;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const light = 1 - Math.hypot((x - w / 2) / (w / 2), (y - h * 0.62) / (h * 0.62));
        if (light * 0.62 > (BAYER[(y % 4) * 4 + (x % 4)]! + 0.5) / 16) g.fillRect(x, y, 1, 1);
      }
    };
    const size = new ResizeObserver(draw);
    const theme = new MutationObserver(draw);
    size.observe(canvas);
    theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => { size.disconnect(); theme.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full opacity-25 [image-rendering:pixelated]" style={{ color: "var(--leaf)" }} />;
}

const LEAVES = [
  { d: "M150 176C96 168 76 116 92 62c48 14 76 62 58 114Z", vein: "M150 176C132 138 112 98 94 68", fill: "var(--accent)", depth: 10 },
  { d: "M196 172c-34-34-26-92 14-128 32 40 28 96-14 128Z", vein: "M196 172c6-42 10-82 13-120", fill: "var(--leaf)", depth: 18 },
  { d: "M168 182c-46 4-82-22-92-60 40-6 80 18 92 60Z", vein: "M168 182c-28-24-58-44-88-58", fill: "var(--leaf)", depth: 14 },
];

export function Hero({ label }: { label: string }) {
  const [grind, setGrind] = useState(0);
  const scene = useRef<HTMLButtonElement>(null);
  const move = (e: React.PointerEvent) => {
    const box = scene.current!.getBoundingClientRect();
    scene.current!.style.setProperty("--px", String((e.clientX - box.left) / box.width - 0.5));
    scene.current!.style.setProperty("--py", String((e.clientY - box.top) / box.height - 0.5));
  };
  const rest = () => { scene.current!.style.setProperty("--px", "0"); scene.current!.style.setProperty("--py", "0"); };
  return (
    <button ref={scene} type="button" aria-label={label} onPointerMove={move} onPointerLeave={rest} onClick={() => setGrind((n) => n + 1)}
      className="relative block w-full overflow-hidden rounded-card border border-line bg-s1">
      <Glow />
      <svg viewBox="0 0 400 380" className="relative mx-auto block h-[clamp(260px,40vw,440px)]" aria-hidden>
        {LEAVES.map((leaf, i) => (
          <g key={leaf.d} style={{ transform: `translate(calc(var(--px, 0) * ${leaf.depth}px), calc(var(--py, 0) * ${leaf.depth}px))`, transition: "transform .5s var(--out)" }}>
            <g className="leaf-sway" style={{ animationDelay: `${i * -1.7}s` }}>
              <path d={leaf.d} fill={leaf.fill} /><path d={leaf.vein} stroke="var(--s1)" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity=".6" />
            </g>
          </g>
        ))}
        <g key={grind} className="pestle" data-grind={grind || undefined}>
          <path d="M312 58c9-15 31-3 23 13l-62 122c-7 13-26 4-20-10Z" fill="var(--ink2)" /><path d="m300 104 14 7" stroke="var(--s1)" strokeWidth="4" strokeLinecap="round" opacity=".5" />
        </g>
        <path d="M78 186h244c4 0 7 3 7 7v3c0 66-42 104-84 112v18h22c9 0 16 7 16 16H117c0-9 7-16 16-16h22v-18c-42-8-84-46-84-112v-3c0-4 3-7 7-7Z" fill="var(--accent)" />
        <path d="M100 214c6 38 28 62 54 74" stroke="var(--on-accent)" strokeWidth="5" strokeLinecap="round" fill="none" opacity=".35" />
        <rect x="62" y="178" width="276" height="18" rx="9" fill="var(--ink)" />
        {grind > 0 && Array.from({ length: 8 }, (_, i) => (
          <path key={`${grind}-${i}`} className="crumb" d="M200 176c-7-2-9-9-6-15 7 2 10 8 6 15Z" fill={i % 2 ? "var(--leaf)" : "var(--accent-text)"}
            style={{ "--x": `${(i - 3.5) * 34}px`, "--y": `${-60 - (i % 3) * 34}px` } as React.CSSProperties} />
        ))}
      </svg>
    </button>
  );
}
