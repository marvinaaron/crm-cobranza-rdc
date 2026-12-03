import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getSupabaseServer } from "@/lib/supabase/server";
import {
  guardarSuscripcion,
  idClienteEnCuenta,
  leerSuscripcionCliente,
  stripeReal,
} from "@/lib/stripe-suscripcion-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function asegurarConfiguracion(stripe: Stripe): Promise<string | undefined> {
  const lista = await stripe.billingPortal.configurations.list({ limit: 1 });
  if (lista.data[0]?.id) return undefined;
  const creada = await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Pago automático de honorarios RDC" },
    features: {
      payment_method_update: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      invoice_history: { enabled: true },
    },
  });
  return creada.id;
}

export async function POST() {
  const supabase = await getSupabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (meta.rol !== "cliente") {
    return NextResponse.json({ error: "Solo el cliente puede administrar su pago." }, { status: 403 });
  }
  const clienteId = Number(meta.clienteId);
  if (!Number.isFinite(clienteId)) {
    return NextResponse.json({ error: "Cuenta sin cliente." }, { status: 404 });
  }

  const stripe = stripeReal();
  if (!stripe) {
    return NextResponse.json(
      { error: "No se pudo conectar con Stripe." },
      { status: 503 }
    );
  }

  const fila = await leerSuscripcionCliente(clienteId);
  const customerId = await idClienteEnCuenta(stripe, fila?.stripe_customer_id);
  if (!fila || !customerId) {
    if (fila && fila.estado !== "cancelado") {
      await guardarSuscripcion({
        ...fila,
        estado: "cancelado",
        stripe_subscription_id: null,
        proximo_cobro: null,
        cobro_fallido: false,
      });
    }
    return NextResponse.json({ error: "Aún no hay un pago automático." }, { status: 404 });
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";

  try {
    const configuration = await asegurarConfiguracion(stripe);
    const sesion = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appUrl}/portal/honorarios`,
      ...(configuration ? { configuration } : {}),
    });
    return NextResponse.json({ url: sesion.url });
  } catch (err) {
    console.error("[stripe/portal]", err);
    const detalle = err instanceof Error ? err.message : "No se pudo abrir Stripe.";
    return NextResponse.json({ error: detalle }, { status: 500 });
  }
}
