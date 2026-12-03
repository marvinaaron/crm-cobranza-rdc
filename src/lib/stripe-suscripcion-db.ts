import {
  type Cliente,
  calcularEstado,
  estaPagado,
  getCompromisoMes,
  getPeriodoHoy,
  periodoAnioStr,
  type Periodo,
} from "@/lib/clientes";
import { nuevoIdNotificacion, type Notificacion } from "@/lib/notificaciones";
import { enviarCorreo } from "@/lib/mailer";
import {
  actualizarClienteEnDb,
  fusionarDatosClientePortal,
  leerCrmEstadoCompleto,
} from "@/lib/supabase/crm-estado-db";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import Stripe from "stripe";
import type { EstadoSuscripcionHonorarios } from "@/lib/stripe-suscripcion";

/** La misma llave que el cobro de una sola vez. No la renombra. */
export function stripeReal(): Stripe | null {
  const key = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  if (!key) return null;
  return new Stripe(key);
}

/** Solo para avisos firmados en modo prueba. */
export function stripeEnPrueba(): Stripe | null {
  const dedicada = (process.env.STRIPE_SECRET_KEY_TEST ?? "").trim();
  const general = (process.env.STRIPE_SECRET_KEY ?? "").trim();
  const key = dedicada.startsWith("sk_test_")
    ? dedicada
    : general.startsWith("sk_test_")
      ? general
      : "";
  if (!key) return null;
  return new Stripe(key);
}

/** El id guardado de una prueba no existe en la cuenta real. Un fallo de red sí se propaga. */
export async function idClienteEnCuenta(
  stripe: Stripe,
  customerId: string | null | undefined
): Promise<string | null> {
  if (!customerId) return null;
  try {
    const customer = await stripe.customers.retrieve(customerId);
    if ("deleted" in customer && customer.deleted) return null;
    return customer.id;
  } catch (err) {
    const fallo = err as { code?: string; statusCode?: number };
    if (fallo?.code === "resource_missing" || fallo?.statusCode === 404) return null;
    throw err;
  }
}

const CORREO_ADMIN = "cp.aaronr@rdcontadores.com";
const TABLA = "portal_suscripciones_honorarios";

export type FilaSuscripcion = {
  cliente_id: number;
  stripe_customer_id: string;
  stripe_subscription_id: string | null;
  estado: EstadoSuscripcionHonorarios;
  proximo_cobro: string | null;
  cobro_fallido: boolean;
};

export async function leerSuscripcionCliente(
  clienteId: number
): Promise<FilaSuscripcion | null> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from(TABLA)
    .select(
      "cliente_id, stripe_customer_id, stripe_subscription_id, estado, proximo_cobro, cobro_fallido"
    )
    .eq("cliente_id", clienteId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as FilaSuscripcion | null) ?? null;
}

export async function guardarSuscripcion(fila: FilaSuscripcion): Promise<void> {
  const admin = getSupabaseAdmin();
  const { error } = await admin.from(TABLA).upsert(
    {
      ...fila,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "cliente_id" }
  );
  if (error) throw new Error(error.message);
}

export async function idsConPagoAutomaticoActivo(): Promise<number[]> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from(TABLA)
    .select("cliente_id")
    .eq("estado", "activo");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => Number(r.cliente_id));
}

export async function leerClienteCrm(clienteId: number): Promise<Cliente | null> {
  const estado = await leerCrmEstadoCompleto();
  return estado.clientes.find((c) => c.id === clienteId) ?? null;
}

/** Marca el mes del cobro automático. Si ya estaba pagado, no agrega otro abono. */
export async function marcarMesPagadoPorStripe(params: {
  clienteId: number;
  periodo: Periodo;
  invoiceId: string;
  fechaPago: string;
}): Promise<Cliente | null> {
  const cliente = await leerClienteCrm(params.clienteId);
  if (!cliente) return null;
  const ya = cliente.pagosRealizados.some((p) => p.nota?.includes(params.invoiceId));
  if (ya || estaPagado(cliente, params.periodo)) return cliente;
  const monto = getCompromisoMes(cliente, params.periodo);
  if (monto <= 0) return cliente;
  const pagosRealizados = [
    ...cliente.pagosRealizados,
    {
      mes: params.periodo.mes,
      anio: periodoAnioStr(params.periodo),
      monto,
      tipo: "honorarios" as const,
      nota: `Pago automático Stripe ${params.invoiceId}`,
      fechaPago: params.fechaPago,
      metodoPago: "stripe" as const,
    },
  ];
  const actualizado: Cliente = {
    ...cliente,
    pagosRealizados,
    estado: calcularEstado({ ...cliente, pagosRealizados }, getPeriodoHoy()),
  };
  await actualizarClienteEnDb(actualizado);
  return actualizado;
}

export async function avisarSuscripcion(params: {
  cliente: Cliente;
  periodo: Periodo;
  tituloAdmin: string;
  detalleAdmin: string;
  tituloCliente?: string;
  detalleCliente?: string;
  asunto: string;
  texto: string;
}): Promise<void> {
  const estado = await leerCrmEstadoCompleto();
  const propias = estado.notificaciones.filter(
    (n) => n.clienteId === params.cliente.id && n.destinatario === "cliente"
  );
  const ahora = new Date().toISOString();
  const nuevas: Notificacion[] = [
    {
      id: nuevoIdNotificacion(),
      tipo: "cobranza_pago_validado",
      destinatario: "admin",
      clienteId: params.cliente.id,
      periodo: params.periodo,
      titulo: params.tituloAdmin,
      detalle: params.detalleAdmin,
      href: `/clientes#cliente=${params.cliente.id}`,
      createdAt: ahora,
    },
  ];
  if (params.tituloCliente) {
    nuevas.push({
      id: nuevoIdNotificacion(),
      tipo: "cobranza_pago_validado",
      destinatario: "cliente",
      clienteId: params.cliente.id,
      periodo: params.periodo,
      titulo: params.tituloCliente,
      detalle: params.detalleCliente,
      href: "/portal/honorarios",
      createdAt: ahora,
    });
  }
  await fusionarDatosClientePortal({
    clienteId: params.cliente.id,
    notificaciones: [...propias, ...nuevas],
  });
  const html = params.texto
    .split("\n")
    .map((linea) => `<p>${linea.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`)
    .join("");
  await enviarCorreo({
    to: CORREO_ADMIN,
    subject: params.asunto,
    html,
    text: params.texto,
  });
}
