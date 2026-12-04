import { NextResponse } from "next/server";
import { correoCoincideConClienteRegistrado } from "@/lib/portal/correo-registrado";
import {
  intentoBloqueado,
  limpiarIntentosLogin,
  registrarFalloLogin,
} from "@/lib/portal/login-intentos";
import { getSupabaseServer } from "@/lib/supabase/server";

const MENSAJE_MAL = "Correo o contraseña incorrectos";
const MENSAJE_BLOQUEO = "Demasiados intentos. Intenta de nuevo en 15 minutos.";

function clienteIdDe(user: { app_metadata?: Record<string, unknown> }): number | null {
  const raw = user.app_metadata?.clienteId;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim() !== "" && !Number.isNaN(Number(raw))) return Number(raw);
  return null;
}

async function turnstileValido(token: unknown): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;
  const body = new URLSearchParams({ secret, response: token });
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  let body: { email?: string; clave?: string; turnstileToken?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, mensaje: MENSAJE_MAL }, { status: 400 });
  }
  const email = body.email?.trim().toLowerCase() ?? "";
  const clave = body.clave ?? "";
  if (!email || !clave) {
    return NextResponse.json({ ok: false, mensaje: MENSAJE_MAL }, { status: 400 });
  }

  if (!(await turnstileValido(body.turnstileToken))) {
    return NextResponse.json(
      { ok: false, mensaje: "No pudimos verificar que eres una persona. Intenta de nuevo." },
      { status: 400 },
    );
  }

  if (await intentoBloqueado(email)) {
    return NextResponse.json({ ok: false, mensaje: MENSAJE_BLOQUEO }, { status: 429 });
  }

  const supabase = await getSupabaseServer();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: clave });
  if (error || !data.user) {
    const bloqueado = await registrarFalloLogin(email);
    return NextResponse.json(
      { ok: false, mensaje: bloqueado ? MENSAJE_BLOQUEO : MENSAJE_MAL },
      { status: bloqueado ? 429 : 401 },
    );
  }

  const ver = await correoCoincideConClienteRegistrado(data.user);
  if (ver !== "si") {
    await supabase.auth.signOut();
    const bloqueado = ver === "no" ? await registrarFalloLogin(email) : false;
    return NextResponse.json(
      { ok: false, mensaje: bloqueado ? MENSAJE_BLOQUEO : MENSAJE_MAL },
      { status: bloqueado ? 429 : 401 },
    );
  }

  await limpiarIntentosLogin(email);
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  return NextResponse.json({
    ok: true,
    clienteId: clienteIdDe(data.user),
    requiereCambioClave: meta.requiereCambioClave === true,
  });
}
