"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Cliente, Periodo } from "@/lib/clientes";
import { MESES_NOM, periodoKey, periodoLabel } from "@/lib/clientes";
import { getFechaLimiteDate } from "@/lib/correo";
import type {
  PagoHonorarioStripe,
  PagoExtraStripe,
} from "@/lib/stripe-checkout-types";
import { fmtMxn } from "@/components/portal/portal-ui";
import AnimatedAmount from "@/components/portal/AnimatedAmount";
import { calcularCobroHonorarios } from "@/lib/stripe-honorarios";
import type { MetodoPago } from "@/components/portal/metodo-pago-ui";
import PortalSection from "@/components/portal/PortalSection";
import DatosTransferenciaPortal from "@/components/portal/DatosTransferenciaPortal";
import SubirComprobante from "@/components/SubirComprobante";
import PagoStripeHonorarios from "@/components/portal/PagoStripeHonorarios";
import PortalPagoMetodo from "@/components/portal/PortalPagoMetodo";
import { ModalPagoSheet } from "@/components/portal/metodo-pago-ui";
export type LineaExtraCuenta = {
  id: string;
  concepto: string;
  saldo: number;
  mes: number;
  anio: number;
};

type Props = {
  cliente: Cliente;
  periodo: Periodo;
  montoHonorarios: number;
  pagos?: PagoHonorarioStripe[];
  extras?: LineaExtraCuenta[];
  extrasSeleccionados?: Set<string>;
  onToggleExtra?: (id: string) => void;
  abrirToken?: number;
  /** Abre la ventana con solo el mes más antiguo. */
  abrirAntiguoToken?: number;
  deudaTotal?: number;
  onComprobante?: (meses: number) => void;
  /** Avisa el total de lo marcado para animar el hero al mismo tiempo. */
  onMontoSeleccionado?: (monto: number) => void;
  /** Sin la tarjeta propia: la sección de Honorarios ya trae el marco. */
  embebido?: boolean;
};

function clavePeriodo(p: Periodo): string {
  return String(periodoKey(p));
}

