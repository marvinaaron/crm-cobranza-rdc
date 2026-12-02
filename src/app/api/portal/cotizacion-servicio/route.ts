import { NextResponse, type NextRequest } from "next/server";
import { enviarCorreo } from "@/lib/mailer";
import { getSupabaseServer } from "@/lib/supabase/server";

/** Avisa al despacho que el cliente pidió cotizar un servicio. Sin cobro. */
export async function POST(request: NextRequest) {
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    cliente?: string;
    rfc?: string;
    servicio?: string;
    nota?: string;
  } | null;
  const cliente = body?.cliente?.trim() || "—";
  const rfc = body?.rfc?.trim().toUpperCase() || "—";
  const servicio = body?.servicio?.trim() || "Servicio";
  const nota = body?.nota?.trim() || "—";
  const cuando = new Date().toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
  });
  const texto = [
    "Solicitud de cotización de servicio. Sin cobro.",
    `Cliente: ${cliente}`,
    `RFC: ${rfc}`,
    `Servicio: ${servicio}`,
    `Nota: ${nota}`,
    cuando,
  ].join("\n");
  const envio = await enviarCorreo({
    to: "cp.aaronr@rdcontadores.com",
    subject: `Cotización · ${servicio} · ${cliente}`,
    text: texto,
    html: `<p>${texto.replace(/\n/g, "<br/>")}</p>`,
  });

  return NextResponse.json({ ok: envio.ok });
}
