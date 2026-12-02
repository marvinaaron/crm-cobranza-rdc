"use client";

import { useState } from "react";

const EMAIL_SUGERENCIAS = "administracion@rdcontadores.com";
const URL_PORTAL = "https://rdcontadores.com";
const TEXTO_INVITAR =
  "Te recomiendo RDC Contadores. Entra a su portal y conoce el despacho: https://rdcontadores.com";

/** Misma invitación que Ajustes: comparte la liga o la copia. */
export async function compartirSitioRdc(): Promise<"shared" | "copied" | "mail"> {
  try {
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share({
        title: "RDC Contadores",
        text: TEXTO_INVITAR,
        url: URL_PORTAL,
      });
      return "shared";
    }
  } catch {
    // canceló o no disponible → copiar
  }
  try {
    await navigator.clipboard.writeText(TEXTO_INVITAR);
    return "copied";
  } catch {
    window.open(
      `mailto:?subject=${encodeURIComponent("Te recomiendo RDC Contadores")}&body=${encodeURIComponent(TEXTO_INVITAR)}`,
      "_blank"
    );
    return "mail";
  }
}

function SugerenciasIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
      <polyline points="22,6 12,13 2,6" />
    </svg>
  );
}

function ReferirIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

const linkClass =
  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors w-full text-left";

/**
 * Enlaces de utilidad en Ajustes → Más.
 * Sugerencias → correo administración. Invitar → compartir liga del sitio.
 */
export default function PortalEnlacesUtilidad() {
  const [copiado, setCopiado] = useState(false);

  async function compartirInvitacion() {
    const resultado = await compartirSitioRdc();
    if (resultado === "copied") {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    }
  }

  const mailtoSugerencias = `mailto:${EMAIL_SUGERENCIAS}?subject=${encodeURIComponent(
    "Sugerencia para el portal RDC"
  )}&body=${encodeURIComponent(
    "Hola, soy cliente de RDC y tengo una sugerencia para mejorar el portal:\n\n"
  )}`;

  return (
    <>
      <a href={mailtoSugerencias} className={linkClass}>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
          <SugerenciasIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block">Sugerencias</span>
          <span className="block text-[11px] font-medium text-slate-400">
            Correo a administración
          </span>
        </span>
      </a>
      <button type="button" onClick={() => void compartirInvitacion()} className={linkClass}>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
          <ReferirIcon />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block">
            {copiado ? "Liga copiada" : "Invitar amigos"}
          </span>
          <span className="block text-[11px] font-medium text-slate-400">
            Comparte rdcontadores.com
          </span>
        </span>
      </button>
    </>
  );
}
