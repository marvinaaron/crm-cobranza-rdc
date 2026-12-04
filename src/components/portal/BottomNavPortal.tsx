"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { BadgeSeccion } from "@/lib/notificaciones-badges";
import type { Cliente } from "@/lib/clientes";
import { HaciendaVisorIcon } from "@/components/portal/HaciendaNav";
import IconoSolicitud from "@/components/portal/IconoSolicitud";
import { useScrollLock } from "@/hooks/useScrollLock";
import {
  modoPortalCliente,
  portalMuestraDeclaracionAnual,
  portalMuestraEncargos,
  portalMuestraHonorarios,
} from "@/lib/config-portal-cliente";
import PortalMenuMas, { type MenuMasApi } from "@/components/portal/PortalMenuMas";
const INDICATOR_W = 32;

type Props = {
  badges: Record<string, BadgeSeccion>;
  cliente: Cliente | null;
};

type IconProps = { active: boolean };

const stroke = (active: boolean) => (active ? 1.75 : 1.5);

const HomeIcon = ({ active }: IconProps) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill={active ? "currentColor" : "none"}
    fillOpacity={active ? 0.22 : undefined}
    stroke="currentColor"
    strokeWidth={stroke(active)}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
);

const CuentaIcon = ({ active }: IconProps) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill={active ? "currentColor" : "none"}
    fillOpacity={active ? 0.22 : undefined}
    stroke="currentColor"
    strokeWidth={stroke(active)}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M9 15l2 2 4-4" />
  </svg>
);

const HonorariosIcon = ({ active }: IconProps) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill={active ? "currentColor" : "none"}
    fillOpacity={active ? 0.22 : undefined}
    stroke="currentColor"
    strokeWidth={stroke(active)}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect width="20" height="14" x="2" y="5" rx="2" />
    <path d="M2 10h20" />
  </svg>
);

const HaciendaTabIcon = ({ active }: IconProps) => (
  <HaciendaVisorIcon activo={active} size={26} />
);

const PlusIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);

type Tab = {
  href: string;
  label: string;
  icon: (p: IconProps) => ReactElement;
  isActive: (path: string) => boolean;
  badgeKey?: string;
  lado: "izq" | "der";
};

const TABS: Tab[] = [
  {
    href: "/portal/inicio",
    label: "Inicio",
    icon: HomeIcon,
    isActive: (p) => p === "/portal/inicio",
    lado: "izq",
  },
  {
    href: "/portal/cumplimiento",
    label: "Declaraciones",
    icon: CuentaIcon,
    isActive: (p) => p === "/portal/cumplimiento" || p === "/portal/sat",
    badgeKey: "/portal/cumplimiento",
    lado: "izq",
  },
  {
    href: "/portal/honorarios",
    label: "Honorarios",
    icon: HonorariosIcon,
    isActive: (p) => p === "/portal/honorarios",
    badgeKey: "/portal/honorarios",
    lado: "der",
  },
  {
    href: "/portal/hacienda/visor",
    label: "CFDI",
    icon: HaciendaTabIcon,
    isActive: (p) => p.startsWith("/portal/hacienda"),
    lado: "der",
  },
];

type AccionCentro = {
  id: "honorarios" | "impuestos" | "solicitudes";
  label: string;
  icon: ReactElement;
  badge?: number;
};

const IconPagoHonorarios = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect width="16" height="12" x="2" y="8" rx="2" />
    <path d="M2 12h16" />
    <path d="M19 6V2" />
    <path d="M16.5 4.5 19 2l2.5 2.5" />
  </svg>
);

const IconPagoImpuestos = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
    <polyline points="14 3 14 9 20 9" />
    <path d="M12 19v-4" />
    <path d="M9.5 17 12 14.5 14.5 17" />
  </svg>
);

const IconSolicitudes = () => <IconoSolicitud size={20} strokeWidth={2} />;

function colorBadge(tab: Tab, count: number): string {
  if (tab.href === "/portal/honorarios") {
    return count >= 2 ? "bg-[#FF3B30]" : "bg-orange-400";
  }
  return "bg-[var(--portal-navy)]";
}

