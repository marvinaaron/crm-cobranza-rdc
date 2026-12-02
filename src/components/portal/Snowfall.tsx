"use client";

import { useEffect, useMemo, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

type Capa = "back" | "mid" | "front";

type Copo = {
  id: string;
  capa: Capa;
  left: string;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  sway: number;
  blur: number;
};

/** Pseudo-aleatorio estable (SSR = cliente). */
function hash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function rango(seed: number, min: number, max: number): number {
  return min + hash(seed) * (max - min);
}

type Spec = {
  capa: Capa;
  count: number;
  size: [number, number];
  opacity: [number, number];
  duration: [number, number];
  blur: number;
};

const SPECS_FULL: Spec[] = [
  {
    capa: "back",
    count: 40,
    size: [2, 3],
    opacity: [0.3, 0.5],
    duration: [10, 16],
    blur: 0.5,
  },
  {
    capa: "mid",
    count: 35,
    size: [3, 5],
    opacity: [0.5, 0.8],
    duration: [7, 11],
    blur: 0,
  },
  {
    capa: "front",
    count: 15,
    size: [5, 8],
    opacity: [0.7, 0.95],
    duration: [5, 8],
    blur: 1,
  },
];

/** <360px → 60 copos (27 / 23 / 10). */
const SPECS_NARROW: Spec[] = [
  {
    capa: "back",
    count: 27,
    size: [2, 3],
    opacity: [0.3, 0.5],
    duration: [10, 16],
    blur: 0.5,
  },
  {
    capa: "mid",
    count: 23,
    size: [3, 5],
    opacity: [0.5, 0.8],
    duration: [7, 11],
    blur: 0,
  },
  {
    capa: "front",
    count: 10,
    size: [5, 8],
    opacity: [0.7, 0.95],
    duration: [5, 8],
    blur: 1,
  },
];

function buildCopos(specs: Spec[]): Copo[] {
  const out: Copo[] = [];
  let seed = 1;
  for (const s of specs) {
    for (let i = 0; i < s.count; i++) {
      seed += 1;
      const swayMag = rango(seed + 10, 10, 25);
      out.push({
        id: `${s.capa}-${i}`,
        capa: s.capa,
        left: `${rango(seed, 0, 100).toFixed(2)}%`,
        size: rango(seed + 1, s.size[0], s.size[1]),
        opacity: rango(seed + 2, s.opacity[0], s.opacity[1]),
        duration: rango(seed + 3, s.duration[0], s.duration[1]),
        delay: -rango(seed + 4, 0, s.duration[1]),
        sway: hash(seed + 5) > 0.5 ? swayMag : -swayMag,
        blur: s.blur,
      });
    }
  }
  return out;
}

const Z: Record<Capa, string> = {
  back: "z-0",
  mid: "z-0",
  front: "z-[2]",
};

/**
 * Nieve en 3 capas (CSS only). Frente encima de la ilustración;
 * texto/card del hero van a z-3 por encima.
 */
export default function Snowfall() {
  const reduce = usePrefersReducedMotion();
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 359px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const copos = useMemo(
    () => buildCopos(narrow ? SPECS_NARROW : SPECS_FULL),
    [narrow]
  );

  const porCapa = useMemo(() => {
    const g: Record<Capa, Copo[]> = { back: [], mid: [], front: [] };
    for (const c of copos) g[c.capa].push(c);
    return g;
  }, [copos]);

  return (
    <>
      {(["back", "mid", "front"] as Capa[]).map((capa) => (
        <div
          key={capa}
          className={`pointer-events-none absolute inset-0 overflow-hidden ${Z[capa]}`}
          aria-hidden
        >
          {porCapa[capa].map((c) => (
            <i
              key={c.id}
              className={reduce ? undefined : "portal-snowflake"}
              style={{
                position: "absolute",
                top: reduce ? `${(hash(c.size * 99) * 90).toFixed(1)}%` : "-10px",
                left: c.left,
                width: c.size,
                height: c.size,
                borderRadius: "50%",
                background: "#fff",
                opacity: c.opacity,
                filter: c.blur > 0 ? `blur(${c.blur}px)` : undefined,
                willChange: reduce ? undefined : "transform",
                ["--snow-duration" as string]: `${c.duration.toFixed(2)}s`,
                ["--snow-delay" as string]: `${c.delay.toFixed(2)}s`,
                ["--snow-sway" as string]: `${c.sway.toFixed(1)}px`,
              }}
            />
          ))}
        </div>
      ))}
    </>
  );
}
