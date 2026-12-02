import { NextResponse, type NextRequest } from "next/server";
import { enviarCorreo } from "@/lib/mailer";
import { getSupabaseServer } from "@/lib/supabase/server";

/** Avisa al despacho que el cliente pidió su opinión de cumplimiento pública. */
export async function POST(request: NextRequest) {
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    rfc?: string;
    cliente?: string;
  } | null;
  const rfc = body?.rfc?.trim().toUpperCase() ?? "";
  const cliente = body?.cliente?.trim() ?? "";
  const cuando = new Date().toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
  });
  const texto = [
    "Solicitud de opinión de cumplimiento pública.",
    `Cliente: ${cliente || "—"}`,
    `RFC: ${rfc || "—"}`,
    "Estado: Solicitada",
    cuando,
  ].join("\n");
  const envio = await enviarCorreo({
    to: "cp.aaronr@rdcontadores.com",
    subject: `Opinión pública · ${rfc || cliente || "cliente"}`,
    text: texto,
    html: `<p>${texto.replace(/\n/g, "<br/>")}</p>`,
  });

  return NextResponse.json({ ok: envio.ok });
}
