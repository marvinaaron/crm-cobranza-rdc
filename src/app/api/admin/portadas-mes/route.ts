import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { guardarPortadaMes, listarPortadasMes } from "@/lib/supabase/portadas-mes";

export const runtime = "nodejs";

const MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX = 8 * 1024 * 1024;

/** GET — meses que ya tienen foto. */
export async function GET() {
  const guard = await requireAdmin();
  if (guard instanceof NextResponse) return guard;
  try {
    const meses = await listarPortadasMes();
    return NextResponse.json({ meses });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudieron listar.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

/** POST multipart: anio, mes (1-12), file. */
export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (guard instanceof NextResponse) return guard;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formato inválido." }, { status: 400 });
  }
  const file = form.get("file");
  const anio = Number(form.get("anio"));
  const mes = Number(form.get("mes"));
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Sube una imagen." }, { status: 400 });
  }
  if (!MIMES.has(file.type)) {
    return NextResponse.json({ error: "Usa PNG, JPG o WebP." }, { status: 400 });
  }
  if (file.size > MAX) {
    return NextResponse.json({ error: "La imagen no debe pesar más de 8 MB." }, { status: 400 });
  }
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const out = await guardarPortadaMes({
      anio,
      mes,
      buffer,
      contentType: file.type,
    });
    return NextResponse.json({ ok: true, ...out });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudo guardar.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
