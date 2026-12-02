import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { idsConPagoAutomaticoActivo } from "@/lib/stripe-suscripcion-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Ids de clientes con pago automático activo. Solo el admin. */
export async function GET() {
  const supabase = await getSupabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return NextResponse.json({ error: "Sin sesión." }, { status: 401 });
  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (meta.rol !== "admin") {
    return NextResponse.json({ error: "Solo administradores." }, { status: 403 });
  }
  try {
    const clienteIds = await idsConPagoAutomaticoActivo();
    return NextResponse.json({ clienteIds });
  } catch (err) {
    console.error("[admin/suscripciones-honorarios]", err);
    return NextResponse.json({ clienteIds: [] });
  }
}
