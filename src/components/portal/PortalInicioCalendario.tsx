"use client";

import { useEffect, useMemo, useState } from "react";
import { type Cliente, MESES_NOM } from "@/lib/clientes";
import { type EventoFiscal } from "@/lib/portal/fechas-fiscales";
import { descargarIcs } from "@/lib/portal/ics";
import { diasHastaFecha } from "@/components/portal/PortalPlazosAnillos";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";

type Props = {
  cliente: Cliente;
  eventos: EventoFiscal[];
  hoy: Date;
  esListo?: (e: EventoFiscal) => boolean;
  onAbrir?: (e: EventoFiscal) => void;
};

type RangoId = "1" | "3" | "6" | "fiscal";

const LS_KEY = "rdc.portal.fechas.rango";
const VERDE = "var(--portal-ok, #2f9e6b)";
const ROJO = "var(--portal-danger, #c0392b)";
const AMBAR = "var(--portal-warn-ink, #F28C28)";
const NAVY = "var(--portal-btn, #1a164d)";
const CARD = 160;
const GAP = 8;

const OPCIONES: { id: RangoId; label: string }[] = [
  { id: "1", label: "1 mes" },
  { id: "3", label: "3 meses" },
  { id: "6", label: "6 meses" },
  { id: "fiscal", label: "Año fiscal" },
];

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

function colorAnillo(dias: number, listo: boolean): string {
  if (listo) return VERDE;
  if (dias < 5) return ROJO;
  if (dias < 15) return AMBAR;
  return NAVY;
}

function rellenoAnillo(dias: number, listo: boolean): number {
  if (listo) return 100;
  if (dias < 0) return 100;
  return Math.min(100, Math.max(12, Math.round(((30 - dias) / 30) * 100)));
}

/**
 * Próximas fechas del inicio. Hasta 4 van en cuadrícula;
 * con más, carrusel de 160px donde la siguiente card se asoma a la mitad.
 */
export default function PortalInicioCalendario({
  cliente,
  eventos,
  hoy,
  esListo,
  onAbrir,
}: Props) {
  const [rango, setRango] = useState<RangoId>("3");
  const [toast, setToast] = useState(false);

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

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(false), 2200);
    return () => window.clearTimeout(id);
  }, [toast]);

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

  const enCuadricula = filas.length > 0 && filas.length <= 4;
  const diciembre = hoy.getMonth() === 11;

  const agregarCalendario = () => {
    if (filas.length === 0) return;
    descargarIcs(filas, "calendario-fiscal-rdc.ics", cliente.razonSocial);
    setToast(true);
  };

  return (
    <section className="px-1">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-0.5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-[#1a164d] dark:text-slate-200">
          <span className="shrink-0 text-[var(--portal-navy)] opacity-70 dark:text-[#7c3aed] dark:opacity-100" aria-hidden>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </span>
          Próximas fechas
        </h2>
        <button
          type="button"
          onClick={agregarCalendario}
          disabled={filas.length === 0}
          className="portal-press inline-flex h-8 items-center gap-1.5 rounded-full border border-[#e8e8f0] bg-white px-3 text-[12px] font-semibold text-[#1a164d] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <svg
            width="14"
            height="14"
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
          Agregar a mi calendario
        </button>
      </div>

      <div
        className="flex h-8 gap-1 rounded-xl bg-[#ececf3] p-0.5"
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
              className={`inline-flex min-w-0 flex-1 items-center justify-center rounded-[10px] px-1 text-[12px] font-semibold transition ${
                active
                  ? "bg-white text-[#1a164d] shadow-[0_1px_3px_rgba(26,22,77,0.12)]"
                  : enabled
                    ? "text-[#6b6b80]"
                    : "cursor-not-allowed text-[#9a9aae] opacity-100"
              }`}
            >
              {op.label}
            </button>
          );
        })}
      </div>

      {diciembre ? (
        <p className="mt-1.5 mb-3 px-0.5 text-[12px] font-medium text-[#6b6b80]">
          Estas son las últimas fechas del año fiscal {hoy.getFullYear()}.
        </p>
      ) : (
        <div className="mb-3" />
      )}

      {filas.length === 0 ? (
        <div className="rounded-[20px] bg-white px-4 py-8 text-center shadow-[var(--portal-shadow-card)]">
          <p className="text-[14px] font-medium text-[#6b6b80]">
            No tienes más fechas este año fiscal 🎉
          </p>
        </div>
      ) : enCuadricula ? (
        <div className="grid grid-cols-2 gap-2">
          {filas.map((e) => (
            <div
              key={`${e.tipo}-${e.fecha.toISOString()}-${e.etiqueta}`}
              className={filas.length === 1 ? "col-span-2" : undefined}
            >
              <FechaCard
                e={e}
                hoy={hoy}
                listo={esListo?.(e) ?? false}
                onAbrir={onAbrir}
              />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ containerType: "inline-size" }}>
          <div
            className="flex snap-x snap-mandatory overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{
              gap: GAP,
              width: `calc(100cqi - mod(max(0px, 100cqi - ${CARD / 2}px), ${CARD + GAP}px))`,
            }}
          >
            {filas.map((e) => (
              <FechaCard
                key={`${e.tipo}-${e.fecha.toISOString()}-${e.etiqueta}`}
                e={e}
                hoy={hoy}
                listo={esListo?.(e) ?? false}
                onAbrir={onAbrir}
                compacta
              />
            ))}
          </div>
        </div>
      )}

      {toast ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+env(safe-area-inset-bottom))] z-[80] flex justify-center px-4">
          <p className="rounded-full bg-[#1a164d] px-4 py-2.5 text-[13px] font-semibold text-white shadow-[0_8px_24px_rgba(26,22,77,0.28)]">
            Fechas agregadas
          </p>
        </div>
      ) : null}
    </section>
  );
}

