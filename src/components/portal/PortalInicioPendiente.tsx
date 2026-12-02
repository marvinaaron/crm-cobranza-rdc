"use client";

import Link from "next/link";
import { fmtMxn } from "@/components/portal/portal-ui";
import {
  firmaAvisoInicio,
  type AccionPortal,
} from "@/lib/portal/siguiente-paso";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import {
  mensajeWhatsAppAlContador,
  mensajeWhatsAppPortal,
  waLinkPortal,
} from "@/lib/portal/whatsapp";

type Props = {
  acciones: AccionPortal[];
  onCerrar: (firma: string) => void;
};

type BadgeEstado = "Vencido" | "En proceso" | "Próximo";

function badgeDe(accion: AccionPortal): BadgeEstado {
  if (accion.urgente) return "Vencido";
  if (
    accion.clave === "preliminar" ||
    accion.clave === "impuestos_pendientes" ||
    accion.clave === "declaraciones"
  ) {
    return "En proceso";
  }
  return "Próximo";
}

const BADGE_CLS: Record<BadgeEstado, string> = {
  Vencido: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
  "En proceso":
    "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200",
  Próximo: "bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300",
};

function IconoClave({ clave }: { clave: string }) {
  const common =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl";
  if (clave === "honorarios") {
    return (
      <span className={`${common} bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`${common} bg-[#ebe9f5] text-[#1a164d] dark:bg-white/10 dark:text-white`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    </span>
  );
}

function FilaAviso({
  accion,
  onCerrar,
}: {
  accion: AccionPortal;
  onCerrar: () => void;
}) {
  const { cliente } = usePortalAuth();
  const { perfil } = usePortalPerfil();
  const { contador } = usePortalContadorAsignado();
  const badge = badgeDe(accion);

  const hrefPrincipal = (() => {
    if (!accion.contactarContador) return accion.href;
    const nombreCliente =
      perfil?.perfil.nombre?.trim() ||
      cliente?.razonSocial?.split(/[ ,]/)[0] ||
      undefined;
    return waLinkPortal(
      contador?.telefono,
      mensajeWhatsAppAlContador({
        nombreCliente,
        nombreContador: contador?.nombre,
        montoPendiente:
          accion.monto != null ? fmtMxn(accion.monto) : undefined,
      }) || mensajeWhatsAppPortal("Necesito ayuda con un pendiente del portal.")
    );
  })();

  return (
    <div className="flex items-start gap-3 px-3.5 py-3.5">
      <IconoClave clave={accion.clave} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[15px] font-semibold text-slate-900 dark:text-white leading-snug truncate">
              {accion.titulo}
            </p>
            {accion.etiqueta ? (
              <p className="mt-0.5 text-[12px] font-medium text-slate-500 dark:text-slate-400">
                {accion.etiqueta}
                {accion.monto != null ? ` · ${fmtMxn(accion.monto)}` : ""}
              </p>
            ) : accion.monto != null ? (
              <p className="mt-0.5 text-[12px] font-medium text-slate-500 tabular-nums">
                {fmtMxn(accion.monto)}
              </p>
            ) : null}
          </div>
          <span
            className={`shrink-0 inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${BADGE_CLS[badge]}`}
          >
            {badge}
          </span>
        </div>
        <div className="mt-2.5 flex items-center gap-2">
          {accion.contactarContador ? (
            <a
              href={hrefPrincipal}
              target="_blank"
              rel="noopener noreferrer"
              className="portal-press inline-flex items-center justify-center h-9 px-3.5 rounded-xl text-[13px] font-semibold text-white"
              style={{ backgroundColor: "#1a164d" }}
            >
              {accion.cta}
            </a>
          ) : (
            <Link
              href={hrefPrincipal}
              className="portal-press inline-flex items-center justify-center h-9 px-3.5 rounded-xl text-[13px] font-semibold text-white"
              style={{ backgroundColor: "#1a164d" }}
            >
              {accion.cta}
            </Link>
          )}
          <button
            type="button"
            onClick={onCerrar}
            className="text-[12px] font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-1"
          >
            Ocultar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Lista compacta "Lo que sigue" (reemplaza el carrusel).
 * Orden viene de ordenarPendientesInicio en el padre.
 */
export default function PortalInicioPendiente({ acciones, onCerrar }: Props) {
  if (acciones.length === 0) {
    return (
      <section className="px-1">
        <h2 className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5 px-0.5">
          Lo que sigue
        </h2>
        <div className="rounded-[18px] bg-white dark:bg-[#2c2c2e] shadow-[0_8px_24px_rgba(15,23,42,0.05)] px-4 py-5 text-[14px] font-medium text-slate-500 dark:text-slate-400">
          Nada pendiente por ahora. Estás al corriente.
        </div>
      </section>
    );
  }

  return (
    <section className="px-1">
      <h2 className="text-[13px] font-semibold text-slate-500 dark:text-slate-400 mb-2.5 px-0.5">
        Lo que sigue
      </h2>
      <div className="rounded-[18px] bg-white dark:bg-[#2c2c2e] shadow-[0_8px_24px_rgba(15,23,42,0.05)] overflow-hidden divide-y divide-slate-100 dark:divide-white/10">
        {acciones.map((accion) => (
          <FilaAviso
            key={firmaAvisoInicio(accion)}
            accion={accion}
            onCerrar={() => onCerrar(firmaAvisoInicio(accion))}
          />
        ))}
      </div>
    </section>
  );
}
