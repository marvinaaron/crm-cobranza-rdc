"use client";

import { useMemo, useState } from "react";
import { type Cliente, type Periodo, periodoLabel } from "@/lib/clientes";
import {
  type RegistroCumplimiento,
  cierreContableCapturado,
  formatMontoImpuesto,
  getSubtotalCategoria,
  getFechaLimiteCategoria,
  limiteVencido,
  pagoValidadoCategoria,
} from "@/lib/cumplimiento";
import { useClientes } from "@/context/ClientesContext";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { mensajeWhatsAppPortal, waLinkPortal } from "@/lib/portal/whatsapp";

type Props = {
  cliente: Cliente;
  periodo: Periodo;
  registro: RegistroCumplimiento;
  /** Ya se registró que el cliente vio el resumen (paso completado). */
  visto?: boolean;
  /** Solo el enlace de duda, sin repetir las cifras. */
  soloDuda?: boolean;
};

export default function PrevioValidacionCategorias({
  cliente,
  periodo,
  registro,
  visto = false,
  soloDuda = false,
}: Props) {
  const { marcarDudaPrevioCliente, agregarNotificacion, confirmarPreviewCliente } =
    useClientes();
  const { cliente: sesion } = usePortalAuth();
  const { perfil } = usePortalPerfil();
  const { contador } = usePortalContadorAsignado();
  const [avisoDuda, setAvisoDuda] = useState(false);
  const [marcandoVisto, setMarcandoVisto] = useState(false);

  const pausadoPorDuda = !!registro.clienteDudaPrevioEn;
  const labelPeriodo = periodoLabel(periodo);
  const cierreOk = cierreContableCapturado(registro);
  const ingresos = cierreOk ? registro.cierreContable?.ingresos ?? 0 : null;
  const gastos = cierreOk ? registro.cierreContable?.gastos ?? 0 : null;
  const utilidad =
    ingresos != null && gastos != null
      ? Math.round((ingresos - gastos) * 100) / 100
      : null;
  const { isr, iva } = desgloseSat(registro);
  const totalSat = getSubtotalCategoria(registro, "federales");
  const pagadoSat = pagoValidadoCategoria(registro, "federales");
  const limiteSat = getFechaLimiteCategoria(registro, "federales");
  const vencidoSat = !pagadoSat && !!limiteSat && limiteVencido(limiteSat);
  const tonoTotal = pagadoSat ? "pagado" : vencidoSat ? "vencido" : "porVencer";

  const nombreCliente =
    perfil?.perfil.nombre?.trim() ||
    sesion?.razonSocial?.split(/[ ,]/)[0] ||
    cliente.razonSocial.split(/[ ,]/)[0] ||
    undefined;

  const urlDudaWhatsApp = useMemo(() => {
    const msg = mensajeWhatsAppPortal("duda_impuestos", {
      nombre: nombreCliente,
      periodo: labelPeriodo,
    });
    return waLinkPortal(contador?.telefono, msg);
  }, [nombreCliente, labelPeriodo, contador?.telefono]);

  const avisarDuda = () => {
    marcarDudaPrevioCliente(cliente.id, periodo);
    if (!avisoDuda) {
      agregarNotificacion({
        tipo: "cliente_duda_previo",
        destinatario: "admin",
        clienteId: cliente.id,
        periodo,
        titulo: `❓ ${cliente.razonSocial} tiene duda del importe · ${labelPeriodo}`,
        detalle:
          "Declaración en pausa. El cliente te escribe por WhatsApp. Márcalo para continuar si quieres saltar la espera.",
        href: "/cumplimiento",
      });
      setAvisoDuda(true);
    }
  };

  const marcarVisto = () => {
    if (visto || marcandoVisto) return;
    setMarcandoVisto(true);
    confirmarPreviewCliente(cliente.id, periodo);
    setMarcandoVisto(false);
  };

  const duda = (
    <a
      href={urlDudaWhatsApp}
      target="_blank"
      rel="noopener noreferrer"
      onClick={avisarDuda}
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1a164d]"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      {pausadoPorDuda || avisoDuda
        ? "Duda enviada · WhatsApp"
        : "¿Duda del importe? Escríbenos"}
    </a>
  );

  if (soloDuda) {
    return duda;
  }

  const tono = TONO_TOTAL[tonoTotal];

  return (
    <div className="space-y-3">
      <p className="text-[13px] text-[#8a8aa0]">
        Así se calculó tu impuesto de {labelPeriodo}
      </p>
      <ul>
        <FilaResumen
          label="Ingresos"
          valor={ingresos == null ? "—" : formatMontoImpuesto(ingresos)}
        />
        <FilaResumen
          label="− Gastos"
          valor={gastos == null ? "—" : formatMontoImpuesto(gastos)}
        />
        <li className="my-2 border-t border-[#eef0f4]" />
        <FilaResumen
          label="= Utilidad"
          valor={utilidad == null ? "—" : formatMontoImpuesto(utilidad)}
          fuerte
        />
        <FilaResumen label="Impuesto (ISR)" valor={formatMontoImpuesto(isr)} />
        {iva > 0 ? (
          <FilaResumen label="IVA" valor={formatMontoImpuesto(iva)} />
        ) : null}
      </ul>
      <div
        className="flex items-center justify-between gap-3 rounded-[12px] px-3 py-3"
        style={{ backgroundColor: tono.fondo, color: tono.tinta }}
      >
        <p className="text-[14px] font-semibold">
          {pagadoSat ? "Pagado al SAT" : "Total a pagar al SAT"}
        </p>
        <p className="text-[18px] font-extrabold tabular-nums">
          {formatMontoImpuesto(totalSat)}
        </p>
      </div>
      {duda}
      {!visto ? (
        <button
          type="button"
          disabled={marcandoVisto}
          onClick={marcarVisto}
          className="text-[13px] font-semibold text-[#1a164d] disabled:opacity-50"
        >
          Marcar como visto
        </button>
      ) : null}
    </div>
  );
}

