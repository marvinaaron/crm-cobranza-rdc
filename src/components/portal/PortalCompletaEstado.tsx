"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "lucide-react";
import { useScrollLock } from "@/hooks/useScrollLock";
import { usePresencia } from "@/hooks/usePresencia";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { PortalCampoSelect } from "@/components/portal/PortalCampo";
import { ESTADOS_MX, esClaveEstadoMx } from "@/lib/estados-mx";

const AVISO_ESTADO_SESION = "rdc.portal.estado.aviso";

export function limpiarAvisoEstadoSesion() {
  try {
    sessionStorage.removeItem(AVISO_ESTADO_SESION);
  } catch {
    /* sesión no disponible */
  }
}

function avisoOmitido(): boolean {
  try {
    return sessionStorage.getItem(AVISO_ESTADO_SESION) === "1";
  } catch {
    return false;
  }
}

function omitirAviso() {
  try {
    sessionStorage.setItem(AVISO_ESTADO_SESION, "1");
  } catch {
    /* sigue el cierre en memoria */
  }
}

/**
 * Al entrar, si falta el estado, pide el dato antes de usar Inicio.
 * "Ahora no" lo oculta solo en esta sesión.
 */
export default function PortalCompletaEstado() {
  const { perfil, loading, refrescar } = usePortalPerfil();
  const [montado, setMontado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const falta = !loading && !!perfil && !perfil.perfil.estado;

  useEffect(() => setMontado(true), []);

  useEffect(() => {
    if (!falta) {
      setAbierto(false);
      return;
    }
    setAbierto(!avisoOmitido());
  }, [falta, perfil]);

  const presencia = usePresencia(montado && abierto);
  useScrollLock(presencia.presente);

  function cerrarPorAhora() {
    omitirAviso();
    setAbierto(false);
  }

  async function guardar() {
    if (!perfil || !esClaveEstadoMx(estado)) return;
    setGuardando(true);
    setError(null);
    try {
      const r = await fetch("/api/portal/perfil", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: perfil.perfil.nombre,
          telefono: perfil.perfil.telefono,
          notas: perfil.perfil.notas,
          estado,
        }),
      });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(data.error ?? "No se pudo guardar.");
        return;
      }
      await refrescar();
      setAbierto(false);
    } finally {
      setGuardando(false);
    }
  }

  if (!presencia.presente) return null;

  return createPortal(
    <div
      className={`rdc-hoja fixed inset-0 z-[130] flex items-end justify-center ${presencia.saliendo ? "rdc-saliendo" : ""}`}
      role="presentation"
      onClick={() => setAbierto(false)}
    >
      <div className={`rdc-scrim absolute inset-0 ${presencia.saliendo ? "rdc-saliendo" : ""}`} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="completa-perfil-titulo"
        onClick={(e) => e.stopPropagation()}
        className="rdc-hoja-panel rdc-sheet-anim relative w-full rounded-t-[1.5rem] bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-20px_60px_rgba(15,23,42,0.18)]"
      >
        <div className="mb-4 flex justify-center" aria-hidden>
          <span className="h-1 w-9 rounded-sm bg-[#d6d6e0]" />
        </div>
        <h2
          id="completa-perfil-titulo"
          className="text-[20px] font-bold tracking-tight text-[#1a164d]"
        >
          Completa tu perfil
        </h2>
        <p className="mt-2 text-[14px] font-medium leading-snug text-[#6b6b80]">
          Necesitamos saber en qué estado vives para mantener tu información
          fiscal al día.
        </p>
        <div className="mt-5">
          <PortalCampoSelect
            label="Estado donde vives"
            icono={<MapPin size={16} strokeWidth={2.5} aria-hidden />}
            name="estado-aviso"
            value={estado}
            onChange={(v) => {
              setEstado(v);
              setError(null);
            }}
          >
            <option value="">Selecciona tu estado</option>
            {ESTADOS_MX.map((e) => (
              <option key={e.clave} value={e.clave}>
                {e.nombre}
              </option>
            ))}
          </PortalCampoSelect>
          {error ? (
            <p className="mt-1.5 text-[12px] font-semibold text-[#c0392b]">
              {error}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void guardar()}
          disabled={guardando || !esClaveEstadoMx(estado)}
          className="portal-press mt-5 w-full rounded-xl bg-[#1a164d] py-3 text-[15px] font-semibold text-white disabled:opacity-40"
        >
          {guardando ? "Guardando…" : "Guardar"}
        </button>
        <button
          type="button"
          onClick={cerrarPorAhora}
          className="mt-3 w-full py-2 text-[14px] font-semibold text-[#6b6b80]"
        >
          Ahora no
        </button>
      </div>
    </div>,
    document.body
  );
}
