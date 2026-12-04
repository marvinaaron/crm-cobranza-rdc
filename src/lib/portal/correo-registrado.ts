import type { User } from "@supabase/supabase-js";
import { esIngresoGeneralCliente, type Cliente } from "@/lib/clientes";
import { normalizarEmail } from "@/lib/email";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export type VerificacionCorreo = "si" | "no" | "error";

function clienteIdDeUsuario(user: User): number | null {
  const raw = (user.app_metadata as Record<string, unknown> | undefined)?.clienteId;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string" && raw.trim() !== "" && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  return null;
}

/**
 * El correo de la sesión tiene que ser el del cliente activo registrado
 * con ese mismo id. "no" es un rechazo. "error" es un fallo al leer el CRM.
 */
export async function correoCoincideConClienteRegistrado(
  user: User,
): Promise<VerificacionCorreo> {
  try {
    const email = normalizarEmail(user.email ?? "");
    const clienteId = clienteIdDeUsuario(user);
    const rol = (user.app_metadata as Record<string, unknown> | undefined)?.rol;
    if (!email || clienteId == null || rol !== "cliente") return "no";

    const admin = getSupabaseAdmin();
    const { data, error } = await admin
      .from("crm_estado")
      .select("payload")
      .eq("clave", "clientes")
      .maybeSingle();
    if (error) return "error";

    const lista = Array.isArray(data?.payload) ? (data.payload as Cliente[]) : [];
    const cliente = lista.find((c) => c.id === clienteId);
    if (!cliente || !cliente.activo || esIngresoGeneralCliente(cliente)) return "no";
    const correoCliente = normalizarEmail(cliente.email ?? "");
    if (!correoCliente || correoCliente !== email) return "no";
    return "si";
  } catch {
    return "error";
  }
}
