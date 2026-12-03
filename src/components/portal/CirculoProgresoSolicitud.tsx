"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EstadoEncargo } from "@/lib/encargos";
import { ANILLO_MS, curvaAnillo, useEnVista } from "@/hooks/useAnilloFill";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

const COLOR: Record<EstadoEncargo, string> = {
  recibido: "#2563eb",
  en_proceso: "#e67e22",
  listo: "#2f9e6b",
  con_error: "#FF3B30",
};

const ETIQUETA: Record<EstadoEncargo, string> = {
  recibido: "Solicitada",
  en_proceso: "En proceso",
  listo: "Completada",
  con_error: "Con error",
};

const VACIO = "#eceaf6";
const ANCHO_FINO = 4;
const ANCHO_GORDO = 15;
const GAP = 5;
const RADIO_FINO = 1.2;
const RADIO_GORDO = 3;

type Props = {
  estado: EstadoEncargo;
  tramos: 1 | 2 | 3;
  activo: boolean;
  compacto?: boolean;
  onToggle?: () => void;
  children: ReactNode;
};

/** Dirección desde el centro, 0° = las 12, en el sentido del reloj. */
function rumbo(grados: number) {
  const a = (grados * Math.PI) / 180;
  return { x: Math.sin(a), y: -Math.cos(a) };
}

/** Perpendicular en el sentido del reloj. */
function lateral(grados: number) {
  const d = rumbo(grados);
  return { x: -d.y, y: d.x };
}

/** Cruce de la línea paralela al radio (desplazada `offset` px) con la circunferencia. */
function enCorte(cx: number, cy: number, radio: number, grados: number, offset: number) {
  const d = rumbo(grados);
  const p = lateral(grados);
  const t = Math.sqrt(Math.max(0, radio * radio - offset * offset));
  return {
    x: cx + p.x * offset + d.x * t,
    y: cy + p.y * offset + d.y * t,
  };
}

function radioEsquina(ancho: number) {
  const t = (ancho - ANCHO_FINO) / (ANCHO_GORDO - ANCHO_FINO);
  return RADIO_FINO + (RADIO_GORDO - RADIO_FINO) * t;
}

/**
 * Gajo relleno. El path va metido `cr` px y el hueco crece `cr` px de cada lado;
 * el stroke del mismo color (2×cr, linejoin round) devuelve el tamaño y redondea las 4 esquinas.
 * Los cortes quedan paralelos, a 5px, centrados a las 12, 4 y 8.
 */
function pathGajo(
  cx: number,
  cy: number,
  guia: number,
  ancho: number,
  cr: number,
  indice: number,
  fraccion = 1
) {
  const medio = (ancho - 2 * cr) / 2;
  const sep = (GAP + 2 * cr) / 2;
  const ro = guia + medio;
  const ri = guia - medio;
  const a0 = indice * 120;
  const a1 = a0 + 120 * Math.min(1, Math.max(0, fraccion));
  const o0 = enCorte(cx, cy, ro, a0, sep);
  const o1 = enCorte(cx, cy, ro, a1, -sep);
  const i1 = enCorte(cx, cy, ri, a1, -sep);
  const i0 = enCorte(cx, cy, ri, a0, sep);
  return `M ${o0.x} ${o0.y} A ${ro} ${ro} 0 0 1 ${o1.x} ${o1.y} L ${i1.x} ${i1.y} A ${ri} ${ri} 0 0 0 ${i0.x} ${i0.y} Z`;
}

/**
 * Tres gajos. La línea central de cada uno no se mueve: al tocar, el ancho
 * crece igual hacia afuera y hacia adentro.
 */
