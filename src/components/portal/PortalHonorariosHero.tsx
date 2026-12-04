"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  type Cliente,
  type Periodo,
  contarMesesImpagos,
} from "@/lib/clientes";
import { fmtMxn } from "@/components/portal/portal-ui";
import AnimatedAmount from "@/components/portal/AnimatedAmount";
import { usePrefiereSinMovimiento } from "@/components/portal/PortalCelebracionPago";

type Props = {
  cliente: Cliente;
  periodo: Periodo;
  deudaNeta: number;
  pendienteHonorarios: number;
  totalExtraPorCobrar: number;
  compromisoMes: number;
  anticipoDisponible: number;
  mesesImpagos: number;
  onPagar?: () => void;
  onPagarAntiguo?: () => void;
  montoMasAntiguo?: number;
  /** Meses del año ya cubiertos y los que faltan, sobre 12. */
  pagadosAnio?: number;
  faltanAnio?: number;
  subtitulo?: ReactNode;
  onMesActual?: () => void;
  /** Pastilla de pago automático, dentro de la tarjeta. */
  aviso?: ReactNode;
};

export default function PortalHonorariosHero({
  cliente,
  periodo,
  deudaNeta,
  pendienteHonorarios,
  totalExtraPorCobrar,
  mesesImpagos,
  onPagar,
  onPagarAntiguo,
  montoMasAntiguo = 0,
  pagadosAnio = 0,
  faltanAnio = 0,
  subtitulo,
  onMesActual,
  aviso,
}: Props) {
  const quieto = usePrefiereSinMovimiento();
  const [animar, setAnimar] = useState(quieto);
  useEffect(() => {
    if (quieto) {
      setAnimar(true);
      return;
    }
    const id = requestAnimationFrame(() => setAnimar(true));
    return () => cancelAnimationFrame(id);
  }, [quieto]);
  const mesesImpagosCalc = useMemo(
    () => contarMesesImpagos(cliente, periodo),
    [cliente, periodo]
  );
  const nMeses = Math.max(mesesImpagos, mesesImpagosCalc);
  const hayDeuda = deudaNeta > 0 || totalExtraPorCobrar > 0;

  const soloExtra = pendienteHonorarios <= 0 && totalExtraPorCobrar > 0;
  const montoHero = soloExtra ? totalExtraPorCobrar : deudaNeta;

  return (
    <section
      className="rdc-hero-tope rdc-hero-tarjeta relative -mx-3 overflow-hidden text-white min-[431px]:-mx-4 sm:-mx-6 md:mx-0"
      style={{ backgroundColor: "#1a164d" }}
    >
      <div className="rdc-hero-aire px-5 pb-5 pt-[calc(env(safe-area-inset-top)+3.5rem+12px)] md:pb-4">
        <div className="md:flex md:items-center md:gap-6">
        <div className="md:min-w-[300px] md:flex-1">
        <h1 className="text-[28px] font-bold leading-tight md:text-[22px]">Honorarios</h1>
        {subtitulo ? <p className="mt-1 text-[14px] text-white/70">{subtitulo}</p> : null}
        {onMesActual ? (
          <button
            type="button"
            onClick={onMesActual}
            className="mt-2 text-[13px] font-semibold text-white"
          >
            Mes actual
          </button>
        ) : null}
        {hayDeuda ? (
          <p className="mt-3 hidden text-[13px] text-white/80 md:block">
            {nMeses} {nMeses === 1 ? "mes pendiente" : "meses pendientes"}
          </p>
        ) : null}
        </div>

        {hayDeuda ? (
          <>
            <div className="md:min-w-[220px] md:flex-1">
            <p className="mt-5 text-[13px] font-medium text-white/70 md:mt-0">Total a pagar</p>
            <p className="mt-1 text-[44px] font-extrabold leading-none md:text-[32px]">
              <AnimatedAmount value={montoHero} />
            </p>
            <p className="mt-3 text-[13px] leading-snug text-white/80 md:hidden">
              {nMeses} {nMeses === 1 ? "mes pendiente" : "meses pendientes"}
            </p>
            {faltanAnio > 0 || pagadosAnio > 0 ? (
              <div className="mt-3">
                {faltanAnio > 0 ? (
                  <p className="text-[13px] text-white/80">
                    Te faltan {faltanAnio} de 12 meses para estar al corriente
                  </p>
                ) : null}
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-[#2f9e6b]"
                    style={{
                      width: `${((animar ? Math.min(12, pagadosAnio) : 0) / 12) * 100}%`,
                      transition: quieto ? "none" : "width 600ms ease",
                    }}
                  />
                </div>
              </div>
            ) : null}
            </div>
            <div className="md:w-[220px] md:shrink-0">
            {aviso ? <div className="mt-3 md:mt-0 md:mb-2">{aviso}</div> : null}
            <button
              type="button"
              onClick={onPagar}
              className="rdc-hero-blanco relative mt-4 flex h-[54px] w-full items-center justify-center gap-2 rounded-[14px] bg-white px-5 text-[15px] font-semibold text-[#1a164d] transition-transform duration-200 ease-[cubic-bezier(0.2,0.9,0.3,1.4)] active:scale-[0.96] md:mt-0 md:h-12 md:w-auto md:px-6"
            >
              <span>Pagar ahora</span>
              <Flecha />
            </button>
            {onPagarAntiguo && montoMasAntiguo > 0 ? (
              <button
                type="button"
                onClick={onPagarAntiguo}
                className="mt-2 w-full text-center text-[13px] text-white/80 md:text-left"
              >
                o paga solo el más antiguo ({fmtMxn(montoMasAntiguo, 2)})
              </button>
            ) : null}
            </div>
          </>
        ) : (
          <div className="mt-6 text-center">
            <p className="text-[40px] font-bold leading-none text-[#2f9e6b]">✓</p>
            <p className="mt-2 text-[18px] font-bold text-white">Estás al corriente 🎉</p>
            {aviso ? <div className="mt-3 flex justify-center">{aviso}</div> : null}
          </div>
        )}
        </div>
      </div>
    </section>
  );
}

function Flecha() {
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
      className="shrink-0"
      aria-hidden
    >
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </svg>
  );
}

function AlertaIcon() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function Palomita({ grande = false }: { grande?: boolean }) {
  return (
    <svg
      width={grande ? 32 : 22}
      height={grande ? 32 : 22}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function Chevron({ abierto }: { abierto: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 text-slate-400 transition-transform ${abierto ? "rotate-180" : ""}`}
      aria-hidden
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}
