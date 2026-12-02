"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PortalBottomSheet from "@/components/portal/PortalBottomSheet";
import { fmtMxn, PORTAL_URGENCIA } from "@/components/portal/portal-ui";
import {
  firmaAvisoInicio,
  type AccionPortal,
} from "@/lib/portal/siguiente-paso";
import type { ImpuestosListosPorPagar } from "@/lib/portal/pendientes-impuestos-inicio";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import { MESES_NOM, periodoLabel } from "@/lib/clientes";
import { waLinkPortal } from "@/lib/portal/whatsapp";
import { parseFechaLimite } from "@/lib/cumplimiento-fechas";
import { diasHastaFecha } from "@/components/portal/PortalPlazosAnillos";
import PortalStepper from "@/components/portal/ui/PortalStepper";

type Paso = {
  n: number;
  titulo: string;
  href: string;
  cta?: string;
  labelCorta: string;
};

type TipoPend = "sat" | "honorarios" | "otro";

export type TarjetaPendiente = {
  id: string;
  tipo: TipoPend;
  titulo: string;
  monto?: number;
  vence?: Date | null;
  urgente: boolean;
  pasos: Paso[];
  pasoActual: number;
  waMensaje: string;
  explicacion: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  acciones: AccionPortal[];
  impuestosListos?: ImpuestosListosPorPagar | null;
  telefonoContador?: string;
  montoSat: number;
  montoHonorarios: number;
  hoy?: Date;
  fechaHonorarios?: Date | null;
  detalleIdInicial?: string | null;
};

type GrupoId = "vencidos" | "porVencer";

function fmtCorta(d: Date) {
  return `${d.getDate()} ${MESES_NOM[d.getMonth()].slice(0, 3).toLowerCase()}`;
}

function tituloDetalleTipo(tipo: TipoPend): string {
  if (tipo === "honorarios") return "Pago de honorarios";
  if (tipo === "sat") return "Pago de impuestos";
  return "Pendiente";
}

function tipoDe(clave: string): TipoPend {
  if (clave === "honorarios") return "honorarios";
  if (
    clave.includes("impuesto") ||
    clave === "declaraciones" ||
    clave === "meses_anteriores" ||
    clave === "preliminar"
  ) {
    return "sat";
  }
  return "otro";
}

function pasosDe(accion: AccionPortal): { pasos: Paso[]; actual: number } {
  if (accion.clave === "honorarios") {
    return {
      actual: 0,
      pasos: [
        {
          n: 1,
          titulo: "Pagar honorarios",
          labelCorta: "Pago",
          href: "/portal/honorarios#pago",
          cta:
            accion.monto != null
              ? `Pagar ${fmtMxn(accion.monto)}`
              : "Pagar honorarios",
        },
        {
          n: 2,
          titulo: "Subir comprobante",
          labelCorta: "Comprobante",
          href: accion.hrefSecundario ?? "/portal/honorarios#comprobante",
          cta: "Subir comprobante",
        },
      ],
    };
  }
  if (accion.clave === "preliminar") {
    return {
      actual: 0,
      pasos: [
        {
          n: 1,
          titulo: "Ver resumen",
          labelCorta: "Resumen",
          href: accion.href,
          cta: "Ver resumen",
        },
      ],
    };
  }
  return {
    actual: 0,
    pasos: [
      {
        n: 1,
        titulo: "Ver declaración",
        labelCorta: "Declaración",
        href: accion.href,
        cta: "Ver declaración",
      },
      {
        n: 2,
        titulo: "Pagar impuestos",
        labelCorta: "Pago",
        href: accion.href.includes("#")
          ? accion.href
          : `${accion.href.replace(/#.*$/, "")}#documentos-periodo`,
        cta: "Ver línea de captura",
      },
      {
        n: 3,
        titulo: "Subir comprobante",
        labelCorta: "Comprobante",
        href: accion.hrefSecundario ?? "/portal/cumplimiento#comprobante",
        cta: "Subir comprobante",
      },
    ],
  };
}

