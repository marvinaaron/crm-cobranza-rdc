"use client";

import { useCallback, useEffect, useState } from "react";
import { usePrefiereSinMovimiento } from "@/components/portal/PortalCelebracionPago";
import { getPeriodoHoy, type Cliente } from "@/lib/clientes";
import { calcularCobroHonorarios } from "@/lib/stripe-honorarios";
import {
  contarMesesTardeOPendientes,
  diaVencimientoPlan,
  etiquetaProximoCobro,
  honorarioPlanMensual,
  type SuscripcionHonorariosPublica,
} from "@/lib/stripe-suscripcion";
import { fmtMxn } from "@/components/portal/portal-ui";
import { StripeWordmark } from "@/components/publico/PaymentMethodLogos";

const OCULTA_MS = 30 * 24 * 60 * 60 * 1000;

function claveOculta(clienteId: number) {
  return `rdc-pago-auto-oculto:${clienteId}`;
}

export function useSuscripcionHonorarios(clienteId: number) {
  const [suscripcion, setSuscripcion] = useState<SuscripcionHonorariosPublica | null>(null);
  const [lista, setLista] = useState(false);

  const recargar = useCallback(async () => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("suscripcion_session_id");
    const url = sessionId
      ? `/api/stripe/suscripcion?session_id=${encodeURIComponent(sessionId)}`
      : "/api/stripe/suscripcion";
    try {
      const res = await fetch(url);
      const data = (await res.json()) as { suscripcion?: SuscripcionHonorariosPublica | null };
      setSuscripcion(data.suscripcion ?? null);
    } catch {
      setSuscripcion(null);
    } finally {
      setLista(true);
      if (sessionId) {
        params.delete("suscripcion_session_id");
        const resto = params.toString();
        window.history.replaceState({}, "", `${window.location.pathname}${resto ? `?${resto}` : ""}`);
      }
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [clienteId, recargar]);

  return { suscripcion, lista, recargar };
}

export async function abrirPortalStripe(): Promise<string | null> {
  const res = await fetch("/api/stripe/portal", { method: "POST" });
  const data = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !data.url) return data.error ?? "No se pudo abrir Stripe.";
  window.location.href = data.url;
  return null;
}

export function pastillaPagoAutomatico(suscripcion: SuscripcionHonorariosPublica | null): string | null {
  if (!suscripcion || (suscripcion.estado !== "activo" && suscripcion.estado !== "pausado")) {
    return null;
  }
  const cuando = etiquetaProximoCobro(suscripcion.proximoCobro);
  if (suscripcion.estado === "pausado") return "Pago automático en pausa";
  return cuando ? `Pago automático activo · próximo cobro ${cuando}` : "Pago automático activo";
}

function IconoRepetir() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M17 1l4 4-4 4" />
      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
      <path d="M7 23l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

