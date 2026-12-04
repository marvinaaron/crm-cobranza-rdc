"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useClientes } from "@/context/ClientesContext";
import { useEsMovil } from "@/hooks/useEsMovil";
import { useScrollLock } from "@/hooks/useScrollLock";
import { usePresencia } from "@/hooks/usePresencia";
import {
  type Notificacion,
  type DestinatarioNotificacion,
  contarFilasClienteNoLeidas,
  emitirDetalleNotificacion,
  formatRelativoNotif,
  hrefDestinoNotificacion,
  MAX_NOTIFICACIONES_CLIENTE,
  notificacionEnMatrizAdmin,
} from "@/lib/notificaciones";
import { COLORES_TIPO, ETIQUETA_TIPO } from "@/lib/notificaciones-ui";
import PortalCentroNotificaciones from "@/components/portal/PortalCentroNotificaciones";

const UMBRAL_CIERRE_PX = 90;

type Props = {
  destinatario: DestinatarioNotificacion;
  /** Si se pasa, el panel sólo muestra notifs de este cliente. */
  clienteId?: number;
  /** Tonalidad del icono. */
  variante?: "light" | "dark";
  /** Tamaño visual de la campana. */
  tamano?: "md" | "sm";
  /** Si es true, abre como ventana modal centrada en lugar de dropdown. */
  comoModal?: boolean;
  /** Título a mostrar arriba del modal cuando comoModal=true. */
  tituloModal?: string;
  /** Si es true, esta instancia escucha el evento global "rdc:abrir-notificaciones". */
  escucharEventoGlobal?: boolean;
  /** Etiqueta opcional junto al ícono (modo fila del sidebar). */
  etiqueta?: string;
  /** Clases extra para la etiqueta (p. ej. fade de colapso del sidebar). */
  etiquetaClassName?: string;
  /** Override de clases del botón disparador (modo fila del sidebar). */
  claseBoton?: string;
};

