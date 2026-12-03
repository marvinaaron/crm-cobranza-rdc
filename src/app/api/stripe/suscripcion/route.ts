import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { calcularCobroHonorarios } from "@/lib/stripe-honorarios";
import {
  anclaProximoCobroUnix,
  diaVencimientoPlan,
  fechaMexicoDeUnix,
  honorarioPlanMensual,
  TIPO_SUSCRIPCION_HONORARIOS,
} from "@/lib/stripe-suscripcion";
import {
  guardarSuscripcion,
  idClienteEnCuenta,
  leerClienteCrm,
  leerSuscripcionCliente,
  stripeReal,
  type FilaSuscripcion,
} from "@/lib/stripe-suscripcion-db";
import { getPeriodoHoy } from "@/lib/clientes";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function clienteIdDeSesion(): Promise<number | null> {
  const supabase = await getSupabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;
  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (meta.rol !== "cliente") return null;
  const id = Number(meta.clienteId);
  return Number.isFinite(id) ? id : null;
}

export async function GET(req: NextRequest) {
  const clienteId = await clienteIdDeSesion();
  if (clienteId == null) {
    return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  }

  const sessionId = req.nextUrl.searchParams.get("session_id");
  try {
    if (sessionId) {
      const stripe = stripeReal();
      if (!stripe) {
        return NextResponse.json(
          { error: "No se pudo conectar con Stripe." },
          { status: 503 }
        );
      }
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.metadata?.tipo !== TIPO_SUSCRIPCION_HONORARIOS) {
        return NextResponse.json({ error: "Sesión ajena." }, { status: 400 });
      }
      if (Number(session.metadata.clienteId) !== clienteId) {
        return NextResponse.json({ error: "La sesión no es de tu cuenta." }, { status: 403 });
      }
      const customerId =
        typeof session.customer === "string" ? session.customer : session.customer?.id;
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id;
      if (customerId && subscriptionId && session.status === "complete") {
        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        const finUnix =
          sub.items?.data?.[0]?.current_period_end ?? sub.billing_cycle_anchor;
        const fin = finUnix ? fechaMexicoDeUnix(finUnix) : null;
        await guardarSuscripcion({
          cliente_id: clienteId,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          estado: "activo",
          proximo_cobro: fin,
          cobro_fallido: false,
        });
      }
    }
    let fila = await leerSuscripcionCliente(clienteId);
    const stripeCuenta = stripeReal();
    if (stripeCuenta && fila && fila.estado !== "cancelado") {
      const idReal = await idClienteEnCuenta(stripeCuenta, fila.stripe_customer_id);
      if (!idReal) {
        fila = {
          ...fila,
          estado: "cancelado",
          stripe_subscription_id: null,
          proximo_cobro: null,
          cobro_fallido: false,
        };
        await guardarSuscripcion(fila);
      }
    }
    return NextResponse.json({
      suscripcion: fila
        ? {
            estado: fila.estado,
            proximoCobro: fila.proximo_cobro,
            cobroFallido: fila.cobro_fallido,
          }
        : null,
    });
  } catch (err) {
    console.error("[stripe/suscripcion] leer", err);
    return NextResponse.json({ suscripcion: null });
  }
}

export async function POST() {
  const clienteId = await clienteIdDeSesion();
  if (clienteId == null) {
    return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  }
  const stripe = stripeReal();
  if (!stripe) {
    return NextResponse.json(
      { error: "No se pudo conectar con Stripe." },
      { status: 503 }
    );
  }

  const cliente = await leerClienteCrm(clienteId);
  if (!cliente) {
    return NextResponse.json({ error: "No encontramos tu cuenta." }, { status: 404 });
  }

  const hoy = getPeriodoHoy();
  const honorario = honorarioPlanMensual(cliente, hoy);
  if (honorario <= 0) {
    return NextResponse.json(
      { error: "Tu plan no tiene un honorario mensual para suscribir." },
      { status: 400 }
    );
  }

  const existente = await leerSuscripcionCliente(clienteId).catch(() => null);
  const customerPrevio = await idClienteEnCuenta(stripe, existente?.stripe_customer_id);
  if (
    customerPrevio &&
    existente &&
    (existente.estado === "activo" || existente.estado === "pausado")
  ) {
    return NextResponse.json(
      { error: "Ya tienes pago automático." },
      { status: 409 }
    );
  }

  const desglose = calcularCobroHonorarios(honorario);
  const dia = diaVencimientoPlan(cliente, hoy);
  const ancla = anclaProximoCobroUnix(dia);
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";
  const metadata = {
    tipo: TIPO_SUSCRIPCION_HONORARIOS,
    clienteId: String(clienteId),
    honorario: String(desglose.montoHonorarios),
  };

  let customerId = customerPrevio;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: cliente.email || undefined,
      name: cliente.razonSocial,
      metadata: { clienteId: String(clienteId), tipo: TIPO_SUSCRIPCION_HONORARIOS },
    });
    customerId = customer.id;
    const filaNueva: FilaSuscripcion = {
      cliente_id: clienteId,
      stripe_customer_id: customerId,
      stripe_subscription_id: null,
      estado: "cancelado",
      proximo_cobro: null,
      cobro_fallido: false,
    };
    await guardarSuscripcion(filaNueva);
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: String(clienteId),
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "mxn",
            unit_amount: desglose.centavosTotal,
            recurring: { interval: "month" },
            product_data: {
              name: "Honorarios mensuales RDC",
              description: `Incluye la comisión de Stripe. Se cobra el día ${dia}.`,
            },
          },
        },
      ],
      metadata,
      subscription_data: {
        metadata,
        billing_cycle_anchor: ancla,
        proration_behavior: "none",
        description: `Honorarios de ${cliente.razonSocial}`,
      },
      success_url: `${appUrl}/portal/honorarios?suscripcion_session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${appUrl}/portal/honorarios?suscripcion_cancelada=1`,
    });
    if (!session.url) {
      return NextResponse.json({ error: "Stripe no devolvió la página de pago." }, { status: 500 });
    }
    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error("[stripe/suscripcion] checkout", err);
    const detalle = err instanceof Error ? err.message : "No se pudo abrir Stripe.";
    return NextResponse.json({ error: detalle }, { status: 500 });
  }
}
