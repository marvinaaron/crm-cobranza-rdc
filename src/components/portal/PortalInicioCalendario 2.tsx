"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { type Cliente, MESES_NOM } from "@/lib/clientes";
import { type EventoFiscal } from "@/lib/portal/fechas-fiscales";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { descargarIcs } from "@/lib/portal/ics";
import { diasHastaFecha } from "@/components/portal/PortalPlazosAnillos";
import {
  PORTAL_URGENCIA,
  urgenciaDeDias,
  colorUrgencia,
} from "@/components/portal/portal-ui";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";

type Props = {
  cliente: Cliente;
  eventos: EventoFiscal[];
  hoy: Date;
};

type RangoId = "1" | "3" | "6" | "fiscal";

const LS_KEY = "rdc.portal.fechas.rango";

const OPCIONES: { id: RangoId; label: string; meses: number | "fiscal" }[] = [
  { id: "1", label: "1 mes", meses: 1 },
  { id: "3", label: "3 meses", meses: 3 },
  { id: "6", label: "6 meses", meses: 6 },
  { id: "fiscal", label: "Año fiscal", meses: "fiscal" },
];

function hrefDe(e: EventoFiscal) {
  if (e.tipo === "sat" || e.tipo === "imss" || e.tipo === "estatal") {
    return hrefDeclaraciones(e.periodo);
  }
  if (e.tipo === "honorarios") return "/portal/honorarios";
  return "/portal/cumplimiento";
}

function finAnio(hoy: Date): Date {
  return new Date(hoy.getFullYear(), 11, 31, 23, 59, 59, 999);
}

function finRango(hoy: Date, id: RangoId): Date {
  const tope = finAnio(hoy);
  if (id === "fiscal") return tope;
  const meses = id === "1" ? 1 : id === "3" ? 3 : 6;
  const fin = new Date(hoy.getFullYear(), hoy.getMonth() + meses, 0);
  fin.setHours(23, 59, 59, 999);
  return fin.getTime() > tope.getTime() ? tope : fin;
}

function mesesRestantesEnAnio(hoy: Date): number {
  return 12 - hoy.getMonth();
}

function tituloEvento(e: EventoFiscal): string {
  if (e.tipo === "honorarios") return "Honorarios RDC";
  if (e.tipo === "sat") {
    const t = e.etiqueta.toLowerCase();
    if (t.includes("pago")) return "Pago SAT";
    return "Declaración SAT";
  }
  return e.etiqueta;
}

/**
 * Carrusel de próximas fechas con rango segmentado (localStorage).
 * Nunca muestra fechas después del 31 dic del año en curso.
 */