function parseVence(v: AccionPortal["vence"]): Date | null {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  return (
    parseFechaLimite(String(v)) ??
    (() => {
      const d = new Date(v);
      return Number.isNaN(d.getTime()) ? null : d;
    })()
  );
}

export function construirTarjetasPendientes(
  acciones: AccionPortal[],
  impuestosListos?: ImpuestosListosPorPagar | null,
  fechas?: { honorarios?: Date | null }
): TarjetaPendiente[] {
  const out: TarjetaPendiente[] = acciones.map((a) => {
    const { pasos, actual } = pasosDe(a);
    const tipo = tipoDe(a.clave);
    const vencePropia = parseVence(a.vence);
    const vence =
      tipo === "honorarios"
        ? vencePropia ?? fechas?.honorarios ?? null
        : vencePropia;
    return {
      id: firmaAvisoInicio(a),
      tipo,
      titulo: a.titulo,
      monto: a.monto,
      vence,
      urgente: a.urgente,
      pasos,
      pasoActual: actual,
      waMensaje: `Hola, necesito ayuda con este pendiente del portal: ${a.titulo}${
        a.monto != null ? ` (${fmtMxn(a.monto)})` : ""
      }.`,
      explicacion:
        a.detalle?.split(".")[0]?.trim() ||
        "Resuélvelo a tiempo para evitar recargos.",
    };
  });

  const yaCubiertoPagoSat = acciones.some(
    (a) =>
      (a.clave.includes("impuesto") ||
        a.clave === "declaraciones" ||
        a.clave === "meses_anteriores") &&
      (a.monto ?? 0) > 0
  );
  if (impuestosListos && impuestosListos.monto > 0 && !yaCubiertoPagoSat) {
    const mes = periodoLabel(impuestosListos.periodo);
    const href = hrefDeclaraciones(
      impuestosListos.periodo,
      "documentos-periodo"
    );
    const vence = impuestosListos.fechaLimite
      ? parseFechaLimite(impuestosListos.fechaLimite)
      : null;
    const dias =
      vence != null
        ? Math.round(
            (new Date(
              vence.getFullYear(),
              vence.getMonth(),
              vence.getDate()
            ).getTime() -
              new Date(
                new Date().getFullYear(),
                new Date().getMonth(),
                new Date().getDate()
              ).getTime()) /
              86_400_000
          )
        : null;
    out.unshift({
      id: `impuestos-listos-${impuestosListos.periodo.anio}-${impuestosListos.periodo.mes}`,
      tipo: "sat",
      titulo: `Impuestos de ${mes}`,
      monto: impuestosListos.monto,
      vence,
      urgente: dias != null ? dias < 0 : false,
      pasoActual: 1,
      pasos: [
        {
          n: 1,
          titulo: "Ver declaración",
          labelCorta: "Declaración",
          href: hrefDeclaraciones(impuestosListos.periodo),
          cta: "Ver declaración",
        },
        {
          n: 2,
          titulo: "Pagar impuestos",
          labelCorta: "Pago",
          href,
          cta: "Ver línea de captura",
        },
        {
          n: 3,
          titulo: "Subir comprobante",
          labelCorta: "Comprobante",
          href: "/portal/cumplimiento#comprobante",
          cta: "Subir comprobante",
        },
      ],
      waMensaje: `Hola, necesito ayuda para pagar los impuestos de ${mes}${
        impuestosListos.monto > 0 ? ` por ${fmtMxn(impuestosListos.monto)}` : ""
      }.`,
      explicacion:
        "Ya tienes declaración y línea; falta pagar y subir el comprobante.",
    });
  }
  return out;
}

function scoreUrgencia(t: TarjetaPendiente, hoy: Date): number {
  if (t.urgente) return -10_000;
  if (!t.vence) return 5_000;
  return diasHastaFecha(t.vence, hoy);
}

