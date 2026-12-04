"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  type Cliente,
  type Periodo,
  clienteActivoEnPeriodo,
  esMismoPeriodo,
  esPeriodoFuturo,
  periodoKey,
  MESES_NOM,
  periodoLabel,
  getPeriodoHoy,
  getTotalPendiente,
  listarMesesCobrables,
} from "@/lib/clientes";
import { useClientes } from "@/context/ClientesContext";
import { usePeriodoFiscal } from "@/hooks/usePeriodoPortal";
import { useMarcarPrevioVistoAlVerBanner } from "@/hooks/useMarcarPrevioVistoAlVerBanner";
import {
  type CategoriaId,
  CATEGORIA_META,
  asegurarBloques,
  formatFechaLimiteImpuesto,
  formatFechaLimiteImpuestoCorta,
  formatMontoImpuesto,
  previewPublicado,
  clienteConfirmoPreview,
  documentosFiscalesCompletos,
  categoriaTieneAlgunDocumento,
  pagoValidadoCategoria,
  todosPagosValidados,
  debeMostrarAlertaLimite,
  getSubtotalCategoria,
  getFechaLimiteCategoria,
  categoriaTieneExtemporaneo,
  categoriaConPagoEnRegistro,
  tieneComprobantePagoCategoria,
  getComprobantePagoCategoria,
  periodoVencidoSinPago,
  plazoCategoria,
  DIAS_RECORDATORIO,
  getFlujoCumplimiento,
  documentoPdfDisponible,
  contabilidadIniciada,
} from "@/lib/cumplimiento";
import {
  categoriasHabilitadasCliente,
  categoriaVisibleParaCliente,
} from "@/lib/config-cumplimiento-cliente";
import { modoPortalCliente } from "@/lib/config-portal-cliente";
import AccionesDocumentoPdf from "@/components/AccionesDocumentoPdf";
import ItemDocumentoPortal from "@/components/portal/ItemDocumentoPortal";
import ComprobantePagoCategoria from "@/components/portal/ComprobantePagoCategoria";
import FlujoCumplimientoTimeline from "@/components/FlujoCumplimientoTimeline";
import HistorialImpuestosPanel from "@/components/portal/HistorialImpuestosPanel";
import BotonExportarCumplimientoAnual from "@/components/portal/BotonExportarCumplimientoAnual";
import PortalPageHeader from "@/components/portal/PortalPageHeader";
import PortalSection from "@/components/portal/PortalSection";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalPendientesSheet from "@/components/portal/PortalPendientesSheet";
import ModalDocumentoPortal from "@/components/portal/ModalDocumentoPortal";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import type { AccionPortal } from "@/lib/portal/siguiente-paso";
import type { DocumentoHacienda } from "@/lib/cumplimiento";
import PrevioValidacionCategorias from "@/components/portal/PrevioValidacionCategorias";
import PortalCierreIngresosGastos from "@/components/portal/PortalCierreIngresosGastos";
import LineaCapturaSatCopiar from "@/components/portal/LineaCapturaSatCopiar";
import VelocimetroVencimiento from "@/components/portal/VelocimetroVencimiento";
import PortalDeclaracionesHero from "@/components/portal/PortalDeclaracionesHero";
import { portalCard, portalPage } from "@/components/portal/portal-ui";
import { PortalSkeletonCumplimiento } from "@/components/portal/PortalSkeleton";
import PortalMontoAnimado from "@/components/portal/PortalMontoAnimado";
import { descargarIcs } from "@/lib/portal/ics";
import {
  hrefDeclaraciones,
  periodoCorrido,
  periodoDesdeSearchParams,
} from "@/lib/portal/href-declaraciones";
import { impuestosListosPorPagar } from "@/lib/portal/pendientes-impuestos-inicio";
import { lineaExtemporaneaVigente } from "@/lib/cumplimiento-categorias";
import { isoHoy } from "@/lib/pendientes";
import { fechaLimiteSATConOverride, isoFechaLocal } from "@/lib/portal/fechas-fiscales";
import { getFechaLimiteDate } from "@/lib/correo";
import {
  limiteVencido,
  parseFechaLimite,
} from "@/lib/cumplimiento-fechas";
import {
  periodoRepseDesdePeriodoMensual,
  periodoRepseLabel,
  REPSE_META,
} from "@/lib/repse";

type Props = { cliente: Cliente };

