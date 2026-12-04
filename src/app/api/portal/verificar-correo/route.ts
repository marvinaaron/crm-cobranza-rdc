import { NextResponse } from "next/server";
import { correoCoincideConClienteRegistrado } from "@/lib/portal/correo-registrado";
import { getSupabaseServer } from "@/lib/supabase/server";

/**
 * GET /api/portal/verificar-correo
 * La sesión solo sigue si el correo es el del cliente registrado.
 */
export async function GET() {
  const supabase = await getSupabaseServer();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const ver = await correoCoincideConClienteRegistrado(user);
  if (ver === "si") return NextResponse.json({ ok: true });
  if (ver === "error") return NextResponse.json({ ok: false }, { status: 503 });
  return NextResponse.json({ ok: false }, { status: 403 });
}