export default function PortalInicioCalendario({
  cliente,
  eventos,
  hoy,
}: Props) {
  const [rango, setRango] = useState<RangoId>("3");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw === "1" || raw === "3" || raw === "6" || raw === "fiscal") {
        const ok =
          raw === "fiscal" ||
          raw === "1" ||
          (raw === "3" && mesesRestantesEnAnio(hoy) > 1) ||
          (raw === "6" && mesesRestantesEnAnio(hoy) > 3);
        setRango(ok ? raw : "1");
      }
    } catch {
      /* ignore */
    }
  }, [hoy]);

  const guardarRango = (id: RangoId) => {
    setRango(id);
    try {
      localStorage.setItem(LS_KEY, id);
    } catch {
      /* ignore */
    }
  };

  const restantes = mesesRestantesEnAnio(hoy);
  const topeAnio = useMemo(() => finAnio(hoy), [hoy]);
  const fin = useMemo(() => finRango(hoy, rango), [hoy, rango]);

  const opcionHabilitada = (id: RangoId): boolean => {
    if (id === "fiscal" || id === "1") return true;
    if (id === "3") return restantes > 1;
    if (id === "6") return restantes > 3;
    return true;
  };

  const filas = useMemo(() => {
    return [...eventos]
      .filter((e) => {
        if (e.fecha.getTime() > topeAnio.getTime()) return false;
        if (e.fecha.getTime() > fin.getTime()) return false;
        return diasHastaFecha(e.fecha, hoy) >= -2;
      })
      .sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  }, [eventos, hoy, fin, topeAnio]);

  const items: Array<
    | { kind: "mes"; label: string; key: string }
    | { kind: "evento"; e: EventoFiscal; dias: number; key: string }
  > = [];

  let mesMarcado: number | null = null;
  const multiMes = filas.some(
    (e) => e.fecha.getMonth() !== (filas[0]?.fecha.getMonth() ?? -1)
  );
  for (const e of filas) {
    const m = e.fecha.getMonth();
    if (multiMes && mesMarcado !== m) {
      items.push({
        kind: "mes",
        label: MESES_NOM[m].toUpperCase(),
        key: `mes-${m}-${e.fecha.getFullYear()}`,
      });
      mesMarcado = m;
    }
    items.push({
      kind: "evento",
      e,
      dias: diasHastaFecha(e.fecha, hoy),
      key: `${e.tipo}-${e.fecha.toISOString()}-${e.etiqueta}`,
    });
  }

  const eventosFiltrados = filas;

  return (
    <section className="px-1">
      <PortalSectionTitle
        icon={
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
        }
        action={
          <button
            type="button"
            onClick={() =>
              descargarIcs(
                eventosFiltrados,
                "calendario-fiscal-rdc.ics",
                cliente.razonSocial
              )
            }
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--portal-navy)]"
            aria-label="Agregar a mi celular"
            title="Descargar calendario (.ics)"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
              <path d="M12 14v4M10 16h4" />
            </svg>
          </button>
        }
      >
        Próximas fechas
      </PortalSectionTitle>

      <div
        className="mb-3 flex gap-1 overflow-x-auto rounded-xl bg-[#f5f5f9] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="tablist"
        aria-label="Rango de fechas"
      >
        {OPCIONES.map((op) => {
          const enabled = opcionHabilitada(op.id);
          const active = rango === op.id;
          return (
            <button
              key={op.id}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={!enabled}
              onClick={() => enabled && guardarRango(op.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? "bg-white text-[#1a164d] shadow-sm"
                  : enabled
                    ? "text-[#6b6b80]"
                    : "text-[#9a9aae] opacity-100 cursor-not-allowed"
              }`}
            >
              {op.label}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-[18px] border border-[#ebebf0] bg-white px-4 py-8 text-center">
          <p className="text-[14px] font-medium text-[#6b6b80]">
            No tienes más fechas este año fiscal 🎉
          </p>
        </div>
      ) : (
        <div className="relative -mx-1">
          <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory px-1 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {items.map((it) => {
              if (it.kind === "mes") {
                return (
                  <div
                    key={it.key}
                    className="snap-start shrink-0 flex items-center px-1"
                  >
                    <span className="text-[11px] font-semibold tracking-wider text-[#6b6b80]">
                      {it.label}
                    </span>
                  </div>
                );
              }
              const nivel = urgenciaDeDias(it.dias);
              const color =
                it.dias < 0
                  ? PORTAL_URGENCIA.danger
                  : it.dias < 5
                    ? PORTAL_URGENCIA.danger
                    : it.dias < 15
                      ? PORTAL_URGENCIA.warn
                      : colorUrgencia(nivel);
              const value =
                it.dias < 0
                  ? 100
                  : Math.min(
                      100,
                      Math.max(8, Math.round(((30 - it.dias) / 30) * 100))
                    );
              const mesAbrev = MESES_NOM[it.e.fecha.getMonth()]
                .slice(0, 3)
                .toUpperCase();
              return (
                <Link
                  key={it.key}
                  href={hrefDe(it.e)}
                  className="snap-start shrink-0 w-[132px]"
                >
                  <div className="flex h-full flex-col rounded-[18px] border border-[#ebebf0] bg-white p-3.5 shadow-[0_1px_3px_rgba(26,22,77,0.05)]">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[28px] font-bold leading-none tabular-nums text-[#1a164d]">
                        {it.e.fecha.getDate()}
                      </span>
                      <span className="text-[13px] font-semibold uppercase tracking-wide text-[#6b6b80]">
                        {mesAbrev}
                      </span>
                    </div>
                    <p className="mt-2 min-h-[2.5rem] text-[14px] font-semibold text-[#1a164d] leading-snug line-clamp-2">
                      {tituloEvento(it.e)}
                    </p>
                    <div className="mt-auto flex items-center gap-2 pt-2">
                      <PortalRingProgress
                        size={36}
                        stroke={4}
                        value={value}
                        color={
                          it.dias < 0 ? PORTAL_URGENCIA.ok : color
                        }
                        aria-label={`${it.dias} días`}
                      >
                        {it.dias < 0 ? (
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke={PORTAL_URGENCIA.ok}
                            strokeWidth="3"
                            aria-hidden
                          >
                            <path d="M20 6 9 17l-5-5" />
                          </svg>
                        ) : (
                          <span
                            className="text-[10px] font-bold tabular-nums"
                            style={{ color }}
                          >
                            {it.dias}
                          </span>
                        )}
                      </PortalRingProgress>
                      <p className="text-[12px] font-medium text-[#6b6b80] leading-tight">
                        {it.dias < 0
                          ? "listo"
                          : it.dias === 0
                            ? "hoy"
                            : `faltan ${it.dias} día${
                                it.dias === 1 ? "" : "s"
                              }`}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--portal-surface)] to-transparent"
            aria-hidden
          />
        </div>
      )}
    </section>
  );
}
