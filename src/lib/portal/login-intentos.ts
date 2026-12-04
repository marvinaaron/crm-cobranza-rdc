import { createHash } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const TABLA = "portal_login_intentos";
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

function hashCorreo(email: string) {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

type Fila = { fallos: number; bloqueado_hasta: string | null };

function sigueBloqueado(fila: Fila | null): boolean {
  if (!fila?.bloqueado_hasta) return false;
  return new Date(fila.bloqueado_hasta).getTime() > Date.now();
}

async function leer(email: string): Promise<Fila | null | "error"> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin
    .from(TABLA)
    .select("fallos, bloqueado_hasta")
    .eq("correo_hash", hashCorreo(email))
    .maybeSingle();
  if (error) return "error";
  return (data as Fila | null) ?? null;
}

/** Si la tabla todavía no existe, no bloquea el login. */
export async function intentoBloqueado(email: string): Promise<boolean> {
  const fila = await leer(email);
  if (fila === "error" || !fila) return false;
  return sigueBloqueado(fila);
}

/** Suma un fallo. true si con este intento el correo queda bloqueado 15 minutos. */
export async function registrarFalloLogin(email: string): Promise<boolean> {
  const fila = await leer(email);
  if (fila === "error") return false;
  if (fila && sigueBloqueado(fila)) return true;
  const fallos = (fila?.fallos ?? 0) + 1;
  const ahora = new Date();
  const hasta = fallos >= MAX_FALLOS ? new Date(ahora.getTime() + BLOQUEO_MS).toISOString() : null;
  const admin = getSupabaseAdmin();
  const { error } = await admin.from(TABLA).upsert({
    correo_hash: hashCorreo(email),
    fallos: hasta ? 0 : fallos,
    bloqueado_hasta: hasta,
    actualizado_en: ahora.toISOString(),
  });
  if (error) return false;
  return hasta != null;
}

export async function limpiarIntentosLogin(email: string): Promise<void> {
  const admin = getSupabaseAdmin();
  await admin.from(TABLA).delete().eq("correo_hash", hashCorreo(email));
}
