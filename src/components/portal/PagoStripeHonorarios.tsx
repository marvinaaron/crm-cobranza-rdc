"use client";

import { useMemo, useState } from "react";
import {
  calcularCobroHonorarios,
} from "@/lib/stripe-honorarios";
import { periodoLabel, type Cliente, type Periodo } from "@/lib/clientes";
import type {
  PagoHonorarioStripe,
  PagoExtraStripe,
} from "@/lib/stripe-checkout-types";
import { fmtMxn } from "@/components/portal/portal-ui";
import DesglosePagoTarjeta from "@/components/portal/DesglosePagoTarjeta";
import { AppleLogo } from "@/components/publico/PaymentMethodLogos";
import { EnlacePagoAutomatico } from "@/components/portal/PortalPagoAutomatico";

type Props = {
  cliente: Cliente;
  periodo?: Periodo;
  montoHonorarios: number;
  pagos?: PagoHonorarioStripe[];
  extras?: PagoExtraStripe[];
  embedded?: boolean;
  etiquetaBoton?: string;
  compacto?: boolean;
  /** Botones compactos un poco más grandes (sección de adeudos). */
  compactoGrande?: boolean;
};

const stripeHabilitado = Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

export default function PagoStripeHonorarios({
  cliente,
  periodo,
  montoHonorarios,
  pagos: pagosProp,
  extras = [],
  embedded = false,
  etiquetaBoton = "Pagar con tarjeta",
  compacto = false,
  compactoGrande = false,
}: Props) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pagos = useMemo((): PagoHonorarioStripe[] => {
    if (pagosProp) return pagosProp;
    if (periodo && montoHonorarios > 0 && extras.length === 0) {
      return [{ periodo, montoHonorarios }];
    }
    return [];
  }, [pagosProp, periodo, montoHonorarios, extras.length]);

  const desglose = calcularCobroHonorarios(montoHonorarios);

  if (montoHonorarios <= 0 || (pagos.length === 0 && extras.length === 0)) return null;

  const iniciarPago = async () => {
    setError(null);
    setCargando(true);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clienteId: cliente.id,
          razonSocial: cliente.razonSocial,
          ...(pagos.length > 0 ? { pagos } : {}),
          ...(extras.length > 0 ? { extras } : {}),
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "No se pudo iniciar el pago.");
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Error de conexión. Intente de nuevo.");
    } finally {
      setCargando(false);
    }
  };

  if (compacto) {
    return (
      <div className="shrink-0">
        <button
          type="button"
          onClick={iniciarPago}
          disabled={cargando || !stripeHabilitado}
          title={
            stripeHabilitado
              ? `Total a pagar: ${fmtMxn(desglose.total, 2)} (incl. costo de procesamiento)`
              : "Stripe no configurado"
          }
          className={`rounded-xl bg-emerald-600 text-white font-black uppercase tracking-wider hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap ${
            compactoGrande
              ? "px-4 py-2.5 text-[10px] shadow-md shadow-emerald-600/25"
              : "px-2.5 py-1 rounded-lg text-[8px]"
          }`}
        >
          {cargando ? "…" : etiquetaBoton}
        </button>
        {error && (
          <p className="text-[9px] font-bold text-red-600 mt-0.5 max-w-[8rem] text-right">{error}</p>
        )}
      </div>
    );
  }

  if (embedded) {
    const concepto =
      extras.length > 0 && pagos.length === 0
        ? "Trabajo adicional"
        : `Honorarios (${pagos.length} ${pagos.length === 1 ? "mes" : "meses"})`;
    return (
      <div className="space-y-3">
        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
          <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#EEEDFF] text-[#635BFF]">
            <CardIcon />
          </span>
          <div className="space-y-2 text-[14px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6b6b85]">{concepto}</span>
              <span className="font-semibold tabular-nums text-[#1a164d]">
                {fmtMxn(desglose.montoHonorarios, 2)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[#6b6b85]">Comisión Stripe</span>
              <span className="font-semibold tabular-nums text-[#1a164d]">
                {fmtMxn(desglose.comision, 2)}
              </span>
            </div>
            <div className="border-t border-[#eef0f4] pt-2">
              <div className="flex items-center justify-between gap-3">
                <span className="font-bold text-[#1a164d]">Total</span>
                <span className="font-bold tabular-nums text-[#1a164d]">
                  {fmtMxn(desglose.total, 2)}
                </span>
              </div>
            </div>
          </div>
          {!stripeHabilitado ? (
            <p className="mt-3 text-[15px] leading-relaxed text-amber-800">
              El pago con tarjeta no está disponible. Usa transferencia.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => void iniciarPago()}
              disabled={cargando}
              className="mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#635BFF] text-[15px] font-semibold text-white shadow-[0_4px_12px_rgba(99,91,255,0.25)] transition-colors duration-150 hover:bg-[#4B45C6] active:bg-[#4B45C6] disabled:opacity-60"
            >
              {cargando ? "Redirigiendo a Stripe…" : etiquetaBoton}
              {cargando ? null : <ArrowRightIcon />}
            </button>
          )}
          <div className="mt-3">
            <NotaStripeApple />
          </div>
          {error ? (
            <p className="mt-2 text-center text-[13px] text-red-600">{error}</p>
          ) : null}
        </div>
        <EnlacePagoAutomatico cliente={cliente} />
      </div>
    );
  }

  return (
    <div className="mt-5 pt-5 border-t border-slate-100">
      <p className="text-[13px] font-semibold text-slate-500 mb-3">
        Pago en línea con tarjeta
      </p>

      <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4 space-y-2 text-sm">
        {pagos.length > 1 ? (
          <>
            {pagos.map((p) => (
              <div
                key={`${p.periodo.anio}-${p.periodo.mes}`}
                className="flex justify-between gap-2"
              >
                <span className="font-semibold text-slate-600">{periodoLabel(p.periodo)}</span>
                <span className="font-semibold text-slate-800 tabular-nums">
                  {fmtMxn(p.montoHonorarios, 2)}
                </span>
              </div>
            ))}
            <div className="flex justify-between gap-2 pt-1 border-t border-slate-200">
              <span className="font-semibold text-slate-600">Subtotal honorarios</span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {fmtMxn(desglose.montoHonorarios, 2)}
              </span>
            </div>
          </>
        ) : (
          <div className="flex justify-between gap-2">
            <span className="font-semibold text-slate-600">
              Honorarios ({periodo ? periodoLabel(periodo) : "pendientes"})
            </span>
            <span className="font-semibold text-slate-800 tabular-nums">
              {fmtMxn(desglose.montoHonorarios, 2)}
            </span>
          </div>
        )}
        <DesglosePagoTarjeta desglose={desglose} />
      </div>

      {!stripeHabilitado ? (
        <p className="mt-4 text-[15px] text-amber-800 leading-relaxed rounded-xl bg-amber-50 px-4 py-3">
          El pago con tarjeta no está disponible. Usa transferencia.
        </p>
      ) : (
        <>
          <button
            type="button"
            onClick={() => void iniciarPago()}
            disabled={cargando}
            className="mt-4 w-full h-12 rounded-xl bg-[#1a164d] text-white text-[17px] font-semibold disabled:opacity-60 flex items-center justify-between px-5"
          >
            {cargando ? (
              <span className="w-full text-center">Redirigiendo a Stripe…</span>
            ) : (
              <>
                <span className="w-5" aria-hidden />
                <span>{etiquetaBoton}</span>
                <ArrowRightIcon />
              </>
            )}
          </button>
          <div className="mt-2">
            <NotaStripeApple />
          </div>
        </>
      )}

      {error ? (
        <p className="mt-3 text-[13px] text-red-600 text-center">{error}</p>
      ) : null}
    </div>
  );
}

function NotaStripeApple() {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1 text-center text-[12px] leading-snug text-[#6b6b85]">
      <span>🔒 Pago seguro con Stripe · Tarjeta o</span>
      <span className="inline-flex items-center gap-0.5 text-slate-800 font-semibold">
        <AppleLogo className="h-3.5 w-3.5 text-slate-800" />
        Pay
      </span>
    </p>
  );
}

function ArrowRightIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  );
}
