"use client";

import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "@/hooks/useScrollLock";

const UMBRAL_CIERRE_PX = 90;

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  onBack?: () => void;
  /** Acción opcional a la izquierda de la X (p. ej. engrane). */
  headerRight?: ReactNode;
  zIndex?: number;
  children: ReactNode;
  footer?: ReactNode;
  titleAlign?: "center" | "left";
  titleClassName?: string;
  closeVariant?: "danger" | "muted";
  /** Oculta la barra de título. El handle de arrastre se queda. */
  ocultarBarra?: boolean;
  /** El caller cierra con la misma animación de la X. */
  bindCerrar?: MutableRefObject<(() => void) | null>;
};

/**
 * Sheet a ancho completo y altura fija (~94dvh).
 * Handle gris, X roja, swipe down. El contenido interno anima horizontalmente.
 */
export default function PortalBottomSheet({
  open,
  onClose,
  title,
  onBack,
  headerRight,
  zIndex = 120,
  children,
  footer,
  titleAlign = "center",
  titleClassName,
  closeVariant = "danger",
  ocultarBarra = false,
  bindCerrar,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [animado, setAnimado] = useState(false);
  const [arrastrandoY, setArrastrandoY] = useState(0);
  const [panel, setPanel] = useState(false);
  const inicioYRef = useRef<number | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setPanel(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setAnimado(false);
      setArrastrandoY(0);
      return;
    }
    const id = requestAnimationFrame(() => setAnimado(true));
    return () => cancelAnimationFrame(id);
  }, [open]);

  if (!mounted || !open) return null;

  const cerrarConAnimacion = () => {
    setAnimado(false);
    window.setTimeout(() => onClose(), 350);
  };
  if (bindCerrar) bindCerrar.current = cerrarConAnimacion;

  const handleTouchStart: React.TouchEventHandler<HTMLDivElement> = (e) => {
    inicioYRef.current = e.touches[0].clientY;
  };
  const handleTouchMove: React.TouchEventHandler<HTMLDivElement> = (e) => {
    if (inicioYRef.current == null) return;
    const dy = e.touches[0].clientY - inicioYRef.current;
    if (dy > 0) setArrastrandoY(dy);
  };
  const handleTouchEnd: React.TouchEventHandler<HTMLDivElement> = () => {
    if (arrastrandoY > UMBRAL_CIERRE_PX) {
      cerrarConAnimacion();
    } else {
      setArrastrandoY(0);
    }
    inicioYRef.current = null;
  };

  const traduccion = animado ? arrastrandoY : 720;

  return createPortal(
    <div
      className={`fixed inset-0 flex ${panel ? "items-end justify-end p-[14px]" : "items-end justify-center"}`}
      style={{ zIndex }}
      role="presentation"
      onClick={cerrarConAnimacion}
    >
      <div
        className="rdc-scrim absolute inset-0"
        style={{ animation: "none", opacity: animado ? 1 : 0, transition: "opacity 0.35s ease" }}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`rdc-portal relative flex flex-col overflow-hidden bg-[var(--portal-sheet,#ffffff)] ${
          panel
            ? "h-[calc(100dvh-28px)] w-[min(440px,calc(100vw-28px))] max-w-[calc(100vw-28px)] rounded-[28px] shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
            : "rdc-sheet-up h-[min(94dvh,100%)] w-full rounded-t-[1.5rem] shadow-[0_-20px_60px_rgba(15,23,42,0.18)]"
        }`}
        style={{
          transform: panel
            ? `translateX(${animado ? "0" : "calc(100% + 28px)"})`
            : `translateY(${traduccion}px)`,
          transition:
            !panel && inicioYRef.current != null
              ? "none"
              : panel
                ? "transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)"
                : "transform 0.35s cubic-bezier(0.32, 0.72, 0, 1)",
          paddingBottom: panel ? undefined : "env(safe-area-inset-bottom)",
          backgroundColor: "var(--portal-sheet, #ffffff)",
          overscrollBehavior: "contain",
        }}
      >
        {ocultarBarra ? (
          <div
            className={`absolute inset-x-0 top-0 z-30 h-5 touch-none justify-center bg-transparent ${panel ? "hidden" : "flex"}`}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <span
              className="mt-1.5 h-1 w-9 rounded-sm"
              style={{ backgroundColor: "var(--portal-handle, #d6d6e0)" }}
              aria-hidden
            />
          </div>
        ) : (
        <div
          className={`shrink-0 touch-none px-4 pt-[max(0.75rem,env(safe-area-inset-top))] md:pt-4 ${panel ? "max-md:pt-0 md:pt-4" : ""}`}
          onTouchStart={panel ? undefined : handleTouchStart}
          onTouchMove={panel ? undefined : handleTouchMove}
          onTouchEnd={panel ? undefined : handleTouchEnd}
        >
          <div className={`flex justify-center ${panel ? "hidden" : ""}`} aria-hidden>
            <span
              className="mt-2 mb-3 h-1 w-9 rounded-sm"
              style={{ backgroundColor: "var(--portal-handle, #d6d6e0)" }}
            />
          </div>
          <div
            className={`flex items-center gap-2 min-h-9 pb-2 ${
              titleAlign === "left" ? "justify-start" : "justify-center"
            }`}
          >
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200/70 dark:text-white dark:hover:bg-white/10 transition-colors"
                aria-label="Volver"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
            ) : null}
            <p
              className={`min-w-0 flex-1 truncate ${
                titleClassName ??
                "text-[17px] font-semibold text-slate-900 dark:text-white tracking-tight"
              } ${titleAlign === "center" && !onBack ? "text-center" : ""}`}
            >
              {title}
            </p>
            <div className="flex shrink-0 items-center gap-0.5">
              {headerRight}
              <button
                type="button"
                onClick={cerrarConAnimacion}
                className={
                  closeVariant === "muted"
                    ? "flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-slate-200/60 active:bg-slate-200 dark:hover:bg-white/10 transition-colors"
                    : "flex h-9 w-9 items-center justify-center rounded-full text-rose-500 hover:bg-rose-50 active:bg-rose-100 dark:hover:bg-rose-500/15 transition-colors"
                }
                aria-label="Cerrar"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        )}

        <div className="relative min-h-0 flex-1 overflow-y-auto">
          {children}
        </div>

        {footer ? <div className="shrink-0">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}
