"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { HaciendaVisorIcon } from "@/components/portal/HaciendaNav";
import ConfirmDialog from "@/components/ConfirmDialog";
import { RDC_THEME_KEY, calcularDark } from "@/components/ThemeController";

type IconoId = "inicio" | "archivos" | "declaraciones" | "honorarios" | "cfdi";

type Item = {
  id: string;
  label: string;
  href?: string;
  active: boolean;
  onClick?: () => void;
  icon: IconoId;
};

function Icono({ tipo, activo }: { tipo: IconoId; activo: boolean }) {
  if (tipo === "cfdi") return <HaciendaVisorIcon activo={activo} size={18} />;
  const p = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: activo ? "currentColor" : "none",
    fillOpacity: activo ? 0.22 : undefined,
    stroke: "currentColor",
    strokeWidth: activo ? 1.75 : 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (tipo === "inicio") {
    return (
      <svg {...p}>
        <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    );
  }
  if (tipo === "archivos") {
    return (
      <svg {...p} fill="none" fillOpacity={undefined}>
        <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9l-.81-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
      </svg>
    );
  }
  if (tipo === "declaraciones") {
    return (
      <svg {...p}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <path d="M9 15l2 2 4-4" />
      </svg>
    );
  }
  return (
    <svg {...p}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <path d="M2 10h20" />
    </svg>
  );
}

function Sol() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}

function Luna() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
    </svg>
  );
}

