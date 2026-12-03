/** Portada del perfil del cliente. Se guarda en la cuenta (user_metadata). */

export const TIPOS_PORTADA = ["default", "mes", "propia", "color", "ninguna"] as const;
export type TipoPortada = (typeof TIPOS_PORTADA)[number];

export const COLORES_PORTADA = [
  "#141519",
  "#4b4f63",
  "#c0392b",
  "#e84393",
  "#e67e22",
  "#f1c40f",
  "#2f9e6b",
  "#16a085",
  "#2557c7",
  "#0ea5e9",
  "#7c3aed",
  "#8e5a3c",
  "#94a3b8",
] as const;

export const PORTADA_DEFAULT = "/portadas/default.jpg";

export function tipoPortadaValido(v: unknown): v is TipoPortada {
  return typeof v === "string" && (TIPOS_PORTADA as readonly string[]).includes(v);
}

export function tipoPortadaDe(v: unknown): TipoPortada {
  return tipoPortadaValido(v) ? v : "default";
}

export function colorPortadaValido(v: unknown): v is string {
  return typeof v === "string" && (COLORES_PORTADA as readonly string[]).includes(v.toLowerCase());
}

/** Imagen que se pinta. null = sin fondo. El color sólido no lleva imagen. */
export function imagenPortada(opts: {
  tipo: TipoPortada;
  propiaUrl?: string | null;
  mesUrl?: string | null;
}): string | null {
  if (opts.tipo === "ninguna" || opts.tipo === "color") return null;
  if (opts.tipo === "propia") return opts.propiaUrl || PORTADA_DEFAULT;
  if (opts.tipo === "mes") return opts.mesUrl || PORTADA_DEFAULT;
  return PORTADA_DEFAULT;
}
