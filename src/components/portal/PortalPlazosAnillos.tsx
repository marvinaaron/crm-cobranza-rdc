"use client";

import { useEffect, useRef, useState } from "react";
import { MESES_NOM } from "@/lib/clientes";
import {
  PORTAL_URGENCIA,
  urgenciaDeDias,
} from "@/components/portal/portal-ui";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";
import {
  ANILLO_MS,
  curvaAnillo,
  useEnVista,
} from "@/hooks/useAnilloFill";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

export type TonoPlazo =
  | "hecho"
  | "navy"
  | "negro"
  | "amarillo"
  | "naranja"
  | "gris"
  | "rojo";

export type AnilloPlazo = {
  id: string;
  label: string;
  fecha: Date;
  hecho: boolean;
  href: string;
  externo?: boolean;
  pie?: string;
  ventana?: number;
  tonoFijo?: TonoPlazo;
};

export function tonoEfirma(diasRestantes: number): TonoPlazo {
  if (diasRestantes <= 1) return "rojo";
  if (diasRestantes <= 2) return "naranja";
  if (diasRestantes <= 5) return "amarillo";
  return "negro";
}

export function tonoPlazo(hecho: boolean, diasRestantes: number): TonoPlazo {
  if (hecho) return "hecho";
  if (diasRestantes < 5) return "rojo";
  if (diasRestantes < 15) return "amarillo";
  return "navy";
}

export function diasHastaFecha(fecha: Date, hoy = new Date()): number {
  const a = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const b = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function fmtDiaMesCorto(d: Date): string {
  return `${d.getDate()} ${MESES_NOM[d.getMonth()].slice(0, 3).toLowerCase()}`;
}

function etiquetaCorta(id: string): string {
  switch (id) {
    case "honorarios":
      return "Honorarios";
    case "declaracion":
      return "Declaración";
    case "pago-sat":
      return "Pago SAT";
    default:
      return "Plazo";
  }
}

const VENTANA_DEFAULT = 17;

function colorAnillo(hecho: boolean, dias: number): { trazo: string; texto: string } {
  if (hecho) return { trazo: PORTAL_URGENCIA.ok, texto: PORTAL_URGENCIA.ok };
  const u = urgenciaDeDias(dias);
  if (u === "vencido") return { trazo: PORTAL_URGENCIA.danger, texto: PORTAL_URGENCIA.danger };
  if (u === "proximo") return { trazo: PORTAL_URGENCIA.warn, texto: PORTAL_URGENCIA.warnInk };
  return { trazo: PORTAL_URGENCIA.purple, texto: "var(--portal-ring-num)" };
}

type Props = {
  anillos: AnilloPlazo[];
  hoy?: Date;
  onAbrir?: (anillo: AnilloPlazo) => void;
};

export default function PortalPlazosAnillos({ anillos, hoy, onAbrir }: Props) {
  const ahora = hoy ?? new Date();
  const visibles = anillos.filter((a) => a.id !== "efirma").slice(0, 3);
  if (visibles.length === 0) return null;

  return (
    <section aria-label="Faltan para">
      <PortalSectionTitle
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        }
      >
        Faltan para…
      </PortalSectionTitle>
      <PortalCard padding={false} className="px-4 py-3.5">
        <div
          className={`grid gap-2 ${
            visibles.length === 2 ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {visibles.map((a, i) => (
            <VelocimetroPlazo key={a.id} anillo={a} indice={i} ahora={ahora} onAbrir={onAbrir} />
          ))}
        </div>
      </PortalCard>
    </section>
  );
}

function VelocimetroPlazo({
  anillo,
  indice,
  ahora,
  onAbrir,
}: {
  anillo: AnilloPlazo;
  indice: number;
  ahora: Date;
  onAbrir?: (anillo: AnilloPlazo) => void;
}) {
  const { ref, visible } = useEnVista<HTMLButtonElement>();
  const dias = diasHastaFecha(anillo.fecha, ahora);
  const color = colorAnillo(anillo.hecho, dias);
  const ventana = anillo.ventana ?? VENTANA_DEFAULT;
  const value = anillo.hecho
    ? 100
    : dias < 0
      ? 100
      : Math.min(100, Math.max(8, Math.round(((ventana - dias) / ventana) * 100)));
  const delayMs = indice * 100;
  const diasFinal = Math.max(0, dias);

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onAbrir?.(anillo)}
      className="flex flex-col items-center px-0.5 py-1 text-center active:scale-[0.98] transition-transform"
    >
      <p className="text-[clamp(11px,3.2vw,13px)] font-medium text-[var(--portal-text-secondary)] leading-none mb-2">
        {etiquetaCorta(anillo.id)}
      </p>
      <PortalRingProgress
        size={104}
        stroke={15}
        box="clamp(72px, 24vw, 104px)"
        value={value}
        max={100}
        color={color.trazo}
        arc="gauge"
        delayMs={delayMs}
        enPantalla={visible}
        aria-label={`${etiquetaCorta(anillo.id)} · ${anillo.hecho ? "listo" : `${diasFinal} días`}`}
      >
        {anillo.hecho ? (
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke={PORTAL_URGENCIA.ok}
            strokeWidth="2.6"
            aria-hidden
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <>
            <NumeroDias valor={diasFinal} delayMs={delayMs} visible={visible} color={color.texto} />
            <span
              className="mt-0.5 font-medium"
              style={{
                color: color.texto,
                fontSize: "clamp(11px, 3.2vw, 13px)",
              }}
            >
              días
            </span>
          </>
        )}
      </PortalRingProgress>
      <p className="mt-1.5 text-[clamp(11px,3.2vw,13px)] font-semibold text-[var(--portal-text-secondary)] leading-none">
        {fmtDiaMesCorto(anillo.fecha)}
      </p>
    </button>
  );
}

function NumeroDias({
  valor,
  delayMs,
  visible,
  color,
}: {
  valor: number;
  delayMs: number;
  visible: boolean;
  color: string;
}) {
  const reduce = usePrefersReducedMotion();
  const [n, setN] = useState(0);
  const fase = useRef<"fuera" | "animando" | "lista">("fuera");

  useEffect(() => {
    const quieto = reduce || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quieto) {
      fase.current = "lista";
      setN(valor);
      return;
    }
    if (!visible) {
      fase.current = "fuera";
      setN(0);
      return;
    }
    if (fase.current === "lista") {
      setN(valor);
      return;
    }
    fase.current = "animando";
    const objetivo = valor;
    const t0 = performance.now() + delayMs;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ANILLO_MS));
      setN(Math.round(objetivo * curvaAnillo(p)));
      if (p < 1) raf = requestAnimationFrame(step);
      else fase.current = "lista";
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [visible, reduce, delayMs, valor]);

  return (
    <span
      className="inline-grid place-items-center font-bold tabular-nums tracking-tight"
      style={{ color, fontSize: "clamp(18px, 5.5vw, 26px)", fontVariantNumeric: "tabular-nums" }}
      aria-hidden
    >
      <span className="invisible col-start-1 row-start-1">{valor}</span>
      <span className="col-start-1 row-start-1">{n}</span>
    </span>
  );
}
