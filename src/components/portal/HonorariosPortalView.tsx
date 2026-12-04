"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  type Cliente,
  MESES_NOM,
  periodoLabel,
  getCompromisoMes,
  getCompromisoBrutoMes,
  getDescuentoMes,
  getSaldoMes,
  getTotalPendiente,
  getAnticipoHonorarios,
  getDeudaNetaHonorarios,
  getServiciosAdicionalesAnio,
  getTotalAdicionalesAnio,
  getExtrasEsperados,
  getAbonadoExtraEsperado,
  getAbonosExtraEsperado,
  getSaldoExtraEsperado,
  getTotalExtraPorCobrar,
  getPeriodoExtraEsperado,
  getFechaPagoHonorarios,
  listarMesesCobrables,
  labelPeriodoExtra,
  estaPagado,
  listarMesesImpagos,
} from "@/lib/clientes";
import { aniosVisiblesPortal } from "@/lib/facturas";
import { fechaLimitePago, getFechaLimiteDate } from "@/lib/correo";
import { usePeriodoHonorarios } from "@/hooks/usePeriodoHonorarios";
import SubirComprobante from "@/components/SubirComprobante";
import FacturasPortal from "@/components/FacturasPortal";
import MetodoPagoHonorarios, {
  type LineaExtraCuenta,
} from "@/components/portal/MetodoPagoHonorarios";
import StripePagoRetorno from "@/components/portal/StripePagoRetorno";
import PortalSection from "@/components/portal/PortalSection";
import PortalHonorariosHero from "@/components/portal/PortalHonorariosHero";
import PortalInicioContadorCard from "@/components/portal/PortalInicioContadorCard";
import { portalPage, fmtMxn } from "@/components/portal/portal-ui";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalAgregarServicio, {
  serviciosContratados,
} from "@/components/portal/PortalAgregarServicio";
import { ChevronDown } from "lucide-react";
import { CLASE_PULSO } from "@/components/portal/BotonPulso";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";
import { calcularCobroHonorarios } from "@/lib/stripe-honorarios";
import { honorarioPlanMensual } from "@/lib/stripe-suscripcion";
import {
  AvisoCobroFallido,
  OfertaPagoAutomatico,
  pastillaPagoAutomatico,
  useSuscripcionHonorarios,
} from "@/components/portal/PortalPagoAutomatico";
import PortalResumenAnioBarras, {
  type EstadoMesBarra,
} from "@/components/portal/PortalResumenAnioBarras";

type Props = { cliente: Cliente };

const CARD =
  "rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]";