export default function MetodoPagoHonorarios({
  cliente,
  periodo,
  montoHonorarios,
  pagos: pagosProp,
  extras = [],
  extrasSeleccionados,
  onToggleExtra,
  abrirToken = 0,
  abrirAntiguoToken = 0,
  deudaTotal = 0,
  onComprobante,
  onMontoSeleccionado,
  embebido = false,
}: Props) {
  const [sheetAbierta, setSheetAbierta] = useState(false);
  const [montoListo, setMontoListo] = useState(false);
  const [escritorio, setEscritorio] = useState(false);
  const [verTodosMeses, setVerTodosMeses] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const aplicar = () => setEscritorio(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);
  const todosPagos = useMemo((): PagoHonorarioStripe[] => {
    if (pagosProp && pagosProp.length > 0) return pagosProp;
    if (montoHonorarios > 0) return [{ periodo, montoHonorarios }];
    return [];
  }, [pagosProp, periodo, montoHonorarios]);

  const clavesTodos = useMemo(
    () => todosPagos.map((p) => clavePeriodo(p.periodo)),
    [todosPagos]
  );
  const clavesTodosKey = clavesTodos.join(",");

  const [seleccionados, setSeleccionados] = useState<Set<string>>(
    () => new Set(clavesTodos)
  );

  useEffect(() => {
    setSeleccionados(new Set(clavesTodos));
  }, [clavesTodosKey]);

  const variosMeses = todosPagos.length > 1;

  const pagos = useMemo(
    () => todosPagos.filter((p) => seleccionados.has(clavePeriodo(p.periodo))),
    [todosPagos, seleccionados]
  );

  const extrasActivos = useMemo(
    () =>
      extras.filter((e) =>
        extrasSeleccionados ? extrasSeleccionados.has(e.id) : true
      ),
    [extras, extrasSeleccionados]
  );

  const montoExtras = useMemo(
    () => extrasActivos.reduce((s, e) => s + e.saldo, 0),
    [extrasActivos]
  );

  const montoActivo = useMemo(
    () => pagos.reduce((s, p) => s + p.montoHonorarios, 0) + montoExtras,
    [pagos, montoExtras]
  );

  useEffect(() => {
    onMontoSeleccionado?.(montoActivo);
  }, [montoActivo, onMontoSeleccionado]);

  const extrasStripe = useMemo(
    (): PagoExtraStripe[] =>
      extrasActivos.map((e) => ({
        extraEsperadoId: e.id,
        concepto: e.concepto,
        monto: e.saldo,
        mes: e.mes,
        anio: e.anio,
      })),
    [extrasActivos]
  );

  const periodoComprobante = pagos[pagos.length - 1]?.periodo ?? periodo;
  const puedePagar = montoActivo > 0;
  const mostrarLineas = variosMeses || extras.length > 0;

  const montoDe = useCallback(
    (claves: Set<string>) =>
      todosPagos
        .filter((p) => claves.has(clavePeriodo(p.periodo)))
        .reduce((s, p) => s + p.montoHonorarios, 0) + montoExtras,
    [todosPagos, montoExtras]
  );

  const toggleMes = useCallback(
    (clave: string) => {
      const next = new Set(seleccionados);
      if (next.has(clave)) next.delete(clave);
      else next.add(clave);
      setSeleccionados(next);
      onMontoSeleccionado?.(montoDe(next));
    },
    [seleccionados, montoDe, onMontoSeleccionado]
  );

  const seleccionarTodos = useCallback(() => {
    const next = new Set(todosPagos.map((p) => clavePeriodo(p.periodo)));
    setSeleccionados(next);
    onMontoSeleccionado?.(montoDe(next));
  }, [todosPagos, montoDe, onMontoSeleccionado]);

  const abrirSheet = useCallback(() => {
    if (!puedePagar) return;
    setSheetAbierta(true);
  }, [puedePagar]);

  const cerrarSheet = useCallback(() => {
    setSheetAbierta(false);
    setMontoListo(false);
  }, []);

  useEffect(() => {
    if (!puedePagar) return;
    const hash = window.location.hash;
    if (hash === "#pago" || hash === "#comprobante") setSheetAbierta(true);
  }, [puedePagar]);

  useEffect(() => {
    if (abrirToken > 0 && puedePagar) {
      const next = new Set(clavesTodos);
      setSeleccionados(next);
      onMontoSeleccionado?.(montoDe(next));
      setSheetAbierta(true);
    }
  }, [abrirToken, puedePagar, clavesTodos, montoDe, onMontoSeleccionado]);

  useEffect(() => {
    if (abrirAntiguoToken <= 0 || todosPagos.length === 0) return;
    const orden = [...todosPagos].sort(
      (a, b) => a.periodo.anio - b.periodo.anio || a.periodo.mes - b.periodo.mes
    );
    const next = new Set([clavePeriodo(orden[0].periodo)]);
    setSeleccionados(next);
    onMontoSeleccionado?.(montoDe(next));
    setSheetAbierta(true);
  }, [abrirAntiguoToken, todosPagos, montoDe, onMontoSeleccionado]);

  const cuerpoLista = (
    <>
        <div className="mb-2">
          <button
            type="button"
            onClick={seleccionarTodos}
            className="text-[13px] font-semibold text-[#1a164d]"
          >
            Seleccionar todo
          </button>
        </div>
        <div className={embebido ? "" : "overflow-hidden rounded-2xl border border-[#eef0f4] bg-white shadow-[0_1px_3px_rgba(26,22,77,0.06)]"}>
          <ul>
            {(escritorio && !verTodosMeses ? todosPagos.slice(0, 6) : todosPagos).map((p) => {
              const clave = clavePeriodo(p.periodo);
              const activo = seleccionados.has(clave);
              const limite = getFechaLimiteDate(cliente, p.periodo);
              const hoy = new Date();
              hoy.setHours(0, 0, 0, 0);
              const vencido = limite.getTime() < hoy.getTime();
              const porVencer =
                !vencido && limite.getTime() - hoy.getTime() < 7 * 86_400_000;
              return (
                <li key={clave} className="border-b border-[#eef0f4] last:border-0">
                  <button
                    type="button"
                    onClick={() => toggleMes(clave)}
                    aria-pressed={activo}
                    className="flex h-[52px] w-full items-center gap-2.5 px-[14px] text-left"
                  >
                    <CheckCuadro activo={activo} />
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#1a164d]">
                      {MESES_NOM[p.periodo.mes]} {p.periodo.anio}
                    </span>
                    {vencido || porVencer ? (
                      <i
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: vencido ? "var(--portal-danger, #c0392b)" : "var(--portal-warn-ink, #F28C28)" }}
                        aria-hidden
                      />
                    ) : null}
                    <span className="shrink-0 text-[14px] font-semibold tabular-nums text-[#1a164d]">
                      {fmtMxn(p.montoHonorarios, 2)}
                    </span>
                  </button>
                </li>
              );
            })}
            {escritorio && todosPagos.length > 6 ? (
              <li className="border-b border-[#eef0f4]">
                <button
                  type="button"
                  onClick={() => setVerTodosMeses((v) => !v)}
                  className="flex h-11 w-full items-center justify-center text-[14px] font-semibold text-[#1a164d]"
                >
                  {verTodosMeses ? "Ver menos" : `Ver todos (${todosPagos.length})`}
                </button>
              </li>
            ) : null}
              {extras.map((e) => {
                const activo = extrasSeleccionados
                  ? extrasSeleccionados.has(e.id)
                  : true;
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => onToggleExtra?.(e.id)}
                      aria-pressed={activo}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        activo
                          ? "bg-white hover:bg-slate-50"
                          : "bg-slate-50/50 hover:bg-slate-100/80 opacity-75"
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <CheckCuadro activo={activo} />
                        <span className="min-w-0">
                          <span className="block text-[15px] font-semibold text-slate-800">
                            {e.concepto}
                          </span>
                          <span className="block text-[13px] text-slate-500">
                            Trabajo adicional
                          </span>
                        </span>
                      </span>
                      <span
                        className={`text-[15px] font-semibold tabular-nums shrink-0 ${
                          activo ? "text-slate-900" : "text-slate-400 line-through"
                        }`}
                      >
                        {fmtMxn(e.saldo, 2)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

        <button
          type="button"
          onClick={abrirSheet}
          disabled={!puedePagar}
          className="sticky bottom-2 mt-3 flex h-12 w-full items-center justify-center rounded-[14px] bg-[#1a164d] text-[15px] font-semibold text-white disabled:opacity-45 md:static"
        >
          <span className="inline-flex items-baseline gap-1 leading-none">
            Pagar <AnimatedAmount value={montoActivo} />
          </span>
        </button>
    </>
  );

  return (
    <>
      {embebido ? (
        <div className="space-y-3">{cuerpoLista}</div>
      ) : (
        <PortalSection title="Tu cuenta">{cuerpoLista}</PortalSection>
      )}

      {sheetAbierta && puedePagar ? (
        <ModalPagoSheet titulo="Pagar" onClose={cerrarSheet} sinPie>
          <CuerpoVentanaPagar
            monto={montoActivo}
            detalle={detalleMeses(pagos)}
            onMontoCopiado={() => setMontoListo(true)}
            transferencia={
              <PanelTransferencia
                clienteId={cliente.id}
                periodo={periodoComprobante}
                monto={montoActivo}
                cubreTodo={deudaTotal > 0 && montoActivo + 0.009 >= deudaTotal}
                montoListo={montoListo}
                onListo={() => onComprobante?.(Math.max(1, pagos.length))}
              />
            }
            tarjeta={
              <PagoStripeHonorarios
                cliente={cliente}
                montoHonorarios={montoActivo}
                pagos={pagos}
                extras={extrasStripe}
                embedded
              />
            }
          />
        </ModalPagoSheet>
      ) : null}
    </>
  );
}

const CARD_PAGO =
  "rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]";

function detalleMeses(pagos: PagoHonorarioStripe[]): string {
  if (pagos.length === 0) return "Trabajo adicional";
  const orden = [...pagos].sort(
    (a, b) => a.periodo.anio - b.periodo.anio || a.periodo.mes - b.periodo.mes
  );
  const n = orden.length;
  const primero = orden[0];
  const ultimo = orden[n - 1];
  const meses = n === 1 ? "mes" : "meses";
  if (primero.periodo.mes === ultimo.periodo.mes && primero.periodo.anio === ultimo.periodo.anio) {
    return `${n} ${meses} · ${MESES_NOM[primero.periodo.mes]} ${primero.periodo.anio}`;
  }
  const rango =
    primero.periodo.anio === ultimo.periodo.anio
      ? `${MESES_NOM[primero.periodo.mes]} a ${MESES_NOM[ultimo.periodo.mes]} ${ultimo.periodo.anio}`
      : `${MESES_NOM[primero.periodo.mes]} ${primero.periodo.anio} a ${MESES_NOM[ultimo.periodo.mes]} ${ultimo.periodo.anio}`;
  return `${n} ${meses} · ${rango}`;
}

function CuerpoVentanaPagar({
  monto,
  detalle,
  transferencia,
  tarjeta,
  onMontoCopiado,
}: {
  monto: number;
  detalle: string;
  transferencia: ReactNode;
  tarjeta: ReactNode;
  onMontoCopiado?: () => void;
}) {
  const [metodo, setMetodo] = useState<MetodoPago>("transferencia");
  const [copiado, setCopiado] = useState(false);
  const totalTarjeta = calcularCobroHonorarios(monto).total;
  const mostrar = metodo === "tarjeta" ? totalTarjeta : monto;

  const copiarMonto = async () => {
    try {
      await navigator.clipboard.writeText(monto.toFixed(2));
      setCopiado(true);
      onMontoCopiado?.();
      try {
        navigator.vibrate?.(12);
      } catch {
        /* escritorio */
      }
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className={CARD_PAGO}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <p className="text-[36px] font-extrabold leading-none tabular-nums text-[#1a164d]">
              {fmtMxn(mostrar, 2)}
            </p>
            {metodo === "transferencia" ? (
              <button
                type="button"
                onClick={() => void copiarMonto()}
                aria-label={copiado ? "Monto copiado" : "Copiar monto"}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(26,22,77,0.12)] ${
                  copiado ? "text-[#2f9e6b]" : "text-[#1a164d]"
                }`}
              >
                {copiado ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <rect width="14" height="14" x="8" y="8" rx="2" />
                    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                  </svg>
                )}
              </button>
            ) : null}
          </div>
          {metodo === "transferencia" ? (
            <span className="rounded-full bg-[#e9f7ef] px-2 py-0.5 text-[11px] font-semibold text-[#2f9e6b]">
              Sin comisión
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] text-[#6b6b85]">{detalle}</p>
      </div>
      <PortalPagoMetodo
        onMetodo={setMetodo}
        transferencia={transferencia}
        tarjeta={tarjeta}
      />
    </div>
  );
}

function PanelTransferencia({
  clienteId,
  periodo,
  monto,
  cubreTodo,
  montoListo,
  onListo,
}: {
  clienteId: number;
  periodo: Periodo;
  monto: number;
  cubreTodo: boolean;
  montoListo: boolean;
  onListo: () => void;
}) {
  const [clabeLista, setClabeLista] = useState(false);
  return (
    <div>
      <DatosTransferenciaPortal
        montoReferencia={monto}
        embedded
        visual
        onClabeCopiada={() => setClabeLista(true)}
      />
      <div className="mt-3">
        <PasosPago clabeLista={clabeLista} montoListo={montoListo} />
      </div>
      <div className="mt-4">
        <SubirComprobante
          clienteId={clienteId}
          periodo={periodo}
          esAncla
          variante="boton"
          cubreTodo={cubreTodo}
          onListo={onListo}
          className="min-w-0 flex flex-col"
        />
        <p className="mt-2 text-center text-[12px] text-[#8a8aa0]">
          Si pagas varios meses juntos, sube un solo comprobante.
        </p>
      </div>
    </div>
  );
}

function PasosPago({
  clabeLista,
  montoListo,
}: {
  clabeLista: boolean;
  montoListo: boolean;
}) {
  const pasos = ["Copia CLABE", "Transfiere", "Sube comprobante"];
  const hechos = [clabeLista, montoListo, false];
  const actual = clabeLista ? (montoListo ? 2 : 1) : 0;
  return (
    <div className="relative grid grid-cols-3">
      <span
        aria-hidden
        className="absolute top-4 h-px -translate-y-1/2 bg-[#e8e8f0]"
        style={{ left: "16.666%", right: "16.666%" }}
      />
      {pasos.map((texto, i) => {
        const hecho = hechos[i];
        const ahora = i === actual;
        return (
          <div key={texto} className="relative z-10 flex flex-col items-center text-center">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-[13px] font-bold ${
                hecho
                  ? "bg-[#2f9e6b] text-white"
                  : ahora
                    ? "bg-[#1a164d] text-white"
                    : "bg-[#e8e8f0] text-[#8a8aa0]"
              }`}
            >
              {hecho ? "✓" : i + 1}
            </span>
            <span className="mt-1.5 whitespace-nowrap text-[12px] leading-none text-[#6b6b85]">
              {texto}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function CheckCuadro({ activo }: { activo: boolean }) {
  return (
    <span
      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
        activo
          ? "rdc-check-on bg-[var(--portal-navy)] border-[var(--portal-navy)] text-white"
          : "border-slate-300 bg-white"
      }`}
      aria-hidden
    >
      {activo ? (
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="rdc-check-pop"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : null}
      <style>{`
        @keyframes rdc-check-pop {
          from { transform: scale(0.6); }
          to { transform: scale(1); }
        }
        .rdc-check-pop {
          transform-origin: center;
          animation: rdc-check-pop 180ms cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          .rdc-check-pop { animation: none; }
        }
      `}</style>
    </span>
  );
}
