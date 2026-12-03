import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { BUCKETS } from "@/lib/supabase/buckets";

const INDEX = "portadas/mes/index.json";

export type IndicePortadasMes = Record<string, string>;

function claveMes(anio: number, mes: number): string {
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

export function claveMesActual(ahora = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(ahora);
  const anio = partes.find((p) => p.type === "year")?.value ?? "2026";
  const mes = partes.find((p) => p.type === "month")?.value ?? "01";
  return `${anio}-${mes}`;
}

export async function leerIndicePortadas(): Promise<IndicePortadasMes> {
  const admin = getSupabaseAdmin();
  const { data, error } = await admin.storage.from(BUCKETS.avatares).download(INDEX);
  if (error || !data) return {};
  try {
    const json = JSON.parse(await data.text()) as unknown;
    if (!json || typeof json !== "object") return {};
    const out: IndicePortadasMes = {};
    for (const [k, v] of Object.entries(json)) {
      if (typeof v === "string" && /^\d{4}-\d{2}$/.test(k)) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

async function guardarIndice(indice: IndicePortadasMes): Promise<void> {
  const admin = getSupabaseAdmin();
  const body = Buffer.from(JSON.stringify(indice));
  const { error } = await admin.storage.from(BUCKETS.avatares).upload(INDEX, body, {
    contentType: "application/json",
    upsert: true,
  });
  if (error) throw new Error(error.message);
}

export function urlPublicaPortada(path: string): string {
  const admin = getSupabaseAdmin();
  const { data } = admin.storage.from(BUCKETS.avatares).getPublicUrl(path);
  return data.publicUrl;
}

export async function urlPortadaDelMes(clave = claveMesActual()): Promise<string | null> {
  const indice = await leerIndicePortadas();
  const valor = indice[clave];
  if (!valor) return null;
  return valor.startsWith("http") ? valor : urlPublicaPortada(valor);
}

export async function guardarPortadaMes(params: {
  anio: number;
  mes: number;
  buffer: Buffer;
  contentType: string;
}): Promise<{ clave: string; url: string }> {
  if (params.mes < 1 || params.mes > 12) throw new Error("Mes inválido.");
  if (params.anio < 2024 || params.anio > 2100) throw new Error("Año inválido.");
  const clave = claveMes(params.anio, params.mes);
  const path = `portadas/mes/${clave}.jpg`;
  const admin = getSupabaseAdmin();
  const { error } = await admin.storage.from(BUCKETS.avatares).upload(path, params.buffer, {
    contentType: params.contentType || "image/jpeg",
    upsert: true,
  });
  if (error) throw new Error(error.message);
  const indice = await leerIndicePortadas();
  const url = `${urlPublicaPortada(path)}?v=${Date.now()}`;
  indice[clave] = url;
  await guardarIndice(indice);
  return { clave, url };
}

function resolverUrl(valor: string): string {
  return valor.startsWith("http") ? valor : urlPublicaPortada(valor);
}

export async function listarPortadasMes(): Promise<{ clave: string; url: string }[]> {
  const indice = await leerIndicePortadas();
  return Object.keys(indice)
    .sort()
    .reverse()
    .map((clave) => ({ clave, url: resolverUrl(indice[clave]) }));
}