export default function BottomNavPortal({ badges, cliente }: Props) {
  const pathname = usePathname();
  const menuRef = useRef<MenuMasApi>(null);
  const [abierto, setAbierto] = useState(false);
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [indicatorX, setIndicatorX] = useState(0);
  const [indicatorOn, setIndicatorOn] = useState(false);
  const tabs = TABS.filter((tab) => {
    if (!cliente) return true;
    const modo = modoPortalCliente(cliente);
    if (modo === "completo") return true;
    if (tab.href === "/portal/inicio" && modo === "solo_visor") return false;
    if (tab.href === "/portal/cumplimiento") {
      return portalMuestraDeclaracionAnual(cliente) && modo === "asalariado_anual";
    }
    if (tab.href === "/portal/honorarios") return portalMuestraHonorarios(cliente);
    if (tab.href.startsWith("/portal/hacienda")) return true;
    return false;
  });

  const izquierda = tabs.filter((t) => t.lado === "izq");
  const derecha = tabs.filter((t) => t.lado === "der");

  const badgeSolicitudes = badges["/portal/encargos"];
  const pendientesCentro = badgeSolicitudes?.count ?? 0;

  const acciones: AccionCentro[] = [];
  if (!cliente || portalMuestraHonorarios(cliente)) {
    acciones.push({
      id: "honorarios",
      label: "Subir Pago Honorarios",
      icon: <IconPagoHonorarios />,
    });
  }
  if (
    !cliente ||
    modoPortalCliente(cliente) === "completo" ||
    portalMuestraDeclaracionAnual(cliente)
  ) {
    acciones.push({
      id: "impuestos",
      label: "Subir Pago Impuestos",
      icon: <IconPagoImpuestos />,
    });
  }
  if (!cliente || portalMuestraEncargos(cliente)) {
    acciones.push({
      id: "solicitudes",
      label: "Solicitudes",
      icon: <IconSolicitudes />,
      badge: pendientesCentro,
    });
  }

  const abrir = () => {
    setAbierto(true);
    setSaliendo(false);
    requestAnimationFrame(() => setVisible(true));
  };

  const cerrar = () => {
    setSaliendo(true);
    setVisible(false);
    window.setTimeout(() => {
      setAbierto(false);
      setSaliendo(false);
    }, 240);
  };

  const toggle = () => (abierto && !saliendo ? cerrar() : abrir());

  useEffect(() => {
    setAbierto(false);
    setVisible(false);
    setSaliendo(false);
  }, [pathname]);

  useLayoutEffect(() => {
    const medir = () => {
      const grid = gridRef.current;
      if (!grid) return;
      const activo = grid.querySelector<HTMLElement>('[aria-current="page"]');
      if (!activo) {
        setIndicatorOn(false);
        return;
      }
      const g = grid.getBoundingClientRect();
      const t = activo.getBoundingClientRect();
      setIndicatorX(t.left - g.left + (t.width - INDICATOR_W) / 2);
      setIndicatorOn(true);
    };
    medir();
    const grid = gridRef.current;
    if (!grid) return;
    const ro = new ResizeObserver(medir);
    ro.observe(grid);
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [pathname, tabs.length]);

  useScrollLock(abierto || saliendo);

  const tabBtn = (tab: Tab) => {
    const activo = tab.isActive(pathname);
    const badge = tab.badgeKey ? badges[tab.badgeKey] : undefined;
    const color = activo
      ? "text-[var(--portal-navy)] dark:text-white"
      : "text-[var(--portal-ink-muted)] dark:text-white/40";
    const label =
      tab.href === "/portal/cumplimiento" &&
      cliente &&
      modoPortalCliente(cliente) === "asalariado_anual"
        ? "Anual"
        : tab.label;
    return (
      <Link
        key={tab.href}
        href={tab.href}
        className={`relative flex items-center justify-center h-full w-full min-w-0 ${color}`}
        aria-current={activo ? "page" : undefined}
      >
        <span
          className={`relative flex flex-col items-center justify-start gap-0.5 px-1 pt-2 pb-1 h-full transition-colors duration-200 ${color}`}
        >
          <span className="relative flex items-center justify-center h-[26px] w-[26px]">
            {tab.icon({ active: activo })}
            {badge && badge.count > 0 && (
              <span
                className={`absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full ${colorBadge(
                  tab,
                  badge.count
                )} text-white text-[10px] font-bold flex items-center justify-center`}
              >
                {badge.count}
              </span>
            )}
          </span>
          <span
            className={`h-3 flex items-center justify-center text-[10px] leading-none font-medium whitespace-nowrap ${
              activo ? "font-semibold" : ""
            }`}
          >
            {label}
          </span>
        </span>
      </Link>
    );
  };

  return (
    <>
      {abierto && (
        <div className="md:hidden fixed inset-0 z-40" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Cerrar acciones"
            onClick={cerrar}
            className={`rdc-scrim absolute inset-0 transition-opacity duration-150 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            className="absolute left-1/2"
            style={{ bottom: "calc(118px + env(safe-area-inset-bottom))" }}
          >
            {acciones.map((accion, i) => {
              const N = acciones.length;
              const spanDeg = N === 1 ? 0 : 110;
              const startDeg = 90 + spanDeg / 2;
              const ang =
                ((startDeg - (N > 1 ? (spanDeg / (N - 1)) * i : 0)) * Math.PI) / 180;
              const R = N === 1 ? 110 : 128;
              const x = Math.cos(ang) * R;
              const y = Math.sin(ang) * R;
              const trans = visible
                ? `translate(calc(-50% + ${x.toFixed(1)}px), calc(50% - ${y.toFixed(1)}px)) scale(1)`
                : "translate(-50%, 50%) scale(0.3)";
              return (
                <button
                  key={accion.id}
                  type="button"
                  aria-label={accion.label}
                  title={accion.label}
                  onClick={() => {
                    cerrar();
                    if (accion.id === "honorarios") menuRef.current?.honorarios();
                    else if (accion.id === "impuestos") menuRef.current?.impuestos();
                    else menuRef.current?.solicitudes();
                  }}
                  className="absolute bottom-0 left-0 active:scale-95"
                  style={{
                    transform: trans,
                    opacity: visible ? 1 : 0,
                    transition:
                      "transform 240ms cubic-bezier(0.2,0.9,0.3,1.2), opacity 160ms ease",
                    transitionDelay: `${visible ? i * 22 : 0}ms`,
                  }}
                >
                  <span
                    className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[var(--portal-navy)] text-white shadow-lg shadow-slate-900/20 ring-1 ring-white/25"
                  >
                    {accion.icon}
                  </span>
                  {accion.badge && accion.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-1.5 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
                      {accion.badge}
                    </span>
                  ) : null}
                  <span className="absolute left-1/2 top-full mt-1.5 w-[78px] -translate-x-1/2 text-center text-[10px] font-semibold leading-[1.15] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]">
                    {accion.label.startsWith("Subir Pago ") ? (
                      <>
                        Subir Pago
                        <br />
                        {accion.label.slice("Subir Pago ".length)}
                      </>
                    ) : (
                      accion.label
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <PortalMenuMas ref={menuRef} cliente={cliente} />
      {abierto ? (
        <div className="fixed inset-0 z-40 hidden md:block" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Cerrar acciones"
            onClick={cerrar}
            className={`rdc-scrim absolute inset-0 transition-opacity duration-150 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
          />
          <div className="absolute bottom-24 right-8 flex flex-col-reverse items-end gap-3">
            {acciones.map((accion, i) => {
              return (
                <button
                  key={accion.id}
                  type="button"
                  onClick={() => {
                    cerrar();
                    if (accion.id === "honorarios") menuRef.current?.honorarios();
                    else if (accion.id === "impuestos") menuRef.current?.impuestos();
                    else menuRef.current?.solicitudes();
                  }}
                  className="flex origin-right items-center gap-3 rounded-full bg-white py-2 pl-2 pr-4 text-[15px] font-semibold text-[#1a164d] shadow-lg transition-[scale] duration-200 ease-out hover:scale-[1.05]"
                  style={{
                    opacity: visible && !saliendo ? 1 : 0,
                    transform: visible && !saliendo ? "translateY(0) scale(1)" : "translateY(28px) scale(0.85)",
                    transformOrigin: "right bottom",
                    transition: "transform 240ms cubic-bezier(0.2,0.9,0.3,1.2), opacity 160ms ease, scale 200ms cubic-bezier(0, 0, 0.2, 1)",
                    transitionDelay: `${(visible && !saliendo ? i : acciones.length - 1 - i) * 40}ms`,
                  }}
                >
                  <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-[var(--portal-navy)] text-white">
                    {accion.icon}
                    {accion.badge && accion.badge > 0 ? (
                      <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[11px] font-bold text-white">
                        {accion.badge}
                      </span>
                    ) : null}
                  </span>
                  {accion.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="fixed bottom-6 right-8 z-40 hidden md:block">
        <button
          type="button"
          onClick={toggle}
          aria-label={abierto ? "Cerrar acciones" : "Acciones rápidas"}
          aria-expanded={abierto}
          className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[var(--portal-navy)] text-white shadow-lg transition-[scale] duration-200 ease-out hover:scale-[1.15]"
        >
          <span className={`transition-transform duration-300 ${abierto ? "rotate-45" : "rotate-0"}`}>
            <PlusIcon />
          </span>
          {!abierto && pendientesCentro > 0 ? (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[11px] font-bold text-white ring-2 ring-white dark:ring-[#0f0e1a]">
              {pendientesCentro}
            </span>
          ) : null}
        </button>
      </div>
      <nav
        className="rdc-bottom-nav md:hidden fixed bottom-0 left-0 right-0 z-50 overflow-visible bg-white dark:bg-[#242426] rounded-t-[1.75rem] shadow-[0_-10px_28px_rgba(15,23,42,0.08)] pb-[env(safe-area-inset-bottom)]"
        aria-label="Navegación principal"
      >
        <div
          ref={gridRef}
          className="pointer-events-auto relative mx-auto w-full grid grid-cols-5 items-center h-[72px] px-1 overflow-visible"
        >
          <span
            aria-hidden
            className={`portal-nav-indicator pointer-events-none absolute top-0 left-0 z-10 h-1 w-8 rounded-full bg-[var(--portal-navy)] dark:bg-white ${
              indicatorOn ? "opacity-100" : "opacity-0"
            }`}
            style={{
              transform: `translateX(${indicatorX}px)`,
            }}
          />
          {Array.from({ length: Math.max(0, 2 - izquierda.length) }).map((_, i) => (
            <span key={`pad-l-${i}`} aria-hidden />
          ))}
          {izquierda.map(tabBtn)}

          <div className="relative flex items-center justify-center h-full">
            <button
              type="button"
              onClick={toggle}
              aria-label={abierto ? "Cerrar acciones" : "Acciones rápidas"}
              aria-expanded={abierto}
              className="rdc-portal-fab relative -mt-9 shrink-0 flex items-center justify-center w-[48px] h-[48px] rounded-full text-white dark:text-[#1c1c1e] shadow-lg shadow-black/15 ring-[3px] ring-white dark:ring-[#242426] bg-[var(--portal-navy)] dark:bg-white active:scale-95 transition-transform"
            >
              <span
                className={`transition-transform duration-300 ${
                  abierto ? "rotate-45" : "rotate-0"
                }`}
              >
                <PlusIcon />
              </span>
              {!abierto && pendientesCentro > 0 && (
                <span className="absolute -top-1 -right-1 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#0f0e1a]">
                  {pendientesCentro}
                </span>
              )}
            </button>
          </div>

          {derecha.map(tabBtn)}
          {Array.from({ length: Math.max(0, 2 - derecha.length) }).map((_, i) => (
            <span key={`pad-r-${i}`} aria-hidden />
          ))}
        </div>
      </nav>
    </>
  );
}
