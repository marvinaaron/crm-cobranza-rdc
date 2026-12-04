"use client";

import { useEffect, useRef, useState } from "react";
import { useClientes } from "@/context/ClientesContext";
import {
  MESES_NOM,
  esMismoPeriodo,
  listarMesesCobrables,
  periodoLabel,
  type Cliente,
} from "@/lib/clientes";
import { getFlujoCumplimiento, type RegistroCumplimiento } from "@/lib/cumplimiento";
import { limiteVencido } from "@/lib/cumplimiento-fechas";

const ChevronLeft = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="m15 18-6-6 6-6" />
  </svg>
);

const ChevronRight = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.25"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/** Calendario con el día de hoy — box 18×18, tipografía centrada ópticamente. */
function CalendarioConDia({
  dia,
  acentoClass,
}: {
  dia: number;
  acentoClass: string;
}) {
  return (
    <span className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center overflow-hidden text-slate-400 -translate-y-[3px]">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="18"
        height="18"
        viewBox="0 1 24 22"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="block"
      >
        <rect width="18" height="18" x="3" y="4" rx="2" />
        <path d="M16 2v4M8 2v4M3 10h18" />
      </svg>
      <span
        className={`pointer-events-none absolute left-0 right-0 top-[8px] flex h-[9px] items-center justify-center text-[8px] font-bold leading-none tabular-nums ${acentoClass}`}
      >
        {dia}
      </span>
    </span>
  );
}

