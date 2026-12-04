"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import { useScrollLock } from "@/hooks/useScrollLock";
import { usePresencia } from "@/hooks/usePresencia";

type Comando = {
  id: string;
  titulo: string;
  subtitulo?: string;
  href?: string;
  externo?: boolean;
  accion?: "archivos";
  rapido?: boolean;
};

const COMANDOS: Comando[] = [
  { id: "inicio", titulo: "Inicio", subtitulo: "Resumen de tu cuenta", href: "/portal/inicio", rapido: true },
  { id: "archivos", titulo: "Mis archivos", subtitulo: "Constancia, opinión y documentos", accion: "archivos", rapido: true },
  { id: "declaraciones", titulo: "Declaraciones", subtitulo: "Previo, PDFs y pagos del mes", href: "/portal/cumplimiento", rapido: true },
  { id: "visor", titulo: "Visor fiscal", subtitulo: "CFDI de clientes y proveedores", href: "/portal/hacienda/visor", rapido: true },
  { id: "sat", titulo: "Situación fiscal", subtitulo: "Opinión 32-D, CSF y SAT", href: "/portal/sat" },
  { id: "honorarios", titulo: "Honorarios", subtitulo: "Saldo, pagos y comprobantes", href: "/portal/honorarios", rapido: true },
  { id: "solicitudes", titulo: "Solicitudes", subtitulo: "Trámites y encargos al despacho", href: "/portal/encargos" },
  { id: "perfil", titulo: "Perfil", subtitulo: "Datos y contraseña", href: "/portal/perfil" },
  {
    id: "whatsapp",
    titulo: "WhatsApp con tu contador",
    subtitulo: "Mensaje directo al despacho",
    href: CONTACTO_PUBLICO.whatsapp.url,
    externo: true,
  },
];

type Props = {
  /** `icono` = solo lupa; `barra` = campo con hint ⌘K (escritorio). */
  variante?: "icono" | "barra";
  /** Sobre encabezado oscuro el vidrio lleva texto blanco. Solo aplica a `barra`. */
  tono?: "oscuro" | "claro";
  onArchivos?: () => void;
};

export default function PortalBuscador({ variante = "icono", tono = "claro", onArchivos }: Props) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [query, setQuery] = useState("");
  const [seleccionado, setSeleccionado] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const presencia = usePresencia(abierto);
  useScrollLock(presencia.presente);

  const [escritorio, setEscritorio] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setEscritorio(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const filtrados = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const orden = ["inicio", "archivos", "declaraciones", "honorarios", "visor"];
      return orden
        .map((id) => COMANDOS.find((c) => c.id === id))
        .filter((c): c is Comando => Boolean(c));
    }
    return COMANDOS.filter(
      (c) =>
        c.titulo.toLowerCase().includes(q) ||
        c.subtitulo?.toLowerCase().includes(q)
    );
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAbierto(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!abierto) return;
    setQuery("");
    setSeleccionado(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => {
      window.clearTimeout(t);
    };
  }, [abierto]);

  useEffect(() => {
    setSeleccionado(0);
  }, [query]);

  function ejecutar(c: Comando) {
    setAbierto(false);
    if (c.accion === "archivos") {
      onArchivos?.();
      return;
    }
    if (c.externo && c.href) {
      window.open(c.href, "_blank", "noopener,noreferrer");
      return;
    }
    if (c.href) router.push(c.href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      setAbierto(false);
      return;
    }
    if (filtrados.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSeleccionado((i) => (i + 1) % filtrados.length);
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSeleccionado((i) => (i - 1 + filtrados.length) % filtrados.length);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const c = filtrados[seleccionado];
      if (c) ejecutar(c);
    }
  }

  const triggerClass =
    variante === "barra"
      ? `rdc-vidrio${tono === "claro" ? "-claro" : ""} flex w-full items-center gap-2 px-4 text-[14px]`
      : "flex h-9 w-9 items-center justify-center rounded-lg bg-transparent text-current hover:bg-transparent active:bg-transparent focus:bg-transparent focus:outline-none active:opacity-70";

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className={triggerClass}
        style={{ WebkitTapHighlightColor: "transparent" }}
        aria-label="Buscar en el portal"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        {variante === "barra" ? (
          <>
            <span className="flex-1 truncate text-left">Buscar archivos, declaraciones, pagos…</span>
            <kbd
              className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                tono === "oscuro"
                  ? "border border-white/30 text-inherit"
                  : "border border-[#eef0f4] text-[#1a164d]"
              }`}
            >
              ⌘K
            </kbd>
          </>
        ) : null}
      </button>

      {presencia.presente
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-start justify-center p-4 pt-[12vh] md:items-end md:justify-end md:p-[14px]"
              style={{ opacity: presencia.visible ? 1 : 0, transition: "opacity 0.35s ease" }}
            >
              <button
                type="button"
                className="rdc-scrim absolute inset-0"
                aria-label="Cerrar búsqueda"
                onClick={() => setAbierto(false)}
              />
              <div
                className="rdc-portal relative flex w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200 md:h-[calc(100dvh-28px)] md:w-[min(440px,calc(100vw-28px))] md:max-w-none md:rounded-[28px] md:bg-white md:ring-0 md:shadow-[0_24px_80px_rgba(15,23,42,0.28)] dark:bg-[#1a1930] dark:ring-[#2a2944] md:dark:border md:dark:border-[#2a2944]"
                style={{
                  transform: escritorio
                    ? `translateX(${presencia.visible ? "0" : "calc(100% + 28px)"})`
                    : undefined,
                  transition: "transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
                }}
              >
                <div className="flex items-center gap-2 border-b border-[#eef0f4] px-4 dark:border-[#2a2944]">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-slate-400" aria-hidden>
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.35-4.35" />
                  </svg>
                  <input
                    ref={inputRef}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={onKeyDown}
                    placeholder="Buscar sección del portal…"
                    className="h-12 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setAbierto(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-slate-400"
                    aria-label="Cerrar"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden>
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
                <ul data-rdc-scroll-allow className="max-h-[50vh] space-y-2 overflow-y-auto p-3 md:max-h-none md:flex-1">
                  {filtrados.length === 0 ? (
                    <li className="px-3 py-8 text-center text-sm text-slate-500">Sin resultados</li>
                  ) : (
                    filtrados.map((c, i) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => ejecutar(c)}
                          onMouseEnter={() => setSeleccionado(i)}
                          className={`w-full rounded-[16px] border px-3 py-3 text-left transition-colors ${
                            i === seleccionado
                              ? "border-[var(--portal-navy-border)] bg-[var(--portal-navy-soft)]"
                              : "border-[#eef0f4] bg-white hover:bg-slate-50 dark:border-[#2a2944] dark:bg-[#1a1930]"
                          }`}
                        >
                          <p className={`text-sm ${i === seleccionado ? "font-bold text-[var(--portal-navy)]" : "font-medium text-slate-900 dark:text-white"}`}>
                            {c.titulo}
                          </p>
                          {c.subtitulo ? (
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-[#a0a0b8]">{c.subtitulo}</p>
                          ) : null}
                        </button>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}
