"use client";

import { useState } from "react";
import { compartirSitioRdc } from "@/components/portal/PortalEnlacesUtilidad";

/** Mismo bloque de invitación del pie de Inicio. */
export default function PortalInvitarAmigos() {
  const [copiada, setCopiada] = useState(false);

  async function invitar() {
    const resultado = await compartirSitioRdc();
    if (resultado !== "copied") return;
    setCopiada(true);
    window.setTimeout(() => setCopiada(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={() => void invitar()}
      className="text-[13px] font-semibold text-slate-400 hover:text-[var(--portal-navy)]"
    >
      <span className="block">{copiada ? "Liga copiada" : "Invitar amigos"}</span>
      <span className="mt-0.5 block text-[11px] font-medium">
        Comparte rdcontadores.com
      </span>
    </button>
  );
}