function Engrane() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function Salir() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function HaloHover({ lleno = false }: { lleno?: boolean }) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute rounded-full bg-[#eef0f4] opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 dark:bg-[#2a2944] ${
        lleno ? "inset-0" : "left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2"
      }`}
    />
  );
}

function IconoHover({ activo = false, children }: { activo?: boolean; children: ReactNode }) {
  return (
    <span className={`relative z-[1] transition-[scale] duration-200 ease-out ${activo ? "scale-[1.08]" : "group-hover:scale-[1.08]"}`}>
      {children}
    </span>
  );
}

function Globito({ texto, abajo = false }: { texto: string; abajo?: boolean }) {
  return (
    <span
      className={`pointer-events-none absolute z-10 whitespace-nowrap rounded-[14px] bg-white px-2.5 py-1 text-[12px] font-semibold text-[#1a164d] opacity-0 shadow-[0_8px_24px_rgba(26,22,77,0.16)] transition-opacity duration-150 group-hover:opacity-100 dark:bg-[#1a1930] dark:text-white ${
        abajo
          ? "left-1/2 top-full mt-2 -translate-x-1/2"
          : "left-[calc(100%+14px)] top-1/2 -translate-y-1/2"
      }`}
    >
      {abajo ? null : (
        <span className="absolute -left-[5px] top-1/2 h-2.5 w-2.5 -translate-y-1/2 rotate-45 bg-white dark:bg-[#1a1930]" aria-hidden />
      )}
      {texto}
    </span>
  );
}

type Props = {
  inicioHref: string;
  pathname: string;
  onArchivos: () => void;
  onAjustes: () => void;
  onLogout: () => void;
};

export default function PortalBarraLateral({
  inicioHref,
  pathname,
  onArchivos,
  onAjustes,
  onLogout,
}: Props) {
  const menuRef = useRef<HTMLElement>(null);
  const [circulo, setCirculo] = useState(4);
  const [menuTop, setMenuTop] = useState(196);
  const [oscuro, setOscuro] = useState(false);
  const [confirmarSalida, setConfirmarSalida] = useState(false);

  const items: Item[] = [
    { id: "inicio", label: "Inicio", href: inicioHref, active: pathname === "/portal/inicio", icon: "inicio" },
    { id: "archivos", label: "Mis archivos", active: false, onClick: onArchivos, icon: "archivos" },
    {
      id: "decl",
      label: "Declaraciones",
      href: "/portal/cumplimiento",
      active: pathname === "/portal/cumplimiento" || pathname === "/portal/sat",
      icon: "declaraciones",
    },
    {
      id: "hon",
      label: "Honorarios",
      href: "/portal/honorarios",
      active: pathname === "/portal/honorarios",
      icon: "honorarios",
    },
    {
      id: "cfdi",
      label: "CFDI",
      href: "/portal/hacienda/visor",
      active: pathname.startsWith("/portal/hacienda"),
      icon: "cfdi",
    },
  ];

  useEffect(() => {
    const leer = () => setOscuro(calcularDark(window.location.pathname));
    leer();
    window.addEventListener("rdc:theme-change", leer);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", leer);
    return () => {
      window.removeEventListener("rdc:theme-change", leer);
      mq.removeEventListener("change", leer);
    };
  }, [pathname]);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    const activo = menu?.querySelector<HTMLElement>('[data-activo="1"]');
    const medir = () => {
      if (!menu || !activo) return;
      const base = menu.getBoundingClientRect();
      const caja = activo.getBoundingClientRect();
      setCirculo(caja.top - base.top);
    };
    const cabe = () => {
      if (!menu) return;
      const altoMenu = menu.offsetHeight;
      const altoVentana = window.innerHeight;
      const arriba = 22 + 52 + 24 + 96 + 24;
      const abajo = 14 + 46 + 12 + 46 + 24;
      const altoAside = altoVentana - 44;
      setMenuTop(
        altoVentana - arriba - abajo >= altoMenu
          ? Math.max(0, (altoAside - altoMenu) / 2)
          : 196,
      );
    };
    medir();
    cabe();
    window.addEventListener("resize", medir);
    window.addEventListener("resize", cabe);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("resize", cabe);
    };
  }, [pathname]);

  function elegirTema(modo: "light" | "dark") {
    try {
      window.localStorage.setItem(RDC_THEME_KEY, modo);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new CustomEvent("rdc:theme-change"));
    setOscuro(modo === "dark");
  }

  const boton = "group relative z-[1] flex h-9 w-9 items-center justify-center rounded-full text-[#1a164d] dark:text-white";

  return (
    <>
      <aside className="fixed bottom-[22px] left-[24px] top-[22px] z-40 hidden w-[52px] md:block">
        <Link
          href={inicioHref}
          aria-label="RDC Contadores"
          className="group absolute left-0 z-20 h-[52px] w-max"
          style={{ top: 14 + (42 - 52) / 2 - 22 }}
        >
          <span className="rdc-vidrio-fijo pointer-events-none absolute inset-0 rounded-full transition-[scale] duration-200 ease-out group-hover:scale-[1.05]" aria-hidden />
          <span className="relative z-[1] flex h-[52px] items-center gap-2 pl-2 pr-3 transition-[scale] duration-200 ease-out group-hover:scale-[1.05]">
            <img
              src="/icon-192-v2.png"
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-full object-cover"
            />
            <span className="flex flex-col">
              <span className="whitespace-nowrap text-[12px] font-bold leading-none">RDC Contadores</span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-light leading-none text-[#8a8aa0]">Portal del Cliente</span>
            </span>
          </span>
        </Link>

        <div className="rdc-vidrio-fijo absolute left-0 top-[76px] z-10 flex flex-col items-center gap-2 rounded-full p-2">
          <button type="button" aria-label="Modo claro" aria-pressed={!oscuro} onClick={() => elegirTema("light")} className={`group relative flex h-9 w-9 items-center justify-center rounded-full ${oscuro ? "text-[#1a164d] dark:text-white" : "bg-[var(--portal-navy)] text-white"}`}>
            {oscuro ? <HaloHover lleno /> : null}
            <IconoHover><Sol /></IconoHover>
            <Globito texto="Claro" abajo />
          </button>
          <button type="button" aria-label="Modo oscuro" aria-pressed={oscuro} onClick={() => elegirTema("dark")} className={`group relative flex h-9 w-9 items-center justify-center rounded-full ${oscuro ? "bg-[var(--portal-navy)] text-white" : "text-[#1a164d]"}`}>
            {oscuro ? null : <HaloHover lleno />}
            <IconoHover><Luna /></IconoHover>
            <Globito texto="Oscuro" abajo />
          </button>
        </div>

        <nav
          ref={menuRef}
          aria-label="Secciones"
          className="rdc-vidrio-fijo absolute left-0 z-[1] flex flex-col items-center gap-2 rounded-full p-2"
          style={{ top: menuTop }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute z-0 rounded-full bg-[var(--portal-navy)]"
            style={{
              left: 8 - ((36 * 1.08 - 36) / 2),
              top: circulo - (36 * 1.08 - 36) / 2,
              width: 36 * 1.08,
              height: 36 * 1.08,
              transition: "top 0.3s cubic-bezier(0.32, 0.72, 0, 1)",
            }}
          />
          {items.map((item) => {
            const cuerpo = (
              <>
                {item.active ? null : <HaloHover lleno />}
                <span className={item.active ? "text-white" : ""}>
                  <IconoHover activo={item.active}>
                    <Icono tipo={item.icon} activo={item.active} />
                  </IconoHover>
                </span>
                <Globito texto={item.label} />
              </>
            );
            if (item.onClick) {
              return (
                <button key={item.id} type="button" onClick={item.onClick} aria-label={item.label} className={boton} data-activo={item.active ? "1" : undefined}>
                  {cuerpo}
                </button>
              );
            }
            return (
              <Link key={item.id} href={item.href ?? inicioHref} aria-label={item.label} aria-current={item.active ? "page" : undefined} className={boton} data-activo={item.active ? "1" : undefined}>
                {cuerpo}
              </Link>
            );
          })}
        </nav>

        <div className="absolute bottom-0 left-0 z-10 flex w-full flex-col items-center gap-3">
          <button type="button" onClick={onAjustes} aria-label="Ajustes" className="group relative flex h-[46px] w-[46px] items-center justify-center rounded-full rdc-vidrio-fijo text-[#1a164d] dark:text-white">
            <HaloHover />
            <IconoHover><Engrane /></IconoHover>
            <Globito texto="Ajustes" />
          </button>
          <button type="button" onClick={() => setConfirmarSalida(true)} aria-label="Cerrar sesión" className="group relative flex h-[46px] w-[46px] items-center justify-center rounded-full rdc-vidrio-fijo text-[#FF3B30]">
            <HaloHover />
            <IconoHover><Salir /></IconoHover>
            <Globito texto="Cerrar sesión" />
          </button>
        </div>
      </aside>
      <ConfirmDialog
        open={confirmarSalida}
        tono="danger"
        titulo="¿Cerrar sesión?"
        mensaje="Vas a salir del portal en este dispositivo."
        textoConfirmar="Cerrar sesión"
        onCancelar={() => setConfirmarSalida(false)}
        onConfirmar={() => {
          setConfirmarSalida(false);
          onLogout();
        }}
      />
    </>
  );
}
