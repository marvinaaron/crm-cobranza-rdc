"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import PeriodoSelectorMovil from "@/components/admin/PeriodoSelectorMovil";
import PeriodoSelectorTopBar from "@/components/PeriodoSelectorTopBar";
import { useClientes } from "@/context/ClientesContext";
import { badgesPortalCliente } from "@/lib/notificaciones-badges";
import { contarFilasClienteNoLeidas } from "@/lib/notificaciones";
import RegistrarServiceWorker from "@/components/portal/RegistrarServiceWorker";
import AppBadgeSync from "@/components/AppBadgeSync";
import BottomNavPortal from "@/components/portal/BottomNavPortal";
import MiCuentaTabs from "@/components/portal/MiCuentaTabs";
import HaciendaNav from "@/components/portal/HaciendaNav";
import PortalPerfilMenu from "@/components/portal/PortalPerfilMenu";
import PortalCompletaEstado, {
  limpiarAvisoEstadoSesion,
} from "@/components/portal/PortalCompletaEstado";
import PortalInvitarAmigos from "@/components/portal/PortalInvitarAmigos";
import SessionTimeoutGuard from "@/components/SessionTimeoutGuard";
import NotificacionesBell from "@/components/NotificacionesBell";
import NotificacionDetalleHost from "@/components/NotificacionDetalleSheet";
import EdgeSwipeZones from "@/components/EdgeSwipeZones";
import PullToRefresh from "@/components/PullToRefresh";
import PortalEfirmaRecordatorio from "@/components/portal/PortalEfirmaRecordatorio";
import PortalCumpleanosCelebracion from "@/components/portal/PortalCumpleanosCelebracion";
import PortalOnboarding from "@/components/portal/PortalOnboarding";
import PortalPushRequerido from "@/components/portal/PortalPushRequerido";
import PortalBuscador from "@/components/portal/PortalBuscador";
import PortalModoVisorGuard from "@/components/portal/PortalModoVisorGuard";
import Logo from "@/components/publico/Logo";
import {
  destinoPortalPrincipal,
  portalMuestraSituacionFiscal,
} from "@/lib/config-portal-cliente";

const TITULOS_PAGINA: Record<string, string> = {
  "/portal/inicio": "Inicio",
  "/portal/cumplimiento": "Declaraciones",
  "/portal/sat": "Situación fiscal",
  "/portal/hacienda/visor": "Visor fiscal",
  "/portal/hacienda/clientes": "Hacienda · Clientes",
  "/portal/hacienda/proveedores": "Hacienda · Proveedores",
  "/portal/honorarios": "Honorarios",
  "/portal/encargos": "Solicitudes",
  "/portal/perfil": "Ajustes",
};