function FechaCard({
  e,
  hoy,
  listo,
  onAbrir,
  compacta = false,
}: {
  e: EventoFiscal;
  hoy: Date;
  listo: boolean;
  onAbrir?: (e: EventoFiscal) => void;
  compacta?: boolean;
}) {
  const dias = diasHastaFecha(e.fecha, hoy);
  const color = colorAnillo(dias, listo);
  const mes = MESES_NOM[e.fecha.getMonth()].slice(0, 3).toUpperCase();
  const honorarios = e.tipo === "honorarios";
  const titulo = tituloEvento(e);

  const tipo = listo ? "Listo" : honorarios ? "Honorarios" : "Impuestos";
  const tipoColor = listo ? VERDE : honorarios ? "#7c3aed" : NAVY;

  return (
    <button
      type="button"
      onClick={() => onAbrir?.(e)}
      className={`portal-press flex h-16 items-center gap-2 rounded-2xl bg-white px-3 py-2.5 text-left shadow-[var(--portal-shadow-card)] dark:bg-[#2c2c2e] ${
        compacta ? "w-[160px] shrink-0 snap-start" : "w-full"
      }`}
    >
      <div className="w-9 shrink-0">
        <span className="block text-[22px] font-bold leading-none tabular-nums text-[#1a164d] dark:text-white">
          {e.fecha.getDate()}
        </span>
        <span className="mt-0.5 block text-[11px] font-semibold uppercase leading-none text-[#6b6b80]">
          {mes}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-semibold leading-tight text-[#1a164d] dark:text-white">
          {titulo}
        </p>
        <p
          className="mt-0.5 truncate text-[11px] font-medium leading-tight"
          style={{ color: tipoColor }}
        >
          {tipo}
        </p>
      </div>

      <PortalRingProgress
        size={30}
        stroke={3}
        value={rellenoAnillo(dias, listo)}
        color={color}
        aria-label={listo ? "Listo" : `${Math.max(0, dias)} días`}
      >
        {listo ? (
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke={VERDE}
            strokeWidth="3"
            aria-hidden
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        ) : (
          <span
            className="text-[11px] font-bold tabular-nums leading-none"
            style={{ color: color === NAVY ? "var(--portal-ring-num-calmo)" : color }}
          >
            {Math.max(0, dias)}
          </span>
        )}
      </PortalRingProgress>
    </button>
  );
}
