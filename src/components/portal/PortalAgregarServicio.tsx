"use client";

import { useState, type ComponentType } from "react";
import {
  Calendar,
  FileText,
  ListChecks,
  Percent,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import { type Cliente } from "@/lib/clientes";
import { normalizarConfigCumplimiento } from "@/lib/config-cumplimiento-cliente";
import { useClientes } from "@/context/ClientesContext";
import { isoHoy } from "@/lib/pendientes";
import { ModalPagoSheet } from "@/components/portal/metodo-pago-ui";

/** Lo sigue usando el menú de solicitudes. */
export const SERVICIOS_COTIZABLES = [
  "Nómina",
  "Alta en el IMSS",
  "ISN",
  "Infonavit",
  "Facturación",
  "Otro",
] as const;

export type ServicioCotizable = (typeof SERVICIOS_COTIZABLES)[number];

type Opcion = {
  id: string;
  titulo: string;
  descripcion: string;
  Icono: ComponentType<{ size?: number; strokeWidth?: number; "aria-hidden"?: boolean }>;
  color: string;
  fondo: string;
};

const PERSONAL: Opcion[] = [
  {
    id: "nominas",
    titulo: "Nómina y timbrado",
    descripcion: "Lista de raya (semanal, quincenal o mensual), cálculo y CFDI de nómina",
    Icono: Wallet,
    color: "#2563eb",
    fondo: "var(--portal-icon-circle, #e8f0fe)",
  },
  {
    id: "imss",
    titulo: "Movimientos IMSS e Infonavit",
    descripcion: "Altas y bajas en IDSE, modificaciones de salario y créditos Infonavit",
    Icono: Users,
    color: "#2f9e6b",
    fondo: "var(--portal-icon-circle, #e9f7ef)",
  },
  {
    id: "sua",
    titulo: "Manejo y administración de SUA",
    descripcion: "Conciliación SUA vs IDSE, movimientos manuales, EMA/EBA y SIPARE al corriente",
    Icono: ListChecks,
    color: "#2f9e6b",
    fondo: "var(--portal-icon-circle, #e9f7ef)",
  },
];

const IMPUESTOS: Opcion[] = [
  {
    id: "isn",
    titulo: "ISN",
    descripcion: "Cálculo y entero del impuesto sobre nómina de tu estado",
    Icono: Percent,
    color: "#d6336c",
    fondo: "var(--portal-icon-circle, #fdecf2)",
  },
  {
    id: "facturacion",
    titulo: "Facturación electrónica",
    descripcion: "Emisión, timbrado y control de CFDI; soporte para que factures sin errores",
    Icono: FileText,
    color: "#d6336c",
    fondo: "var(--portal-icon-circle, #fdecf2)",
  },
  {
    id: "anual",
    titulo: "Declaración anual",
    descripcion: "Anual de PF o PM: integración de ingresos, deducciones y saldos a favor",
    Icono: Calendar,
    color: "#7c3aed",
    fondo: "var(--portal-icon-circle, #f1ecfe)",
  },
  {
    id: "otro",
    titulo: "Otro",
    descripcion: "Si no está en la lista, cuéntanos qué necesitas",
    Icono: Plus,
    color: "#6b6b85",
    fondo: "var(--portal-icon-circle, #f0f0f5)",
  },
];

const GRUPOS = [
  { titulo: "Personal", opciones: PERSONAL },
  { titulo: "Impuestos y facturas", opciones: IMPUESTOS },
] as const;

const POR_ID = new Map([...PERSONAL, ...IMPUESTOS].map((o) => [o.id, o]));

/** Servicios del plan según lo que el cliente tiene activo. */
export function serviciosContratados(cliente: Cliente): string[] {
  const cfg = normalizarConfigCumplimiento(cliente.configCumplimiento);
  const lineas: string[] = [];
  if (cfg.federales) {
    lineas.push(
      "Contabilidad electrónica",
      "Declaración mensual de impuestos federales",
      "Acceso al Portal del cliente",
      "Asesorías incluidas sin costo adicional"
    );
  }
  if (cfg.imss) lineas.push("Cálculo y pago de cuotas IMSS");
  if (cfg.estatales) lineas.push("Impuesto sobre nómina");
  return lineas;
}

export default function PortalAgregarServicio({
  cliente,
  abierto,
  onCerrar,
}: {
  cliente: Cliente;
  abierto: boolean;
  onCerrar: () => void;
}) {
  const { crearEncargo, crearPendiente } = useClientes();
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [nota, setNota] = useState("");
  const [enviado, setEnviado] = useState(false);
  const toggle = (id: string) => {
    setElegidos((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const cerrar = () => {
    onCerrar();
    setEnviado(false);
    setNota("");
    setElegidos([]);
  };

  const solicitar = () => {
    if (elegidos.length === 0) return;
    const nombres = elegidos
      .map((id) => POR_ID.get(id)?.titulo)
      .filter((n): n is string => Boolean(n));
    const titulo = `Cotización · ${nombres.join(" · ")}`;
    const detalle = nota.trim();
    const hoy = isoHoy();
    try {
      const encargo = crearEncargo({
        clienteId: cliente.id,
        titulo,
        tipo: "documento",
        nota: [
          `cotizacion-servicio|${elegidos.join(",")}`,
          `RFC: ${cliente.rfc}`,
          ...nombres.map((n) => `Servicio: ${n}`),
          detalle ? `Nota: ${detalle}` : "Nota: —",
          "Sin cobro.",
        ].join("\n"),
        creadoPor: "cliente",
      });
      crearPendiente({
        titulo,
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: encargo.id,
      });
    } catch {
      return;
    }
    setEnviado(true);
    void fetch("/api/portal/cotizacion-servicio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cliente: cliente.razonSocial,
        rfc: cliente.rfc,
        servicio: nombres.join(", "),
        nota: detalle,
      }),
    });
  };

  const n = elegidos.length;

  return (
    <>
      {abierto ? (
        <ModalPagoSheet titulo="Agregar servicio" onClose={cerrar} sinPie completa>
          {enviado ? (
            <p className="text-[16px] font-semibold text-[#1a164d]">
              Listo, tu contador te enviará la cotización
            </p>
          ) : (
            <div className="flex min-h-full flex-col">
              <div className="space-y-4 pb-40">
                {GRUPOS.map((grupo) => (
                  <section key={grupo.titulo}>
                    <h3 className="text-[13px] font-bold text-[#1a164d]">{grupo.titulo}</h3>
                    <div className="mt-2 space-y-2">
                      {grupo.opciones.map((op) => {
                        const on = elegidos.includes(op.id);
                        return (
                          <article
                            key={op.id}
                            className="flex items-center gap-3 rounded-2xl border border-[#eef0f4] bg-white p-3.5"
                          >
                            <span
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
                              style={{ backgroundColor: op.fondo, color: op.color }}
                            >
                              <op.Icono size={22} strokeWidth={2} aria-hidden />
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="text-[16px] font-bold leading-tight text-[#1a164d]">
                                {op.titulo}
                              </p>
                              <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-[#8a8aa0]">
                                {op.descripcion}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => toggle(op.id)}
                              className={
                                on
                                  ? "shrink-0 text-[13px] font-semibold text-[#2f9e6b]"
                                  : "h-8 shrink-0 rounded-[10px] bg-[#1a164d] px-2.5 text-[13px] font-semibold text-white"
                              }
                            >
                              {on ? "✓ Agregado" : "+ Agregar"}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>

              <div className="sticky bottom-0 -mx-5 mt-4 bg-[#f5f5f9] px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
                <textarea
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                  placeholder="Cuéntanos qué necesitas"
                  rows={2}
                  className="w-full resize-none rounded-2xl border border-[#eef0f4] bg-white px-3 py-2 text-[14px] text-[#1a164d] outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-3 rounded-[14px] bg-[#1a164d] px-3 py-2.5">
                  <p className="text-[13px] font-semibold text-white">
                    {n === 1 ? "1 servicio seleccionado" : `${n} servicios seleccionados`}
                  </p>
                  <button
                    type="button"
                    onClick={solicitar}
                    disabled={n === 0}
                    className="h-9 shrink-0 rounded-[10px] bg-white px-3 text-[13px] font-semibold text-[#1a164d] disabled:opacity-45"
                  >
                    Solicitar cotización
                  </button>
                </div>
              </div>
            </div>
          )}
        </ModalPagoSheet>
      ) : null}
    </>
  );
}