export default function HonorariosPortalView({ cliente }: Props) {
  const { periodoVista, periodoHoy, esPeriodoActual, irAPeriodoActual } =
    usePeriodoHonorarios();
  const aniosHistorial = aniosVisiblesPortal(periodoHoy.anio);
  const [anioHistorial, setAnioHistorial] = useState<number>(periodoVista.anio);
  const anioHistorialSeguro = aniosHistorial.includes(anioHistorial)
    ? anioHistorial
    : periodoHoy.anio;

  const adicionalesAnio = getServiciosAdicionalesAnio(cliente, anioHistorialSeguro);
  const totalAdicionalesAnio = getTotalAdicionalesAnio(cliente, anioHistorialSeguro);
  const extrasEsperados = getExtrasEsperados(cliente);
  const totalExtraPorCobrar = getTotalExtraPorCobrar(cliente);
  const pagadoMes = estaPagado(cliente, periodoVista);
  const saldoMes = getSaldoMes(cliente, periodoVista);
  const compromisoMes = getCompromisoMes(cliente, periodoVista);
  const compromisoBruto = getCompromisoBrutoMes(cliente, periodoVista);
  const descuentoMes = getDescuentoMes(cliente, periodoVista);
  const pendienteTotal = getTotalPendiente(cliente, periodoVista);
  const anticipoDisponible = getAnticipoHonorarios(cliente);
  const deudaNeta = getDeudaNetaHonorarios(cliente, periodoVista);
  const montoPagoMes = pagadoMes ? 0 : saldoMes || compromisoMes;

  const impagos = useMemo(
    () => listarMesesImpagos(cliente, periodoVista),
    [cliente, periodoVista]
  );
  const pagosHonorarios = useMemo(
    () =>
      impagos.map((m) => ({
        periodo: m.periodo,
        montoHonorarios: m.saldo,
      })),
    [impagos]
  );
  const hayHonorariosPendientes = pendienteTotal > 0;

  const [abrirPago, setAbrirPago] = useState(0);
  const [abrirAntiguo, setAbrirAntiguo] = useState(0);
  const [pagadosExtra, setPagadosExtra] = useState(0);
  const [verTodasFacturas, setVerTodasFacturas] = useState(false);
  const [facturasTotal, setFacturasTotal] = useState(0);
  const { suscripcion } = useSuscripcionHonorarios(cliente.id);
  const textoAuto = pastillaPagoAutomatico(suscripcion);
  const avisoAuto = textoAuto ? (
    <span className="inline-flex rounded-full bg-[#e9f7ef] px-3 py-1 text-[12px] font-semibold text-[#2f9e6b]">
      {textoAuto}
    </span>
  ) : null;

  const lineasExtra = useMemo<LineaExtraCuenta[]>(() => {
    return extrasEsperados
      .map((extra) => {
        const saldo = getSaldoExtraEsperado(cliente, extra);
        const periodo = getPeriodoExtraEsperado(extra);
        return {
          id: extra.id,
          concepto: extra.concepto,
          saldo,
          mes: periodo.mes,
          anio: periodo.anio,
        };
      })
      .filter((e) => e.saldo > 0);
  }, [cliente, extrasEsperados]);

  const extrasIdsKey = lineasExtra.map((e) => e.id).join(",");
  const [extrasEnCuenta, setExtrasEnCuenta] = useState<Set<string>>(
    () => new Set(lineasExtra.map((e) => e.id))
  );

  useEffect(() => {
    setExtrasEnCuenta(new Set(extrasIdsKey ? extrasIdsKey.split(",") : []));
  }, [extrasIdsKey]);

  const toggleExtraEnCuenta = (id: string) => {
    setExtrasEnCuenta((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  useEffect(() => {
    const id = window.location.hash.replace("#", "");
    if (id !== "comprobante" && id !== "pago") return;
    const t = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
    return () => window.clearTimeout(t);
  }, []);

  const muestraMetodosPago =
    montoPagoMes > 0 || impagos.length > 0 || lineasExtra.length > 0;
  const bloquePago = (hayHonorariosPendientes || lineasExtra.length > 0) && (
    <div id="pago" className="scroll-mt-24 space-y-6">
      {muestraMetodosPago ? (
        <MetodoPagoHonorarios
          cliente={cliente}
          periodo={periodoVista}
          montoHonorarios={pendienteTotal}
          pagos={pagosHonorarios}
          extras={lineasExtra}
          extrasSeleccionados={extrasEnCuenta}
          onToggleExtra={toggleExtraEnCuenta}
          abrirToken={abrirPago}
          abrirAntiguoToken={abrirAntiguo}
          deudaTotal={deudaNeta + totalExtraPorCobrar}
          onComprobante={(n) => setPagadosExtra((v) => v + n)}
          embebido
        />
      ) : (
        <SubirComprobante
          clienteId={cliente.id}
          periodo={periodoVista}
          esAncla
        />
      )}
    </div>
  );

  const bloqueTrabajoAdicional = extrasEsperados.length > 0 && (
    <div id="trabajo-adicional" className="scroll-mt-24">
      <PortalSection title="Trabajo adicional">
        <div className="divide-y divide-slate-100">
          {extrasEsperados.map((extra) => {
            const abonado = getAbonadoExtraEsperado(cliente, extra.id);
            const saldo = getSaldoExtraEsperado(cliente, extra);
            const liquidado = saldo <= 0;
            const abonos = getAbonosExtraEsperado(cliente, extra.id);
            return (
              <div key={extra.id} className="py-4 first:pt-0 last:pb-0">
                <p className="text-[17px] font-semibold text-slate-900">
                  {extra.concepto}
                </p>
                <p className="text-[13px] text-slate-500 mt-0.5">
                  {labelPeriodoExtra(extra)}
                  {extra.nota ? ` · ${extra.nota}` : ""}
                </p>
                {liquidado ? (
                  <p className="mt-3 text-[15px] font-semibold text-emerald-600">
                    Liquidado
                  </p>
                ) : (
                  <>
                    <p className="mt-3 text-[13px] text-slate-500">Por pagar</p>
                    <p className="text-[28px] font-bold tabular-nums leading-none text-slate-900">
                      {fmtMxn(saldo)}
                    </p>
                    {abonado > 0 ? (
                      <p className="mt-1 text-[13px] text-slate-500 tabular-nums">
                        De {fmtMxn(extra.montoTotal)} · ya abonaste {fmtMxn(abonado)}
                      </p>
                    ) : null}
                  </>
                )}
                {abonos.length > 0 ? (
                  <div className="mt-3 space-y-1">
                    {abonos.map((a) => (
                      <div
                        key={a.id ?? `${a.mes}-${a.monto}`}
                        className="flex items-start justify-between gap-2 text-[13px] text-slate-500"
                      >
                        <span className="min-w-0">
                          {MESES_NOM[a.mes]} {a.anio}
                          {a.fechaPago ? ` · ${a.fechaPago}` : ""}
                        </span>
                        <span className="shrink-0 tabular-nums text-slate-800">
                          {fmtMxn(a.monto)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {!liquidado ? (
                  extrasEnCuenta.has(extra.id) ? (
                    <div className="mt-4">
                      <p className="text-[13px] text-slate-500 mb-2">
                        Incluido en tu cuenta de arriba.
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleExtraEnCuenta(extra.id)}
                        className="w-full h-11 rounded-xl bg-slate-100 text-slate-800 text-[15px] font-semibold"
                      >
                        Pagar por separado
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleExtraEnCuenta(extra.id)}
                      className="mt-4 w-full h-11 rounded-xl bg-[#1a164d] text-white text-[15px] font-semibold"
                    >
                      Agregar a la cuenta
                    </button>
                  )
                ) : null}
              </div>
            );
          })}
        </div>
      </PortalSection>
    </div>
  );

  const bloquePlan = (
    <PortalSection
      title="Tu plan"
      collapsible
      defaultOpen={false}
      summary={`${fmtMxn(compromisoMes)} · Día ${cliente.fechaPago}`}
    >
      <div className="space-y-4">
        <div className="bg-slate-50 rounded-xl px-4 py-4 flex items-stretch">
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-slate-500 mb-1">
              Compromiso mensual
            </p>
            <p
              className={`text-[22px] font-bold tabular-nums ${
                descuentoMes ? "text-rose-700" : "text-slate-900"
              }`}
            >
              {fmtMxn(compromisoMes)}
            </p>
          </div>
          <div className="w-px self-stretch bg-slate-200/80 mx-4" />
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-slate-500 mb-1">
              Día de pago
            </p>
            <p className="text-[22px] font-bold text-slate-900">Día {cliente.fechaPago}</p>
            {!pagadoMes && (
              <p className="text-[13px] text-slate-500 mt-1">Límite: {fechaLimitePago(cliente, periodoVista)}</p>
            )}
          </div>
        </div>

        {anticipoDisponible > 0 && (
          <div
            id="anticipo"
            className="rounded-xl bg-slate-50 px-4 py-4"
          >
            <p className="text-[13px] font-semibold text-slate-500">
              Tu anticipo
            </p>
            <p className="mt-1 text-[22px] font-bold tabular-nums text-emerald-700">
              {fmtMxn(anticipoDisponible)}
            </p>
            <p className="mt-2 text-[15px] text-slate-500 leading-relaxed">
              {deudaNeta > 0
                ? "Se descuenta de lo que debes. El resto se aplica a tus próximos honorarios."
                : "Saldo a tu favor para próximos honorarios."}
            </p>
          </div>
        )}

        {descuentoMes && (
          <div className="rounded-xl bg-slate-50 px-4 py-4">
            <p className="text-[13px] font-semibold text-slate-500">
              Descuento en {periodoLabel(periodoVista)}
            </p>
            <p className="text-[15px] text-slate-700 mt-1">
              Tu compromiso es {fmtMxn(compromisoMes)} (antes {fmtMxn(compromisoBruto)}). Motivo:{" "}
              {descuentoMes.motivo}.
            </p>
          </div>
        )}
      </div>
    </PortalSection>
  );

  const barra = mesesBarraHonorarios(cliente, anioHistorialSeguro, periodoHoy);
  const avanceAnio = mesesBarraHonorarios(cliente, periodoHoy.anio, periodoHoy);
  const pagadosAnio = avanceAnio.meses.filter(
    (m) => m.estado === "a_tiempo" || m.estado === "tarde"
  ).length;
  const masAntiguo = [...impagos].sort(
    (a, b) => a.periodo.anio - b.periodo.anio || a.periodo.mes - b.periodo.mes
  )[0];

  const bloqueFacturas = (
    <FacturasPortal
      cliente={cliente}
      periodoVista={periodoVista}
      embebido
      limite={verTodasFacturas ? undefined : 3}
      onTotal={setFacturasTotal}
    />
  );

  const bloqueExtrasAnio = adicionalesAnio.length > 0 && (
    <PortalSection title={`Servicios adicionales · ${anioHistorialSeguro}`}>
      <p className="text-[10px] font-bold text-slate-400 mb-3">
        Cobros puntuales fuera de tu mensualidad. Total del año:{" "}
        <span className="font-semibold text-slate-800">{fmtMxn(totalAdicionalesAnio)}</span>
      </p>
      <div className="space-y-2">
        {adicionalesAnio.map((p) => (
          <div
            key={p.id ?? `${p.mes}-${p.concepto}-${p.monto}`}
            className="flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50"
          >
            <div className="min-w-0 pr-2">
              <p className="text-sm font-semibold text-slate-800 truncate">
                {p.concepto ?? "Servicio adicional"}
              </p>
              <p className="text-[13px] text-slate-500 mt-0.5">
                {MESES_NOM[p.mes]}
                {p.nota ? ` · ${p.nota}` : ""}
              </p>
            </div>
            <p className="text-base font-semibold text-slate-900 tabular-nums shrink-0">
              {fmtMxn(p.monto)}
            </p>
          </div>
        ))}
      </div>
    </PortalSection>
  );

  const bloqueInfo = (
    <div>
      <FilaDesplegable titulo="Comisiones de pago con tarjeta">
        Los pagos con tarjeta incluyen un costo de procesamiento (comisión Stripe + IVA) para que
        el despacho reciba el monto íntegro de honorarios. Si transfieres, sube tu comprobante
        para agilizar la validación.
      </FilaDesplegable>
      <FilaDesplegable titulo="¿No ves tu factura?">
        Si el PDF no aparece, tu contador está generando la factura. En unas 24 horas debería
        estar disponible. Si después de ese tiempo aún no la ves, escríbele en ¿Dudas?.
      </FilaDesplegable>
    </div>
  );

  const pastillasAnio =
    aniosHistorial.length > 1 ? (
      <div className="flex gap-1">
        {aniosHistorial.map((anio) => {
          const activo = anio === anioHistorialSeguro;
          return (
            <button
              key={anio}
              type="button"
              onClick={() => setAnioHistorial(anio)}
              className={`h-7 rounded-full px-2.5 text-[12px] font-semibold ${
                activo ? "bg-[#1a164d] text-white" : "bg-[#e8e8f0] text-[#1a164d]"
              }`}
            >
              {anio}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div className={`${portalPage} portal-reveal !pt-0`}>
      <PortalHonorariosHero
        cliente={cliente}
        periodo={periodoVista}
        deudaNeta={deudaNeta}
        pendienteHonorarios={pendienteTotal}
        totalExtraPorCobrar={totalExtraPorCobrar}
        compromisoMes={compromisoMes}
        anticipoDisponible={anticipoDisponible}
        mesesImpagos={impagos.length}
        onPagar={() => setAbrirPago((n) => n + 1)}
        onPagarAntiguo={
          masAntiguo ? () => setAbrirAntiguo((n) => n + 1) : undefined
        }
        montoMasAntiguo={masAntiguo?.saldo ?? 0}
        pagadosAnio={Math.min(12, pagadosAnio + pagadosExtra)}
        faltanAnio={Math.max(0, avanceAnio.pendientes - pagadosExtra)}
        aviso={avisoAuto}
        subtitulo={
          <>
            Estado de cuenta · {periodoLabel(periodoVista)}
            {!esPeriodoActual && " · periodo histórico"}
          </>
        }
        onMesActual={!esPeriodoActual ? irAPeriodoActual : undefined}
      />
      <StripePagoRetorno />

      <div className="flex flex-col gap-3 md:block">
        <div className="max-md:order-1 md:mb-[18px]">
          <AvisoCobroFallido suscripcion={suscripcion} />
        </div>
        <div className="max-md:contents md:flex md:items-start md:gap-[18px]">
        <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-[18px]">
        <div className="max-md:order-2">
          <PortalSectionTitle icon={<IconoBillete />}>Tu plan</PortalSectionTitle>
          <CardTuPlan cliente={cliente} />
        </div>
        <div className="max-md:order-5">
          <PortalSectionTitle icon={<IconoGrafica />} action={pastillasAnio}>
            Historial
          </PortalSectionTitle>
          <section className={CARD}>
            <PortalResumenAnioBarras
              meses={barra.meses}
              pendientes={barra.pendientes}
              alDia="Sin meses pendientes de honorarios."
            />
          </section>
        </div>
        <div className="max-md:order-7">
          <PortalSectionTitle icon={<IconoInfo />}>Información</PortalSectionTitle>
          <section className={CARD}>{bloqueInfo}</section>
        </div>
        </div>
        <div className="contents md:flex md:w-[42%] md:shrink-0 md:flex-col md:gap-[18px]">
        <div className="max-md:order-4">
          <PortalSectionTitle icon={<IconoCartera />}>Por pagar</PortalSectionTitle>
          <section className={CARD}>
            {bloquePago || (
              <p className="text-[14px] text-[#6b6b85]">No tienes meses por pagar.</p>
            )}
            {bloqueTrabajoAdicional}
            {bloqueExtrasAnio}
          </section>
        </div>
        <div className="max-md:order-6">
          <PortalSectionTitle
            icon={<IconoDocumento />}
            action={
              facturasTotal > 3 && !verTodasFacturas ? (
                <button
                  type="button"
                  onClick={() => setVerTodasFacturas(true)}
                  className="text-[13px] font-semibold text-[#1a164d]"
                >
                  Ver todas ›
                </button>
              ) : null
            }
          >
            Facturas
          </PortalSectionTitle>
          <section className={CARD}>{bloqueFacturas}</section>
        </div>
        <div className="max-md:order-8">
          <PortalSectionTitle icon={<IconoChat />}>¿Dudas?</PortalSectionTitle>
          <PortalInicioContadorCard conTitulo={false} />
        </div>
        </div>
        </div>
        <div className="max-md:order-3 md:mt-[18px]">
          <OfertaPagoAutomatico cliente={cliente} suscripcion={suscripcion} />
        </div>
      </div>
    </div>
  );
}

function plazoFechaLimite(fechaPago: string) {
  const meses = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0).getDate();
  const dia = Math.min(Math.max(Number(fechaPago) || 1, 1), ultimo);
  const limite = new Date(hoy.getFullYear(), hoy.getMonth(), dia);
  const diaPrev = Math.min(dia, new Date(hoy.getFullYear(), hoy.getMonth(), 0).getDate());
  const anterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, diaPrev);
  const ciclo = Math.max(1, Math.round((limite.getTime() - anterior.getTime()) / 86_400_000));
  const pasados = Math.round((hoy.getTime() - anterior.getTime()) / 86_400_000);
  const progreso = Math.min(1, Math.max(0, pasados / ciclo));
  const diff = Math.round((limite.getTime() - hoy.getTime()) / 86_400_000);
  const dias = Math.abs(diff);
  const unidad = dias === 1 ? "día" : "días";
  const base = { mes: meses[hoy.getMonth()], dia, progreso };
  if (diff < 0) {
    return { ...base, color: "var(--portal-danger, #c0392b)", texto: `Venció hace ${dias} ${unidad}` };
  }
  return {
    ...base,
    color: diff > 5 ? "var(--portal-ok, #2f9e6b)" : "var(--portal-warn-ink, #F28C28)",
    texto: diff === 0 ? "Vence hoy" : diff === 1 ? "Falta 1 día" : `Faltan ${diff} días`,
  };
}

function CardTuPlan({ cliente }: { cliente: Cliente }) {
  const plan = honorarioPlanMensual(cliente);
  const conTarjeta = calcularCobroHonorarios(plan).total;
  const [agregar, setAgregar] = useState(false);
  const [serviciosAbiertos, setServiciosAbiertos] = useState(false);
  const contratados = serviciosContratados(cliente);

  const plazo = plazoFechaLimite(cliente.fechaPago);

  return (
    <section className={`${CARD} !px-[14px] !py-3`}>
      <div className="flex flex-nowrap items-center gap-2">
        <PortalRingProgress
          size={64}
          stroke={6}
          value={Math.round(plazo.progreso * 100)}
          color={plazo.color}
          trackColor="var(--portal-gauge, #eef0f4)"
          arc="gauge"
          aria-label={`${plazo.dia} ${plazo.mes}`}
        >
          <span className="text-[18px] font-extrabold leading-none tabular-nums text-[#1a164d]">
            {plazo.dia}
          </span>
          <span className="mt-0.5 text-[10px] leading-none text-[#8a8aa0]">{plazo.mes}</span>
        </PortalRingProgress>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-tight text-[#1a164d]">Fecha límite de pago</p>
          <p className="mt-1 text-[12px] leading-none text-[#8a8aa0]">Cada mes</p>
          <p className="mt-1 text-[13px] font-semibold leading-none" style={{ color: plazo.color }}>
            {plazo.texto}
          </p>
        </div>
        <div className="ml-auto w-[46%] shrink-0 text-right">
          <p className="flex items-baseline justify-end gap-1 leading-none">
            <span className="text-[22px] font-extrabold tabular-nums text-[#1a164d]">
              {fmtMxn(plan, 2)}
            </span>
            <span className="text-[12px] text-[#8a8aa0]">mensual</span>
          </p>
          <span className="mt-1 inline-flex rounded-full bg-[#e9f7ef] px-2 py-0.5 text-[11px] font-semibold text-[#2f9e6b]">
            Transferencia
          </span>
          <p className="mt-1 text-[11px] leading-tight text-[#8a8aa0]">
            Con tarjeta: {fmtMxn(conTarjeta, 2)} (incluye comisión)
          </p>
        </div>
      </div>

      <div className="mt-2.5 border-t border-[#eef0f4]">
        <button
          type="button"
          onClick={() => setServiciosAbiertos((v) => !v)}
          aria-expanded={serviciosAbiertos}
          className="flex h-10 w-full items-center justify-between"
        >
          <span className="text-[13px] font-bold text-[#1a164d]">
            Tus servicios ({contratados.length})
          </span>
          <ChevronDown
            size={16}
            strokeWidth={2}
            aria-hidden
            className={`text-[#6b6b85] transition-transform duration-200 motion-reduce:transition-none ${
              serviciosAbiertos ? "rotate-180" : ""
            }`}
          />
        </button>
        <div
          className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${
            serviciosAbiertos ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex items-center gap-4 pb-0.5">
              <ul className="min-w-0 flex-1 space-y-1">
                {contratados.map((nombre) => (
                  <li key={nombre} className="flex items-start gap-1.5 text-[13px] leading-4 text-[#1a164d]">
                    <span className="text-[#2f9e6b]" aria-hidden>
                      ✓
                    </span>
                    <span className="min-w-0">{nombre}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => setAgregar(true)}
                className={`${CLASE_PULSO} shrink-0 rounded-[12px] bg-[#1a164d] px-3.5 py-2 text-[14px] font-semibold text-white`}
              >
                + Agregar
              </button>
            </div>
          </div>
        </div>
      </div>

      <PortalAgregarServicio
        cliente={cliente}
        abierto={agregar}
        onCerrar={() => setAgregar(false)}
      />
    </section>
  );
}

function FilaPlan({
  etiqueta,
  children,
  ultima = false,
}: {
  etiqueta: string;
  children: ReactNode;
  ultima?: boolean;
}) {
  return (
    <div
      className={`flex min-h-11 items-center justify-between gap-3 ${
        ultima ? "" : "border-b border-[#eef0f4]"
      }`}
    >
      <span className="text-[14px] text-[#6b6b85]">{etiqueta}</span>
      <span className="flex shrink-0 items-center gap-2">{children}</span>
    </div>
  );
}

function IconoBillete() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  );
}

function FilaDesplegable({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="border-b border-[#eef0f4] last:border-b-0">
      <button
        type="button"
        onClick={() => setAbierta((v) => !v)}
        aria-expanded={abierta}
        className="flex h-[52px] w-full items-center justify-between gap-3 text-left"
      >
        <span className="text-[14px] font-semibold text-[#1a164d]">{titulo}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          className={`shrink-0 text-[#8a8aa0] transition-transform duration-200 ${abierta ? "rotate-180" : ""}`}
          aria-hidden
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
      {abierta ? (
        <p className="pb-3 text-[13px] leading-relaxed text-[#6b6b85]">{children}</p>
      ) : null}
    </div>
  );
}

function IconoCartera() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="2" y="7" width="20" height="14" rx="2" />
      <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
    </svg>
  );
}
function IconoGrafica() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M4 19V5" />
      <path d="M4 19h16" />
      <path d="M8 16v-5" />
      <path d="M12 16V8" />
      <path d="M16 16v-3" />
    </svg>
  );
}
function IconoDocumento() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
    </svg>
  );
}
function IconoInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 8h.01" />
    </svg>
  );
}
function IconoChat() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 3V12a8 8 0 1 1 18 0z" />
    </svg>
  );
}

function mesesBarraHonorarios(
  cliente: Cliente,
  anio: number,
  hoy: { mes: number; anio: number }
): { meses: { mes: number; label: string; estado: EstadoMesBarra }[]; pendientes: number } {
  const cobrables = listarMesesCobrables(cliente, { mes: 11, anio }).filter(
    (m) => m.periodo.anio === anio
  );
  const porMes = new Map(cobrables.map((m) => [m.periodo.mes, m]));
  const meses: { mes: number; label: string; estado: EstadoMesBarra }[] = [];
  let pendientes = 0;
  for (let mes = 0; mes < 12; mes++) {
    const label = MESES_NOM[mes]?.slice(0, 1) ?? String(mes + 1);
    const periodo = { mes, anio };
    if (anio === hoy.anio && mes > hoy.mes) {
      meses.push({ mes, label, estado: "futuro" });
      continue;
    }
    const row = porMes.get(mes);
    if (!row || row.compromiso <= 0) {
      meses.push({ mes, label, estado: "sin_cuota" });
      continue;
    }
    if (!row.pagadoCompleto) {
      pendientes += 1;
      meses.push({ mes, label, estado: "pendiente" });
      continue;
    }
    const fechaPago = getFechaPagoHonorarios(cliente, periodo);
    const limite = getFechaLimiteDate(cliente, periodo);
    const pagoMs = fechaPago ? new Date(`${fechaPago}T12:00:00`).getTime() : null;
    const limiteMs = new Date(
      limite.getFullYear(),
      limite.getMonth(),
      limite.getDate(),
      23,
      59,
      59
    ).getTime();
    meses.push({
      mes,
      label,
      estado: pagoMs != null && pagoMs <= limiteMs ? "a_tiempo" : "tarde",
    });
  }
  return { meses, pendientes };
}

