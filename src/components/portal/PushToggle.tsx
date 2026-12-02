"use client";

import { useEffect, useState } from "react";
import {
  activarPushParaCliente,
  desactivarPushParaCliente,
  estadoPermisoPush,
  pushSoportado,
  registrarServiceWorker,
} from "@/lib/push/client";

type Estado = "cargando" | "no-soportado" | "denegado" | "inactivo" | "activo";

async function mostrarNotificacionDePrueba() {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return { ok: false as const, razon: "no-soportado" as const };
  }
  let permiso = Notification.permission;
  if (permiso === "default") {
    permiso = await Notification.requestPermission();
  }
  if (permiso !== "granted") {
    return { ok: false as const, razon: "denegado" as const };
  }

  const titulo = "RDC Contadores";
  const opciones: NotificationOptions = {
    body: "Así se ven tus avisos del portal.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    tag: "rdc-prueba",
  };

  try {
    const reg = await registrarServiceWorker();
    if (reg?.showNotification) {
      await reg.showNotification(titulo, opciones);
      return { ok: true as const };
    }
  } catch {
    /* fallback abajo */
  }

  try {
    // eslint-disable-next-line no-new
    new Notification(titulo, opciones);
    return { ok: true as const };
  } catch {
    return { ok: false as const, razon: "error" as const };
  }
}

/**
 * Preferencias de notificaciones push del portal.
 * Botones claros según estado + prueba visual.
 */
export default function PushToggle() {
  const [estado, setEstado] = useState<Estado>("cargando");
  const [trabajando, setTrabajando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    (async () => {
      if (!pushSoportado()) {
        if (activo) setEstado("no-soportado");
        return;
      }
      const permiso = estadoPermisoPush();
      if (permiso === "denied") {
        if (activo) setEstado("denegado");
        return;
      }
      const reg = await registrarServiceWorker();
      const sub = await reg?.pushManager.getSubscription();
      if (!activo) return;
      setEstado(sub ? "activo" : "inactivo");
    })();
    return () => {
      activo = false;
    };
  }, []);

  const handleActivar = async () => {
    setTrabajando(true);
    setMensaje(null);
    const r = await activarPushParaCliente();
    setTrabajando(false);
    if (r.ok) {
      setEstado("activo");
      setMensaje(
        r.mensaje === "creada"
          ? "Notificaciones activadas en este dispositivo."
          : "Este dispositivo ya estaba suscrito."
      );
    } else if (r.razon === "denegado") {
      setEstado("denegado");
      setMensaje(
        "El navegador bloqueó las notificaciones. Actívalas en los permisos del sitio."
      );
    } else if (r.razon === "no-soportado") {
      setEstado("no-soportado");
    } else {
      setMensaje("No fue posible activar las notificaciones. Intenta de nuevo.");
    }
  };

  const handleDesactivar = async () => {
    setTrabajando(true);
    setMensaje(null);
    const ok = await desactivarPushParaCliente();
    setTrabajando(false);
    if (ok) {
      setEstado("inactivo");
      setMensaje("Notificaciones desactivadas en este dispositivo.");
    } else {
      setMensaje("No se pudo desactivar. Intenta recargar la página.");
    }
  };

  const handleProbar = async () => {
    setProbando(true);
    setMensaje(null);
    const r = await mostrarNotificacionDePrueba();
    setProbando(false);
    if (r.ok) {
      setMensaje("Listo: revisa la notificación de prueba.");
    } else if (r.razon === "denegado") {
      setMensaje("Primero activa las notificaciones para poder probarlas.");
    } else if (r.razon === "no-soportado") {
      setMensaje("Este navegador no muestra notificaciones.");
    } else {
      setMensaje("No se pudo mostrar la notificación de prueba.");
    }
  };

  if (estado === "cargando") {
    return <p className="text-sm text-slate-500">Cargando preferencias…</p>;
  }

  const activas = estado === "activo";

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
            Notificaciones push
          </h3>
          <p className="text-[12px] font-medium text-slate-500 mt-1 leading-relaxed">
            Avisos de facturas, pagos y vencimientos aunque no tengas el portal abierto.
          </p>
        </div>
        <span
          className={`shrink-0 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold ${
            activas
              ? "bg-emerald-50 text-emerald-700"
              : estado === "denegado" || estado === "no-soportado"
                ? "bg-rose-50 text-rose-700"
                : "bg-slate-100 text-slate-600"
          }`}
        >
          {activas
            ? "Activas"
            : estado === "denegado"
              ? "Bloqueadas"
              : estado === "no-soportado"
                ? "No disponible"
                : "Inactivas"}
        </span>
      </div>

      {mensaje ? (
        <p
          className={`text-xs font-semibold ${
            activas || mensaje.startsWith("Listo")
              ? "text-emerald-700"
              : "text-slate-600"
          }`}
        >
          {mensaje}
        </p>
      ) : null}

      {estado === "no-soportado" ? (
        <p className="text-xs text-rose-700 leading-relaxed">
          Este navegador no soporta notificaciones push. En iPhone, instala el portal
          en la pantalla de inicio.
        </p>
      ) : estado === "denegado" ? (
        <p className="text-xs text-rose-700 leading-relaxed">
          Las notificaciones están bloqueadas. Abre los permisos del navegador y
          permite avisos para este sitio.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {activas ? (
            <button
              type="button"
              disabled={trabajando || probando}
              onClick={() => void handleDesactivar()}
              className="w-full py-3 rounded-xl text-[14px] font-semibold ring-1 ring-slate-200 bg-white text-slate-700 disabled:opacity-50"
            >
              {trabajando ? "Desactivando…" : "Desactivar notificaciones"}
            </button>
          ) : (
            <button
              type="button"
              disabled={trabajando || probando}
              onClick={() => void handleActivar()}
              className="w-full py-3 rounded-xl text-[14px] font-semibold bg-[var(--portal-navy)] text-white disabled:opacity-50"
            >
              {trabajando ? "Activando…" : "Activar notificaciones"}
            </button>
          )}
          <button
            type="button"
            disabled={trabajando || probando || !activas}
            onClick={() => void handleProbar()}
            className="w-full py-3 rounded-xl text-[14px] font-semibold bg-[var(--portal-navy-soft)] text-[var(--portal-navy)] disabled:opacity-50"
          >
            {probando ? "Enviando prueba…" : "Probar notificaciones"}
          </button>
        </div>
      )}
    </div>
  );
}
