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
import { useScrollLock } from "@/hooks/useScrollLock";
import {
  modoPortalCliente,
  portalMuestraDeclaracionAnual,
  portalMuestraEncargos,
  portalMuestraHonorarios,
} from "@/lib/config-portal-cliente";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import {
  mensajeWhatsAppAlContador,
  waLinkPortal,
} from "@/lib/portal/whatsapp";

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

type AccionHoja = {
  href: string;
  label: string;
  desc: string;
  icon: ReactElement;
  externo?: boolean;
  badge?: number;
};

const IconSubirDoc = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);

const IconFactura = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M8 13h8M8 17h5" />
  </svg>
);

const IconWhatsApp = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
  </svg>
);

function colorBadge(tab: Tab, count: number): string {
  if (tab.href === "/portal/honorarios") {
    return count >= 2 ? "bg-red-500" : "bg-orange-400";
  }
  return "bg-[var(--portal-navy)]";
}

export default function BottomNavPortal({ badges, cliente }: Props) {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [visible, setVisible] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [indicatorX, setIndicatorX] = useState(0);
  const [indicatorOn, setIndicatorOn] = useState(false);
  const { contador } = usePortalContadorAsignado();
  const { cliente: cliAuth } = usePortalAuth();
  const { perfil } = usePortalPerfil();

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

  const nombreCliente =
    perfil?.perfil.nombre?.trim() ||
    cliAuth?.razonSocial?.split(/[ ,]/)[0] ||
    cliente?.razonSocial?.split(/[ ,]/)[0] ||
    undefined;

  const waContador =
    waLinkPortal(
      contador?.telefono,
      mensajeWhatsAppAlContador({
        nombreCliente,
        nombreContador: contador?.nombre,
      })
    ) || CONTACTO_PUBLICO.whatsapp.url;

  const acciones: AccionHoja[] = [
    {
      href:
        !cliente || portalMuestraHonorarios(cliente)
          ? "/portal/honorarios#comprobante"
          : "/portal/cumplimiento#comprobante",
      label: "Subir documento",
      desc: "Comprobante o archivo a tu expediente",
      icon: <IconSubirDoc />,
    },
  ];
  if (!cliente || portalMuestraEncargos(cliente)) {
    acciones.push({
      href: "/portal/encargos",
      label: "Solicitar factura",
      desc: "Pide una factura o trámite al despacho",
      icon: <IconFactura />,
      badge: pendientesCentro,
    });
  }
  acciones.push({
    href: waContador,
    label: "Escribir a mi contador",
    desc: contador?.nombre
      ? `WhatsApp con ${contador.nombre.split(/\s+/)[0]}`
      : "Mensaje directo por WhatsApp",
    icon: <IconWhatsApp />,
    externo: true,
  });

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
    }, 150);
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

  useScrollLock(abierto);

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
        <div className="lg:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Acciones rápidas">
          <button
            type="button"
            aria-label="Cerrar acciones"
            onClick={cerrar}
            className={`absolute inset-0 bg-slate-950/45 transition-opacity duration-200 ${
              visible ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            className={`absolute left-0 right-0 bottom-0 z-10 rounded-t-[22px] bg-white dark:bg-[#2c2c2e] shadow-[0_-12px_40px_rgba(15,23,42,0.18)] pb-[calc(18px+env(safe-area-inset-bottom))] transition-transform duration-200 ease-out ${
              visible ? "translate-y-0" : "translate-y-full"
            }`}
          >
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
            </div>
            <p className="px-5 pt-1 pb-3 text-[15px] font-bold text-slate-900 dark:text-white">
              Acciones rápidas
            </p>
            <div className="px-3 space-y-1.5">
              {acciones.map((accion) => {
                const clase =
                  "flex w-full items-center gap-3 rounded-[16px] px-3 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/5";
                const body = (
                  <>
                    <span
                      className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white"
                      style={{ backgroundColor: "#1a164d" }}
                    >
                      {accion.icon}
                      {accion.badge && accion.badge > 0 ? (
                        <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#2c2c2e]">
                          {accion.badge}
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold text-slate-900 dark:text-white">
                        {accion.label}
                      </span>
                      <span className="block text-[12px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                        {accion.desc}
                      </span>
                    </span>
                  </>
                );
                if (accion.externo) {
                  return (
                    <a
                      key={accion.label}
                      href={accion.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={cerrar}
                      className={clase}
                    >
                      {body}
                    </a>
                  );
                }
                return (
                  <Link
                    key={accion.label}
                    href={accion.href}
                    onClick={cerrar}
                    className={clase}
                  >
                    {body}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        className="rdc-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-50 overflow-visible bg-white dark:bg-[#242426] rounded-t-[1.75rem] shadow-[0_-10px_28px_rgba(15,23,42,0.08)] pb-[env(safe-area-inset-bottom)]"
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
                <span className="absolute -top-1 -right-1 z-10 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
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
