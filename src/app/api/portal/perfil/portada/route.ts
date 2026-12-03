import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { esCliente } from "@/lib/supabase/roles";
import { clienteIdDesdeUsuarioPortal } from "@/lib/sat/portal-user";
import { BUCKETS } from "@/lib/supabase/buckets";

export const runtime = "nodejs";

const MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX = 8 * 1024 * 1024;

/**
 * POST multipart { file } — guarda la portada propia del cliente
 * y la deja seleccionada en su cuenta.
 */
export async function POST(request: NextRequest) {
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !esCliente(user)) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }
  const clienteId = clienteIdDesdeUsuarioPortal(user);
  if (clienteId == null) {
    return NextResponse.json({ error: "Cuenta sin cliente." }, { status: 400 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formato inválido." }, { status: 400 });
  }
  const file = form.get("file");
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
    const admin = getSupabaseAdmin();
    const path = `portadas/clientes/${clienteId}.jpg`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const { error: upErr } = await admin.storage.from(BUCKETS.avatares).upload(path, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: true,
    });
    if (upErr) {
      return NextResponse.json({ error: upErr.message }, { status: 500 });
    }
    const { data: pub } = admin.storage.from(BUCKETS.avatares).getPublicUrl(path);
    const url = `${pub.publicUrl}?v=${Date.now()}`;

    const { data: fresco } = await admin.auth.admin.getUserById(user.id);
    const meta = (fresco.user?.user_metadata ?? {}) as Record<string, unknown>;
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...meta,
        portadaPropiaPath: path,
        portadaPropiaUrl: url,
        portadaTipo: "propia",
      },
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudo guardar la portada.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
