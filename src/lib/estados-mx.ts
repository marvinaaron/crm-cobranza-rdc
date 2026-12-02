/**
 * Entidades de México. La clave es la abreviatura corta (SAT/INEGI);
 * en el perfil se guarda la clave, no el nombre.
 * CDMX y NL van así porque son las formas que se leen en el despacho.
 */
export const ESTADOS_MX = [
  { clave: "AGS", nombre: "Aguascalientes" },
  { clave: "BC", nombre: "Baja California" },
  { clave: "BCS", nombre: "Baja California Sur" },
  { clave: "CAM", nombre: "Campeche" },
  { clave: "CHP", nombre: "Chiapas" },
  { clave: "CHH", nombre: "Chihuahua" },
  { clave: "CDMX", nombre: "Ciudad de México" },
  { clave: "COA", nombre: "Coahuila" },
  { clave: "COL", nombre: "Colima" },
  { clave: "DGO", nombre: "Durango" },
  { clave: "MEX", nombre: "Estado de México" },
  { clave: "GTO", nombre: "Guanajuato" },
  { clave: "GRO", nombre: "Guerrero" },
  { clave: "HGO", nombre: "Hidalgo" },
  { clave: "JAL", nombre: "Jalisco" },
  { clave: "MIC", nombre: "Michoacán" },
  { clave: "MOR", nombre: "Morelos" },
  { clave: "NAY", nombre: "Nayarit" },
  { clave: "NL", nombre: "Nuevo León" },
  { clave: "OAX", nombre: "Oaxaca" },
  { clave: "PUE", nombre: "Puebla" },
  { clave: "QRO", nombre: "Querétaro" },
  { clave: "ROO", nombre: "Quintana Roo" },
  { clave: "SLP", nombre: "San Luis Potosí" },
  { clave: "SIN", nombre: "Sinaloa" },
  { clave: "SON", nombre: "Sonora" },
  { clave: "TAB", nombre: "Tabasco" },
  { clave: "TAM", nombre: "Tamaulipas" },
  { clave: "TLA", nombre: "Tlaxcala" },
  { clave: "VER", nombre: "Veracruz" },
  { clave: "YUC", nombre: "Yucatán" },
  { clave: "ZAC", nombre: "Zacatecas" },
] as const;

export type ClaveEstadoMx = (typeof ESTADOS_MX)[number]["clave"];

const NOMBRE_POR_CLAVE = new Map<string, string>(
  ESTADOS_MX.map((e) => [e.clave, e.nombre])
);

export function esClaveEstadoMx(clave: string): clave is ClaveEstadoMx {
  return NOMBRE_POR_CLAVE.has(clave);
}

export function nombreEstadoMx(clave: string | null | undefined): string | null {
  if (!clave) return null;
  return NOMBRE_POR_CLAVE.get(clave) ?? null;
}