export function ordenarPorUrgencia(
  tarjetas: TarjetaPendiente[],
  hoy: Date
): TarjetaPendiente[] {
  return [...tarjetas].sort(
    (a, b) => scoreUrgencia(a, hoy) - scoreUrgencia(b, hoy)
  );
}

function grupoDe(t: TarjetaPendiente, hoy: Date): GrupoId {
  const dias = t.vence ? diasHastaFecha(t.vence, hoy) : null;
  if (t.urgente || (dias != null && dias < 0)) return "vencidos";
  return "porVencer";
}

function IconTipo({ tipo }: { tipo: TipoPend }) {
  if (tipo === "honorarios") {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden
      >
        <rect width="20" height="14" x="2" y="5" rx="2" />
        <path d="M2 10h20" />
      </svg>
    );
  }
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden
    >
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}

function FilaCard({
  t,
  hoy,
  onOpen,
  onClose,
}: {
  t: TarjetaPendiente;
  hoy: Date;
  onOpen: () => void;
  onClose: () => void;
}) {
  const dias = t.vence ? diasHastaFecha(t.vence, hoy) : null;
  const vencido = t.urgente || (dias != null && dias < 0);
  const proximo = !vencido && dias != null && dias < 7;
  const ink = vencido
    ? PORTAL_URGENCIA.danger
    : proximo
      ? PORTAL_URGENCIA.warnInk
      : "#6b6b80";
  const soft = vencido
    ? PORTAL_URGENCIA.dangerSoft
    : proximo
      ? PORTAL_URGENCIA.warnSoft
      : "#f0f0f7";
  const estado =
    dias != null && dias < 0 && t.vence
      ? `Venció el ${fmtCorta(t.vence)} · hace ${Math.abs(dias)} día${
          Math.abs(dias) === 1 ? "" : "s"
        }`
      : dias != null && t.vence
        ? `Vence el ${fmtCorta(t.vence)}${
            dias === 0 ? " · hoy" : ` · en ${dias} día${dias === 1 ? "" : "s"}`
          }`
        : t.urgente
          ? "Vencido"
          : "Pendiente";
  const paso = t.pasos[t.pasoActual] ?? t.pasos[0];
  const siguiente = paso?.titulo
    ? `Falta: ${paso.titulo.toLowerCase()}`
    : t.explicacion;
  const puedePagar = t.monto != null && t.monto > 0 && paso?.href;

  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white p-3.5 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-start gap-3 text-left"
      >
        <span
          className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: soft, color: ink }}
        >
          <IconTipo tipo={t.tipo} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-[#1a164d] leading-snug">
            {t.titulo}
          </span>
          <span
            className="mt-0.5 block text-[13px] font-medium"
            style={{ color: ink }}
          >
            {estado}
          </span>
          <span className="mt-0.5 block text-[13px] font-medium text-[#6b6b80]">
            {siguiente}
          </span>
        </span>
      </button>
      <div className="shrink-0 flex flex-col items-end gap-1.5">
        <span className="text-[16px] font-bold tabular-nums text-[#1a164d]">
          {t.monto != null && t.monto > 0 ? fmtMxn(t.monto) : "Por calcular"}
        </span>
        {puedePagar ? (
          <Link
            href={paso.href}
            onClick={onClose}
            className="inline-flex h-7 items-center rounded-full bg-[#1a164d] px-3 text-[12px] font-semibold text-white"
          >
            Pagar
          </Link>
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-7 items-center rounded-full border border-[#c9c9d6] px-3 text-[12px] font-semibold text-[#1a164d]"
          >
            Ver
          </button>
        )}
      </div>
    </div>
  );
}

