"use client";

import { ANILLO_EASE, ANILLO_MS, useAnilloFill, useEnVista, useTrazoSuave } from "@/hooks/useAnilloFill";
import { parseFechaLimite, diasHastaLimite } from "@/lib/cumplimiento-fechas";

const BOX = 88;
const R = 36;
const STROKE = 9;
const CIRC = 2 * Math.PI * R;
const ARC_DEG = 270;
const ARC = (ARC_DEG / 360) * CIRC;
const VENTANA = 17;

const MESES_CORTOS = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

type Tono = "navy" | "amarillo" | "naranja" | "rojo" | "hecho";

const COLOR: Record<Tono, { stroke: string; texto: string }> = {
  navy: { stroke: "var(--portal-navy, #1a164d)", texto: "text-[var(--portal-ring-num-calmo)]" },
  amarillo: { stroke: "var(--portal-warn-ink, #F28C28)", texto: "text-[#F28C28]" },
  naranja: { stroke: "var(--portal-warn-ink, #F28C28)", texto: "text-[#F28C28]" },
  rojo: { stroke: "var(--portal-danger, #c0392b)", texto: "text-[#c0392b]" },
  hecho: { stroke: "var(--portal-ok, #2f9e6b)", texto: "text-[#2f9e6b]" },
};

function tonoDeDias(dias: number | null, pagado: boolean): Tono {
  if (pagado) return "hecho";
  if (dias === null) return "navy";
  if (dias < 0) return "rojo";
  if (dias <= 2) return "rojo";
  if (dias <= 5) return "naranja";
  if (dias <= 10) return "amarillo";
  return "navy";
}

function pctDeDias(dias: number | null, pagado: boolean): number {
  if (pagado) return 100;
  if (dias === null) return 0;
  if (dias < 0) return 100;
  return Math.min(
    100,
    Math.max(8, Math.round(((VENTANA - dias) / VENTANA) * 100))
  );
}

type Props = {
  fechaIso: string;
  pagado?: boolean;
  onAgregarCalendario?: () => void;
  /** Anillo blanco, para ir sobre el hero de color. */
  sobreOscuro?: boolean;
};

export default function VelocimetroVencimiento({
  fechaIso,
  pagado = false,
  onAgregarCalendario,
  sobreOscuro = false,
}: Props) {
  const fecha = parseFechaLimite(fechaIso);
  const dias = diasHastaLimite(fechaIso);
  const tono = tonoDeDias(dias, pagado);
  const color = sobreOscuro
    ? { stroke: "#ffffff", texto: "text-white" }
    : COLOR[tono];
  const pct = pctDeDias(dias, pagado);
  const vista = useEnVista<HTMLSpanElement>();
  const offset = useAnilloFill(ARC, pct, 0, vista.visible);
  const suave = useTrazoSuave(vista.visible);
  if (!fecha) return null;
  const dia = fecha.getDate();
  const mes = MESES_CORTOS[fecha.getMonth()] ?? "";
  const anio = String(fecha.getFullYear()).slice(-2);

  const cuerpo = (
    <span
      ref={vista.ref}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: BOX, height: BOX }}
      role="img"
      aria-label={
        pagado
          ? `Pagado · ${dia} ${mes} ${anio}`
          : `Vence ${dia} ${mes} ${anio}`
      }
    >
      <svg
        width={BOX}
        height={BOX}
        className="absolute inset-0 rotate-[135deg]"
        aria-hidden
      >
        <circle
          cx={BOX / 2}
          cy={BOX / 2}
          r={R}
          fill="none"
          stroke={sobreOscuro ? "rgba(255,255,255,0.28)" : "var(--rdc-ring-track)"}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${ARC} ${CIRC}`}
        />
        <circle
          cx={BOX / 2}
          cy={BOX / 2}
          r={R}
          fill="none"
          stroke={color.stroke}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${ARC} ${CIRC}`}
          strokeDashoffset={offset}
          style={{
            transitionProperty: "stroke-dashoffset",
            transitionDuration: suave ? `${ANILLO_MS}ms` : "0ms",
            transitionTimingFunction: ANILLO_EASE,
          }}
        />
      </svg>
      <span
        className={`relative z-10 flex translate-y-1 flex-col items-center justify-center leading-none ${color.texto}`}
      >
        <span className="text-[22px] font-bold tabular-nums leading-none">
          {dia}
        </span>
        <span className={`text-[10px] font-semibold leading-none tracking-wide ${sobreOscuro ? "text-white/80" : "text-[#8a8aa0]"}`}>
          {mes}
        </span>
        <span className={`text-[9px] font-semibold leading-none tabular-nums ${sobreOscuro ? "text-white/70" : "text-[#8a8aa0]"}`}>
          {anio}
        </span>
      </span>
    </span>
  );

  if (onAgregarCalendario && !pagado) {
    return (
      <button
        type="button"
        onClick={onAgregarCalendario}
        title="Agregar al calendario del teléfono"
        className="portal-chart-enter inline-flex shrink-0"
      >
        {cuerpo}
      </button>
    );
  }

  return <div className="portal-chart-enter inline-flex shrink-0">{cuerpo}</div>;
}
