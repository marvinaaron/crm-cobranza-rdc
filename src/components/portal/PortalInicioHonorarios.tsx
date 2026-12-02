"use client";

import { useState } from "react";
import Link from "next/link";
import { fmtMxn } from "@/components/portal/portal-ui";
import PortalMontoAnimado from "@/components/portal/PortalMontoAnimado";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import {
  mensajeWhatsAppAlContador,
  waLinkPortal,
} from "@/lib/portal/whatsapp";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import type { Periodo } from "@/lib/clientes";

type Props = {
  deuda: number;
  pagadoMes: boolean;
  /** Impuestos SAT pendientes (si hay). */
  impuestosSat?: number;
  periodoFiscal?: Periodo;
  /** Si false, no muestra la tarjeta de contador (el padre la pone aparte). */
  mostrarContador?: boolean;
};

const WhatsAppIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
  </svg>
);

const CalendarIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

/**
 * Resumen de pagos (SAT + Honorarios) sin duplicar montos,
 * más tarjeta compacta del contador.
 */
export default function PortalInicioHonorarios({
  deuda,
  pagadoMes,
  impuestosSat = 0,
  periodoFiscal,
  mostrarContador = true,
}: Props) {
  const { contador, cargando } = usePortalContadorAsignado();
  const { cliente } = usePortalAuth();
  const { perfil } = usePortalPerfil();
  const [abierto, setAbierto] = useState(false);

  const sat = Math.max(0, impuestosSat);
  const rdc = Math.max(0, deuda);
  const total = sat + rdc;

  const nombreCliente =
    perfil?.perfil.nombre?.trim() ||
    cliente?.razonSocial?.split(/[ ,]/)[0] ||
    undefined;

  const iniciales =
    contador?.nombre
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "RDC";

  const waUrl = waLinkPortal(
    contador?.telefono,
    mensajeWhatsAppAlContador({
      nombreCliente,
      nombreContador: contador?.nombre,
      montoPendiente: rdc > 0 ? fmtMxn(rdc) : undefined,
    })
  );

  return (
    <div className="space-y-5 px-1">
      <section>
        <h2 className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5 px-0.5">
          Resumen de pagos
        </h2>
        <div className="rounded-[18px] bg-white dark:bg-[#2c2c2e] shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden">
          <button
            type="button"
            onClick={() => setAbierto((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-4 py-4 text-left"
            aria-expanded={abierto}
          >
            <div>
              <p className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                Total por pagar
              </p>
              <p
                className={`mt-1 text-[28px] font-bold tabular-nums leading-none tracking-tight ${
                  total > 0
                    ? "text-slate-900 dark:text-white"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {total > 0 ? <PortalMontoAnimado value={total} /> : "$0"}
              </p>
            </div>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 transition-transform ${
                abierto ? "rotate-180" : ""
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>

          {abierto ? (
            <div className="border-t border-slate-100 dark:border-white/10 px-4 py-3 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-slate-900 dark:text-white">
                    Impuestos SAT
                  </p>
                  <p className="text-[12px] text-slate-500">
                    {sat > 0 ? "Pendiente de pago" : "Sin saldo"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[15px] font-bold tabular-nums text-slate-900 dark:text-white">
                    {fmtMxn(sat)}
                  </p>
                  {periodoFiscal && sat > 0 ? (
                    <Link
                      href={hrefDeclaraciones(periodoFiscal, "documentos-periodo")}
                      className="text-[12px] font-semibold text-[#7c3aed]"
                    >
                      Ver
                    </Link>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-slate-900 dark:text-white">
                    Honorarios RDC
                  </p>
                  <p className="text-[12px] text-slate-500">
                    {pagadoMes && rdc > 0
                      ? "Mes cubierto · saldo adicional"
                      : pagadoMes
                        ? "Este mes cubierto"
                        : rdc > 0
                          ? "Incluye el mes en curso"
                          : "Al corriente"}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[15px] font-bold tabular-nums text-slate-900 dark:text-white">
                    {fmtMxn(rdc)}
                  </p>
                  {rdc > 0 ? (
                    <Link
                      href="/portal/honorarios#pago"
                      className="text-[12px] font-semibold text-[#7c3aed]"
                    >
                      Pagar
                    </Link>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </section>

      {mostrarContador && !cargando && contador ? (
        <section>
          <h2 className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5 px-0.5">
            Tu contador
          </h2>
          <div className="rounded-[18px] bg-white dark:bg-[#2c2c2e] shadow-[0_8px_24px_rgba(15,23,42,0.05)] px-3.5 py-3 flex items-center gap-3">
            {contador.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={contador.avatarUrl}
                alt={contador.nombre}
                className="h-11 w-11 rounded-full object-cover shrink-0"
              />
            ) : (
              <div
                className="h-11 w-11 rounded-full text-white font-semibold text-sm flex items-center justify-center shrink-0"
                style={{ backgroundColor: "#7c3aed" }}
              >
                {iniciales}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold text-slate-900 dark:text-white truncate leading-tight">
                {contador.nombre}
              </p>
              <p className="text-[12px] font-medium text-slate-500 truncate">
                {contador.cargo || "Tu contador"}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="portal-press flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
              >
                <WhatsAppIcon />
              </a>
              <a
                href={CONTACTO_PUBLICO.calendly.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Agendar"
                className="portal-press flex h-10 w-10 items-center justify-center rounded-full bg-[#ebe9f5] text-[#1a164d] dark:bg-white/10 dark:text-white"
              >
                <CalendarIcon />
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
