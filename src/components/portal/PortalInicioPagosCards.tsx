"use client";

import Link from "next/link";
import { fmtMxn } from "@/components/portal/portal-ui";
import { MESES_NOM, type Periodo } from "@/lib/clientes";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { diasHastaFecha } from "@/components/portal/PortalPlazosAnillos";
import PortalCard from "@/components/portal/ui/PortalCard";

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

/** Dos tarjetas independientes. Los montos de SAT y honorarios no se suman. */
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
    pagadoMes && rdc <= 0 ? ("al_dia" as const) : estadoDe(rdc, fechaHonorarios, ahora);

  return (
    <section className="h-full md:h-auto">
      <div className={`grid h-full gap-2 min-[431px]:gap-3 md:h-auto md:auto-rows-auto md:gap-[18px] ${mostrarHonorarios ? "grid-cols-2 md:grid-cols-1" : "grid-cols-1"}`}>
        <AdeudoCard
          etiqueta="Hacienda"
          etiquetaCorta="Impuestos"
          icono="doc"
          estado={estSat}
          monto={sat}
          fecha={fechaSat}
          href={hrefDeclaraciones(periodoFiscal, "documentos-periodo")}
          onAbrir={onAbrirSat}
        />
        {mostrarHonorarios ? (
          <AdeudoCard
            etiqueta="Despacho"
            etiquetaCorta="Honorarios"
            icono="maletin"
            estado={estRdc}
            monto={rdc}
            fecha={fechaHonorarios}
            href="/portal/honorarios#pago"
            onAbrir={onAbrirHonorarios}
          />
        ) : null}
      </div>
    </section>
  );
}

function AdeudoCard({
  etiqueta,
  etiquetaCorta,
  icono,
  estado,
  monto,
  fecha,
  href,
  onAbrir,
}: {
  etiqueta: string;
  etiquetaCorta: string;
  icono: "doc" | "maletin";
  estado: Estado;
  monto: number;
  fecha?: Date | null;
  href: string;
  onAbrir?: () => void;
}) {
  const cuando = fecha ? fmtCorta(fecha) : "";
  const linea =
    estado === "vencido"
      ? cuando
        ? `Venció ${cuando}`
        : "Venció"
      : estado === "por_pagar"
        ? cuando
          ? `Vence ${cuando}`
          : "Vence"
        : null;
  const colorLinea =
    estado === "vencido"
      ? "var(--portal-danger, #c0392b)"
      : "var(--portal-warn-ink, #F28C28)";
  const tonoIcono =
    icono === "doc"
      ? { fondo: "var(--portal-icon-circle, #f0f0f7)", tinta: "var(--portal-icon-ink, #1a164d)" }
      : { fondo: "var(--portal-icon-circle, #E0F7FA)", tinta: "#0891B2" };

  const body = (
    <>
      <div className="flex items-center gap-1.5">
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: tonoIcono.fondo, color: tonoIcono.tinta }}
          aria-hidden
        >
          {icono === "doc" ? <IconDoc /> : <IconMaletin />}
        </span>
        <p className="min-w-0 flex-1 whitespace-nowrap text-[15px] font-semibold leading-none text-[#1a164d]">
          {etiqueta}
        </p>
        {monto > 0 ? (
          <p
            className="shrink-0 font-bold tabular-nums leading-none tracking-tight text-[#1a164d] dark:text-white"
            style={{ fontSize: "clamp(18px, 5.5vw, 26px)" }}
          >
            {fmtMxn(monto)}
          </p>
        ) : null}
      </div>
      <div className="mt-[10px] flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {linea ? (
            <>
              <i
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: colorLinea }}
                aria-hidden
              />
              <p
                className="whitespace-nowrap text-[clamp(11px,3.2vw,13px)] font-semibold leading-none"
                style={{ color: colorLinea }}
              >
                {linea}
              </p>
            </>
          ) : (
            <p className="whitespace-nowrap text-[clamp(11px,3.2vw,13px)] font-semibold leading-none text-[#2f9e6b]">
              Al día
            </p>
          )}
        </div>
        {monto > 0 ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#1a164d] px-3 py-1.5 text-[13px] font-semibold text-white">
            Pagar
          </span>
        ) : null}
      </div>
    </>
  );

  const clase = "h-full md:h-auto !rounded-[18px] !px-[14px] !py-3 active:scale-[0.99] transition-transform";

  if (onAbrir) {
    return (
      <PortalCard
        as="article"
        className={`${clase} cursor-pointer`}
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
    <Link href={href} className="block h-full md:h-auto">
      <PortalCard as="article" className={clase}>
        {body}
      </PortalCard>
    </Link>
  );
}

function IconDoc() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function IconMaletin() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
      <path d="M2 12h20" />
    </svg>
  );
}
