"use client";

import { MESES_NOM } from "@/lib/clientes";
import {
  PORTAL_URGENCIA,
  urgenciaDeDias,
} from "@/components/portal/portal-ui";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";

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
  return { trazo: PORTAL_URGENCIA.purple, texto: PORTAL_URGENCIA.purple };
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
    <section className="relative z-[1] -mt-6" aria-label="Faltan para">
      <PortalCard>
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
        <div
          className={`grid gap-2 ${
            visibles.length === 2 ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {visibles.map((a, i) => {
            const dias = diasHastaFecha(a.fecha, ahora);
            const color = colorAnillo(a.hecho, dias);
            const ventana = a.ventana ?? VENTANA_DEFAULT;
            const value = a.hecho
              ? 100
              : dias < 0
                ? 100
                : Math.min(
                    100,
                    Math.max(8, Math.round(((ventana - dias) / ventana) * 100))
                  );
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onAbrir?.(a)}
                className="flex flex-col items-center px-0.5 py-1 text-center active:scale-[0.98] transition-transform"
              >
                <p className="text-[clamp(11px,3.2vw,13px)] font-medium text-[var(--portal-text-secondary)] leading-none mb-2">
                  {etiquetaCorta(a.id)}
                </p>
                <PortalRingProgress
                  size={104}
                  stroke={15}
                  box="clamp(72px, 24vw, 104px)"
                  value={value}
                  max={100}
                  color={color.trazo}
                  arc="gauge"
                  delayMs={i * 90}
                  aria-label={`${etiquetaCorta(a.id)} · ${
                    a.hecho ? "listo" : `${Math.max(0, dias)} días`
                  }`}
                >
                  {a.hecho ? (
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
                      <span
                        className="font-bold tabular-nums tracking-tight"
                        style={{ color: color.texto, fontSize: "clamp(18px, 5.5vw, 26px)" }}
                      >
                        {Math.max(0, dias)}
                      </span>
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
                  {fmtDiaMesCorto(a.fecha)}
                </p>
              </button>
            );
          })}
        </div>
      </PortalCard>
    </section>
  );
}
