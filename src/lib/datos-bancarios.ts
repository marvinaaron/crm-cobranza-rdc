/** Cuentas SPEI del despacho en el portal del cliente. */

export type CuentaBancariaPortal = {
  id: "bbva" | "revolut";
  banco: string;
  titular: string;
  clabe: string;
  clabeDisplay: string;
  nota?: string;
};

/** CLABE Revolut del despacho. El siguiente cambio va solo aquí. */
export const CLABE_REVOLUT = "170180015575776361";

function clabeEnGrupos(clabe: string): string {
  return clabe.replace(/(.{4})/g, "$1 ").trim();
}

export const CUENTAS_BANCARIAS_PORTAL: readonly CuentaBancariaPortal[] = [
  {
    id: "bbva",
    banco: "BBVA",
    titular: "Aaron Rosales",
    clabe: "012180015696966985",
    clabeDisplay: "0121 8001 5696 9669 85",
  },
  {
    id: "revolut",
    banco: "Revolut",
    titular: "Aaron Rosales",
    clabe: CLABE_REVOLUT,
    clabeDisplay: clabeEnGrupos(CLABE_REVOLUT),
    nota: "Cuenta alternativa, por si BBVA no te funciona.",
  },
] as const;

/** Cuenta principal (BBVA). Conservada para usos que esperan una sola cuenta. */
export const DATOS_BANCARIOS_PORTAL = CUENTAS_BANCARIAS_PORTAL[0];