export function OfertaPagoAutomatico({
  cliente,
  suscripcion,
}: {
  cliente: Cliente;
  suscripcion: SuscripcionHonorariosPublica | null;
}) {
  const [oculta, setOculta] = useState<boolean | null>(null);
  const quieto = usePrefiereSinMovimiento();
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const dia = diaVencimientoPlan(cliente, getPeriodoHoy());
  const total = calcularCobroHonorarios(honorarioPlanMensual(cliente)).total;
  const activa = suscripcion?.estado === "activo" || suscripcion?.estado === "pausado";
  const califica = contarMesesTardeOPendientes(cliente) >= 2;

  useEffect(() => {
    try {
      const hasta = Number(localStorage.getItem(claveOculta(cliente.id)) || 0);
      setOculta(hasta > Date.now());
    } catch {
      setOculta(false);
    }
  }, [cliente.id]);

  if (oculta == null || activa || !califica || oculta || total <= 0) return null;

  async function activar() {
    setCargando(true);
    setError(null);
    try {
      const res = await fetch("/api/stripe/suscripcion", { method: "POST" });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "No se pudo abrir Stripe.");
        setCargando(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("No se pudo abrir Stripe.");
      setCargando(false);
    }
  }

  const ahora = new Date();
  let mesIdx = ahora.getMonth();
  if (ahora.getDate() > dia) mesIdx = (mesIdx + 1) % 12;
  const mesCorto = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"][mesIdx];
  const mesBajo = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][mesIdx];

  return (
    <div
      className="rounded-[18px] p-[1.5px] shadow-[0_6px_24px_rgba(99,91,255,0.18)] md:col-span-12 md:order-4"
      style={{
        backgroundImage: "linear-gradient(135deg, #635BFF, #a78bfa, #7c3aed, #635BFF)",
        backgroundSize: quieto ? "100% 100%" : "300% 300%",
        animation: quieto ? "none" : "rdc-borde-auto 6s ease-in-out infinite",
      }}
    >
    <div
      className="relative overflow-hidden rounded-[16.5px] bg-white p-4"
      style={{
        backgroundImage:
          "radial-gradient(140px 90px at 100% 0%, #EEEDFF 0%, transparent 70%)",
      }}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EEEDFF] text-[#635BFF]">
          <IconoRepetir />
        </span>
        <p className="min-w-0 flex-1 pt-2 text-[16px] font-bold text-[#1a164d]">
          Activa tu pago automático
        </p>
        <span className="shrink-0 rounded-full bg-[#EEEDFF] px-2 py-0.5 text-[11px] font-semibold text-[#635BFF]">
          Nuevo
        </span>
      </div>
      <p className="mt-3 text-[14px] leading-snug text-[#1a164d]">
        Olvídate de las fechas: cada mes se cobra tu honorario solo, el día {dia}, y siempre estarás al corriente.
      </p>
      <ul className="mt-3 space-y-1.5">
        {[
          "Nunca más pagos tarde",
          "Sin recordatorios ni transferencias cada mes",
          "Cancela o pausa cuando quieras, sin costo",
        ].map((texto) => (
          <li key={texto} className="flex items-center gap-2 text-[13px] text-[#1a164d]">
            <span className="text-[14px] font-bold text-[#2f9e6b]" aria-hidden>
              ✓
            </span>
            {texto}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#f5f5f9] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg bg-white text-[#1a164d]">
            <span className="text-[8px] font-bold leading-none tracking-wide">{mesCorto}</span>
            <span className="text-[16px] font-bold leading-none tabular-nums">{dia}</span>
          </span>
          <span className="text-[13px] font-medium text-[#1a164d]">
            Próximo cobro: {dia} {mesBajo}
          </span>
        </div>
        <span className="shrink-0 text-[14px] font-semibold text-[#1a164d]">
          {fmtMxn(total, 2)} / mes
        </span>
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-1.5 text-[12px] leading-snug text-[#8a8aa0]">
        <span>🔒 Tu tarjeta se guarda en</span>
        <StripeWordmark className="text-[13px] font-semibold text-[#8a8aa0]" />
        <span>. RDC Contadores nunca la ve.</span>
      </p>
      <button
        type="button"
        onClick={() => void activar()}
        disabled={cargando}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#635BFF] text-[15px] font-semibold text-white disabled:opacity-60"
      >
        <IconoRepetir />
        {cargando ? "Abriendo Stripe…" : "Activar pago automático"}
      </button>
      <p className="mt-2 text-center text-[12px] text-[#8a8aa0]">
        Toma menos de 1 minuto · Cancela cuando quieras
      </p>
      {error ? <p className="mt-2 text-center text-[12px] text-[#c0392b]">{error}</p> : null}
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(claveOculta(cliente.id), String(Date.now() + OCULTA_MS));
          } catch {
            /* el enlace igual oculta esta visita */
          }
          setOculta(true);
        }}
        className="mt-2 w-full text-center text-[12px] font-medium text-[#8a8aa0]"
      >
        Ahora no
      </button>
    </div>
    <style>{`@keyframes rdc-borde-auto{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}@media (prefers-reduced-motion:reduce){.rdc-borde-auto{animation:none}}`}</style>
    </div>
  );
}

