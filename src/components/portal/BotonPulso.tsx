"use client";

import { usePrefiereSinMovimiento } from "@/components/portal/PortalCelebracionPago";

/** Brillo que recorre el botón, el mismo de «Pagar ahora». */
export function BrilloBoton({ unaVez = false }: { unaVez?: boolean }) {
  const quieto = usePrefiereSinMovimiento();
  if (quieto) return null;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white to-transparent opacity-70"
      style={{
        animation: unaVez
          ? "rdc-shimmer-una 1.2s ease-out 1"
          : "rdc-shimmer 4.9s ease-in-out infinite",
      }}
    />
  );
}

export const CLASE_PULSO =
  "relative overflow-hidden transition-transform duration-200 ease-[cubic-bezier(0.2,0.9,0.3,1.4)] active:scale-[0.96]";

export function EstilosPulso() {
  return (
    <style>{`@keyframes rdc-shimmer{0%,82%{transform:translateX(-160%) skewX(-18deg)}100%{transform:translateX(420%) skewX(-18deg)}}@keyframes rdc-shimmer-una{0%{transform:translateX(-160%) skewX(-18deg)}100%{transform:translateX(420%) skewX(-18deg)}}@media (prefers-reduced-motion:reduce){.rdc-shimmer-off{animation:none}}`}</style>
  );
}
