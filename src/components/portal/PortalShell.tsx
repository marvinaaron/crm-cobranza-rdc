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
import RegistrarServiceWorker from "@/components/portal/RegistrarServiceWorker";
import AppBadgeSync from "@/components/AppBadgeSync";
import BottomNavPortal from "@/components/portal/BottomNavPortal";
import MiCuentaTabs from "@/components/portal/MiCuentaTabs";
import HaciendaNav from "@/components/portal/HaciendaNav";
import PortalPerfilMenu from "@/components/portal/PortalPerfilMenu";
import PortalCompletaEstado, {
  limpiarAvisoEstadoSesion,
} from "@/components/portal/PortalCompletaEstado";
import { compartirSitioRdc } from "@/components/portal/PortalEnlacesUtilidad";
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
    notificacionesClienteNoLeidas,
  } = useClientes();

  const badges = useMemo(
    () => (cliente ? badgesPortalCliente(cliente, cumplimiento, encargos) : {}),
    [cliente, cumplimiento, encargos]
  );
  const noLeidas = cliente ? notificacionesClienteNoLeidas(cliente.id) : 0;
  const esCumplimiento = pathname === "/portal/cumplimiento";
  const esHacienda = pathname.startsWith("/portal/hacienda");
  const esHonorarios = pathname === "/portal/honorarios";
  const esPerfil = pathname === "/portal/perfil";
  const esMiCuenta =
    pathname === "/portal/cumplimiento" ||
    pathname === "/portal/sat";
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [perfilDestino, setPerfilDestino] = useState<"archivos" | "datos" | null>(null);
  const [enfocarEstado, setEnfocarEstado] = useState(false);
  const [invitacionCopiada, setInvitacionCopiada] = useState(false);
  const [perfilCarpeta, setPerfilCarpeta] = useState<string | null>(null);
  const [scrollHeaderSolido, setScrollHeaderSolido] = useState(false);
  const esInicio = pathname === "/portal/inicio";
  /** En Inicio solo opaco con scrollY ≥ 10; en el resto siempre sólido. */
  const headerSolido = !esInicio || scrollHeaderSolido;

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
    if (!esInicio) {
      setScrollHeaderSolido(false);
      return;
    }
    const onScroll = () => {
      setScrollHeaderSolido(window.scrollY >= 10);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [esInicio]);

  /** theme-color: navy en Inicio (hero edge-to-edge); claro en el resto. */
  useEffect(() => {
    const meta =
      document.querySelector('meta[name="theme-color"]') ??
      (() => {
        const m = document.createElement("meta");
        m.setAttribute("name", "theme-color");
        document.head.appendChild(m);
        return m;
      })();
    meta.setAttribute(
      "content",
      esInicio && !headerSolido ? "#1a164d" : "#ffffff"
    );
  }, [esInicio, headerSolido]);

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

  async function invitarAmigos() {
    const resultado = await compartirSitioRdc();
    if (resultado !== "copied") return;
    setInvitacionCopiada(true);
    window.setTimeout(() => setInvitacionCopiada(false), 2000);
  }

  const tituloPagina =
    TITULOS_PAGINA[pathname] ??
    (pathname.startsWith("/portal/hacienda") ? "Visor fiscal" : "Portal");

  const inicioHref = cliente ? destinoPortalPrincipal(cliente) : "/portal/inicio";

  const overHero = esInicio && !headerSolido;

  return (
    <div className="rdc-portal flex min-h-dvh bg-[#f5f5f9]">
      {/* Overscroll iOS: franja navy solo arriba del hero, no en el body. */}
      {esInicio ? (
        <div
          className="pointer-events-none fixed inset-x-0 top-0 z-[1] h-[calc(env(safe-area-inset-top)+3.5rem)] bg-[#1a164d]"
          aria-hidden
        />
      ) : null}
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

      {/* Topbar: en Inicio transparente sobre navy del hero; al scrollY ≥ 10 blanco/90 */}
      <header
        className={`rdc-app-chrome fixed top-0 left-0 right-0 z-30 pt-[env(safe-area-inset-top)] transition-[background-color,backdrop-filter,box-shadow,color] duration-200 ${
          overHero
            ? "bg-transparent !bg-transparent shadow-none border-0 rounded-none backdrop-blur-none"
            : esInicio
              ? "bg-white/90 dark:bg-[#242426]/90 backdrop-blur-md rounded-b-[1.75rem] shadow-[0_2px_8px_rgba(26,22,77,0.06)] lg:rounded-none"
              : "bg-white dark:bg-[#242426] rounded-b-[1.75rem] shadow-[0_2px_8px_rgba(26,22,77,0.06)] lg:bg-[var(--portal-surface)] lg:rounded-none lg:shadow-none lg:border-b lg:border-slate-200/70"
        }`}
        data-inicio-over-hero={overHero ? "1" : undefined}
        style={
          overHero
            ? {
                backgroundColor: "transparent",
                backgroundImage: "none",
                backdropFilter: "none",
                WebkitBackdropFilter: "none",
                boxShadow: "none",
              }
            : undefined
        }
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
            {(esCumplimiento || esHacienda || esHonorarios) && (
              <div className="lg:hidden">
                <PeriodoSelectorMovil modoFiscal={esCumplimiento || esHacienda} acento="navy" />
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
            {(esCumplimiento || esHacienda || esHonorarios) && (
              <div className="hidden lg:block">
                <PeriodoSelectorTopBar
                  modoFiscal={esCumplimiento || esHacienda}
                  acento="navy"
                />
              </div>
            )}
            <button
              type="button"
              onClick={faltaEstado ? abrirPerfilEstado : abrirPerfil}
              className="flex items-center pl-2 ml-0.5 pr-1"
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
                      ? "bg-white text-[#1a164d] ring-2 ring-white"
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
        className={`rdc-ptr-shift flex-1 w-full min-w-0 max-w-full overflow-x-hidden bg-[#f5f5f9] px-4 sm:px-6 lg:px-8 pb-[calc(105px+env(safe-area-inset-bottom))] lg:pb-8 min-h-dvh ${
          esInicio ? "pt-0" : "pt-14"
        }`}
      >
        {esMiCuenta && cliente && portalMuestraSituacionFiscal(cliente) && (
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
        <footer
          className={
            esInicio
              ? "mt-8 text-center"
              : "mt-12 border-t border-slate-100 bg-[#f5f5f9] pt-6 text-center"
          }
        >
          {esInicio ? (
            <button
              type="button"
              onClick={() => void invitarAmigos()}
              className="text-[13px] font-semibold text-slate-400 hover:text-[var(--portal-navy)]"
            >
              <span className="block">
                {invitacionCopiada ? "Liga copiada" : "Invitar amigos"}
              </span>
              <span className="mt-0.5 block text-[11px] font-medium">
                Comparte rdcontadores.com
              </span>
            </button>
          ) : (
            <Link
              href="/aviso-de-privacidad"
              className="text-[13px] font-semibold text-slate-400 hover:text-[var(--portal-navy)]"
            >
              Aviso de privacidad
            </Link>
          )}
        </footer>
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
