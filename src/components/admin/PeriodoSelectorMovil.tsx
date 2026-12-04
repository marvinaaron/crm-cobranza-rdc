"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useClientes } from "@/context/ClientesContext";
import { esMismoPeriodo, type Cliente } from "@/lib/clientes";
import PeriodoSelectorTopBar from "@/components/PeriodoSelectorTopBar";
import { useScrollLock } from "@/hooks/useScrollLock";

const CalendarIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    data-stroke-only
    aria-hidden
  >
    <rect width="18" height="18" x="3" y="4" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
);

type Props = {
  /** En cumplimiento usamos periodo fiscal (mes vencido). */
  modoFiscal?: boolean;
  /** Color del punto indicador y acento. Admin: violet · Portal: navy. */
  acento?: "violet" | "blue" | "navy";
  /** Cliente del portal, para los puntos de meses pendientes. */
  cliente?: Cliente | null;
};

/**
 * Botón de calendario para el header móvil. Al pulsarlo despliega un panel
 * animado (mismo lenguaje que el menú "+" de la barra inferior) con el
 * selector de mes/año. En escritorio el selector vive en la barra superior.
 */
export default function PeriodoSelectorMovil({
  modoFiscal = false,
  acento = "violet",
  cliente = null,
}: Props) {
  const { periodo, periodoHoy, periodoFiscalVigente } = useClientes();

  const colorPunto =
    acento === "navy"
      ? "bg-[var(--portal-navy)]"
      : acento === "blue"
        ? "bg-blue-500"
        : "bg-violet-500";

  const [abierto, setAbierto] = useState(false);
  const [visible, setVisible] = useState(false);
  const cerrarTimer = useRef<number | null>(null);

  const referencia = modoFiscal ? periodoFiscalVigente : periodoHoy;
  const enReferencia = esMismoPeriodo(periodo, referencia);

  const abrir = () => {
    if (cerrarTimer.current) window.clearTimeout(cerrarTimer.current);
    setAbierto(true);
    requestAnimationFrame(() => setVisible(true));
  };

  const cerrar = () => {
    setVisible(false);
    cerrarTimer.current = window.setTimeout(() => setAbierto(false), 180);
  };

  const toggle = () => (abierto ? cerrar() : abrir());

  // Limpieza del timer al desmontar.
  useEffect(() => {
    return () => {
      if (cerrarTimer.current) window.clearTimeout(cerrarTimer.current);
    };
  }, []);

  useScrollLock(abierto);

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-label="Cambiar periodo"
        aria-expanded={abierto}
        className="relative p-2 text-slate-600 bg-transparent hover:bg-transparent active:scale-95 transition dark:text-white/80"
      >
        <CalendarIcon />
        {!enReferencia && (
          <span
            className={`absolute top-1 right-1 w-2 h-2 rounded-full ${colorPunto} ring-2 ring-white dark:ring-slate-900`}
          />
        )}
      </button>

      {abierto &&
        createPortal(
          <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
            <button
              type="button"
              aria-label="Cerrar"
              onClick={cerrar}
              className={`absolute inset-0 bg-slate-950/40 transition-opacity duration-200 ${
                visible ? "opacity-100" : "opacity-0"
              }`}
            />
            <div
              className="absolute left-4 right-4 origin-top"
              style={{
                top: "calc(env(safe-area-inset-top) + 60px)",
                opacity: visible ? 1 : 0,
                transform: visible
                  ? "translateY(0) scale(1)"
                  : "translateY(-10px) scale(0.96)",
                transition:
                  "transform 240ms cubic-bezier(0.2,0.9,0.3,1.2), opacity 180ms ease",
              }}
            >
              <div className="rounded-[26px] bg-white p-[14px] shadow-[0_8px_24px_rgba(26,22,77,0.12)] dark:border dark:border-[#2a2944] dark:bg-[#1a1930]">
                <PeriodoSelectorTopBar panel modoFiscal={modoFiscal} onCerrar={cerrar} cliente={cliente} />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