export default function CirculoProgresoSolicitud({
  estado,
  tramos,
  activo,
  compacto = false,
  onToggle,
  children,
}: Props) {
  const color = COLOR[estado];
  const gordo = activo && !compacto;
  const destino = gordo ? ANCHO_GORDO : ANCHO_FINO;
  const [ancho, setAncho] = useState(destino);
  const anchoRef = useRef(destino);
  const vista = useEnVista<HTMLSpanElement>();
  const reduce = usePrefersReducedMotion();
  const [llenado, setLlenado] = useState(0);
  const faseLlenado = useRef<"fuera" | "animando" | "lista">("fuera");
  const size = compacto ? 32 : 50;
  const guia = compacto ? 14 : 19.5;
  const pad = 8;
  const cr = radioEsquina(ancho);
  const t = (ancho - ANCHO_FINO) / (ANCHO_GORDO - ANCHO_FINO);
  const escalaIcono = 1 - t * (1 - 11 / 16);

  useEffect(() => {
    const desde = anchoRef.current;
    if (Math.abs(desde - destino) < 0.01) {
      anchoRef.current = destino;
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      anchoRef.current = destino;
      setAncho(destino);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / 200);
      const v = desde + (destino - desde) * (1 - (1 - p) ** 3);
      anchoRef.current = v;
      setAncho(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [destino]);

  useEffect(() => {
    const quieto = reduce || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) {
      faseLlenado.current = "lista";
      setLlenado(tramos);
      return;
    }
    if (!vista.visible) {
      faseLlenado.current = "fuera";
      setLlenado(0);
      return;
    }
    if (faseLlenado.current === "lista") {
      setLlenado(tramos);
      return;
    }
    faseLlenado.current = "animando";
    const objetivo = tramos;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ANILLO_MS);
      setLlenado(objetivo * curvaAnillo(p));
      if (p < 1) raf = requestAnimationFrame(step);
      else faseLlenado.current = "lista";
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [vista.visible, reduce, tramos]);

  const svg = (
    <svg
      width={size + pad * 2}
      height={size + pad * 2}
      viewBox={`${-pad} ${-pad} ${size + pad * 2} ${size + pad * 2}`}
      overflow="visible"
      aria-hidden
      style={{ position: "absolute", left: -pad, top: -pad, overflow: "visible", pointerEvents: "none" }}
    >
      {[0, 1, 2].map((i) => (
        <path
          key={`vacio-${i}`}
          d={pathGajo(size / 2, size / 2, guia, ancho, cr, i)}
          fill={VACIO}
          stroke={VACIO}
          strokeWidth={2 * cr}
          strokeLinejoin="round"
        />
      ))}
      {[0, 1, 2].map((i) => {
        const fraccion = Math.min(1, Math.max(0, llenado - i));
        if (fraccion <= 0.04) return null;
        return (
          <path
            key={`color-${i}`}
            d={pathGajo(size / 2, size / 2, guia, ancho, cr, i, fraccion)}
            fill={color}
            stroke={color}
            strokeWidth={2 * cr}
            strokeLinejoin="round"
          />
        );
      })}
    </svg>
  );

  const icono = (
    <span
      className="pointer-events-none absolute inset-0 grid place-items-center"
      style={{ color, transform: `scale(${escalaIcono})`, transformOrigin: "center" }}
    >
      {children}
    </span>
  );

  const caja = (
    <span ref={vista.ref} className="relative block shrink-0 overflow-visible" style={{ width: size, height: size }}>
      {svg}
      {icono}
    </span>
  );

  if (compacto) return caja;

  return (
    <span ref={vista.ref} className="relative block shrink-0 overflow-visible" style={{ width: size, height: size }}>
      {activo ? (
        <span
          className="rdc-globo-estado pointer-events-none absolute left-1/2 z-30 whitespace-nowrap rounded-[8px] px-2 py-1 text-[11px] font-bold text-white"
          style={{ backgroundColor: color, bottom: "calc(100% + 6px)" }}
        >
          {ETIQUETA[estado]}
          <span
            className="absolute left-1/2 top-full -translate-x-1/2"
            style={{
              borderLeft: "5px solid transparent",
              borderRight: "5px solid transparent",
              borderTop: `6px solid ${color}`,
            }}
            aria-hidden
          />
        </span>
      ) : null}
      <style>{`
        @keyframes rdc-globo-estado {
          from { opacity: 0; transform: translate(-50%, 6px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
        .rdc-globo-estado {
          animation: rdc-globo-estado 0.15s ease-out both;
        }
        @media (prefers-reduced-motion: reduce) {
          .rdc-globo-estado { animation: none; transform: translate(-50%, 0); }
        }
      `}</style>
      <button
        type="button"
        data-circulo-solicitud=""
        aria-expanded={activo}
        aria-label={ETIQUETA[estado]}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.();
        }}
        className="relative block overflow-visible bg-transparent"
        style={{ width: size, height: size, WebkitTapHighlightColor: "transparent" }}
      >
        {svg}
        {icono}
      </button>
    </span>
  );
}