const EASE = "ease-[cubic-bezier(0.23,1,0.32,1)]";
const POP_MS = 160;
const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES_MIN = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function fechaLarga(d: Date) {
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES_MIN[d.getMonth()]}`;
}

function mesesConPendiente(
  cliente: Cliente,
  anio: number,
  hoy: Date,
  modoFiscal: boolean,
  cumplimiento: RegistroCumplimiento[],
): Set<number> {
  const anioHoy = hoy.getFullYear();
  const mesHoy = hoy.getMonth();
  const futuro = (mes: number) => anio > anioHoy || (anio === anioHoy && mes > mesHoy);
  const pendientes = new Set<number>();
  if (!modoFiscal) {
    for (const row of listarMesesCobrables(cliente, { mes: 11, anio })) {
      if (row.periodo.anio !== anio || futuro(row.periodo.mes)) continue;
      if (row.compromiso > 0 && !row.pagadoCompleto) pendientes.add(row.periodo.mes);
    }
    return pendientes;
  }
  const porMes = new Map(
    cumplimiento.filter((r) => r.clienteId === cliente.id && r.anio === anio).map((r) => [r.mes, r]),
  );
  for (let mes = 0; mes < 12; mes++) {
    if (futuro(mes)) continue;
    const reg = porMes.get(mes);
    const flujo = getFlujoCumplimiento(reg);
    if (!reg || flujo === "por_trabajar" || flujo === "completado") continue;
    const vencido = reg.fechaLimite ? limiteVencido(reg.fechaLimite) : false;
    if (vencido || flujo !== "pago") pendientes.add(mes);
  }
  return pendientes;
}

function FechaHoyCirculo({ hoy }: { hoy: Date }) {
  return (
    <span className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-full bg-[#efeaff] leading-none dark:bg-[rgba(124,58,237,0.18)]">
      <span className="text-[8px] font-semibold tracking-[0.04em] text-[#6d28d9] dark:text-[#c4b5fd]">
        {MESES_NOM[hoy.getMonth()].slice(0, 3).toUpperCase()}
      </span>
      <span className="text-[13px] font-bold tabular-nums text-[#6d28d9] dark:text-[#c4b5fd]">{hoy.getDate()}</span>
    </span>
  );
}

type Props = {
  modoFiscal?: boolean;
  acento?: "violet" | "navy";
  /** Píldora de la barra: calendario + mes completo + flecha. */
  pastilla?: boolean;
  /** Menú abierto, sin la píldora. Lo usa el calendario de celular. */
  panel?: boolean;
  onCerrar?: () => void;
  /** Cliente del portal, para marcar los meses con pago pendiente. */
  cliente?: Cliente | null;
};

/**
 * Selector compacto de mes/año en la barra superior (solo escritorio).
 * Trigger: día de hoy en el icono + Nov 2026. Panel: flechas + mes desplegable.
 */
export default function PeriodoSelectorTopBar({
  modoFiscal = false,
  acento = "violet",
  pastilla = false,
  panel = false,
  onCerrar,
  cliente = null,
}: Props) {
  const {
    periodo,
    periodoHoy,
    periodoFiscalVigente,
    setPeriodoMes,
    setPeriodoAnio,
    irAPeriodoActual,
    irAPeriodoFiscalVigente,
    aniosDisponibles,
    cumplimiento,
  } = useClientes();

  const [abierto, setAbierto] = useState(false);
  const [montado, setMontado] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mesesAbiertos, setMesesAbiertos] = useState(false);
  const [mesFlash, setMesFlash] = useState(false);
  const [hoy, setHoy] = useState(() => new Date());
  const rootRef = useRef<HTMLDivElement>(null);
  const mesPrevRef = useRef(periodo.mes);

  useEffect(() => {
    const ahora = new Date();
    const siguiente = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, 0, 0, 1);
    const id = window.setTimeout(() => setHoy(new Date()), Math.max(1000, siguiente.getTime() - ahora.getTime()));
    return () => window.clearTimeout(id);
  }, [hoy]);

  const referencia = modoFiscal ? periodoFiscalVigente : periodoHoy;
  const enReferencia = esMismoPeriodo(periodo, referencia);
  const puedeAnterior = periodo.mes > 0;
  const puedeSiguiente = periodo.mes < 11;
  const diaHoy = new Date().getDate();
  const mesCorto = MESES_NOM[periodo.mes].slice(0, 3);

  /** Mismo token que producción (`text-violet-700` / navy). */
  const colorTexto =
    acento === "navy"
      ? "text-[#1a164d] dark:text-indigo-200"
      : "text-violet-700 dark:text-violet-300";
  const colorAnillo =
    acento === "navy"
      ? "focus-visible:ring-[#1a164d]/30"
      : "focus-visible:ring-violet-400/40";
  const colorHoy =
    acento === "navy"
      ? "text-[#1a164d] hover:bg-[#f2f2f7] dark:text-indigo-200 dark:hover:bg-white/10"
      : "text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-500/15";
  const colorPunto =
    acento === "navy" ? "bg-[#1a164d]" : "bg-violet-500";
  const mesActivo =
    acento === "navy"
      ? "bg-[#1a164d] text-white"
      : "bg-violet-600 text-white";

  useEffect(() => {
    if (abierto) {
      setMontado(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    setMesesAbiertos(false);
    if (!montado) return;
    const id = window.setTimeout(() => setMontado(false), POP_MS);
    return () => window.clearTimeout(id);
  }, [abierto, montado]);

  useEffect(() => {
    if (mesPrevRef.current === periodo.mes) return;
    mesPrevRef.current = periodo.mes;
    setMesFlash(true);
    const id = window.setTimeout(() => setMesFlash(false), 180);
    return () => window.clearTimeout(id);
  }, [periodo.mes]);

  useEffect(() => {
    if (!abierto) return;
    const onPointer = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setAbierto(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mesesAbiertos) setMesesAbiertos(false);
        else setAbierto(false);
      }
      if (e.key === "ArrowLeft" && periodo.mes > 0) {
        e.preventDefault();
        setPeriodoMes(periodo.mes - 1);
      }
      const bloqueado = pastilla && (periodo.anio > hoy.getFullYear() || (periodo.anio === hoy.getFullYear() && periodo.mes >= hoy.getMonth()));
      if (e.key === "ArrowRight" && periodo.mes < 11 && !bloqueado) {
        e.preventDefault();
        setPeriodoMes(periodo.mes + 1);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [abierto, mesesAbiertos, periodo.mes, periodo.anio, pastilla, hoy, setPeriodoMes]);

  if (panel) {
    const anioPanel = hoy.getFullYear();
    const mesPanel = hoy.getMonth();
    const puedeAnioAnteriorPanel = aniosDisponibles.includes(periodo.anio - 1);
    const puedeAnioSiguientePanel =
      aniosDisponibles.includes(periodo.anio + 1) && periodo.anio < anioPanel;
    const mesBloqueadoPanel = (mes: number) =>
      periodo.anio > anioPanel || (periodo.anio === anioPanel && mes > mesPanel);
    const pendientesPanel = cliente
      ? mesesConPendiente(cliente, periodo.anio, hoy, modoFiscal, cumplimiento)
      : new Set<number>();
    const flecha = "flex h-9 w-9 items-center justify-center rounded-full disabled:pointer-events-none disabled:opacity-25";
    return (
      <div>
        <div className="flex items-center gap-2 rounded-[18px] bg-[#efeaff] py-2.5 pr-2.5 pl-2.5 dark:bg-[rgba(124,58,237,0.18)]">
          <span className="flex h-8 w-8 shrink-0 flex-col items-center justify-center rounded-full bg-white leading-none">
            <span className="text-[8px] font-semibold tracking-[0.04em] text-[#6d28d9]">
              {MESES_NOM[hoy.getMonth()].slice(0, 3).toUpperCase()}
            </span>
            <span className="text-[13px] font-bold tabular-nums text-[#6d28d9]">{hoy.getDate()}</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[11px] font-bold leading-none text-[#6d28d9] dark:text-[#c4b5fd]">Hoy</span>
            <span className="mt-0.5 block truncate text-[13px] font-bold leading-none text-[#6d28d9] dark:text-[#c4b5fd]">{fechaLarga(hoy)}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              irAPeriodoActual();
              onCerrar?.();
            }}
            className="shrink-0 rounded-full bg-[#1a164d] px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white"
          >
            Ir a hoy
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Año anterior"
            disabled={!puedeAnioAnteriorPanel}
            onClick={() => setPeriodoAnio(periodo.anio - 1)}
            className={flecha}
            style={{ backgroundColor: "#f2f2f7", color: "#8a8aa0" }}
          >
            <ChevronLeft />
          </button>
          <span className="text-[15px] font-bold tabular-nums text-[#1a164d] dark:text-white">{periodo.anio}</span>
          <button
            type="button"
            aria-label="Año siguiente"
            disabled={!puedeAnioSiguientePanel}
            onClick={() => setPeriodoAnio(periodo.anio + 1)}
            className={flecha}
            style={{ backgroundColor: "#f2f2f7", color: "#8a8aa0" }}
          >
            <ChevronRight />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2" role="listbox" aria-label="Meses">
          {MESES_NOM.map((nombre, i) => {
            const activo = i === periodo.mes;
            const bloqueado = mesBloqueadoPanel(i);
            const pendiente = pendientesPanel.has(i);
            return (
              <button
                key={nombre}
                type="button"
                role="option"
                aria-selected={activo}
                aria-label={pendiente ? `${nombre}, pendiente` : nombre}
                disabled={bloqueado}
                onClick={() => {
                  setPeriodoMes(i);
                  onCerrar?.();
                }}
                className={`relative h-[46px] rounded-full text-[13px] ${activo ? "font-bold" : "font-semibold"} ${bloqueado ? "cursor-default" : ""}`}
                style={
                  activo
                    ? { backgroundColor: "#1a164d", color: "#ffffff" }
                    : { backgroundColor: "#f7f7fb", color: bloqueado ? "#c7c7cc" : "#1a164d" }
                }
              >
                {nombre.slice(0, 3)}
                {pendiente ? (
                  <span
                    className="absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "#FF3B30" }}
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (!pastilla) return (
    <div ref={rootRef} className="relative hidden items-center self-center lg:flex">
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label={`Periodo ${mesCorto} ${periodo.anio}. Hoy día ${diaHoy}`}
        aria-expanded={abierto}
        title={`${modoFiscal ? "Periodo fiscal" : "Periodo de consulta"}: ${periodoLabel(periodo)} · Hoy ${diaHoy}`}
        className={
          pastilla
            ? "relative inline-flex h-[42px] items-center gap-2 rounded-full px-3.5 text-[#1a164d] outline-none"
            : `relative inline-flex items-center justify-center gap-2 h-9 pl-2.5 pr-3 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-[background-color,transform] duration-150 ${EASE} active:scale-[0.97] outline-none focus-visible:ring-2 ${colorAnillo}`
        }
      >
        <CalendarioConDia dia={diaHoy} acentoClass={pastilla ? "text-[#1a164d]" : colorTexto} />
        <span
          className={
            pastilla
              ? "text-[15px] font-bold leading-none text-[#1a164d] dark:text-white"
              : `hidden xl:inline text-[11px] font-bold leading-none tabular-nums ${colorTexto}`
          }
        >
          {pastilla ? `${MESES_NOM[periodo.mes]} ${periodo.anio}` : `${mesCorto} ${periodo.anio}`}
        </span>
        {pastilla ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        ) : null}
        {!enReferencia && (
          <span
            className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${colorPunto} ring-2 ring-[#fafbfc] dark:ring-slate-900`}
          />
        )}
      </button>

      {montado && (
        <div
          data-open={visible ? "true" : "false"}
          className="periodo-popover absolute right-0 top-full mt-2 z-50 w-[15.75rem] origin-top-right rounded-2xl bg-white dark:bg-slate-900 ring-1 ring-black/[0.06] dark:ring-white/10 shadow-[0_12px_40px_-12px_rgba(15,23,42,0.22)] p-3"
          role="dialog"
          aria-label={modoFiscal ? "Periodo fiscal" : "Periodo de consulta"}
          aria-hidden={!visible}
        >
          <p className="px-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {modoFiscal ? "Periodo fiscal" : "Periodo"}
          </p>

          <div className="mt-2 flex items-center gap-1">
            <button
              type="button"
              aria-label="Mes anterior"
              disabled={!puedeAnterior}
              onClick={() => setPeriodoMes(periodo.mes - 1)}
              className={`shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-[background-color,transform,opacity] duration-150 ${EASE} active:scale-[0.94] disabled:opacity-25 disabled:pointer-events-none ${colorAnillo} focus-visible:outline-none focus-visible:ring-2`}
            >
              <ChevronLeft />
            </button>

            <button
              type="button"
              aria-expanded={mesesAbiertos}
              aria-label="Elegir mes"
              onClick={() => setMesesAbiertos((v) => !v)}
              className={`flex-1 min-w-0 h-9 inline-flex items-center justify-center rounded-xl px-2 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-white/5 transition-[background-color,transform] duration-150 ${EASE} active:scale-[0.98] ${colorAnillo} focus-visible:outline-none focus-visible:ring-2`}
            >
              <span
                className={`text-[14px] font-semibold tracking-tight leading-none truncate transition-[filter,opacity] duration-150 ${EASE} ${
                  mesFlash ? "opacity-70 blur-[2px]" : "opacity-100 blur-0"
                }`}
              >
                {MESES_NOM[periodo.mes]}
              </span>
            </button>

            <button
              type="button"
              aria-label="Mes siguiente"
              disabled={!puedeSiguiente}
              onClick={() => setPeriodoMes(periodo.mes + 1)}
              className={`shrink-0 h-9 w-9 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 transition-[background-color,transform,opacity] duration-150 ${EASE} active:scale-[0.94] disabled:opacity-25 disabled:pointer-events-none ${colorAnillo} focus-visible:outline-none focus-visible:ring-2`}
            >
              <ChevronRight />
            </button>
          </div>

          <div
            className={`overflow-hidden transition-[max-height,opacity,margin] duration-200 ${EASE} ${
              mesesAbiertos
                ? "max-h-28 opacity-100 mt-2"
                : "max-h-0 opacity-0 mt-0 pointer-events-none"
            }`}
            aria-hidden={!mesesAbiertos}
          >
            <div
              className="grid grid-cols-4 gap-1"
              role="listbox"
              aria-label="Meses"
            >
              {MESES_NOM.map((nombre, i) => {
                const activo = i === periodo.mes;
                return (
                  <button
                    key={nombre}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    tabIndex={mesesAbiertos ? 0 : -1}
                    onClick={() => {
                      setPeriodoMes(i);
                      setMesesAbiertos(false);
                    }}
                    className={`h-8 rounded-lg text-[11px] font-semibold tracking-tight transition-[background-color,color,transform] duration-150 ${EASE} active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 ${colorAnillo} ${
                      activo
                        ? mesActivo
                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
                    }`}
                  >
                    {nombre.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 px-0.5">
            <label className="sr-only" htmlFor="periodo-anio-topbar">
              Año
            </label>
            <select
              id="periodo-anio-topbar"
              value={periodo.anio}
              onChange={(e) => setPeriodoAnio(Number(e.target.value))}
              className="w-full appearance-none bg-transparent rounded-xl px-3 py-1.5 text-center text-[12px] font-semibold tabular-nums text-slate-500 dark:text-slate-400 outline-none cursor-pointer hover:bg-slate-50 dark:hover:bg-white/5 focus:bg-slate-50 dark:focus:bg-white/5 transition-[background-color] duration-150"
            >
              {aniosDisponibles.map((anio) => (
                <option key={anio} value={anio}>
                  {anio}
                </option>
              ))}
            </select>
          </div>

          {modoFiscal && (
            <p className="mt-1 px-1 text-[11px] text-slate-400 leading-snug">
              Vigente: {periodoLabel(periodoFiscalVigente)}
            </p>
          )}

          {!enReferencia && (
            <button
              type="button"
              onClick={() => {
                if (modoFiscal) irAPeriodoFiscalVigente();
                else irAPeriodoActual();
              }}
              className={`mt-1 w-full text-[12px] font-semibold rounded-xl py-2 transition-[background-color,transform] duration-150 ${EASE} active:scale-[0.98] ${colorHoy}`}
            >
              {modoFiscal
                ? `Ir a vigente · ${periodoLabel(periodoFiscalVigente)}`
                : `Ir a hoy · ${periodoLabel(periodoHoy)}`}
            </button>
          )}
        </div>
      )}
    </div>
  );

  const anioHoy = hoy.getFullYear();
  const mesHoy = hoy.getMonth();
  const puedeAnioAnterior = aniosDisponibles.includes(periodo.anio - 1);
  const puedeAnioSiguiente = aniosDisponibles.includes(periodo.anio + 1) && periodo.anio < anioHoy;
  const mesBloqueado = (mes: number) =>
    periodo.anio > anioHoy || (periodo.anio === anioHoy && mes > mesHoy);

  return (
    <div ref={rootRef} className="relative h-[42px] w-max">
      <div className="invisible flex h-[42px] items-center gap-2 border border-transparent pl-[6px] pr-3" aria-hidden>
        <span className="h-8 w-8 shrink-0" />
        <span className="flex flex-col">
          <span className="whitespace-nowrap text-[13px] font-bold leading-tight">
            {MESES_NOM[periodo.mes]} {periodo.anio}
          </span>
          <span className="text-[11px] leading-tight">{DIAS[hoy.getDay()]}</span>
        </span>
        <span className="h-3.5 w-3.5 shrink-0" />
      </div>
      <div
        data-open={visible ? "true" : "false"}
        className="rdc-periodo-pieza absolute right-0 top-0 z-50 overflow-hidden bg-white shadow-[0_8px_24px_rgba(26,22,77,0.1)] dark:border-[#2a2944] dark:bg-[#1a1930]"
        style={{ width: visible ? 340 : "100%", borderRadius: visible ? 26 : 999 }}
        role={visible ? "dialog" : undefined}
        aria-label="Periodo"
      >
        <div className={`rdc-periodo-banda flex h-[42px] items-center gap-2 pl-[6px] pr-3 ${visible ? "bg-[#f1ecff] dark:bg-[rgba(124,58,237,0.18)]" : ""}`}>
          <FechaHoyCirculo hoy={hoy} />
          <span className="relative h-full min-w-0 flex-1">
            <span className={`rdc-periodo-fade absolute inset-0 flex items-center ${visible ? "pointer-events-none opacity-0" : "opacity-100"}`}>
              <span className="flex min-w-0 flex-col items-start">
                <span className="whitespace-nowrap text-[13px] font-bold leading-tight text-[#1a164d] dark:text-white">
                  {MESES_NOM[periodo.mes]} {periodo.anio}
                </span>
                <span className="text-[11px] leading-tight text-[#1a164d] opacity-70 dark:text-white">{DIAS[hoy.getDay()]}</span>
              </span>
            </span>
            <span className={`rdc-periodo-fade absolute inset-0 flex items-center ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}>
              <span className="flex min-w-0 flex-col items-start">
                <span className="text-[11px] font-semibold leading-none text-[#6d28d9] dark:text-[#c4b5fd]">Hoy</span>
                <span className="mt-0.5 whitespace-nowrap text-[13px] font-semibold leading-none text-[#1a164d] dark:text-white">{fechaLarga(hoy)}</span>
              </span>
            </span>
          </span>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            aria-hidden
            className={`rdc-periodo-fade shrink-0 text-[#1a164d] dark:text-white ${visible ? "opacity-0" : "opacity-100"}`}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
          <button
            type="button"
            tabIndex={visible ? 0 : -1}
            onClick={() => {
              irAPeriodoActual();
              setAbierto(false);
            }}
            className={`rdc-periodo-fade absolute top-1/2 right-2 z-20 -translate-y-1/2 rounded-full bg-[#1a164d] px-3 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white ${visible ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            Ir a hoy
          </button>
        </div>
        <div className="rdc-periodo-cuerpo" inert={visible ? undefined : true}>
          <div className="min-h-0 overflow-hidden">
            <div className="flex items-center justify-between px-3 pt-3">
              <button
                type="button"
                aria-label="Año anterior"
                disabled={!puedeAnioAnterior}
                onClick={() => setPeriodoAnio(periodo.anio - 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#1a164d] disabled:pointer-events-none disabled:opacity-25 dark:text-white"
              >
                <ChevronLeft />
              </button>
              <span className="text-[15px] font-bold tabular-nums text-[#1a164d] dark:text-white">{periodo.anio}</span>
              <button
                type="button"
                aria-label="Año siguiente"
                disabled={!puedeAnioSiguiente}
                onClick={() => setPeriodoAnio(periodo.anio + 1)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#1a164d] disabled:pointer-events-none disabled:opacity-25 dark:text-white"
              >
                <ChevronRight />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 px-3 pb-3" role="listbox" aria-label="Meses">
              {MESES_NOM.map((nombre, i) => {
                const activo = i === periodo.mes;
                const bloqueado = mesBloqueado(i);
                return (
                  <button
                    key={nombre}
                    type="button"
                    role="option"
                    aria-selected={activo}
                    disabled={bloqueado}
                    onClick={() => {
                      setPeriodoMes(i);
                      setAbierto(false);
                    }}
                    className={`h-8 rounded-full text-[12px] font-semibold ${
                      activo
                        ? "text-white"
                        : bloqueado
                          ? "cursor-default text-[#c7c7cc] dark:text-[#5c5c6e]"
                          : "text-[#1a164d] hover:bg-[#f2f2f7] dark:text-white dark:hover:bg-white/10"
                    }`}
                    style={activo ? { backgroundColor: "#1a164d" } : undefined}
                  >
                    {nombre.slice(0, 3)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-label={`Periodo ${MESES_NOM[periodo.mes]} ${periodo.anio}. Hoy ${fechaLarga(hoy)}`}
          aria-expanded={abierto}
          tabIndex={visible ? -1 : 0}
          onClick={() => setAbierto(true)}
          className={`absolute inset-0 z-10 rounded-[inherit] outline-none ${visible ? "pointer-events-none" : ""}`}
        />
      </div>
    </div>
  );
}