export function AvisoCobroFallido({
  suscripcion,
}: {
  suscripcion: SuscripcionHonorariosPublica | null;
}) {
  const [error, setError] = useState<string | null>(null);
  if (!suscripcion?.cobroFallido || suscripcion.estado === "cancelado") return null;
  return (
    <div className="rounded-2xl bg-[#FFF4E8] px-4 py-3 md:col-span-12 md:order-1">
      <p className="text-[14px] font-semibold text-[#F28C28]">
        No pudimos cobrar tu tarjeta. Actualízala en Stripe
      </p>
      <button
        type="button"
        onClick={() => {
          setError(null);
          void abrirPortalStripe().then((msg) => {
            if (msg) setError(msg);
          });
        }}
        className="mt-2 inline-flex h-10 items-center rounded-xl bg-[#F28C28] px-4 text-[13px] font-semibold text-white"
      >
        Actualizar tarjeta
      </button>
      {error ? <p className="mt-2 text-[12px] text-[#c0392b]">{error}</p> : null}
    </div>
  );
}

export function FilaAdministrarPagoAutomatico() {
  const [error, setError] = useState<string | null>(null);
  const [fila, setFila] = useState<SuscripcionHonorariosPublica | null>(null);

  useEffect(() => {
    let vivo = true;
    void fetch("/api/stripe/suscripcion")
      .then(async (res) => {
        const data = (await res.json()) as { suscripcion?: SuscripcionHonorariosPublica | null };
        if (vivo) setFila(data.suscripcion ?? null);
      })
      .catch(() => {
        if (vivo) setFila(null);
      });
    return () => {
      vivo = false;
    };
  }, []);

  if (!fila || (fila.estado !== "activo" && fila.estado !== "pausado")) return null;

  return (
    <div className="flex w-full items-center gap-3 px-3.5 py-3.5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EEEDFF] text-[#635BFF]">
        <IconoRepetir />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-slate-900 dark:text-white">
          Pago automático
        </span>
        {error ? (
          <span className="block text-[12px] font-medium text-[#c0392b]">{error}</span>
        ) : (
          <span className="block text-[12px] font-medium text-slate-400">
            {fila.estado === "pausado" ? "En pausa" : "Activo"}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={() => {
          setError(null);
          void abrirPortalStripe().then((msg) => {
            if (msg) setError(msg);
          });
        }}
        className="shrink-0 text-[13px] font-semibold text-[#635BFF]"
      >
        Administrar en Stripe
      </button>
    </div>
  );
}

export function EnlacePagoAutomatico({ cliente }: { cliente: Cliente }) {
  const { suscripcion } = useSuscripcionHonorarios(cliente.id);
  const [error, setError] = useState<string | null>(null);
  const activa = suscripcion?.estado === "activo" || suscripcion?.estado === "pausado";
  if (activa || contarMesesTardeOPendientes(cliente) < 2) return null;
  return (
    <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
      <div className="flex items-center gap-3">
        <span className="shrink-0 text-[#635BFF]">
          <IconoRepetir />
        </span>
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-[#1a164d]">
          ¿Quieres que se cobre solo cada mes?
        </p>
        <button
          type="button"
          className="shrink-0 text-[13px] font-semibold text-[#635BFF]"
          onClick={() => {
            setError(null);
            void fetch("/api/stripe/suscripcion", { method: "POST" })
              .then(async (res) => {
                const data = (await res.json()) as { url?: string; error?: string };
                if (!res.ok || !data.url) {
                  setError(data.error ?? "No se pudo abrir Stripe.");
                  return;
                }
                window.location.href = data.url;
              })
              .catch(() => setError("No se pudo abrir Stripe."));
          }}
        >
          Activar ›
        </button>
      </div>
      {error ? <p className="mt-2 text-[12px] text-[#c0392b]">{error}</p> : null}
    </div>
  );
}
