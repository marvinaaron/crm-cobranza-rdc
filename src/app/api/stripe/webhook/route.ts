import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { getPeriodoHoy, type Periodo } from "@/lib/clientes";
import {
  fechaMexicoDeUnix,
  periodoMexicoDeUnix,
  TIPO_SUSCRIPCION_HONORARIOS,
  type EstadoSuscripcionHonorarios,
} from "@/lib/stripe-suscripcion";
import {
  avisarSuscripcion,
  guardarSuscripcion,
  leerClienteCrm,
  leerSuscripcionCliente,
  marcarMesPagadoPorStripe,
  stripeEnPrueba,
  stripeReal,
  type FilaSuscripcion,
} from "@/lib/stripe-suscripcion-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function metaEsHonorarios(meta: Stripe.Metadata | null | undefined): boolean {
  return meta?.tipo === TIPO_SUSCRIPCION_HONORARIOS;
}

function clienteDeMeta(meta: Stripe.Metadata | null | undefined): number | null {
  const id = Number(meta?.clienteId);
  return Number.isFinite(id) ? id : null;
}

function proximoDeSuscripcion(sub: Stripe.Subscription): string | null {
  const fin = sub.items?.data?.[0]?.current_period_end ?? sub.billing_cycle_anchor;
  return fin ? fechaMexicoDeUnix(fin) : null;
}

function estadoDeStripe(status: Stripe.Subscription.Status): EstadoSuscripcionHonorarios {
  if (status === "paused") return "pausado";
  if (status === "canceled" || status === "incomplete_expired" || status === "unpaid") {
    return "cancelado";
  }
  return "activo";
}

async function filaDesdeSuscripcion(
  sub: Stripe.Subscription,
  customerId: string,
  cobroFallido: boolean
): Promise<FilaSuscripcion | null> {
  const clienteId = clienteDeMeta(sub.metadata);
  if (clienteId == null || !metaEsHonorarios(sub.metadata)) return null;
  return {
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    estado: estadoDeStripe(sub.status),
    proximo_cobro: proximoDeSuscripcion(sub),
    cobro_fallido: cobroFallido,
  };
}