function BarraExtemporaneo({
  registro,
  categoria,
}: {
  registro: ReturnType<typeof asegurarBloques>;
  categoria: CategoriaId;
}) {
  const bloque = registro.extemporaneo?.[categoria];
  const lineas = bloque?.lineas ?? [];
  const linea = lineas[lineas.length - 1];
  if (!linea) return null;
  const plazo = plazoCategoria(registro, categoria, bloque?.publicadoEn);
  const meta = CATEGORIA_META[categoria];
  if (!plazo) return null;

  const { dias, vencido, progreso } = plazo;
  let mensaje = vencido ? "Vencido" : dias === 0 ? "Hoy" : `${dias}d`;
  const original = getSubtotalCategoria(registro, categoria);
  const recargo =
    original > 0
      ? Math.round((linea.monto - original) * 100) / 100
      : null;

  return (
    <div className={`rounded-xl border px-4 py-3 ${meta.border} bg-red-50/80`}>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
        <p className="text-[8px] font-black uppercase text-red-600">
          Pago extemporáneo
        </p>
        {recargo != null && recargo > 0 && (
          <p className="text-[8px] font-black uppercase tracking-wider text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
            Incluye recargo +{formatMontoImpuesto(recargo)}
          </p>
        )}
      </div>
      {lineas.length > 0 && (
        <ul className="mb-2 space-y-0.5">
          {original > 0 && (
            <li className="text-[10px] font-bold text-slate-500">
              Original {formatMontoImpuesto(original)}
            </li>
          )}
          {lineas.map((l, i) => (
            <li key={l.id} className="text-[10px] font-bold text-slate-600">
              Ext. {i + 1}
              {i === lineas.length - 1 ? " · vigente" : ""}
              {" · "}
              {formatMontoImpuesto(l.monto)}
              {l.fechaLimiteAnterior
                ? ` · venció ${formatFechaLimiteImpuestoCorta(l.fechaLimiteAnterior)}`
                : ""}
              {l.fechaLimite
                ? ` · vence ${formatFechaLimiteImpuestoCorta(l.fechaLimite)}`
                : ""}
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <p className={`text-lg font-black tabular-nums ${meta.accent}`}>
          {formatMontoImpuesto(linea.monto)}
        </p>
        <div className="flex-1 min-w-[120px]">
          <div className="flex justify-between text-[9px] font-black uppercase mb-1">
            <span className={meta.accent}>Plazo</span>
            <span className={vencido ? "text-red-600" : meta.accent}>{mensaje}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white overflow-hidden">
            <div
              className={`h-full rounded-full ${vencido ? "bg-red-500" : meta.bar}`}
              style={{ width: `${progreso}%` }}
            />
          </div>
        </div>
        <p className="text-[10px] font-bold text-slate-500">
          {formatFechaLimiteImpuestoCorta(linea.fechaLimite)}
        </p>
      </div>
    </div>
  );
}

export default function PortalCumplimientoVista({ cliente }: Props) {
  const {
    getCumplimientoPeriodo,
    getRegistroRepseCliente,
    datosListos,
    cumplimiento,
    irAPeriodo,
  } = useClientes();
  const {
    periodoVista,
    periodoFiscalVigente,
    esPeriodoVigente,
  } = usePeriodoFiscal();
  const router = useRouter();
  const searchParams = useSearchParams();
  const impuestosListos = useMemo(
    () =>
      impuestosListosPorPagar({
        lista: cumplimiento,
        clienteId: cliente.id,
        periodoFiscal: periodoFiscalVigente,
      }),
    [cumplimiento, cliente.id, periodoFiscalVigente]
  );
  const { contador } = usePortalContadorAsignado();
  const [sheetPendientes, setSheetPendientes] = useState(false);
  const [obligacionId, setObligacionId] = useState<CategoriaId>("federales");
  const mesUrlPrev = useRef<string | null>(null);
  const slideDirRef = useRef<"next" | "prev">("next");
  const periodoKeyPrev = useRef<number | null>(null);
  const skipSlideInicial = useRef(true);

  useEffect(() => {
    const fromUrl = periodoDesdeSearchParams(searchParams);
    irAPeriodo(fromUrl ?? periodoFiscalVigente);
    const clave = fromUrl ? `${fromUrl.anio}-${fromUrl.mes}` : null;
    if (
      fromUrl &&
      mesUrlPrev.current &&
      mesUrlPrev.current !== clave &&
      window.location.hash === "#documentos-periodo"
    ) {
      window.setTimeout(() => {
        document
          .getElementById("documentos-periodo")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
    mesUrlPrev.current = clave;
  }, [searchParams, periodoFiscalVigente, irAPeriodo]);
  const registroRaw = getCumplimientoPeriodo(cliente.id, periodoVista);
  const registro = registroRaw ? asegurarBloques(registroRaw) : undefined;
  const catsCliente = useMemo(() => categoriasHabilitadasCliente(cliente), [cliente]);
  const adeudosPorObligacion = useMemo(() => {
    return OBLIGACIONES_PORTAL.map((ob) => {
      const vencidos: { periodo: Periodo; monto: number }[] = [];
      for (let i = 23; i >= 0; i--) {
        const periodo = periodoCorrido(periodoFiscalVigente, -i);
        if (!clienteActivoEnPeriodo(cliente, periodo)) continue;
        const raw = getCumplimientoPeriodo(cliente.id, periodo);
        if (!raw || !previewPublicado(raw)) continue;
        const reg = asegurarBloques(raw);
        if (!categoriaVisibleParaCliente(cliente, reg, ob.id)) continue;
        if (!categoriaConPagoEnRegistro(reg, ob.id)) continue;
        if (pagoValidadoCategoria(reg, ob.id)) continue;
        if (tieneComprobantePagoCategoria(reg, ob.id)) continue;
        const monto = getSubtotalCategoria(reg, ob.id);
        if (monto <= 0) continue;
        const vence = getFechaLimiteCategoria(reg, ob.id);
        if (!vence || !limiteVencido(vence)) continue;
        vencidos.push({ periodo, monto });
      }
      return { ...ob, vencidos };
    }).filter((ob) => ob.vencidos.length > 0);
  }, [cliente, periodoFiscalVigente, getCumplimientoPeriodo, cumplimiento]);
  const accionesPendientes = useMemo<AccionPortal[]>(() => {
    const hoy = getPeriodoHoy();
    const etiquetas: Record<CategoriaId, string> = {
      federales: "SAT",
      imss: "IMSS",
      estatales: "ISN",
    };
    const items: AccionPortal[] = [];
    for (const ob of OBLIGACIONES_PORTAL) {
      for (let i = 23; i >= 0; i--) {
        const periodo = periodoCorrido(hoy, -i);
        if (!clienteActivoEnPeriodo(cliente, periodo)) continue;
        const raw = getCumplimientoPeriodo(cliente.id, periodo);
        if (!raw || !previewPublicado(raw)) continue;
        const reg = asegurarBloques(raw);
        if (!categoriaVisibleParaCliente(cliente, reg, ob.id)) continue;
        if (!categoriaConPagoEnRegistro(reg, ob.id)) continue;
        if (pagoValidadoCategoria(reg, ob.id)) continue;
        if (tieneComprobantePagoCategoria(reg, ob.id)) continue;
        const monto = getSubtotalCategoria(reg, ob.id);
        if (monto <= 0) continue;
        const vence = getFechaLimiteCategoria(reg, ob.id);
        if (!vence) continue;
        const urgente = limiteVencido(vence);
        const nombre = etiquetas[ob.id];
        items.push({
          clave: ob.id === "federales" ? "meses_anteriores" : ob.id,
          etiqueta: nombre,
          titulo: `${nombre === "SAT" ? "Impuestos" : nombre} de ${periodoLabel(periodo)}`,
          monto,
          desglose: `${ob.id}-${periodo.anio}-${periodo.mes}`,
          detalle: urgente
            ? "El plazo ya pasó. Entra a ese mes para pagar o subir tu comprobante."
            : "Aún estás a tiempo de pagar este mes.",
          cta: "Ver mes",
          href: hrefDeclaraciones(periodo),
          urgente,
          vence,
        });
      }
    }
    const hoyCero = new Date();
    hoyCero.setHours(0, 0, 0, 0);
    for (const mes of listarMesesCobrables(cliente, hoy)) {
      if (mes.saldo <= 0) continue;
      const limite = getFechaLimiteDate(cliente, mes.periodo);
      const limiteCero = new Date(limite.getFullYear(), limite.getMonth(), limite.getDate());
      items.push({
        clave: "honorarios",
        etiqueta: "Honorarios RDC",
        titulo: `Honorarios de ${mes.label}`,
        monto: mes.saldo,
        desglose: `honorarios-${mes.periodo.anio}-${mes.periodo.mes}`,
        detalle: "Pendiente de pago al despacho.",
        cta: "Pagar",
        href: "/portal/honorarios",
        urgente: hoyCero.getTime() > limiteCero.getTime(),
        vence: limite,
      });
    }
    return items;
  }, [cliente, getCumplimientoPeriodo, cumplimiento]);

  const hayPreview = previewPublicado(registroRaw);
  const validado = clienteConfirmoPreview(registroRaw);
  const docsListos = documentosFiscalesCompletos(registroRaw, catsCliente);
  const vencido = periodoVencidoSinPago(registroRaw);

  // Ver el banner/previo en Declaraciones marca el paso (también aplica en Inicio).
  useMarcarPrevioVistoAlVerBanner(
    cliente.id,
    periodoVista,
    registroRaw,
    hayPreview && !validado
  );

  const catsExt = catsCliente.filter(
    (cat) =>
      registro &&
      categoriaTieneExtemporaneo(registro, cat) &&
      categoriaVisibleParaCliente(cliente, registro, cat)
  );

  const flujo = useMemo(
    () => getFlujoCumplimiento(registroRaw),
    [registroRaw]
  );
  const plazoSatVencido = useMemo(() => {
    if (todosPagosValidados(registro, catsCliente)) return false;
    if (flujo === "completado" || flujo === "pago") return false;
    const d = fechaLimiteSATConOverride(
      cliente.rfc,
      periodoVista,
      registroRaw?.fechaLimiteDeclaracion
    );
    return limiteVencido(isoFechaLocal(d));
  }, [registro, catsCliente, flujo, cliente.rfc, periodoVista, registroRaw]);
  useEffect(() => {
    if (!registro || !validado || !debeMostrarAlertaLimite(registroRaw)) return;
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const mostrar = () => {
      new Notification("Recordatorio · impuestos", {
        body: `Fecha límite próxima · ${formatFechaLimiteImpuesto(registro.fechaLimite)}`,
      });
    };
    if (Notification.permission === "granted") mostrar();
    else if (Notification.permission !== "denied") {
      Notification.requestPermission().then((p) => {
        if (p === "granted") mostrar();
      });
    }
  }, [registro, registroRaw, validado]);

  useEffect(() => {
    let timer: number | undefined;
    const irAHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (hash !== "comprobante" && hash !== "documentos-periodo") return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        document
          .getElementById(hash)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    };
    irAHash();
    window.addEventListener("hashchange", irAHash);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("hashchange", irAHash);
    };
  }, []);

  if (!datosListos) {
    return <PortalSkeletonCumplimiento />;
  }

  if (catsCliente.length === 0) {
    const esAnual = modoPortalCliente(cliente) === "asalariado_anual";
    return (
      <div className={portalPage}>
        <PortalPageHeader
          title={esAnual ? "Declaración anual" : "Declaraciones"}
          subtitle={esAnual ? "Sueldos y salarios" : "Sin categorías activas"}
        />
        <PortalSection>
          {esAnual ? (
            <div className="text-center py-6 space-y-3">
              <p className="text-sm font-bold text-slate-700">
                Tu portal está enfocado en el Visor fiscal de CFDI.
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                En cumplimiento mensual no aplica; aquí verás tu declaración anual cuando el
                despacho la publique. Mientras tanto, consulta ingresos y gastos en el Visor fiscal.
              </p>
            </div>
          ) : (
            <p className="text-sm font-bold text-slate-500 text-center py-4">
              Tu expediente no tiene categorías de impuestos configuradas. Contacta a tu contador.
            </p>
          )}
        </PortalSection>
        {esAnual ? null : <HistorialImpuestosPanel cliente={cliente} />}
      </div>
    );
  }

  const mesPrev = periodoCorrido(periodoVista, -1);
  const mesNext = periodoCorrido(periodoVista, 1);
  const puedePrev = clienteActivoEnPeriodo(cliente, mesPrev);
  const puedeNext = !esPeriodoFuturo(mesNext, periodoFiscalVigente);
  const claveVista = periodoKey(periodoVista);
  if (periodoKeyPrev.current != null && periodoKeyPrev.current !== claveVista) {
    skipSlideInicial.current = false;
    slideDirRef.current = claveVista > periodoKeyPrev.current ? "next" : "prev";
  }
  periodoKeyPrev.current = claveVista;

  const hayVencidoAntes = adeudosPorObligacion.some((ob) =>
    ob.vencidos.some((m) => periodoKey(m.periodo) < claveVista)
  );
  const hayVencidoDespues = adeudosPorObligacion.some((ob) =>
    ob.vencidos.some((m) => periodoKey(m.periodo) > claveVista)
  );
  const totalAdeudoSat = accionesPendientes
    .filter((a) => a.clave === "meses_anteriores")
    .reduce((s, a) => s + (a.monto ?? 0), 0);
  const totalHonorariosHoy = getTotalPendiente(cliente, getPeriodoHoy());
  const etiquetaMesPagado = etiquetaPagoMesAnterior(
    cliente,
    registro,
    periodoVista,
    periodoFiscalVigente
  );

  const visiblesMes = registro
    ? OBLIGACIONES_PORTAL.filter((ob) => tieneObligacionEnMes(cliente, registro, ob.id))
    : [];
  const obligacionesMes =
    visiblesMes.length > 0
      ? visiblesMes
      : OBLIGACIONES_PORTAL.filter((ob) => catsCliente.includes(ob.id));
  const activaId = obligacionesMes.some((ob) => ob.id === obligacionId)
    ? obligacionId
    : (obligacionesMes[0]?.id ?? "federales");
  const pasoInfo = pasoDeObligacion(registro, activaId);
  const montoHero = registro ? montoDeObligacion(registro, activaId) : 0;
  const fechaHero = registro
    ? getFechaLimiteCategoria(registro, activaId) ||
      (activaId === "federales" ? registro.fechaLimite : "")
    : "";
  const lineaHero = registro ? referenciaDeObligacion(registro, activaId) : "";
  const conceptosHero = registro ? conceptosDeObligacion(registro, activaId) : [];
  const vencidaHero = Boolean(
    registro &&
      fechaHero &&
      limiteVencido(fechaHero) &&
      !tieneComprobantePagoCategoria(registro, activaId) &&
      !pagoValidadoCategoria(registro, activaId)
  );
  const colorHero =
    activaId === "imss" ? "#1a8f6a" : activaId === "estatales" ? "#2a2470" : "#1a5bc4";

  return (
    <div className="w-full space-y-3 pb-8 pt-0 md:space-y-4">
      <PortalDeclaracionesHero
        mes={MESES_NOM[periodoVista.mes] ?? ""}
        anio={periodoVista.anio}
        hrefPrev={hrefDeclaraciones(mesPrev, null)}
        hrefNext={hrefDeclaraciones(mesNext, null)}
        puedePrev={puedePrev}
        puedeNext={puedeNext}
        esVigente={esPeriodoVigente}
        hrefVigente={hrefDeclaraciones(periodoFiscalVigente, null)}
        etiquetaVigente={periodoLabel(periodoFiscalVigente)}
        obligaciones={obligacionesMes.map((ob) => ({
          id: ob.id,
          etiqueta: ob.id === "estatales" ? "ISN" : ob.etiqueta,
          color: ob.id === "imss" ? "#1a8f6a" : ob.id === "estatales" ? "#2a2470" : "#1a5bc4",
        }))}
        activaId={activaId}
        onElegir={(id) => setObligacionId(id as CategoriaId)}
        listo={pasoInfo.paso >= 3}
        pagado={pasoInfo.paso === 7}
        vencida={vencidaHero}
        monto={montoHero}
        conceptos={conceptosHero}
        linea={lineaHero || undefined}
        fechaVence={fechaHero || undefined}
        paso={pasoInfo.paso}
        nombrePaso={pasoInfo.nombre}
        color={colorHero}
        onSubir={() => document.getElementById("rdc-subir-impuesto")?.click()}
        onPendientes={() => setSheetPendientes(true)}
        descarga={<BotonExportarCumplimientoAnual cliente={cliente} claro />}
      />

      <div className="overflow-x-hidden">
        <div
          key={claveVista}
          className={`flex flex-col gap-2 min-[431px]:gap-4 md:block ${
            skipSlideInicial.current
              ? ""
              : slideDirRef.current === "next"
                ? "rdc-mes-slide-next"
                : "rdc-mes-slide-prev"
          }`}
          onAnimationEnd={(e) => {
            if (e.target !== e.currentTarget) return;
            e.currentTarget.classList.remove(
              "rdc-mes-slide-next",
              "rdc-mes-slide-prev"
            );
          }}
        >
      <div className="max-md:contents md:flex md:items-start md:gap-[18px]">
      <div className="contents md:flex md:min-w-0 md:flex-1 md:flex-col md:gap-[18px]">
      <div className="max-md:order-1">
        <PortalSectionTitle icon={<IconoPasos />}>Progreso</PortalSectionTitle>
        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
          <FlujoCumplimientoTimeline
            cliente={cliente}
            periodo={periodoVista}
            variante="compacto"
            esquemaVerdeGris
            explicarAlTocar
            acento={colorHero}
            pasoForzado={pasoInfo.paso}
          />
        </div>
      </div>

      {hayPreview && registro ? (
        <div id="previo-validacion" className="scroll-mt-24 max-md:order-3">
          <PortalSectionTitle icon={<IconoLista />}>Resumen del mes</PortalSectionTitle>
          <section className={portalCard}>
            {validado && debeMostrarAlertaLimite(registroRaw) ? (
              <p className="mb-3 text-[13px] font-semibold text-[#F28C28]">
                Fecha límite en {DIAS_RECORDATORIO} días o menos.
              </p>
            ) : null}
            <PrevioValidacionCategorias
              cliente={cliente}
              periodo={periodoVista}
              registro={registro}
              visto={validado}
            />
          </section>
        </div>
      ) : null}
      <div className="max-md:order-8">
      <HistorialImpuestosPanel cliente={cliente} bloque="historial" />
      </div>
      </div>
      <div className="contents md:flex md:w-[42%] md:shrink-0 md:flex-col md:gap-[18px]">
      {registro ? (
        <div className="max-md:order-2">
        <ImpuestosPeriodoDocumentos
          cliente={cliente}
          registro={registro}
          periodo={periodoVista}
          seleccionForzada={activaId}
          onSeleccion={setObligacionId}
          embebido
          listo={pasoInfo.paso >= 3}
        />
        </div>
      ) : null}
      <div className="max-md:order-5">
      <PortalCierreIngresosGastos cliente={cliente} />
      </div>
      <div className="max-md:order-9">
      <HistorialImpuestosPanel cliente={cliente} bloque="dudas" />
      </div>
      </div>
      </div>

      {validado && todosPagosValidados(registro, catsCliente) && (
        <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-4 max-md:order-4 md:mt-[18px]">
          <span className="w-8 h-8 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[17px] font-semibold text-slate-900 leading-tight">
              Estás al corriente
            </p>
            <p className="text-[13px] text-slate-500 leading-snug mt-0.5">
              Tus impuestos del periodo están pagados y confirmados por tu contador.
            </p>
          </div>
        </div>
      )}

      {catsExt.length > 0 && registro && (
        <div id="pago-extemporaneo" className="scroll-mt-24 max-md:order-6 md:mt-[18px]">
          <PortalSection title="Pago extemporáneo" collapsible>
          <p className="text-xs font-bold text-slate-500 mb-4 leading-relaxed">
            Nueva declaración y línea de captura tras vencer el plazo. No requiere validar importes;
            realiza el pago y sube tu comprobante cuando corresponda.
          </p>
          <div className="space-y-4">
            {catsExt.map((cat) => {
              const linea = lineaExtemporaneaVigente(registro, cat);
              return (
                <div key={cat} className="space-y-3">
                  <BarraExtemporaneo registro={registro} categoria={cat} />
                  {linea?.documento && (
                    <AccionesDocumentoPdf documento={linea.documento} alturaVisor="h-48" />
                  )}
                </div>
              );
            })}
          </div>
        </PortalSection>
        </div>
      )}

      {cliente.configRepse?.habilitado && (() => {
        const pRepse = periodoRepseDesdePeriodoMensual(periodoVista);
        const regRepse = getRegistroRepseCliente(cliente.id, pRepse);
        const tieneAlguno = regRepse?.sisub || regRepse?.icsoe;
        if (!tieneAlguno) return null;
        return (
          <PortalSection
            title={`REPSE · ${periodoRepseLabel(pRepse)}`}
            collapsible
            className="max-md:order-7 md:mt-[18px]"
          >
            <p className="text-xs font-bold text-slate-500 mb-4 leading-relaxed">
              Declaraciones informativas cuatrimestrales (sin pago).
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {regRepse?.sisub && (
                <ItemDocumentoPortal
                  documento={{
                    id: regRepse.sisub.id,
                    nombreArchivo: regRepse.sisub.nombreArchivo,
                    tipoMime: regRepse.sisub.tipoMime,
                    dataUrl: regRepse.sisub.dataUrl,
                    subidoEn: regRepse.sisub.subidoEn,
                  }}
                  label={`${REPSE_META.sisub.label} (${REPSE_META.sisub.autoridad})`}
                  variante="slate"
                />
              )}
              {regRepse?.icsoe && (
                <ItemDocumentoPortal
                  documento={{
                    id: regRepse.icsoe.id,
                    nombreArchivo: regRepse.icsoe.nombreArchivo,
                    tipoMime: regRepse.icsoe.tipoMime,
                    dataUrl: regRepse.icsoe.dataUrl,
                    subidoEn: regRepse.icsoe.subidoEn,
                  }}
                  label={`${REPSE_META.icsoe.label} (${REPSE_META.icsoe.autoridad})`}
                  variante="slate"
                />
              )}
            </div>
          </PortalSection>
        );
      })()}

        </div>
      </div>

      <PortalPendientesSheet
        open={sheetPendientes}
        onClose={() => setSheetPendientes(false)}
        acciones={accionesPendientes}
        impuestosListos={impuestosListos}
        telefonoContador={contador?.telefono}
        montoSat={totalAdeudoSat}
        montoHonorarios={totalHonorariosHoy}
      />
    </div>
  );
}

function etiquetaPagoMesAnterior(
  cliente: Cliente,
  registro: ReturnType<typeof asegurarBloques> | undefined,
  periodo: Periodo,
  vigente: Periodo
): "a_tiempo" | "tarde" | null {
  if (!registro || periodoKey(periodo) >= periodoKey(vigente)) return null;
  const obligaciones = OBLIGACIONES_PORTAL.filter((ob) =>
    tieneObligacionEnMes(cliente, registro, ob.id)
  );
  if (obligaciones.length === 0) return null;
  if (!obligaciones.every((ob) => pagoValidadoCategoria(registro, ob.id))) return null;
  const tarde = obligaciones.some((ob) => {
    const fecha =
      registro.pagoFechaCategorias?.[ob.id] ??
      getComprobantePagoCategoria(registro, ob.id)?.subidoEn;
    const limite = getFechaLimiteCategoria(registro, ob.id);
    if (!fecha || !limite) return false;
    return fecha.slice(0, 10) > limite.slice(0, 10);
  });
  return tarde ? "tarde" : "a_tiempo";
}

function FlechaMes({
  direccion,
  disabled,
  href,
  alerta = false,
}: {
  direccion: "prev" | "next";
  disabled: boolean;
  href: string;
  alerta?: boolean;
}) {
  const label = direccion === "prev" ? "Mes anterior" : "Mes siguiente";
  const clase =
    `inline-flex h-10 w-6 shrink-0 items-center justify-center rounded-full text-[var(--portal-navy)] ${
      direccion === "prev" ? "-ml-1" : "-mr-0.5"
    }`;
  const svg = (
    <span className="relative inline-flex">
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
        {direccion === "prev" ? (
          <path d="M15 18l-6-6 6-6" />
        ) : (
          <path d="M9 18l6-6-6-6" />
        )}
      </svg>
      {alerta ? (
        <span className="absolute -top-0.5 right-0 h-1.5 w-1.5 rounded-full bg-[#FF3B30]" />
      ) : null}
    </span>
  );
  if (disabled) {
    return (
      <span className={`${clase} opacity-25`} aria-hidden>
        {svg}
      </span>
    );
  }
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={label}
      className={`${clase} hover:bg-slate-100 hover:text-slate-700 active:bg-slate-200`}
    >
      {svg}
    </Link>
  );
}

const OBLIGACIONES_PORTAL: {
  id: CategoriaId;
  etiqueta: string;
  variante: "blue" | "emerald" | "violet";
}[] = [
  { id: "federales", etiqueta: "SAT", variante: "blue" },
  { id: "imss", etiqueta: "IMSS", variante: "emerald" },
  { id: "estatales", etiqueta: "Estatal", variante: "violet" },
];

function tieneObligacionEnMes(
  cliente: Cliente,
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
) {
  if (!categoriaVisibleParaCliente(cliente, registro, id)) return false;
  if (categoriaConPagoEnRegistro(registro, id)) return true;
  if (getSubtotalCategoria(registro, id) > 0) return true;
  return categoriaTieneAlgunDocumento(registro, id);
}

function tonoObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
): "pagado" | "vencido" | "porVencer" {
  if (pagoValidadoCategoria(registro, id)) return "pagado";
  const vence = getFechaLimiteCategoria(registro, id);
  if (vence && limiteVencido(vence)) return "vencido";
  return "porVencer";
}

const COLOR_TONO = {
  pagado: "var(--portal-ok, #2f9e6b)",
  vencido: "var(--portal-danger, #c0392b)",
  porVencer: "var(--portal-warn-ink, #F28C28)",
} as const;

function ImpuestosPeriodoDocumentos({
  cliente,
  registro,
  periodo,
  seleccionForzada = null,
  onSeleccion,
  embebido = false,
  listo = true,
}: {
  cliente: Cliente;
  registro: ReturnType<typeof asegurarBloques>;
  periodo: Periodo;
  seleccionForzada?: CategoriaId | null;
  onSeleccion?: (id: CategoriaId) => void;
  embebido?: boolean;
  listo?: boolean;
}) {
  const visibles = OBLIGACIONES_PORTAL.filter((ob) =>
    tieneObligacionEnMes(cliente, registro, ob.id)
  );
  const habilitadas = categoriasHabilitadasCliente(cliente);
  const obligaciones =
    visibles.length > 0
      ? visibles
      : OBLIGACIONES_PORTAL.filter((ob) => habilitadas.includes(ob.id));
  const [seleccionLocal, setSeleccionLocal] = useState<CategoriaId | null>(null);
  const seleccion = seleccionForzada ?? seleccionLocal;
  const setSeleccion = (id: CategoriaId) => {
    onSeleccion?.(id);
    setSeleccionLocal(id);
  };
  const activa =
    obligaciones.find((ob) => ob.id === seleccion) ?? obligaciones[0];

  const monto = activa
    ? activa.id === "federales"
      ? (registro.federales.lineasCaptura[0]?.monto &&
        registro.federales.lineasCaptura[0].monto > 0
          ? registro.federales.lineasCaptura[0].monto
          : getSubtotalCategoria(registro, "federales")) || 0
      : getSubtotalCategoria(registro, activa.id) || 0
    : 0;
  const fechaVence = activa
    ? getFechaLimiteCategoria(registro, activa.id) ||
      (activa.id === "federales" ? registro.fechaLimite : "") ||
      ""
    : "";
  const pagado = activa ? pagoValidadoCategoria(registro, activa.id) : false;
  const { crearEncargo, encargos, crearPendiente, pendientes } = useClientes();
  const [pedida, setPedida] = useState(false);
  const lineaNueva = activa
    ? lineaExtemporaneaVigente(registro, activa.id)
    : undefined;
  const hayComprobante = activa
    ? tieneComprobantePagoCategoria(registro, activa.id)
    : false;
  const plazoPaso = Boolean(fechaVence && limiteVencido(fechaVence));
  const lineaRenovada =
    Boolean(lineaNueva?.referencia) ||
    Boolean(
      activa?.id === "federales" &&
        registro.federales.lineasCaptura.some((l) =>
          subidaDespuesDelPlazo(l.documento?.subidoEn, fechaVence)
        )
    );
  const lineaVencida = plazoPaso && !hayComprobante && !pagado && !lineaRenovada;
  const etiquetaSolicitud =
    activa?.id === "imss" ? "IMSS" : activa?.id === "estatales" ? "ISN" : "SAT";
  const claveSolicitud = activa
    ? `linea-extemporanea|${activa.id}|${periodo.anio}-${periodo.mes}`
    : "";
  const tituloSolicitud = `Quiere pagar ${periodoLabel(periodo)} · ${etiquetaSolicitud}`;
  const solicitudEnviada =
    pedida ||
    encargos.some(
      (e) => e.clienteId === cliente.id && (e.nota ?? "").includes(claveSolicitud)
    ) ||
    pendientes.some(
      (p) =>
        p.clienteId === cliente.id &&
        p.titulo === tituloSolicitud &&
        p.estado !== "hecho"
    );
  useEffect(() => {
    setPedida(false);
  }, [activa?.id, periodo.anio, periodo.mes]);

  const conceptosBase = lineaNueva?.conceptos?.length
    ? lineaNueva.conceptos
    : activa?.id === "federales"
      ? registro.federales.lineasCaptura.flatMap((l) =>
          l.conceptos && l.conceptos.length > 0 ? l.conceptos : []
        )
      : [];
  const conceptos = conceptosBase.filter((c) => c.monto > 0);
  const columnasConceptos: (typeof conceptos)[] = [];
  for (let i = 0; i < conceptos.length; i += 5) {
    columnasConceptos.push(conceptos.slice(i, i + 5));
  }
  const referencias =
    lineaNueva?.referencia
      ? [lineaNueva]
      : activa?.id === "federales"
        ? registro.federales.lineasCaptura.filter((l) => l.referencia)
        : activa?.id === "estatales"
          ? registro.estatales.lineasCaptura.filter((l) => l.referencia)
          : [];

  const agregarAlCalendario = () => {
    if (!activa) return;
    const fecha = parseFechaLimite(fechaVence);
    if (!fecha) return;
    descargarIcs(
      [
        {
          tipo: "sat",
          etiqueta: `${activa.etiqueta} · ${periodoLabel(periodo)}`,
          fecha,
          periodo,
          descripcion:
            monto > 0
              ? `Pagar ${formatMontoImpuesto(monto)} de ${activa.etiqueta} de ${periodoLabel(periodo)}.`
              : `Fecha límite de ${activa.etiqueta} de ${periodoLabel(periodo)}.`,
        },
      ],
      `${activa.id}-${periodo.anio}-${String(periodo.mes + 1).padStart(2, "0")}.ics`,
      cliente.razonSocial
    );
  };

  if (!activa) return null;

  const solicitarLinea = () => {
    if (solicitudEnviada) return;
    const cuando = new Date().toISOString();
    try {
      const encargo = crearEncargo({
        clienteId: cliente.id,
        titulo: tituloSolicitud,
        tipo: "documento",
        nota: [
          claveSolicitud,
          `RFC: ${cliente.rfc}`,
          `Obligación: ${etiquetaSolicitud}`,
          `Periodo: ${periodoLabel(periodo)}`,
          `Fecha: ${cuando}`,
          "Estado: Solicitada",
        ].join("\n"),
        creadoPor: "cliente",
      });
      const hoy = isoHoy();
      crearPendiente({
        titulo: tituloSolicitud,
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: encargo.id,
      });
    } catch {
      return;
    }
    setPedida(true);
    void fetch("/api/portal/linea-extemporanea", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rfc: cliente.rfc,
        obligacion: etiquetaSolicitud,
        periodo: periodoLabel(periodo),
      }),
    });
  };

  const pdfs = embebido
    ? tarjetasDeObligacion(registro, activa.id, cliente.estado)
    : pdfsObligacion(registro, activa.id);
  if (lineaNueva?.documento) {
    pdfs.push({
      key: `nueva-${lineaNueva.id}`,
      label: "Línea de captura",
      documento: lineaNueva.documento,
      nueva: true,
    });
  }

  return (
    <div id="documentos-periodo" className="scroll-mt-24 md:col-span-12">
      <PortalSectionTitle icon={<IconoDocumento />}>
        Documentos del periodo
      </PortalSectionTitle>
      {embebido || obligaciones.length <= 1 ? null : obligaciones.length > 1 ? (
        <div className="mb-2 flex gap-2 overflow-x-auto">
          {obligaciones.map((ob) => {
            const tono = tonoObligacion(registro, ob.id);
            const elegida = ob.id === activa.id;
            const importe = getSubtotalCategoria(registro, ob.id);
            return (
              <button
                key={ob.id}
                type="button"
                onClick={() => setSeleccion(ob.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-[13px] font-semibold ${
                  elegida
                    ? "border-[#1a164d] text-[#1a164d]"
                    : "border-[#eef0f4] text-[#6b6b80]"
                }`}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: COLOR_TONO[tono] }}
                  aria-hidden
                />
                {ob.etiqueta} · {formatMontoImpuesto(importe)}
              </button>
            );
          })}
        </div>
      ) : null}
      <section className={`${embebido ? "rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]" : portalCard} relative`}>
        <div className="space-y-4">
          {embebido ? null : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#8a8aa0]">
                {activa.etiqueta}
              </p>
              <div className="mt-1 flex items-center gap-3 min-w-0">
                <div className="flex items-center gap-1 text-[28px] font-extrabold text-[#1a164d] tabular-nums leading-none shrink-0">
                  <PortalMontoAnimado value={monto} />
                  <BotonCopiarImporte monto={monto} />
                </div>
                {columnasConceptos.length > 0 ? (
                  <>
                    <span aria-hidden className="my-0.5 w-px shrink-0 self-stretch bg-slate-200" />
                    <div className="flex min-w-0 gap-3 overflow-hidden">
                      {columnasConceptos.map((columna, ci) => (
                        <div key={ci} className="min-w-0">
                          {columna.map((c, i) => (
                            <p
                              key={`${c.etiqueta}-${i}`}
                              className="flex h-[14px] items-center gap-2 text-[11px] leading-[14px]"
                            >
                              <span className="truncate text-[#8a8aa0]">{c.etiqueta}</span>
                              <span className="shrink-0 font-semibold text-[#1a164d]">
                                {formatMontoImpuesto(c.monto)}
                              </span>
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </>
                ) : null}
              </div>
              {pagado ? (
                <p className="mt-1 text-[13px] font-semibold text-[#2f9e6b]">Pagado</p>
              ) : null}
            </div>
            {fechaVence ? (
              <VelocimetroVencimiento
                fechaIso={fechaVence}
                pagado={pagado}
                onAgregarCalendario={pagado ? undefined : agregarAlCalendario}
              />
            ) : null}
          </div>
          )}

          {embebido
            ? null
            : referencias.map((l) => (
            <div
              key={l.id}
              className={
                lineaVencida
                  ? "rounded-[20px] bg-[#f5f5f9] px-3 py-3 sm:px-4"
                  : "rounded-[20px] bg-white px-3 py-3 shadow-[var(--portal-shadow-card)] sm:px-4"
              }
            >
              {lineaVencida ? (
                <span className="inline-flex rounded-full bg-[#eef0f4] px-2 py-0.5 text-[11px] text-[#8a8aa0]">
                  Vencida
                </span>
              ) : (
                <p className="text-[13px] text-slate-500">Línea de captura</p>
              )}
              <div className="mt-1.5">
                <LineaCapturaSatCopiar
                  referencia={l.referencia ?? ""}
                  compacta
                  vencida={lineaVencida}
                />
              </div>
              {lineaVencida ? (
                <p className="mt-2 text-[12px] text-[#8a8aa0]">
                  Tu línea de captura ya venció.
                </p>
              ) : null}
            </div>
          ))}

          <div className="grid grid-cols-2 gap-2">
            {pdfs.map((pdf) => {
              const esLinea =
                pdf.label === "Línea de captura" ||
                pdf.label.startsWith("Línea de captura");
              const esNueva = "nueva" in pdf && Boolean(pdf.nueva);
              const vencidaPdf =
                esLinea && !esNueva && plazoPaso && (lineaVencida || Boolean(lineaNueva));
              return (
                <TarjetaPdfPeriodo
                  key={pdf.key}
                  documento={pdf.documento}
                  label={pdf.label}
                  vencida={vencidaPdf}
                  hoja={esLinea || pdf.label === "Declaración"}
                  pronto={!listo}
                  detalle={"detalle" in pdf ? pdf.detalle : undefined}
                />
              );
            })}
          </div>

          <div id="comprobante" className="scroll-mt-24">
            <ComprobantePagoCategoria
              clienteId={cliente.id}
              periodo={periodo}
              categoria={activa.id}
              variante={activa.variante}
              ocultarCategoria
              lineaVencida={embebido ? lineaVencida : lineaVencida}
              solicitudEnviada={solicitudEnviada}
              onSolicitarLinea={solicitarLinea}
              ocultarSubida={embebido}
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function subidaDespuesDelPlazo(subidoEn: string | undefined, fechaLimite: string): boolean {
  if (!subidoEn || !fechaLimite) return false;
  const limite = parseFechaLimite(fechaLimite);
  const subida = new Date(subidoEn);
  if (!limite || Number.isNaN(subida.getTime())) return false;
  const fin = new Date(limite);
  fin.setHours(23, 59, 59, 999);
  return subida.getTime() > fin.getTime();
}

function pdfsObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
): { key: string; label: string; documento?: DocumentoHacienda | null; nueva?: boolean }[] {
  if (id === "federales") {
    const lineas = registro.federales.lineasCaptura;
    const cards: { key: string; label: string; documento?: DocumentoHacienda | null }[] =
      lineas.length === 0
        ? [{ key: "linea", label: "Línea de captura", documento: null }]
        : lineas.map((l) => ({
            key: l.id,
            label: "Línea de captura",
            documento: l.documento,
          }));
    cards.push({
      key: "declaracion",
      label: "Declaración",
      documento: registro.federales.declaracion,
    });
    return cards;
  }
  if (id === "imss") {
    const cards: { key: string; label: string; documento?: DocumentoHacienda | null }[] = [
      {
        key: "sipare",
        label: "Línea de captura IMSS",
        documento: registro.imss.sipare,
      },
    ];
    if (registro.imss.ema.length === 0) {
      cards.push({
        key: "sua",
        label: "Cédula de determinación (SUA)",
        documento: null,
      });
    } else {
      registro.imss.ema.forEach((doc, i) => {
        cards.push({
          key: doc.id,
          label:
            registro.imss.ema.length > 1
              ? `Cédula de determinación (SUA) ${i + 1}`
              : "Cédula de determinación (SUA)",
          documento: doc,
        });
      });
    }
    registro.imss.eba.forEach((doc, i) => {
      cards.push({
        key: doc.id,
        label: registro.imss.eba.length > 1 ? `EBA ${i + 1}` : "EBA",
        documento: doc,
      });
    });
    return cards;
  }
  const cards: { key: string; label: string; documento?: DocumentoHacienda | null }[] = [];
  registro.estatales.lineasCaptura.forEach((l) => {
    cards.push({
      key: l.id,
      label: l.etiqueta || "Línea de captura",
      documento: l.documento,
    });
  });
  registro.estatales.nominas.forEach((doc, i) => {
    cards.push({
      key: doc.id,
      label:
        registro.estatales.nominas.length > 1 ? `Nómina ${i + 1}` : "Nómina",
      documento: doc,
    });
  });
  return cards;
}

function TarjetaPdfPeriodo({
  documento,
  label,
  vencida = false,
  hoja = false,
  pronto = false,
  detalle,
}: {
  documento?: DocumentoHacienda | null;
  label: string;
  vencida?: boolean;
  hoja?: boolean;
  pronto?: boolean;
  detalle?: string;
}) {
  const [abierto, setAbierto] = useState(false);
  const disponible = documentoPdfDisponible(documento);
  const cuando = fechaCortaPdf(documento?.subidoEn);
  return (
    <>
      <button
        type="button"
        disabled={!disponible || pronto}
        title={documento?.nombreArchivo || label}
        onClick={() => setAbierto(true)}
        className={`flex min-h-[112px] flex-col rounded-[14px] border border-[#eef0f4] bg-white p-3 text-left disabled:opacity-70 ${pronto ? "opacity-60" : ""}`}
      >
        <span className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#f5f5f9] text-[#1a164d]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <path d="M14 2v6h6" />
            </svg>
          </span>
          <span className="min-w-0 text-[13px] font-bold leading-tight text-[#1a164d]">{label}</span>
          {vencida ? (
            <span className="ml-auto shrink-0 rounded-full bg-[#eef0f4] px-1.5 py-0.5 text-[11px] text-[#8a8aa0]">
              Vencida
            </span>
          ) : null}
        </span>
        {documento?.nombreArchivo ? (
          <span className="mt-2 line-clamp-2 text-[11px] leading-snug text-[#6b6b80]">
            {documento.nombreArchivo}
          </span>
        ) : null}
        {detalle ? (
          <span className="mt-1 text-[11px] text-[#6b6b85]">{detalle}</span>
        ) : null}
        <span className="mt-1 text-[11px] text-[#8a8aa0]">
          {pronto ? "Disponible pronto" : disponible ? (cuando ? `PDF · ${cuando}` : "PDF") : "Pendiente"}
        </span>
      </button>
      {abierto && documento ? (
        <ModalDocumentoPortal
          documento={documento}
          titulo={label}
          subtitulo={documento.nombreArchivo}
          onClose={() => setAbierto(false)}
          hoja={hoja}
          aviso={vencida ? "Esta línea de captura ya venció" : undefined}
        />
      ) : null}
    </>
  );
}

function BotonCopiarImporte({ monto }: { monto: number }) {
  const [copiado, setCopiado] = useState(false);
  const texto = String(Math.round(monto));
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void copiar()}
      title={copiado ? "Importe copiado" : "Copiar importe"}
      aria-label={copiado ? "Importe copiado" : "Copiar importe"}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
        copiado ? "text-[#2f9e6b]" : "text-[#8a8aa0]"
      }`}
    >
      {copiado ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
    </button>
  );
}

function fechaCortaPdf(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const mes = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"][d.getMonth()];
  return `${d.getDate()} ${mes}`;
}

function pasoDeObligacion(
  registro: ReturnType<typeof asegurarBloques> | undefined,
  id: CategoriaId
): { paso: number; nombre: string } {
  const nombres = [
    "",
    "Sin iniciar",
    "En preparación",
    "Revisión de impuestos",
    "Resumen",
    "Declarando",
    "Confirmando pago",
    "Completado",
  ];
  let paso = 1;
  if (registro) {
    if (pagoValidadoCategoria(registro, id)) paso = 7;
    else if (tieneComprobantePagoCategoria(registro, id)) paso = 6;
    else if (categoriaTieneAlgunDocumento(registro, id)) paso = 5;
    else if (clienteConfirmoPreview(registro)) paso = 4;
    else if (previewPublicado(registro) && getSubtotalCategoria(registro, id) > 0) paso = 3;
    else if (contabilidadIniciada(registro)) paso = 2;
  }
  return { paso, nombre: nombres[paso] ?? "" };
}

function montoDeObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
): number {
  if (id === "federales") {
    const linea = registro.federales.lineasCaptura[0]?.monto ?? 0;
    if (linea > 0) return linea;
  }
  return getSubtotalCategoria(registro, id) || 0;
}

function referenciaDeObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
): string {
  const nueva = lineaExtemporaneaVigente(registro, id);
  if (nueva?.referencia) return nueva.referencia;
  if (id === "federales") {
    return registro.federales.lineasCaptura.find((l) => l.referencia)?.referencia ?? "";
  }
  if (id === "estatales") {
    return registro.estatales.lineasCaptura.find((l) => l.referencia)?.referencia ?? "";
  }
  return "";
}

function conceptosDeObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId
): { etiqueta: string; monto: number }[] {
  const nueva = lineaExtemporaneaVigente(registro, id);
  const base = nueva?.conceptos?.length
    ? nueva.conceptos
    : id === "federales"
      ? registro.federales.lineasCaptura.flatMap((l) => l.conceptos ?? [])
      : [];
  return base.filter((c) => c.monto > 0).map((c) => ({ etiqueta: c.etiqueta, monto: c.monto }));
}

function tarjetasDeObligacion(
  registro: ReturnType<typeof asegurarBloques>,
  id: CategoriaId,
  estado: string
): { key: string; label: string; documento?: DocumentoHacienda | null; detalle?: string }[] {
  if (id === "federales") {
    return [
      {
        key: "linea",
        label: "Línea de captura",
        documento: registro.federales.lineasCaptura[0]?.documento ?? null,
      },
      {
        key: "declaracion",
        label: "Declaración",
        documento: registro.federales.declaracion ?? null,
      },
    ];
  }
  if (id === "imss") {
    return [
      {
        key: "sipare",
        label: "Línea de captura IMSS",
        documento: registro.imss.sipare ?? null,
      },
      {
        key: "sua",
        label: "Cédula SUA",
        documento: registro.imss.ema[0] ?? null,
      },
    ];
  }
  return [
    {
      key: "linea",
      label: "Línea de captura ISN",
      documento: registro.estatales.lineasCaptura[0]?.documento ?? null,
    },
    {
      key: "declaracion",
      label: "Declaración",
      documento: null,
      detalle: estado || undefined,
    },
  ];
}

function IconoPasos() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <rect x="3" y="14" width="4" height="6" rx="1" />
      <rect x="10" y="9" width="4" height="11" rx="1" />
      <rect x="17" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

function IconoDocumento() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M8 13h8M8 17h5" />
    </svg>
  );
}

function IconoLista() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M8 6h13M8 12h13M8 18h13" />
      <path d="M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}
