/** Lenguaje visual del portal: iOS / Savio. Fondo gris, bloques blancos, navy. */

export const portalPage =
  "max-w-2xl mx-auto space-y-7 pb-8 w-full pt-5 sm:pt-6";

export const portalInicioPage =
  "max-w-xl mx-auto space-y-5 pb-10 w-full pt-0 px-1";

/** Visor fiscal / tablas anchas. */
export const portalPageWide =
  "max-w-5xl mx-auto space-y-7 pb-8 w-full pt-5 sm:pt-6";

export const portalCard =
  "bg-[var(--portal-card)] rounded-[var(--portal-radius-lg)] p-4 shadow-[var(--portal-shadow-card)]";

/** Card clicable: lift sutil en desktop. */
export const portalCardInteractive = `${portalCard} portal-hover-lift`;

export const portalCardTitle =
  "text-[var(--portal-fs-sm)] font-semibold text-[var(--portal-text-secondary)]";

export const portalAuthCard =
  "w-full max-w-md bg-[var(--portal-card)] dark:bg-[#333336] rounded-[var(--portal-radius-lg)] p-8 sm:p-9";

export const portalBtnPrimary =
  "portal-press inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[var(--portal-navy)] hover:bg-[var(--portal-navy-hover)] text-white text-[var(--portal-fs-md)] font-semibold disabled:opacity-50";

export const portalTextAccent = "text-[var(--portal-navy)]";

export const portalTextNavy = "text-[var(--portal-navy)]";

/** Tokens de urgencia. En claro son los hex de siempre; en oscuro siguen las variables. */
export const PORTAL_URGENCIA = {
  danger: "var(--portal-danger, #c0392b)",
  dangerSoft: "var(--portal-danger-soft, #fff1f0)",
  warn: "var(--portal-warn, #F28C28)",
  warnSoft: "var(--portal-warn-soft, #FFF4E8)",
  /** Mismo naranja en texto. El #FFCC00 queda solo en el badge del avatar. */
  warnInk: "var(--portal-warn-ink, #F28C28)",
  ok: "var(--portal-ok, #2f9e6b)",
  okSoft: "var(--portal-ok-soft, #eaf7f0)",
  navy: "var(--portal-ink, #1a164d)",
  purple: "var(--portal-purple, #7c3aed)",
  track: "var(--portal-track, #e8e8f0)",
} as const;

export type UrgenciaNivel = "vencido" | "proximo" | "ok" | "neutral";

export function urgenciaDeDias(dias: number | null | undefined): UrgenciaNivel {
  if (dias == null) return "neutral";
  if (dias < 0) return "vencido";
  if (dias < 5) return "vencido";
  if (dias < 15) return "proximo";
  return "ok";
}

export function colorUrgencia(nivel: UrgenciaNivel): string {
  switch (nivel) {
    case "vencido":
      return PORTAL_URGENCIA.danger;
    case "proximo":
      return PORTAL_URGENCIA.warnInk;
    case "ok":
      return PORTAL_URGENCIA.ok;
    default:
      return PORTAL_URGENCIA.navy;
  }
}

export function fmtMxn(n: number, decimals = 0) {
  return `$${n.toLocaleString("es-MX", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}
