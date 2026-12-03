import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { esCliente } from "@/lib/supabase/roles";
import { claveMesActual, urlPortadaDelMes } from "@/lib/supabase/portadas-mes";

/** GET — foto del mes en curso. Si no hay, url es null y el portal usa Default. */
export async function GET() {
  const supabase = await getSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !esCliente(user)) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }
  try {
    const clave = claveMesActual();
    const url = await urlPortadaDelMes(clave);
    return NextResponse.json({ clave, url });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "No se pudo leer la portada.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