export default function PortalPendientesSheet({
  open,
  onClose,
  acciones,
  impuestosListos,
  telefonoContador,
  montoSat,
  montoHonorarios,
  hoy,
  fechaHonorarios,
  detalleIdInicial = null,
}: Props) {
  const ahora = hoy ?? new Date();
  const tarjetas = useMemo(() => {
    const raw = construirTarjetasPendientes(acciones, impuestosListos, {
      honorarios: fechaHonorarios,
    });
    return ordenarPorUrgencia(raw, ahora);
  }, [acciones, impuestosListos, fechaHonorarios, ahora]);

  const [detalleId, setDetalleId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setDetalleId(null);
      return;
    }
    if (detalleIdInicial) setDetalleId(detalleIdInicial);
  }, [open, detalleIdInicial]);

  const detalle = tarjetas.find((t) => t.id === detalleId) ?? null;
  const total = tarjetas.length;
  const sat = Math.max(0, montoSat);
  const hon = Math.max(0, montoHonorarios);

  const grupos = useMemo(() => {
    const g: Record<GrupoId, TarjetaPendiente[]> = {
      vencidos: [],
      porVencer: [],
    };
    for (const t of tarjetas) {
      g[grupoDe(t, ahora)].push(t);
    }
    return g;
  }, [tarjetas, ahora]);

  const nVencidos = grupos.vencidos.length;
  const nPorVencer = grupos.porVencer.length;

  if (detalle) {
    const dias = detalle.vence ? diasHastaFecha(detalle.vence, ahora) : null;
    const vencido = detalle.urgente || (dias != null && dias < 0);
    const estadoTxt =
      dias != null && dias < 0 && detalle.vence
        ? `Venció el ${fmtCorta(detalle.vence)} · hace ${Math.abs(dias)} día${
            Math.abs(dias) === 1 ? "" : "s"
          }`
        : dias != null && detalle.vence
          ? `Vence el ${fmtCorta(detalle.vence)}`
          : detalle.urgente
            ? "Vencido"
            : "Pendiente";
    const paso = detalle.pasos[detalle.pasoActual] ?? detalle.pasos[0];
    const wa = waLinkPortal(telefonoContador, detalle.waMensaje);
    const soft = vencido
      ? PORTAL_URGENCIA.dangerSoft
      : PORTAL_URGENCIA.warnSoft;
    const ink = vencido ? PORTAL_URGENCIA.danger : PORTAL_URGENCIA.warnInk;

    return (
      <PortalBottomSheet
        open={open}
        onClose={onClose}
        title={tituloDetalleTipo(detalle.tipo)}
        titleAlign="left"
        titleClassName="text-[18px] font-bold tracking-tight text-[#1a164d]"
        closeVariant="muted"
        onBack={() => setDetalleId(null)}
      >
        <div className="px-6 pb-8" data-rdc-scroll-allow>
          <div className="flex flex-col items-center text-center pt-2">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: soft, color: ink }}
            >
              <IconTipo tipo={detalle.tipo} />
            </span>
            <h3 className="mt-3 text-[18px] font-bold text-[#1a164d] leading-snug">
              {detalle.titulo}
            </h3>
            {detalle.monto != null && detalle.monto > 0 ? (
              <p className="mt-2 text-[32px] font-bold tabular-nums text-[#1a164d] leading-none">
                {fmtMxn(detalle.monto)}
              </p>
            ) : null}
            <p
              className="mt-2 text-[13px] font-medium"
              style={{
                color: vencido ? PORTAL_URGENCIA.danger : "#6b6b80",
              }}
            >
              {estadoTxt}
            </p>
          </div>

          <div className="mt-6 rounded-2xl border border-[#ebebf0] bg-white p-4">
            <PortalStepper
              actual={detalle.pasoActual}
              pasos={detalle.pasos.map((p) => ({
                id: String(p.n),
                label: p.labelCorta,
              }))}
            />
          </div>

          <p className="mt-5 text-center text-[13px] font-medium text-[#6b6b80] leading-snug">
            {detalle.explicacion}
          </p>

          {paso?.cta ? (
            <Link
              href={paso.href}
              onClick={onClose}
              className="portal-press mt-6 flex w-full items-center justify-center h-12 rounded-2xl text-[15px] font-semibold text-white"
              style={{
                backgroundColor: vencido
                  ? PORTAL_URGENCIA.danger
                  : "#1a164d",
              }}
            >
              {paso.cta}
            </Link>
          ) : null}

          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#6b6b80]"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden
            >
              <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
            </svg>
            ¿Dudas? Escríbenos por WhatsApp
          </a>
        </div>
      </PortalBottomSheet>
    );
  }

  return (
    <PortalBottomSheet
      open={open}
      onClose={onClose}
      title="Tus pendientes"
      titleAlign="left"
      titleClassName="text-[20px] font-bold tracking-tight text-[#1a164d]"
      closeVariant="muted"
    >
      <div className="px-6 pb-8 space-y-4" data-rdc-scroll-allow>
        {total > 0 ? (
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex h-7 items-center rounded-[14px] bg-[#f0f0f7] px-3 text-[13px] font-semibold text-[#1a164d]">
              {total} pendiente{total === 1 ? "" : "s"}
            </span>
            {nVencidos > 0 ? (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-[14px] bg-[#fff1f0] px-3 text-[13px] font-semibold text-[#c0392b]">
                <i
                  className="h-1.5 w-1.5 rounded-full bg-[#c0392b]"
                  aria-hidden
                />
                {nVencidos} vencido{nVencidos === 1 ? "" : "s"}
              </span>
            ) : null}
            {nPorVencer > 0 ? (
              <span
                className="inline-flex h-7 items-center gap-1.5 rounded-[14px] px-3 text-[13px] font-semibold"
                style={{
                  backgroundColor: PORTAL_URGENCIA.warnSoft,
                  color: PORTAL_URGENCIA.warn,
                }}
              >
                <i
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: PORTAL_URGENCIA.warn }}
                  aria-hidden
                />
                {nPorVencer} por vencer
              </span>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[14px] bg-[#f5f5f9] p-3">
            <p className="text-[12px] font-medium text-[#6b6b80]">
              Impuestos SAT por pagar
            </p>
            <p className="mt-1 text-[20px] font-bold tabular-nums text-[#1a164d] leading-none">
              {sat > 0 ? fmtMxn(sat) : "Al día"}
            </p>
          </div>
          <div className="rounded-[14px] bg-[#f5f5f9] p-3">
            <p className="text-[12px] font-medium text-[#6b6b80]">
              Honorarios RDC por pagar
            </p>
            <p className="mt-1 text-[20px] font-bold tabular-nums text-[#1a164d] leading-none">
              {hon > 0 ? fmtMxn(hon) : "Al día"}
            </p>
          </div>
        </div>

        {total === 0 ? (
          <div className="rounded-2xl border border-[#ebebf0] bg-[#fafafa] px-4 py-12 text-center">
            <p className="text-[16px] font-semibold text-[#1a164d]">
              Todo al día ✓
            </p>
          </div>
        ) : (
          (["vencidos", "porVencer"] as GrupoId[]).map((id) => {
            const items = grupos[id];
            if (!items.length) return null;
            const label = id === "vencidos" ? "VENCIDOS" : "POR VENCER";
            const color = id === "vencidos" ? "#c0392b" : PORTAL_URGENCIA.warn;
            return (
              <section key={id} className="space-y-2">
                <h3
                  className="text-[11px] font-bold tracking-[0.08em]"
                  style={{ color }}
                >
                  {label}
                </h3>
                <ul className="space-y-2">
                  {items.map((t) => (
                    <li key={t.id}>
                      <FilaCard
                        t={t}
                        hoy={ahora}
                        onOpen={() => setDetalleId(t.id)}
                        onClose={onClose}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </PortalBottomSheet>
  );
}
