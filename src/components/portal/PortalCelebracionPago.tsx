"use client";

import { useEffect, useMemo, useState } from "react";

const COLORES = ["#1a164d", "#7c3aed", "#2f9e6b"];

export function usePrefiereSinMovimiento(): boolean {
  const [activo, setActivo] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setActivo(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);
  return activo;
}

export default function PortalCelebracionPago({ titulo }: { titulo: string }) {
  const quieto = usePrefiereSinMovimiento();
  const piezas = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        id: i,
        color: COLORES[i % COLORES.length],
        dx: (Math.random() - 0.5) * 220,
        dy: -30 - Math.random() * 140,
        delay: Math.random() * 90,
      })),
    []
  );

  return (
    <div className="relative overflow-hidden px-2 py-6 text-center">
      {quieto ? null : (
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {piezas.map((p) => (
            <span
              key={p.id}
              className="absolute left-1/2 top-1/2 h-2 w-1.5 rounded-sm"
              style={{
                backgroundColor: p.color,
                animation: `rdc-confeti 1.5s ease-out ${p.delay}ms forwards`,
                ["--dx" as string]: `${p.dx}px`,
                ["--dy" as string]: `${p.dy}px`,
              }}
            />
          ))}
          <style>{`@keyframes rdc-confeti{to{transform:translate(var(--dx),var(--dy)) rotate(180deg);opacity:0}}@media (prefers-reduced-motion: reduce){.rdc-confeti-off{display:none}}`}</style>
        </div>
      )}
      <p className="text-[52px] font-bold leading-none text-[#2f9e6b]">✓</p>
      <p className="mt-3 text-[18px] font-bold text-[#1a164d]">{titulo}</p>
    </div>
  );
}