const TONO_TOTAL = {
  vencido: { fondo: "var(--portal-danger-soft, #fff1f0)", tinta: "var(--portal-danger, #c0392b)" },
  porVencer: { fondo: "var(--portal-warn-soft, #FFF4E8)", tinta: "var(--portal-warn-ink, #F28C28)" },
  pagado: { fondo: "var(--portal-ok-pill, #e9f7ef)", tinta: "var(--portal-ok, #2f9e6b)" },
} as const;

function desgloseSat(registro: RegistroCumplimiento) {
  let isr = 0;
  let iva = 0;
  let otros = 0;
  for (const linea of registro.federales.lineasCaptura) {
    if (linea.conceptos && linea.conceptos.length > 0) {
      for (const c of linea.conceptos) {
        const etiqueta = (c.etiqueta || "").toLowerCase();
        const monto = c.monto || 0;
        if (etiqueta.includes("iva")) iva += monto;
        else if (etiqueta.includes("isr")) isr += monto;
        else otros += monto;
      }
    }
  }
  if (isr === 0 && iva === 0) {
    isr = getSubtotalCategoria(registro, "federales");
  } else if (otros > 0) {
    isr += otros;
  }
  return {
    isr: Math.round(isr * 100) / 100,
    iva: Math.round(iva * 100) / 100,
  };
}

function FilaResumen({
  label,
  valor,
  fuerte = false,
}: {
  label: string;
  valor: string;
  fuerte?: boolean;
}) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1">
      <span className={`text-[14px] ${fuerte ? "font-bold text-[#1a164d]" : "text-[#8a8aa0]"}`}>
        {label}
      </span>
      <span className={`text-[14px] tabular-nums text-[#1a164d] ${fuerte ? "font-bold" : "font-semibold"}`}>
        {valor}
      </span>
    </li>
  );
}
