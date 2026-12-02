import { NextResponse, type NextRequest } from "next/server";
import { enviarCorreo } from "@/lib/mailer";
import { getSupabaseServer } from "@/lib/supabase/server";

const OBLIGACIONES = new Set(["SAT", "IMSS", "ISN"]);

/** Avisa al despacho que el cliente pidió una línea extemporánea. */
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
    obligacion?: string;
    periodo?: string;
  } | null;
  const obligacion = body?.obligacion?.trim() ?? "";
  const periodo = body?.periodo?.trim() ?? "";
  const rfc = body?.rfc?.trim().toUpperCase() ?? "";
  if (!OBLIGACIONES.has(obligacion) || !periodo) {
    return NextResponse.json({ error: "Datos incompletos." }, { status: 400 });
  }

  const cuando = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" });
  const texto = [
    "Solicitud de línea extemporánea.",
    `RFC: ${rfc || "—"}`,
    `Obligación: ${obligacion}`,
    `Periodo: ${periodo}`,
    "Estado: Solicitada",
    cuando,
  ].join("\n");
  const envio = await enviarCorreo({
    to: "cp.aaronr@rdcontadores.com",
    subject: `Línea extemporánea · ${periodo} · ${obligacion}`,
    text: texto,
    html: `<p>${texto.replace(/\n/g, "<br/>")}</p>`,
  });

  return NextResponse.json({ ok: envio.ok });
}
