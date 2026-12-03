import { NextResponse, type NextRequest } from "next/server";
import { enviarCorreo } from "@/lib/mailer";
import { getSupabaseServer } from "@/lib/supabase/server";

function escapar(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Avisa al despacho que el cliente pidió una factura. Conserva los saltos de línea. */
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
    facturarA?: string;
    importe?: string;
    descripcion?: string;
  } | null;
  const cliente = body?.cliente?.trim() || "—";
  const rfc = body?.rfc?.trim().toUpperCase() || "—";
  const facturarA = body?.facturarA?.trim() || "—";
  const importe = body?.importe?.trim() || "—";
  const descripcion = body?.descripcion?.trim() || "—";
  const cuando = new Date().toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
  });
  const texto = [
    "Solicitud de factura desde el portal.",
    `Cliente: ${cliente}`,
    `RFC: ${rfc}`,
    `Facturar a: ${facturarA}`,
    `Importe subtotal: $${importe}`,
    "Descripción:",
    descripcion,
    cuando,
  ].join("\n");
  const envio = await enviarCorreo({
    to: "cp.aaronr@rdcontadores.com",
    subject: `Factura · ${facturarA} · ${cliente}`,
    text: texto,
    html: `<p>${escapar(texto).replace(/\n/g, "<br/>")}</p>`,
  });

  return NextResponse.json({ ok: envio.ok });
}