const BellIcon = ({ active }: { active: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill={active ? "currentColor" : "none"}
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

export default function NotificacionesBell({
  destinatario,
  clienteId,
  variante = "dark",
  tamano = "md",
  comoModal = false,
  tituloModal,
  escucharEventoGlobal = false,
  etiqueta,
  etiquetaClassName,
  claseBoton,
}: Props) {
  const {
    notificacionesAdmin,
    notificacionesAdminNoLeidas,
    notificacionesCliente,
    marcarNotificacionLeida,
    marcarNotificacionesLeidas,
    borrarNotificaciones,
  } = useClientes();

  const [abierto, setAbierto] = useState(false);
  const montado = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [abrirHacia, setAbrirHacia] = useState<"izquierda" | "derecha">(
    "izquierda"
  );
  const wrapRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);
  const esCliente = destinatario === "cliente";
  const presencia = usePresencia(abierto && esCliente);
  const [origen, setOrigen] = useState("top right");
  const [ancla, setAncla] = useState<{ top: number; right: number } | null>(null);
  const esMovil = useEsMovil();
  const usarModal = comoModal || esMovil;
  useScrollLock((esCliente && presencia.presente) || (abierto && usarModal && !esCliente));

  useEffect(() => {
    if (!abierto || !esCliente) return;
    const r = bellRef.current?.getBoundingClientRect();
    if (!r) return;
    const desk = window.matchMedia("(min-width: 768px)").matches;
    const panelW = desk ? 380 : window.innerWidth;
    const panelH = desk ? window.innerHeight * 0.7 : window.innerHeight * 0.75;
    const panelLeft = desk ? r.right - panelW : 0;
    const panelTop = desk ? r.bottom + 12 : window.innerHeight - panelH;
    const x = r.left + r.width / 2 - panelLeft;
    const y = r.top + r.height / 2 - panelTop;
    setOrigen(`${x}px ${y}px`);
    setAncla(desk ? { top: panelTop, right: Math.max(12, window.innerWidth - r.right) } : null);
  }, [abierto, esCliente]);

  // Decide hacia qué lado abrir el popup según el espacio disponible:
  // si la campana queda más cerca del borde izquierdo del viewport, abre
  // hacia la derecha; en caso contrario (lo habitual: campana en la
  // esquina superior derecha), abre hacia la izquierda.
  function calcularLado(): "izquierda" | "derecha" {
    if (typeof window === "undefined") return "izquierda";
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return "izquierda";
    const ANCHO_POPUP = 360;
    const espacioDerecha = window.innerWidth - rect.right;
    if (rect.left < ANCHO_POPUP - 40 && espacioDerecha > rect.left) {
      return "derecha";
    }
    return "izquierda";
  }

  const lista =
    destinatario === "admin"
      ? clienteId != null
        ? notificacionesAdmin.filter((n) => n.clienteId === clienteId)
        : notificacionesAdmin.filter((n) => notificacionEnMatrizAdmin(n.tipo))
      : clienteId != null
        ? notificacionesCliente(clienteId)
        : [];

  const noLeidas =
    destinatario === "admin"
      ? clienteId != null
        ? notificacionesAdmin.filter(
            (n) => n.clienteId === clienteId && !n.leidaEn
          ).length
        : notificacionesAdminNoLeidas
      : clienteId != null
        ? contarFilasClienteNoLeidas(
            notificacionesCliente(clienteId)
          )
        : 0;

  useEffect(() => {
    if (!abierto || usarModal || esCliente) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [abierto, usarModal, esCliente]);

  useEffect(() => {
    if (!abierto || (!usarModal && !esCliente)) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAbierto(false);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [abierto, usarModal, esCliente]);

  useEffect(() => {
    if (!escucharEventoGlobal) return;
    const onAbrir = () => {
      setAbrirHacia(calcularLado());
      setAbierto(true);
    };
    window.addEventListener("rdc:abrir-notificaciones", onAbrir);
    return () =>
      window.removeEventListener("rdc:abrir-notificaciones", onAbrir);
  }, [escucharEventoGlobal]);

  const tonoBoton = esCliente
    ? "bg-transparent text-inherit hover:bg-transparent active:bg-transparent focus:bg-transparent focus:outline-none active:opacity-70"
    : variante === "light"
      ? "text-white/90 hover:text-white hover:bg-white/10"
      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100";
  const tamañoBoton = tamano === "sm" ? "p-1.5" : "p-2.5";
  const posicionBadge =
    tamano === "sm" ? "-top-1 -right-1" : "-top-0.5 -right-0.5";
  const tamañoBadge =
    tamano === "sm"
      ? "min-w-[16px] h-4 text-[10px]"
      : "min-w-[18px] h-[18px] text-[10px]";

  const esFila = !!etiqueta;
  const insigniaBadge = noLeidas > 0 && (
    <span
      className={
        esCliente
          ? `absolute ${posicionBadge} z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full text-[11px] font-bold leading-none ring-2 ring-white dark:ring-[#0f0e1a]`
          : `absolute ${posicionBadge} z-10 ${tamañoBadge} rounded-full bg-red-500 text-white font-black flex items-center justify-center px-1 ring-2 ring-white`
      }
      style={
        esCliente
          ? {
              backgroundColor: "#FF3B30",
              color: "#ffffff",
              ...(noLeidas > 9 ? { paddingLeft: 4, paddingRight: 4 } : { padding: 0 }),
            }
          : undefined
      }
    >
      {noLeidas > 99 ? "99+" : noLeidas}
    </span>
  );

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (!abierto) setAbrirHacia(calcularLado());
          setAbierto((v) => !v);
        }}
        ref={bellRef}
        className={
          claseBoton ?? `relative ${tamañoBoton} rounded-full transition-opacity ${tonoBoton}`
        }
        style={esCliente ? { WebkitTapHighlightColor: "transparent" } : undefined}
        aria-label="Notificaciones"
      >
        {esFila ? (
          <>
            <span className="w-12 shrink-0 flex items-center justify-center">
              <span className="relative inline-flex">
                <BellIcon active={noLeidas > 0} />
                {insigniaBadge}
              </span>
            </span>
            <span className={etiquetaClassName}>{etiqueta}</span>
          </>
        ) : (
          <>
            <BellIcon active={noLeidas > 0} />
            {insigniaBadge}
          </>
        )}
      </button>

      {abierto && !usarModal && !esCliente && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute ${
            abrirHacia === "derecha" ? "left-0" : "right-0"
          } mt-2 w-[360px] max-w-[min(92vw,360px)] max-h-[70vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-100 dark:border-white/10 z-[60] overflow-hidden flex flex-col`}
        >
          <PanelInterior
            destinatario={destinatario}
            clienteId={clienteId}
            tituloModal={tituloModal}
            noLeidas={noLeidas}
            lista={lista}
            onMarcarLeida={marcarNotificacionLeida}
            onMarcarTodas={() =>
              marcarNotificacionesLeidas(destinatario, clienteId)
            }
            onBorrarTodas={() => {
              if (
                window.confirm(
                  "¿Borrar todas las notificaciones? Esta acción no se puede deshacer."
                )
              ) {
                borrarNotificaciones(destinatario, clienteId);
              }
            }}
            onCerrar={() => setAbierto(false)}
          />
        </div>
      )}

      {montado &&
        abierto &&
        usarModal &&
        !esCliente &&
        createPortal(
          <BottomSheetNotificaciones
            destinatario={destinatario}
            clienteId={clienteId}
            tituloModal={tituloModal}
            noLeidas={noLeidas}
            lista={lista}
            onMarcarLeida={marcarNotificacionLeida}
            onMarcarTodas={() =>
              marcarNotificacionesLeidas(destinatario, clienteId)
            }
            onBorrarTodas={() => {
              if (
                window.confirm(
                  "¿Borrar todas las notificaciones? Esta acción no se puede deshacer."
                )
              ) {
                borrarNotificaciones(destinatario, clienteId);
              }
            }}
            onCerrar={() => setAbierto(false)}
            esMovil={esMovil}
          />,
          document.body
        )}

      {montado &&
        presencia.presente &&
        esCliente &&
        createPortal(
          <div className="rdc-notif-hoja fixed inset-0 z-[100] flex flex-col justify-end">
            <button
              type="button"
              className={`absolute inset-0 ${ancla ? "" : "rdc-scrim"} ${presencia.saliendo ? "rdc-saliendo" : ""}`}
              aria-label="Cerrar"
              onClick={() => setAbierto(false)}
              style={
                ancla
                  ? {
                      background: `radial-gradient(560px 460px at calc(100% - ${ancla.right + 12}px) ${Math.max(8, ancla.top - 16)}px, rgba(0,0,0,0.25), rgba(0,0,0,0) 72%)`,
                      backdropFilter: "none",
                      WebkitBackdropFilter: "none",
                    }
                  : undefined
              }
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label={tituloModal ?? "Notificaciones"}
              className={`rdc-notif-panel rdc-portal relative flex h-[75dvh] max-h-[75dvh] min-h-[75dvh] w-full max-w-none shrink-0 flex-col overflow-hidden rounded-t-[20px] bg-[#f5f5f9] dark:bg-[#0f0e1a] ${
                presencia.saliendo ? "rdc-saliendo" : ""
              }`}
              style={{
                ...(ancla
                  ? { position: "fixed" as const, top: ancla.top, right: ancla.right, width: 380 }
                  : {}),
                transformOrigin: origen,
                transform:
                  typeof window !== "undefined" &&
                  window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "none"
                    : presencia.visible
                      ? "scale(1)"
                      : "scale(0.08)",
                opacity: presencia.visible ? 1 : 0,
                transition:
                  typeof window !== "undefined" &&
                  window.matchMedia("(prefers-reduced-motion: reduce)").matches
                    ? "opacity 0.15s ease"
                    : "transform 0.35s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.2s ease",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <PortalCentroNotificaciones
                lista={lista}
                onMarcarLeida={marcarNotificacionLeida}
                onMarcarTodas={() =>
                  marcarNotificacionesLeidas(destinatario, clienteId)
                }
                onBorrarTodas={() => {
                  if (
                    window.confirm(
                      "¿Borrar todas las notificaciones? Esta acción no se puede deshacer."
                    )
                  ) {
                    borrarNotificaciones(destinatario, clienteId);
                  }
                }}
                onCerrar={() => setAbierto(false)}
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function BottomSheetNotificaciones({
  destinatario,
  clienteId,
  tituloModal,
  noLeidas,
  lista,
  onMarcarLeida,
  onMarcarTodas,
  onBorrarTodas,
  onCerrar,
  esMovil,
}: {
  destinatario: DestinatarioNotificacion;
  clienteId?: number;
  tituloModal?: string;
  noLeidas: number;
  lista: Notificacion[];
  onMarcarLeida: (id: string) => void;
  onMarcarTodas: () => void;
  onBorrarTodas: () => void;
  onCerrar: () => void;
  esMovil: boolean;
}) {
  const [arrastrandoY, setArrastrandoY] = useState(0);
  const [animado, setAnimado] = useState(false);
  const inicioYRef = useRef<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimado(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const cerrarConAnimacion = () => {
    setAnimado(false);
    setTimeout(() => onCerrar(), 220);
  };

  const handleTouchStart: React.TouchEventHandler<HTMLDivElement> = (e) => {
    if (!esMovil) return;
    inicioYRef.current = e.touches[0].clientY;
  };
  const handleTouchMove: React.TouchEventHandler<HTMLDivElement> = (e) => {
    if (!esMovil || inicioYRef.current == null) return;
    const dy = e.touches[0].clientY - inicioYRef.current;
    if (dy > 0) {
      setArrastrandoY(dy);
    }
  };
  const handleTouchEnd: React.TouchEventHandler<HTMLDivElement> = () => {
    if (!esMovil) return;
    if (arrastrandoY > UMBRAL_CIERRE_PX) {
      cerrarConAnimacion();
    } else {
      setArrastrandoY(0);
    }
    inicioYRef.current = null;
  };

  const fondoOpacidad = animado
    ? Math.max(0.1, 0.45 - arrastrandoY / 600)
    : 0;

  const traduccion = animado ? arrastrandoY : 600;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-8"
      style={{
        backgroundColor: `rgba(15, 23, 42, ${fondoOpacidad})`,
        backdropFilter: animado ? "blur(4px)" : "blur(0px)",
        WebkitBackdropFilter: animado ? "blur(4px)" : "blur(0px)",
        transition: "background-color 220ms ease, backdrop-filter 220ms ease",
      }}
      onClick={(e) => {
        e.stopPropagation();
        cerrarConAnimacion();
      }}
    >
      <div
        ref={sheetRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full sm:max-w-md h-[82vh] sm:h-auto sm:max-h-[85vh] bg-white dark:bg-slate-900 rdc-sheet-up sm:rounded-2xl shadow-[0_-20px_60px_rgba(15,23,42,0.18)] sm:shadow-2xl border border-slate-100 dark:border-white/10 overflow-hidden flex flex-col"
        style={{
          transform: `translateY(${traduccion}px)`,
          transition:
            inicioYRef.current != null
              ? "none"
              : "transform 260ms cubic-bezier(0.32, 0.72, 0, 1)",
          paddingBottom: "env(safe-area-inset-bottom)",
        }}
      >
        <div
          className="pt-2 pb-1 flex justify-center sm:hidden touch-none"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          <span className="h-1.5 w-12 rounded-full bg-slate-200 dark:bg-white/20" />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            cerrarConAnimacion();
          }}
          className="absolute top-3 right-3 p-2 rounded-full text-slate-400 hover:bg-red-50 hover:text-red-500 active:bg-red-100 active:text-red-600 z-10 flex items-center justify-center transition-colors"
          aria-label="Cerrar"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        <div
          ref={scrollRef}
          data-rdc-scroll-allow
          className="flex-1 overflow-hidden flex flex-col"
        >
          <PanelInterior
            destinatario={destinatario}
            clienteId={clienteId}
            tituloModal={tituloModal}
            noLeidas={noLeidas}
            lista={lista}
            onMarcarLeida={onMarcarLeida}
            onMarcarTodas={onMarcarTodas}
            onBorrarTodas={onBorrarTodas}
            onCerrar={cerrarConAnimacion}
          />
        </div>
      </div>
    </div>
  );
}

function PanelInterior({
  tituloModal,
  noLeidas,
  lista,
  onMarcarLeida,
  onMarcarTodas,
  onBorrarTodas,
  onCerrar,
}: {
  destinatario: DestinatarioNotificacion;
  clienteId?: number;
  tituloModal?: string;
  noLeidas: number;
  lista: Notificacion[];
  onMarcarLeida: (id: string) => void;
  onMarcarTodas: () => void;
  onBorrarTodas: () => void;
  onCerrar: () => void;
}) {
  const router = useRouter();
  const visibles = lista.slice(0, MAX_NOTIFICACIONES_CLIENTE);

  return (
    <>
      <header className="px-5 py-4 border-b border-slate-100 dark:border-white/10 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-white/5 pr-12">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400">
            {tituloModal ?? "Notificaciones"}
          </p>
          <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
            {noLeidas > 0 ? `${noLeidas} sin leer` : "Estás al día"}
          </p>
        </div>
        {(noLeidas > 0 || lista.length > 0) && (
          <div className="flex items-center gap-3 shrink-0">
            {noLeidas > 0 && (
              <button
                type="button"
                onClick={onMarcarTodas}
                className="text-[10px] font-black uppercase tracking-widest text-indigo-600 dark:text-indigo-300 hover:text-indigo-800"
              >
                Marcar todas
              </button>
            )}
            {lista.length > 0 && (
              <button
                type="button"
                onClick={onBorrarTodas}
                className="text-[10px] font-black uppercase tracking-widest text-red-500 hover:text-red-700"
              >
                Borrar todas
              </button>
            )}
          </div>
        )}
      </header>

      <div className="overflow-y-auto flex-1">
        {visibles.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs font-bold text-slate-400">
            Sin notificaciones todavía.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-white/10">
            {visibles.map((n) => {
              const contenido = (
                <div className="flex gap-3 items-start">
                  <span
                    className={`mt-0.5 text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full shrink-0 ${COLORES_TIPO[n.tipo]}`}
                  >
                    {ETIQUETA_TIPO[n.tipo]}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs leading-snug ${n.leidaEn ? "font-bold text-slate-600 dark:text-slate-300" : "font-black text-slate-900 dark:text-white"}`}
                    >
                      {n.titulo}
                    </p>
                    {n.detalle && (
                      <p className="whitespace-pre-line text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {n.detalle}
                      </p>
                    )}
                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest">
                      {formatRelativoNotif(n.createdAt)}
                    </p>
                  </div>
                  {!n.leidaEn && (
                    <span className="w-2 h-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                  )}
                </div>
              );

              const handleClick = () => {
                if (!n.leidaEn) onMarcarLeida(n.id);
                onCerrar();
                emitirDetalleNotificacion(n);
                router.push(hrefDestinoNotificacion(n), { scroll: false });
              };

              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={handleClick}
                    className="block w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors"
                  >
                    {contenido}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