function firmaValida(
  stripe: Stripe,
  raw: string,
  firma: string
): { event: Stripe.Event; prueba: boolean } | null {
  const real = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim();
  const prueba = (process.env.STRIPE_WEBHOOK_SECRET_TEST ?? "").trim();
  if (real) {
    try {
      return { event: stripe.webhooks.constructEvent(raw, firma, real), prueba: false };
    } catch (err) {
      if (!prueba) {
        console.error("[stripe/webhook] firma", err);
        return null;
      }
    }
  }
  if (prueba) {
    try {
      return { event: stripe.webhooks.constructEvent(raw, firma, prueba), prueba: true };
    } catch (err) {
      console.error("[stripe/webhook] firma", err);
      return null;
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  const secretoReal = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim();
  const secretoPrueba = (process.env.STRIPE_WEBHOOK_SECRET_TEST ?? "").trim();
  const verificador = stripeReal() ?? stripeEnPrueba();
  if ((!secretoReal && !secretoPrueba) || !verificador) {
    return NextResponse.json({ error: "Webhook sin configurar." }, { status: 503 });
  }
  const firma = req.headers.get("stripe-signature");
  if (!firma) {
    return NextResponse.json({ error: "Falta la firma." }, { status: 400 });
  }

  const raw = await req.text();
  const firmado = firmaValida(verificador, raw, firma);
  if (!firmado) {
    return NextResponse.json({ error: "Firma inválida." }, { status: 400 });
  }
  const stripe = firmado.prueba ? stripeEnPrueba() : stripeReal();
  if (!stripe) {
    return NextResponse.json({ error: "Webhook sin configurar." }, { status: 503 });
  }
  const event = firmado.event;

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await alActivar(event.data.object as Stripe.Checkout.Session, stripe);
        break;
      case "invoice.paid":
        await alCobrar(event.data.object as Stripe.Invoice, stripe);
        break;
      case "invoice.payment_failed":
        await alFallar(event.data.object as Stripe.Invoice, stripe);
        break;
      case "customer.subscription.deleted":
        await alCancelar(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.updated":
        await alActualizar(event.data.object as Stripe.Subscription);
        break;
      default:
        break;
    }
  } catch (err) {
    console.error("[stripe/webhook]", event.type, err);
    return NextResponse.json({ error: "No se pudo aplicar el evento." }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

async function alActivar(session: Stripe.Checkout.Session, stripe: Stripe) {
  if (session.mode !== "subscription" || !metaEsHonorarios(session.metadata)) return;
  const clienteId = clienteDeMeta(session.metadata);
  const customerId =
    typeof session.customer === "string" ? session.customer : session.customer?.id;
  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (clienteId == null || !customerId || !subscriptionId) return;

  const previa = await leerSuscripcionCliente(clienteId).catch(() => null);
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  await guardarSuscripcion({
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    estado: "activo",
    proximo_cobro: proximoDeSuscripcion(sub),
    cobro_fallido: false,
  });
  if (previa?.stripe_subscription_id === subscriptionId && previa.estado === "activo") return;

  const cliente = await leerClienteCrm(clienteId);
  if (!cliente) return;
  const cuando = proximoDeSuscripcion(sub) ?? "la fecha de su plan";
  await avisarSuscripcion({
    cliente,
    periodo: getPeriodoHoy(),
    tituloAdmin: "Pago automático activado",
    detalleAdmin: `${cliente.razonSocial} activó el cobro mensual. Próximo cobro ${cuando}.`,
    asunto: `Pago automático activado · ${cliente.razonSocial}`,
    texto: [
      `${cliente.razonSocial} activó el pago automático de honorarios.`,
      `Próximo cobro: ${cuando}.`,
      "La tarjeta quedó en Stripe. RDC no la guarda.",
    ].join("\n"),
  });
}

async function suscripcionDeFactura(
  invoice: Stripe.Invoice,
  stripe: Stripe
): Promise<Stripe.Subscription | null> {
  const detalle = invoice.parent?.subscription_details;
  if (detalle && !metaEsHonorarios(detalle.metadata)) return null;
  const ref = detalle?.subscription;
  const id = typeof ref === "string" ? ref : ref?.id;
  if (!id) return null;
  if (typeof ref === "object" && ref && metaEsHonorarios(ref.metadata)) return ref;
  const sub = await stripe.subscriptions.retrieve(id);
  return metaEsHonorarios(sub.metadata) ? sub : null;
}

function periodoDeFactura(invoice: Stripe.Invoice): Periodo {
  const inicio = invoice.lines?.data?.[0]?.period?.start ?? invoice.created;
  return periodoMexicoDeUnix(inicio);
}

async function alCobrar(invoice: Stripe.Invoice, stripe: Stripe) {
  if ((invoice.amount_paid ?? 0) <= 0) return;
  const sub = await suscripcionDeFactura(invoice, stripe);
  if (!sub) return;
  const clienteId = clienteDeMeta(sub.metadata);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (clienteId == null || !customerId) return;
  const periodo = periodoDeFactura(invoice);
  const fecha = fechaMexicoDeUnix(invoice.status_transitions?.paid_at ?? invoice.created);
  await marcarMesPagadoPorStripe({
    clienteId,
    periodo,
    invoiceId: invoice.id,
    fechaPago: fecha,
  });
  await guardarSuscripcion({
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    estado: "activo",
    proximo_cobro: proximoDeSuscripcion(sub),
    cobro_fallido: false,
  });
}

async function alFallar(invoice: Stripe.Invoice, stripe: Stripe) {
  const sub = await suscripcionDeFactura(invoice, stripe);
  if (!sub) return;
  const clienteId = clienteDeMeta(sub.metadata);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (clienteId == null || !customerId) return;
  const previa = await leerSuscripcionCliente(clienteId).catch(() => null);
  await guardarSuscripcion({
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    estado: estadoDeStripe(sub.status),
    proximo_cobro: proximoDeSuscripcion(sub),
    cobro_fallido: true,
  });
  if (previa?.cobro_fallido) return;
  const cliente = await leerClienteCrm(clienteId);
  if (!cliente) return;
  await avisarSuscripcion({
    cliente,
    periodo: periodoDeFactura(invoice),
    tituloAdmin: "Falló el pago automático",
    detalleAdmin: `No se pudo cobrar la tarjeta de ${cliente.razonSocial}.`,
    tituloCliente: "No pudimos cobrar tu tarjeta",
    detalleCliente: "Actualízala en Stripe para seguir al corriente.",
    asunto: `Falló el pago automático · ${cliente.razonSocial}`,
    texto: [
      `No se pudo cobrar el honorario de ${cliente.razonSocial}.`,
      "El cliente debe actualizar su tarjeta en Stripe.",
    ].join("\n"),
  });
}

async function alCancelar(sub: Stripe.Subscription) {
  if (!metaEsHonorarios(sub.metadata)) return;
  const clienteId = clienteDeMeta(sub.metadata);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (clienteId == null || !customerId) return;
  const previa = await leerSuscripcionCliente(clienteId).catch(() => null);
  await guardarSuscripcion({
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    estado: "cancelado",
    proximo_cobro: null,
    cobro_fallido: false,
  });
  if (previa?.estado === "cancelado") return;
  const cliente = await leerClienteCrm(clienteId);
  if (!cliente) return;
  await avisarSuscripcion({
    cliente,
    periodo: getPeriodoHoy(),
    tituloAdmin: "Pago automático cancelado",
    detalleAdmin: `${cliente.razonSocial} ya no tiene cobro mensual.`,
    asunto: `Pago automático cancelado · ${cliente.razonSocial}`,
    texto: `${cliente.razonSocial} canceló el pago automático de honorarios.`,
  });
}

async function alActualizar(sub: Stripe.Subscription) {
  if (!metaEsHonorarios(sub.metadata)) return;
  const clienteId = clienteDeMeta(sub.metadata);
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer?.id;
  if (clienteId == null || !customerId) return;
  const previa = await leerSuscripcionCliente(clienteId).catch(() => null);
  await guardarSuscripcion({
    cliente_id: clienteId,
    stripe_customer_id: customerId,
    stripe_subscription_id: sub.id,
    estado: estadoDeStripe(sub.status),
    proximo_cobro: proximoDeSuscripcion(sub),
    cobro_fallido: sub.status === "past_due" || Boolean(previa?.cobro_fallido && sub.status !== "active"),
  });
}
