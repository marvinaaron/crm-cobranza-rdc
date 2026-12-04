"use client";

import Link from "next/link";
import { fmtMxn, PORTAL_URGENCIA } from "@/components/portal/portal-ui";
import { MESES_NOM, type Periodo } from "@/lib/clientes";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { diasHastaFecha } from "@/components/portal/PortalPlazosAnillos";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalStatusText from "@/components/portal/ui/PortalStatusText";

type Props = {
  deudaHonorarios: number;
  fechaHonorarios: Date;
  pagadoMes: boolean;
  impuestosSat: number;
  fechaSat?: Date | null;
  periodoFiscal: Periodo;
  mostrarHonorarios: boolean;
  hoy?: Date;
  onAbrirSat?: () => void;
  onAbrirHonorarios?: () => void;
};

function fmtCorta(d: Date) {
  return `${d.getDate()} ${MESES_NOM[d.getMonth()].slice(0, 3).toLowerCase()}`;
}

type Estado = "vencido" | "por_pagar" | "al_dia";

function estadoDe(monto: number, fecha: Date | null | undefined, hoy: Date): Estado {
  if (monto <= 0) return "al_dia";
  if (fecha && diasHastaFecha(fecha, hoy) < 0) return "vencido";
  return "por_pagar";
}

const ESTADO_UI: Record<Estado, { label: string; color: string }> = {
  vencido: { label: "Vencido", color: PORTAL_URGENCIA.danger },
  por_pagar: { label: "Por pagar", color: PORTAL_URGENCIA.warn },
  al_dia: { label: "Al día", color: PORTAL_URGENCIA.ok },
};

/**
 * Dos tarjetas compactas: Impuestos SAT y Honorarios RDC.
 */
export default function PortalInicioPagosCards({
  deudaHonorarios,
  fechaHonorarios,
  pagadoMes,
  impuestosSat,
  fechaSat,
  periodoFiscal,
  mostrarHonorarios,
  hoy,
  onAbrirSat,
  onAbrirHonorarios,
}: Props) {
  const ahora = hoy ?? new Date();
  const sat = Math.max(0, impuestosSat);
  const rdc = Math.max(0, deudaHonorarios);
  const estSat = estadoDe(sat, fechaSat, ahora);
  const estRdc =
    pagadoMes && rdc <= 0
      ? ("al_dia" as const)
      : estadoDe(rdc, fechaHonorarios, ahora);

  return (
    <section className="px-1">
      <div
        className={`grid gap-3 ${
          mostrarHonorarios ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        <AdeudoCard
          etiqueta="Impuestos SAT"
          icono="doc"
          estado={estSat}
          monto={sat}
          fecha={fechaSat}
          hoy={ahora}
          href={hrefDeclaraciones(periodoFiscal, "documentos-periodo")}
          onAbrir={onAbrirSat}
        />
        {mostrarHonorarios ? (
          <AdeudoCard
            etiqueta="Honorarios RDC"
            icono="wallet"
            estado={estRdc}
            monto={rdc}
            fecha={fechaHonorarios}
            hoy={ahora}
            href="/portal/honorarios#pago"
            onAbrir={onAbrirHonorarios}
            fechaFallback={
              pagadoMes && rdc <= 0 ? "Este mes cubierto" : undefined
            }
          />
        ) : null}
      </div>
    </section>
  );
}

function AdeudoCard({
  etiqueta,
  icono,
  estado,
  monto,
  fecha,
  hoy,
  href,
  onAbrir,
  fechaFallback,
}: {
  etiqueta: string;
  icono: "doc" | "wallet";
  estado: Estado;
  monto: number;
  fecha?: Date | null;
  hoy: Date;
  href: string;
  onAbrir?: () => void;
  fechaFallback?: string;
}) {
  const ui = ESTADO_UI[estado];
  const vencidoFecha = fecha ? diasHastaFecha(fecha, hoy) < 0 : false;
  const fechaTxt = fechaFallback
    ? fechaFallback
    : fecha
      ? `Vence ${fmtCorta(fecha)}`
      : "Sin vencimiento";

  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[var(--portal-fs-xs)] font-medium text-[var(--portal-text-secondary)] min-w-0">
          <span className="shrink-0 text-[var(--portal-text-secondary)]" aria-hidden>
            {icono === "doc" ? <IconDoc /> : <IconWallet />}
          </span>
          <span className="truncate">{etiqueta}</span>
        </p>
        <PortalStatusText label={ui.label} color={ui.color} />
      </div>
      <div className="flex items-center justify-between gap-2 mt-1.5">
        <p className="text-[22px] font-bold tabular-nums tracking-tight text-[var(--portal-ink)] dark:text-white leading-none">
          {monto > 0 ? fmtMxn(monto) : "Al día"}
        </p>
        {monto > 0 ? (
          <span className="shrink-0 text-[var(--portal-fs-sm)] font-bold text-[var(--portal-navy)]">
            Pagar
          </span>
        ) : (
          <span
            className="shrink-0 flex h-8 w-8 items-center justify-center rounded-full text-white text-[16px]"
            style={{ backgroundColor: "#1a164d" }}
          >
            ›
          </span>
        )}
      </div>
      <p
        className={`mt-1 text-[var(--portal-fs-xs)] font-medium leading-none ${
          vencidoFecha && monto > 0
            ? "text-[var(--portal-danger)]"
            : "text-[var(--portal-text-secondary)]"
        }`}
      >
        {fechaTxt}
      </p>
    </>
  );

  if (onAbrir) {
    return (
      <PortalCard
        as="article"
        className="max-h-24 flex flex-col justify-between cursor-pointer active:scale-[0.99] transition-transform"
        onClick={onAbrir}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") onAbrir();
        }}
      >
        {body}
      </PortalCard>
    );
  }

  return (
    <Link href={href} className="block">
      <PortalCard
        as="article"
        className="max-h-24 flex flex-col justify-between active:scale-[0.99] transition-transform"
      >
        {body}
      </PortalCard>
    </Link>
  );
}

function IconDoc() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function IconWallet() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <path d="M2 10h20" />
    </svg>
  );
}
