"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useScrollLock } from "@/hooks/useScrollLock";
import Logo from "@/components/publico/Logo";
import HaciendaNav from "@/components/portal/HaciendaNav";
import BadgeTabPopover from "@/components/BadgeTabPopover";
import type { BadgeSeccion } from "@/lib/notificaciones-badges";
import { portalMuestraEncargos } from "@/lib/config-portal-cliente";
import type { Cliente } from "@/lib/clientes";

export type PortalNavSubItem = { name: string; href: string };
export type PortalNavItem = {
  name: string;
  href?: string;
  icon: ReactNode;
  children?: PortalNavSubItem[];
};

type Props = {
  open: boolean;
  onClose: () => void;
  items: PortalNavItem[];
  badges: Record<string, BadgeSeccion>;
  cliente: Cliente | null;
  inicioHref: string;
};

const ChevronRightIcon = ({ abierto }: { abierto?: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`shrink-0 transition-transform ${abierto ? "rotate-90" : ""}`}
    aria-hidden
  >
    <path d="m9 18 6-6-6-6" />
  </svg>
);

/**
 * Drawer lateral de navegación operativa (sin Perfil/Ajustes).
 * Se abre con hamburguesa, navega y se cierra.
 */
export default function PortalNavDrawer({
  open,
  onClose,
  items,
  badges,
  cliente,
  inicioHref,
}: Props) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [grupoAbierto, setGrupoAbierto] = useState<string | null>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const conHijos = items.find((i) =>
      i.children?.some((c) => pathname === c.href)
    );
    setGrupoAbierto(conHijos?.name ?? null);
  }, [open, pathname, items]);

  useScrollLock(open);

  if (!mounted || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[120]" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        aria-label="Cerrar menú"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Navegación del portal"
        className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-[var(--portal-surface)] shadow-2xl ring-1 ring-slate-200/80 animate-in slide-in-from-left duration-200"
      >
        <div className="flex items-center justify-between gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3 border-b border-slate-200/60">
          <Link
            href={inicioHref}
            onClick={onClose}
            className="flex items-center gap-2 min-w-0"
            aria-label="RDC Portal · Ir al inicio"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 bg-white ring-1 ring-slate-200 dark:bg-[#3a3a3c] dark:ring-transparent">
              <Logo mark="r" variante="auto" alto={18} />
            </span>
            <span className="leading-tight min-w-0">
              <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                RDC Contadores
              </span>
              <span className="block text-[10px] font-medium text-slate-500 truncate">
                Menú
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {cliente && portalMuestraEncargos(cliente) ? (
          <div className="px-4 pt-3">
            <Link
              href="/portal/encargos"
              onClick={onClose}
              className="flex w-full items-center justify-center gap-2 h-10 rounded-xl bg-white text-sm font-semibold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-50 transition-colors"
            >
              <span className="text-base leading-none" aria-hidden>
                +
              </span>
              Nueva solicitud
            </Link>
          </div>
        ) : null}

        <nav
          className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5"
          data-rdc-scroll-allow
          onClick={(e) => {
            const a = (e.target as HTMLElement).closest("a");
            if (a) onClose();
          }}
        >
          {items.map((item) => {
            const tieneHijos = Boolean(item.children?.length);
            const activoHijo = item.children?.some((c) => pathname === c.href);
            const activo = item.href
              ? pathname === item.href || pathname.startsWith(`${item.href}/`)
              : Boolean(activoHijo);
            const badgeKey = item.href ?? "/portal/cumplimiento";
            const badge = badges[badgeKey];
            const abierto = grupoAbierto === item.name;

            if (tieneHijos) {
              return (
                <div key={item.name}>
                  <button
                    type="button"
                    onClick={() =>
                      setGrupoAbierto((v) => (v === item.name ? null : item.name))
                    }
                    className={`flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                      activoHijo
                        ? "text-[var(--portal-navy)] bg-[var(--portal-navy-soft)]"
                        : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                    }`}
                  >
                    <span className={activoHijo ? "text-[var(--portal-navy)]" : "text-slate-400"}>
                      {item.icon}
                    </span>
                    <span className={`flex-1 text-sm ${activoHijo ? "font-bold" : "font-medium"}`}>
                      {item.name}
                    </span>
                    <ChevronRightIcon abierto={abierto} />
                  </button>
                  {abierto ? (
                    <div className="mt-0.5 ml-4 pl-3 border-l border-slate-200 space-y-0.5">
                      {item.children!.map((sub) => {
                        const subActivo = pathname === sub.href;
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            onClick={onClose}
                            aria-current={subActivo ? "page" : undefined}
                            className={`block px-3 py-2 rounded-lg text-sm transition-colors ${
                              subActivo
                                ? "font-bold text-[var(--portal-navy)]"
                                : "font-medium text-slate-500 hover:text-slate-800 hover:bg-white/60"
                            }`}
                          >
                            {sub.name}
                          </Link>
                        );
                      })}
                    </div>
                  ) : null}
                  {badge && activoHijo ? (
                    <div className="px-3 pt-1">
                      <BadgeTabPopover
                        titulo={item.name}
                        count={badge.count}
                        motivo={badge.motivo}
                        cta={badge.cta}
                        href="/portal/cumplimiento"
                        acento="navy"
                      />
                    </div>
                  ) : null}
                </div>
              );
            }

            return (
              <div key={item.href} className="relative">
                <Link
                  href={item.href!}
                  onClick={onClose}
                  aria-current={activo ? "page" : undefined}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                    badge ? "pr-12" : ""
                  } ${
                    activo
                      ? "text-[var(--portal-navy)] bg-[var(--portal-navy-soft)]"
                      : "text-slate-600 hover:bg-white/80 hover:text-slate-900"
                  }`}
                >
                  <span className={activo ? "text-[var(--portal-navy)]" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  <span className={`flex-1 text-sm ${activo ? "font-bold" : "font-medium"}`}>
                    {item.name}
                  </span>
                </Link>
                {badge ? (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <BadgeTabPopover
                      titulo={item.name}
                      count={badge.count}
                      motivo={badge.motivo}
                      cta={badge.cta}
                      href={item.href!}
                      acento="navy"
                    />
                  </div>
                ) : null}
              </div>
            );
          })}

          <HaciendaNav variante="sidebar" />
        </nav>
      </aside>
    </div>,
    document.body
  );
}