export default function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { cliente, logout } = usePortalAuth();
  const { perfil, loading: perfilCargando } = usePortalPerfil();
  const {
    irAPeriodoActual,
    irAPeriodoFiscalVigente,
    cumplimiento,
    encargos,
    notificacionesCliente,
  } = useClientes();

  const badges = useMemo(
    () => (cliente ? badgesPortalCliente(cliente, cumplimiento, encargos) : {}),
    [cliente, cumplimiento, encargos]
  );
  const noLeidas = cliente
    ? contarFilasClienteNoLeidas(notificacionesCliente(cliente.id))
    : 0;
  const esCumplimiento = pathname === "/portal/cumplimiento";
  const esHacienda = pathname.startsWith("/portal/hacienda");
  const esHonorarios = pathname === "/portal/honorarios";
  const esPerfil = pathname === "/portal/perfil";
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [perfilDestino, setPerfilDestino] = useState<"archivos" | "datos" | null>(null);
  const [enfocarEstado, setEnfocarEstado] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.backgroundColor;
    const prevBody = body.style.backgroundColor;
    const aplicar = () => {
      const color = html.classList.contains("dark") ? "#0f0e1a" : "#f5f5f9";
      html.style.backgroundColor = color;
      body.style.backgroundColor = color;
    };
    aplicar();
    const obs = new MutationObserver(aplicar);
    obs.observe(html, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("rdc:theme-change", aplicar);
    return () => {
      obs.disconnect();
      window.removeEventListener("rdc:theme-change", aplicar);
      html.style.backgroundColor = prevHtml;
      body.style.backgroundColor = prevBody;
    };
  }, []);
  const [perfilCarpeta, setPerfilCarpeta] = useState<string | null>(null);
  const [scrollHeaderSolido, setScrollHeaderSolido] = useState(false);
  const [headerOculto, setHeaderOculto] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const esInicio = pathname === "/portal/inicio";
  /** Inicio, Honorarios y Declaraciones: el hero empieza en el borde superior. */
  const heroAlTope = esInicio || esHonorarios || esCumplimiento;
  const [colorHero, setColorHero] = useState("#3a3f4b");
  /** Transparente solo en scroll 0; al bajar, blanco. */
  const headerSolido = !heroAlTope || scrollHeaderSolido;

  useEffect(() => {
    setPerfilAbierto(false);
    setPerfilDestino(null);
    setPerfilCarpeta(null);
    setEnfocarEstado(false);
  }, [pathname]);

  useEffect(() => {
    const abrirArchivos = (ev: Event) => {
      const detail = (ev as CustomEvent<{ carpeta?: string }>).detail;
      setPerfilCarpeta(detail?.carpeta ?? null);
      setPerfilDestino("archivos");
      setPerfilAbierto(true);
    };
    window.addEventListener("rdc:abrir-perfil-archivos", abrirArchivos);
    return () =>
      window.removeEventListener("rdc:abrir-perfil-archivos", abrirArchivos);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setReduceMotion(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);

  useEffect(() => {
    let lastY = window.scrollY;
    let acumBajada = 0;
    let oculto = false;
    let solido = heroAlTope ? window.scrollY > 8 : true;
    let frame = 0;

    const publicar = (nextOculto: boolean, nextSolido: boolean) => {
      if (nextOculto !== oculto) {
        oculto = nextOculto;
        setHeaderOculto(nextOculto);
      }
      if (nextSolido !== solido) {
        solido = nextSolido;
        setScrollHeaderSolido(nextSolido);
      }
    };

    const medir = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      const enTope = y <= 8;
      const nextSolido = y > 8;
      let nextOculto = oculto;
      if (enTope) {
        nextOculto = false;
        acumBajada = 0;
      } else if (delta < 0) {
        nextOculto = false;
        acumBajada = 0;
      } else if (delta > 0) {
        acumBajada += delta;
        if (y > 60 && acumBajada > 8) {
          nextOculto = true;
          acumBajada = 0;
        }
      }
      publicar(nextOculto, nextSolido);
    };

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(medir);
    };

    medir();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [heroAlTope]);

  useEffect(() => {
    const leer = () => {
      const c = getComputedStyle(document.documentElement)
        .getPropertyValue("--rdc-hero")
        .trim();
      if (c) setColorHero(c);
    };
    leer();
    window.addEventListener("rdc-hero", leer);
    return () => window.removeEventListener("rdc-hero", leer);
  }, [pathname]);

  /** theme-color: el del hero activo en el borde; blanco al hacer scroll. */
  useEffect(() => {
    const meta =
      document.querySelector('meta[name="theme-color"]') ??
      (() => {
        const m = document.createElement("meta");
        m.setAttribute("name", "theme-color");
        document.head.appendChild(m);
        return m;
      })();
    const sobre = heroAlTope && !headerSolido;
    const oscuro = document.documentElement.classList.contains("dark");
    meta.setAttribute(
      "content",
      sobre ? (esCumplimiento ? colorHero : "#1a164d") : oscuro ? "#0f0e1a" : "#ffffff"
    );
    const onTema = () => {
      const sobreAhora = heroAlTope && !headerSolido;
      const ahora = document.documentElement.classList.contains("dark");
      meta.setAttribute(
        "content",
        sobreAhora ? (esCumplimiento ? colorHero : "#1a164d") : ahora ? "#0f0e1a" : "#ffffff"
      );
    };
    window.addEventListener("rdc:theme-change", onTema);
    return () => window.removeEventListener("rdc:theme-change", onTema);
  }, [heroAlTope, headerSolido, esCumplimiento, colorHero]);

  useEffect(() => {
    if (!cliente) return;
    void fetch("/api/portal/presencia", { method: "POST" }).catch(() => {});
  }, [cliente]);

  // Nombre visible = razón social (el alias solo afecta el saludo de inicio).
  const nombreParaSidebar =
    perfil?.razonSocial?.trim() ||
    cliente?.razonSocial?.trim() ||
    "Mi cuenta";
  const inicialSidebar =
    (perfil?.perfil.nombre?.trim() || nombreParaSidebar).charAt(0).toUpperCase() ||
    "C";
  const avatarUrl = perfil?.perfil.avatarUrl;
  const faltaEstado = !perfilCargando && !!perfil && !perfil.perfil.estado;

  useEffect(() => {
    if (esCumplimiento) return;
    if (esHacienda) {
      irAPeriodoFiscalVigente();
    } else {
      irAPeriodoActual();
    }
  }, [pathname, esCumplimiento, esHacienda, irAPeriodoActual, irAPeriodoFiscalVigente]);

  const onLogout = async () => {
    limpiarAvisoEstadoSesion();
    await logout();
    router.replace("/portal/login");
    router.refresh();
  };

  const abrirPerfil = () => {
    setEnfocarEstado(false);
    setPerfilDestino(null);
    setPerfilAbierto(true);
  };

  const abrirPerfilEstado = () => {
    setPerfilDestino("datos");
    setEnfocarEstado(true);
    setPerfilAbierto(true);
  };

  const tituloPagina =
    TITULOS_PAGINA[pathname] ??
    (pathname.startsWith("/portal/hacienda") ? "Visor fiscal" : "Portal");

  const inicioHref = cliente ? destinoPortalPrincipal(cliente) : "/portal/inicio";

  const overHero = heroAlTope && !headerSolido;

  return (
    <div className="rdc-portal flex min-h-dvh bg-[#f5f5f9]">
      <RegistrarServiceWorker />
      <AppBadgeSync count={noLeidas} />
      <NotificacionDetalleHost />
      {cliente ? <PortalOnboarding clienteId={cliente.id} /> : null}
      {cliente ? <PortalCompletaEstado /> : null}
      {cliente ? <PortalModoVisorGuard cliente={cliente} /> : null}
      {cliente ? <PortalPushRequerido /> : null}
      <PortalEfirmaRecordatorio />
      <PortalCumpleanosCelebracion />
      <SessionTimeoutGuard rutaLogin="/portal/login" onCerrarSesion={() => void logout()} />

      {/* Topbar: transparente sobre el hero; al scroll, blanco con esquinas redondeadas. */}
      <header
        className={`rdc-app-chrome fixed top-0 left-0 right-0 z-30 pt-[env(safe-area-inset-top)] ${
          headerOculto
            ? "-translate-y-full opacity-0 pointer-events-none"
            : "translate-y-0 opacity-100"
        } ${
          overHero
            ? "bg-transparent !bg-transparent shadow-none border-0 rounded-b-[1.75rem] backdrop-blur-none"
            : heroAlTope
              ? "bg-white/90 dark:bg-[#0f0e1a]/85 backdrop-blur-md rounded-b-[1.75rem] shadow-[0_2px_8px_rgba(26,22,77,0.06)]"
              : "bg-white/90 dark:bg-[#0f0e1a]/85 backdrop-blur-md rounded-b-[1.75rem] shadow-[0_2px_8px_rgba(26,22,77,0.06)] lg:bg-[var(--portal-surface)] lg:rounded-none lg:shadow-none lg:border-b lg:border-slate-200/70"
        }`}
        data-inicio-over-hero={overHero ? "1" : undefined}
        style={{
          transition: reduceMotion
            ? "none"
            : `transform ${headerOculto ? "200ms" : "220ms"} ease-out, opacity ${headerOculto ? "200ms" : "220ms"} ease-out, background-color 200ms ease-out, backdrop-filter 200ms ease-out, color 200ms ease-out`,
          ...(overHero
            ? {
                backgroundColor: "transparent",
                backgroundImage: "none",
                backdropFilter: "none",
                WebkitBackdropFilter: "none",
                boxShadow: "none",
              }
            : {}),
        }}
      >
        <div className="relative h-14 flex items-center justify-between gap-2 px-3 lg:px-6">
          <div className="flex items-center gap-1 shrink-0 min-w-0">
            <Link
              href={inicioHref}
              className="flex items-center shrink-0 px-1"
              aria-label="RDC Portal · Inicio"
            >
              <Logo
                mark="r"
                variante={overHero ? "white" : "auto"}
                alto={22}
              />
            </Link>
            {(esHacienda || esHonorarios) && (
              <div className={`lg:hidden ${overHero ? "text-white [&_button]:text-white [&_svg]:text-white" : ""}`}>
                <PeriodoSelectorMovil modoFiscal={esHacienda} acento="navy" />
              </div>
            )}
          </div>

          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-24 lg:static lg:inset-auto lg:pointer-events-auto lg:px-0 lg:flex-1 lg:justify-start lg:min-w-0">
            <p
              className={`text-[15px] lg:text-sm font-semibold lg:font-medium truncate max-w-full transition-colors duration-200 ${
                overHero
                  ? "text-white"
                  : "text-[#1a164d] dark:text-white lg:text-slate-500"
              }`}
            >
              {tituloPagina}
            </p>
          </div>

          <div
            className={`flex items-center gap-0.5 shrink-0 -mr-1 lg:mr-0 lg:gap-2 transition-colors duration-200 ${
              overHero
                ? "text-white [&_button]:text-white [&_svg]:text-white"
                : "text-[#1a164d]"
            }`}
          >
            <div className="hidden lg:block">
              <PortalBuscador variante="barra" />
            </div>
            <div className="lg:hidden">
              <PortalBuscador />
            </div>
            {cliente ? (
              <NotificacionesBell
                destinatario="cliente"
                clienteId={cliente.id}
                tamano="sm"
                tituloModal="Notificaciones"
                escucharEventoGlobal
              />
            ) : (
              <div className="w-9 lg:hidden" aria-hidden />
            )}
            {(esHacienda || esHonorarios) && (
              <div className="hidden lg:block">
                <PeriodoSelectorTopBar
                  modoFiscal={esHacienda}
                  acento="navy"
                />
              </div>
            )}
            <button
              type="button"
              onClick={faltaEstado ? abrirPerfilEstado : abrirPerfil}
              className="flex items-center bg-transparent pl-2 ml-0.5 pr-1 hover:bg-transparent active:bg-transparent focus:bg-transparent focus:outline-none active:opacity-70"
              style={{ WebkitTapHighlightColor: "transparent" }}
              aria-label={
                faltaEstado
                  ? "Completa tu perfil: falta el estado donde vives"
                  : "Abrir mi perfil"
              }
              aria-expanded={perfilAbierto}
              title={nombreParaSidebar}
            >
              <span className="relative">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold overflow-hidden transition-colors duration-200 ${
                    overHero
                      ? "rdc-hero-blanco bg-white text-[#1a164d] ring-2 ring-white"
                      : "bg-[var(--portal-navy-soft)] text-[#1a164d] ring-1 ring-[var(--portal-navy-border)]"
                  } ${
                    esPerfil || perfilAbierto
                      ? "ring-2 ring-[#1a164d]"
                      : ""
                  }`}
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    inicialSidebar
                  )}
                </span>
                {faltaEstado ? (
                  <span
                    className="rdc-estado-pulso pointer-events-none absolute -top-1 -right-1 z-10 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white text-[11px] font-extrabold leading-none"
                    style={{ backgroundColor: "#FFCC00", color: "#1a164d" }}
                    aria-hidden
                  >
                    !
                  </span>
                ) : null}
              </span>
            </button>
          </div>
        </div>
      </header>

      <EdgeSwipeZones
        onSwipeDesdeDerecha={() => {
          if (cliente) {
            window.dispatchEvent(new CustomEvent("rdc:abrir-notificaciones"));
          }
        }}
      />

      <PullToRefresh />

      <PortalPerfilMenu
        open={perfilAbierto}
        onClose={() => {
          setPerfilAbierto(false);
          setPerfilDestino(null);
          setPerfilCarpeta(null);
          setEnfocarEstado(false);
        }}
        destinoInicial={perfilDestino}
        enfocarEstado={enfocarEstado}
        carpetaInicial={perfilCarpeta}
        nombre={nombreParaSidebar}
        email={cliente?.email ?? perfil?.email}
        rfc={cliente?.rfc ?? perfil?.rfc}
        avatarUrl={avatarUrl}
        onLogout={onLogout}
      />

      <main
        data-portal-inicio={heroAlTope ? "1" : undefined}
        className={`rdc-ptr-shift flex-1 w-full min-w-0 max-w-full overflow-x-hidden bg-[#f5f5f9] px-3 min-[431px]:px-4 sm:px-6 lg:px-8 pb-[calc(105px+env(safe-area-inset-bottom))] lg:pb-8 min-h-dvh ${
          heroAlTope ? "pt-0" : "pt-14"
        }`}
      >
        {pathname === "/portal/sat" && cliente && portalMuestraSituacionFiscal(cliente) && (
          <div className="max-w-2xl mx-auto pt-2 lg:pt-3">
            <MiCuentaTabs />
          </div>
        )}
        {esHacienda && (
          <div className="pt-6 lg:pt-4">
            <HaciendaNav variante="pills" />
          </div>
        )}

        {children}
        {esCumplimiento || esHonorarios ? null : (
        <footer
          className={
            esInicio
              ? "mt-8 text-center"
              : "mt-12 border-t border-slate-100 bg-[#f5f5f9] pt-6 text-center"
          }
        >
          {esInicio ? (
            <PortalInvitarAmigos />
          ) : (
            <Link
              href="/aviso-de-privacidad"
              className="text-[13px] font-semibold text-slate-400 hover:text-[var(--portal-navy)]"
            >
              Aviso de privacidad
            </Link>
          )}
        </footer>
        )}
      </main>

      {cliente ? (
        <BottomNavPortal
          badges={badges}
          cliente={cliente}
        />
      ) : null}
    </div>
  );
}
