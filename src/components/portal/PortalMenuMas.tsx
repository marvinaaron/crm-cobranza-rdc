"use client";

import {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  type Cliente,
  type Periodo,
  getPeriodoHoy,
  getSaldoMes,
  listarMesesCobrables,
  periodoLabel,
} from "@/lib/clientes";
import {
  asegurarBloques,
  getFechaLimiteCategoria,
  getSubtotalCategoria,
  lineaExtemporaneaVigente,
  pagoValidadoCategoria,
  tieneComprobantePagoCategoria,
  type CategoriaId,
} from "@/lib/cumplimiento-categorias";
import {
  categoriasHabilitadasCliente,
  categoriaVisibleParaCliente,
} from "@/lib/config-cumplimiento-cliente";
import { limiteVencido } from "@/lib/cumplimiento-fechas";
import { periodoCorrido } from "@/lib/portal/href-declaraciones";
import { ACCEPT_COMPROBANTE, prepararArchivoComprobante } from "@/lib/archivos";
import { isoHoy } from "@/lib/pendientes";
import { useClientes } from "@/context/ClientesContext";
import PortalCelebracionPago from "@/components/portal/PortalCelebracionPago";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import { CLASE_PULSO, BrilloBoton, EstilosPulso } from "@/components/portal/BotonPulso";
import {
  CalendarClock,
  FileText,
  PenLine,
  ShieldCheck,
  User,
} from "lucide-react";
import { ImporteGrande } from "@/components/admin/SheetRegistrarPago";
import { parseMontoInput } from "@/lib/monto-input";

export type MenuMasApi = {
  honorarios: () => void;
  impuestos: () => void;
  solicitudes: () => void;
};

type Hoja =
  | null
  | "corriente"
  | "meses"
  | "impuestos"
  | "solicitudes"
  | "listo";

type MesPendiente = { periodo: Periodo; etiqueta: string };

type ImpuestoPendiente = {
  id: CategoriaId;
  periodo: Periodo;
  etiqueta: string;
  mes: string;
};

const ETIQUETA: Record<CategoriaId, string> = {
  federales: "SAT",
  imss: "IMSS",
  estatales: "ISN",
};

function mesesPorPagar(cliente: Cliente): MesPendiente[] {
  return listarMesesCobrables(cliente, getPeriodoHoy())
    .filter((m) => getSaldoMes(cliente, m.periodo) > 0)
    .map((m) => ({ periodo: m.periodo, etiqueta: periodoLabel(m.periodo) }));
}

function impuestosPorPagar(
  cliente: Cliente,
  leer: (clienteId: number, periodo: Periodo) => ReturnType<
    typeof asegurarBloques
  > | null | undefined
): ImpuestoPendiente[] {
  const hoy = getPeriodoHoy();
  const lista: ImpuestoPendiente[] = [];
  for (const id of categoriasHabilitadasCliente(cliente)) {
    for (let i = 0; i < 18; i++) {
      const periodo = periodoCorrido(hoy, -i);
      const crudo = leer(cliente.id, periodo);
      if (!crudo) continue;
      const reg = asegurarBloques(crudo);
      if (!categoriaVisibleParaCliente(cliente, reg, id)) continue;
      if (pagoValidadoCategoria(reg, id) || tieneComprobantePagoCategoria(reg, id)) {
        continue;
      }
      if (getSubtotalCategoria(reg, id) <= 0) continue;
      lista.push({
        id,
        periodo,
        etiqueta: ETIQUETA[id],
        mes: periodoLabel(periodo),
      });
      break;
    }
  }
  return lista;
}

type LineaVencida = {
  id: CategoriaId;
  periodo: Periodo;
  etiqueta: string;
  mes: string;
  clave: string;
  titulo: string;
};

function lineasVencidas(
  cliente: Cliente,
  leer: (clienteId: number, periodo: Periodo) => ReturnType<
    typeof asegurarBloques
  > | null | undefined
): LineaVencida[] {
  const hoy = getPeriodoHoy();
  const lista: LineaVencida[] = [];
  for (const id of categoriasHabilitadasCliente(cliente)) {
    for (let i = 0; i < 18; i++) {
      const periodo = periodoCorrido(hoy, -i);
      const crudo = leer(cliente.id, periodo);
      if (!crudo) continue;
      const reg = asegurarBloques(crudo);
      if (!categoriaVisibleParaCliente(cliente, reg, id)) continue;
      if (pagoValidadoCategoria(reg, id) || tieneComprobantePagoCategoria(reg, id)) {
        continue;
      }
      const fecha = getFechaLimiteCategoria(reg, id);
      if (!fecha || !limiteVencido(fecha)) continue;
      if (lineaExtemporaneaVigente(reg, id)?.referencia) continue;
      const etiqueta = ETIQUETA[id];
      lista.push({
        id,
        periodo,
        etiqueta,
        mes: periodoLabel(periodo),
        clave: `linea-extemporanea|${id}|${periodo.anio}-${periodo.mes}`,
        titulo: `Quiere pagar ${periodoLabel(periodo)} · ${etiqueta}`,
      });
      break;
    }
  }
  return lista;
}

const PortalMenuMas = forwardRef<MenuMasApi, { cliente: Cliente | null }>(
  function PortalMenuMas({ cliente }, ref) {
    const {
      subirComprobante,
      subirComprobantePagoCategoria,
      getCumplimientoPeriodo,
      crearEncargo,
      crearPendiente,
      encargos,
      pendientes,
    } = useClientes();
    const inputHonorarios = useRef<HTMLInputElement>(null);
    const inputImpuestos = useRef<HTMLInputElement>(null);
    const [hoja, setHoja] = useState<Hoja>(null);
    const [meses, setMeses] = useState<MesPendiente[]>([]);
    const [marcados, setMarcados] = useState<string[]>([]);
    const [impuestos, setImpuestos] = useState<ImpuestoPendiente[]>([]);
    const [elegidoImpuesto, setElegidoImpuesto] = useState<ImpuestoPendiente | null>(
      null
    );
    const [error, setError] = useState<string | null>(null);
    const [ocupado, setOcupado] = useState(false);
    const [montoFactura, setMontoFactura] = useState("");
    const [clienteFactura, setClienteFactura] = useState("");
    const [descripcionFactura, setDescripcionFactura] = useState("");
    const [facturaIntentada, setFacturaIntentada] = useState(false);
    const [notaOtro, setNotaOtro] = useState("");
    const [aviso, setAviso] = useState<string | null>(null);
    const [opinionOk, setOpinionOk] = useState(false);
    const periodosHonorarios = useRef<Periodo[]>([]);
    const impuestoElegido = useRef<ImpuestoPendiente | null>(null);

    const abrirArchivoHonorarios = (periodos: Periodo[]) => {
      periodosHonorarios.current = periodos;
      inputHonorarios.current?.click();
    };

    const abrirArchivoImpuesto = (opcion: ImpuestoPendiente) => {
      impuestoElegido.current = opcion;
      setElegidoImpuesto(opcion);
      inputImpuestos.current?.click();
    };

    useImperativeHandle(ref, () => ({
      honorarios: () => {
        if (!cliente) return;
        setError(null);
        const lista = mesesPorPagar(cliente);
        if (lista.length === 0) {
          setHoja("corriente");
          return;
        }
        if (lista.length === 1) {
          setHoja(null);
          abrirArchivoHonorarios([lista[0].periodo]);
          return;
        }
        setMeses(lista);
        setMarcados(lista.map((m) => `${m.periodo.anio}-${m.periodo.mes}`));
        setHoja("meses");
      },
      impuestos: () => {
        if (!cliente) return;
        setError(null);
        const lista = impuestosPorPagar(cliente, getCumplimientoPeriodo);
        if (lista.length === 0) {
          setHoja("corriente");
          return;
        }
        if (lista.length === 1) {
          setHoja(null);
          abrirArchivoImpuesto(lista[0]);
          return;
        }
        setImpuestos(lista);
        setHoja("impuestos");
      },
      solicitudes: () => {
        if (!cliente) return;
        setAviso(null);
        setMontoFactura("");
        setClienteFactura("");
        setDescripcionFactura("");
        setFacturaIntentada(false);
        setNotaOtro("");
        setHoja("solicitudes");
      },
    }));

    const enviarHonorarios = async (file: File | undefined) => {
      if (!file || !cliente || ocupado) return;
      setOcupado(true);
      setError(null);
      try {
        const preparado = await prepararArchivoComprobante(file);
        if (!preparado.ok) {
          setError(preparado.error);
          setHoja("meses");
          return;
        }
        subirComprobante(cliente.id, periodosHonorarios.current, {
          nombreArchivo: preparado.nombreArchivo,
          tipoMime: preparado.tipoMime,
          dataUrl: preparado.dataUrl,
        });
        setHoja("listo");
      } catch {
        setError("No se pudo cargar el archivo. Inténtalo de nuevo.");
      } finally {
        setOcupado(false);
      }
    };

    const enviarImpuesto = async (file: File | undefined) => {
      const destino = impuestoElegido.current;
      if (!file || !cliente || !destino || ocupado) return;
      setOcupado(true);
      setError(null);
      try {
        const preparado = await prepararArchivoComprobante(file);
        if (!preparado.ok) {
          setError(preparado.error);
          setHoja("impuestos");
          return;
        }
        subirComprobantePagoCategoria(
          cliente.id,
          destino.periodo,
          destino.id,
          {
            nombreArchivo: preparado.nombreArchivo,
            tipoMime: preparado.tipoMime,
            dataUrl: preparado.dataUrl,
          }
        );
        setHoja("listo");
      } catch {
        setError("No se pudo cargar el archivo. Inténtalo de nuevo.");
      } finally {
        setOcupado(false);
      }
    };

    const continuarMeses = () => {
      const elegidos = meses.filter((m) =>
        marcados.includes(`${m.periodo.anio}-${m.periodo.mes}`)
      );
      if (elegidos.length === 0) return;
      setHoja(null);
      abrirArchivoHonorarios(elegidos.map((m) => m.periodo));
    };

    const facturaLista =
      parseMontoInput(montoFactura) > 0 &&
      clienteFactura.trim().length > 0 &&
      descripcionFactura.trim().length > 0;
    const faltaImporte = facturaIntentada && parseMontoInput(montoFactura) <= 0;
    const faltaCliente = facturaIntentada && !clienteFactura.trim();
    const faltaDescripcion = facturaIntentada && !descripcionFactura.trim();

    const pedirFactura = () => {
      if (!cliente) return;
      if (!facturaLista) {
        setFacturaIntentada(true);
        return;
      }
      const monto = montoFactura.trim();
      const quien = clienteFactura.trim();
      const detalle = descripcionFactura.trim();
      crearEncargo({
        clienteId: cliente.id,
        titulo: `Factura · ${quien} · $${monto}`,
        tipo: "factura",
        nota: `Importe: $${monto}\nCliente: ${quien}\nDescripción: ${detalle}`,
        creadoPor: "cliente",
      });
      setAviso("Listo. Tu contador ya tiene la solicitud de factura.");
      setMontoFactura("");
      setClienteFactura("");
      setDescripcionFactura("");
      setFacturaIntentada(false);
    };

    const pedirLinea = (linea: LineaVencida) => {
      if (!cliente) return;
      const ya = encargos.some(
        (e) => e.clienteId === cliente.id && (e.nota ?? "").includes(linea.clave)
      );
      if (ya) {
        setAviso("Esa línea ya está solicitada.");
        return;
      }
      const encargo = crearEncargo({
        clienteId: cliente.id,
        titulo: linea.titulo,
        tipo: "documento",
        nota: [
          linea.clave,
          `RFC: ${cliente.rfc}`,
          `Obligación: ${linea.etiqueta}`,
          `Periodo: ${linea.mes}`,
          "Estado: Solicitada",
        ].join("\n"),
        creadoPor: "cliente",
      });
      const hoy = isoHoy();
      crearPendiente({
        titulo: linea.titulo,
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: encargo.id,
      });
      void fetch("/api/portal/linea-extemporanea", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rfc: cliente.rfc,
          obligacion: linea.etiqueta,
          periodo: linea.mes,
        }),
      });
      setAviso("Solicitud enviada. Tu contador te avisará.");
    };

    const pedirOpinion = () => {
      if (!cliente || !opinionOk) return;
      const ya = encargos.some(
        (e) =>
          e.clienteId === cliente.id &&
          (e.nota ?? "").includes("opinion-publica-solicitud")
      );
      if (ya) {
        setAviso("Tu opinión ya está en trámite.");
        return;
      }
      const encargo = crearEncargo({
        clienteId: cliente.id,
        titulo: "Opinión de cumplimiento pública",
        tipo: "documento",
        nota: `opinion-publica-solicitud\nEstado: Solicitada\n${new Date().toISOString()}`,
        creadoPor: "cliente",
      });
      const hoy = isoHoy();
      crearPendiente({
        titulo: "Opinión de cumplimiento pública",
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: encargo.id,
      });
      void fetch("/api/portal/opinion-publica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfc: cliente.rfc, cliente: cliente.razonSocial }),
      });
      setAviso("Opinión solicitada. Te avisamos cuando esté lista.");
    };

    const pedirOtro = () => {
      if (!cliente) return;
      const detalle = notaOtro.trim();
      if (!detalle) return;
      const encargo = crearEncargo({
        clienteId: cliente.id,
        titulo: "Otro",
        tipo: "documento",
        nota: detalle,
        creadoPor: "cliente",
      });
      const hoy = isoHoy();
      crearPendiente({
        titulo: "Otro",
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: encargo.id,
      });
      setNotaOtro("");
      setAviso("Listo. Tu contador ya tiene tu nota.");
    };

    const lineas = cliente ? lineasVencidas(cliente, getCumplimientoPeriodo) : [];
    const opinionEnTramite = cliente
      ? pendientes.some(
          (p) =>
            p.clienteId === cliente.id &&
            p.titulo === "Opinión de cumplimiento pública" &&
            p.estado !== "hecho"
        )
      : false;

    const cerrar = () => {
      setHoja(null);
      setError(null);
      setAviso(null);
    };

    const marco = (titulo: string, cuerpo: ReactNode) => (
      <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/40 sm:items-center">
        <button type="button" className="absolute inset-0" aria-label="Cerrar" onClick={cerrar} />
        <div className="relative w-full max-w-md rounded-t-[20px] bg-white p-5 shadow-xl sm:rounded-[20px]">
          <p className="text-[17px] font-bold text-[#1a164d]">{titulo}</p>
          <div className="mt-3">{cuerpo}</div>
        </div>
      </div>
    );

    const capa =
      hoja == null || typeof document === "undefined"
        ? null
        : createPortal(
            <>
              {hoja === "corriente"
                ? marco(
                    "Estás al corriente 🎉",
                    <button
                      type="button"
                      onClick={cerrar}
                      className="mt-2 h-11 w-full rounded-[14px] bg-[#1a164d] text-[15px] font-semibold text-white"
                    >
                      Entendido
                    </button>
                  )
                : null}
              {hoja === "meses"
                ? marco(
                    "¿Qué meses cubre este pago?",
                    <>
                      <ul className="space-y-2">
                        {meses.map((m) => {
                          const clave = `${m.periodo.anio}-${m.periodo.mes}`;
                          const on = marcados.includes(clave);
                          return (
                            <li key={clave}>
                              <button
                                type="button"
                                onClick={() =>
                                  setMarcados((prev) =>
                                    on ? prev.filter((c) => c !== clave) : [...prev, clave]
                                  )
                                }
                                className="flex h-12 w-full items-center justify-between rounded-[14px] border border-[#eef0f4] px-3 text-[15px] font-semibold text-[#1a164d]"
                              >
                                {m.etiqueta}
                                <span
                                  className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                                    on
                                      ? "border-[#1a164d] bg-[#1a164d] text-white"
                                      : "border-slate-300"
                                  }`}
                                >
                                  {on ? "✓" : ""}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                      {error ? <p className="mt-2 text-[12px] text-red-600">{error}</p> : null}
                      <button
                        type="button"
                        disabled={marcados.length === 0 || ocupado}
                        onClick={continuarMeses}
                        className={`${CLASE_PULSO} relative mt-3 flex h-12 w-full items-center justify-center overflow-hidden rounded-[14px] bg-[#1a164d] text-[15px] font-semibold text-white disabled:opacity-45`}
                      >
                        Continuar
                        <BrilloBoton />
                      </button>
                    </>
                  )
                : null}
              {hoja === "impuestos"
                ? marco(
                    "¿Qué pagaste?",
                    <>
                      <div className="flex flex-wrap gap-2">
                        {impuestos.map((op) => (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => abrirArchivoImpuesto(op)}
                            className="rounded-full bg-[#eef0f4] px-3 py-2 text-[13px] font-semibold text-[#1a164d]"
                          >
                            {op.etiqueta} · {op.mes}
                          </button>
                        ))}
                      </div>
                      {error ? <p className="mt-2 text-[12px] text-red-600">{error}</p> : null}
                    </>
                  )
                : null}
              {hoja === "solicitudes" ? (
                <div
                  className="fixed inset-0 z-[80] flex items-end"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="solicitudes-titulo"
                >
                  <button
                    type="button"
                    className="absolute inset-0 bg-slate-900/50 backdrop-blur-md"
                    aria-label="Cerrar"
                    onClick={cerrar}
                  />
                  <div
                    className="rdc-sheet-anim rdc-sheet-up relative flex w-full flex-col overflow-hidden bg-[#f5f5f9]"
                    style={{ height: "calc(100dvh - 40px)" }}
                  >
                    <div className="rdc-sheet-handle mt-2.5 shrink-0" aria-hidden />
                    <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-2 pt-3">
                      <h2
                        id="solicitudes-titulo"
                        className="pt-1 text-[22px] font-bold leading-tight text-[#1a164d]"
                      >
                        Solicitudes
                      </h2>
                      <button
                        type="button"
                        onClick={cerrar}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[18px] text-[#6b6b85]"
                        aria-label="Cerrar"
                      >
                        ×
                      </button>
                    </div>
                    <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-8">
                      <section>
                        <PortalSectionTitle icon={<FileText size={16} strokeWidth={2} />}>
                          Factura
                        </PortalSectionTitle>
                        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
                          <p className="text-center text-[13px] font-medium text-[#8a8aa0]">Importe</p>
                          <div className={faltaImporte ? "rounded-[12px] ring-1 ring-[#e7a3a3]" : ""}>
                            <ImporteGrande
                              value={montoFactura}
                              onChange={setMontoFactura}
                              colorLleno="text-[#1a164d]"
                            />
                          </div>
                          {faltaImporte ? (
                            <p className="text-center text-[12px] text-[#c0392b]">Campo obligatorio</p>
                          ) : null}
                          <label
                            className={`mt-3 flex h-12 items-center gap-2 rounded-[12px] border px-3 ${
                              faltaCliente ? "border-[#e7a3a3]" : "border-[#eef0f4]"
                            }`}
                          >
                            <User className="shrink-0 text-[#8a8aa0]" size={18} strokeWidth={2} aria-hidden />
                            <input
                              value={clienteFactura}
                              onChange={(e) => setClienteFactura(e.target.value.slice(0, 20))}
                              maxLength={20}
                              placeholder="Cliente"
                              aria-label="Cliente"
                              className="min-w-0 flex-1 bg-transparent text-[15px] font-medium text-[#1a164d] outline-none placeholder:text-[#b0b0c0]"
                            />
                          </label>
                          {faltaCliente ? (
                            <p className="mt-1 text-[12px] text-[#c0392b]">Campo obligatorio</p>
                          ) : null}
                          <label
                            className={`mt-3 flex items-start gap-2 rounded-[12px] border px-3 py-2.5 ${
                              faltaDescripcion ? "border-[#e7a3a3]" : "border-[#eef0f4]"
                            }`}
                          >
                            <PenLine className="mt-0.5 shrink-0 text-[#8a8aa0]" size={18} strokeWidth={2} aria-hidden />
                            <textarea
                              value={descripcionFactura}
                              onChange={(e) => setDescripcionFactura(e.target.value.slice(0, 80))}
                              maxLength={80}
                              rows={2}
                              placeholder="Descripción"
                              aria-label="Descripción"
                              className="min-h-[40px] min-w-0 flex-1 resize-none bg-transparent text-[15px] leading-5 text-[#1a164d] outline-none placeholder:text-[#b0b0c0]"
                            />
                          </label>
                          {faltaDescripcion ? (
                            <p className="mt-1 text-[12px] text-[#c0392b]">Campo obligatorio</p>
                          ) : null}
                          <button
                            type="button"
                            onClick={pedirFactura}
                            className={`mt-3 h-[52px] w-full rounded-[14px] text-[16px] font-semibold ${
                              facturaLista
                                ? "bg-[#1a164d] text-white"
                                : "bg-[#e8e8f0] text-[#8a8aa0]"
                            }`}
                          >
                            Solicitar factura
                          </button>
                        </div>
                      </section>
                      {lineas.length > 0 ? (
                        <section>
                          <PortalSectionTitle icon={<CalendarClock size={16} strokeWidth={2} />}>
                            Línea extemporánea
                          </PortalSectionTitle>
                          <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
                            <div className="flex flex-wrap gap-2">
                              {lineas.map((linea) => (
                                <button
                                  key={linea.clave}
                                  type="button"
                                  onClick={() => pedirLinea(linea)}
                                  className="rounded-full bg-[#FFF4E8] px-3 py-2 text-[13px] font-semibold text-[#F28C28]"
                                >
                                  {linea.etiqueta} · {linea.mes}
                                </button>
                              ))}
                            </div>
                          </div>
                        </section>
                      ) : null}
                      <section>
                        <PortalSectionTitle icon={<ShieldCheck size={16} strokeWidth={2} />}>
                          Opinión de cumplimiento
                        </PortalSectionTitle>
                        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
                          <label className="flex items-start gap-2 text-[13px] leading-snug text-[#6b6b85]">
                            <input
                              type="checkbox"
                              checked={opinionOk}
                              onChange={(e) => setOpinionOk(e.target.checked)}
                              className="mt-0.5"
                            />
                            Autorizo a RDC Contadores a solicitar ante el SAT que mi opinión
                            de cumplimiento sea pública.
                          </label>
                          <button
                            type="button"
                            onClick={pedirOpinion}
                            disabled={!opinionOk || opinionEnTramite}
                            className="mt-3 h-11 w-full rounded-[14px] bg-[#1a164d] text-[14px] font-semibold text-white disabled:opacity-45"
                          >
                            {opinionEnTramite
                              ? "Opinión · En trámite"
                              : "Solicitar opinión pública"}
                          </button>
                        </div>
                      </section>
                      <section>
                        <PortalSectionTitle icon={<PenLine size={16} strokeWidth={2} />}>
                          Otro
                        </PortalSectionTitle>
                        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
                          <label className="flex items-start gap-2 rounded-[12px] border border-[#eef0f4] px-3 py-3">
                            <PenLine className="mt-0.5 shrink-0 text-[#8a8aa0]" size={18} strokeWidth={2} aria-hidden />
                            <textarea
                              value={notaOtro}
                              onChange={(e) => setNotaOtro(e.target.value)}
                              placeholder="Nota"
                              aria-label="Nota"
                              rows={3}
                              className="min-h-[72px] min-w-0 flex-1 resize-none bg-transparent text-[15px] text-[#1a164d] outline-none placeholder:text-[#8a8aa0]"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={pedirOtro}
                            disabled={!notaOtro.trim()}
                            className="mt-3 h-11 w-full rounded-[14px] bg-[#1a164d] text-[14px] font-semibold text-white disabled:opacity-45"
                          >
                            Enviar
                          </button>
                        </div>
                      </section>
                      {aviso ? <p className="text-[13px] font-semibold text-[#2f9e6b]">{aviso}</p> : null}
                    </div>
                  </div>
                </div>
              ) : null}
              {hoja === "listo"
                ? marco(
                    "",
                    <button type="button" onClick={cerrar} className="w-full">
                      <PortalCelebracionPago titulo="¡Listo! Tu comprobante está en revisión 🎉" />
                    </button>
                  )
                : null}
              <EstilosPulso />
            </>,
            document.body
          );

    return (
      <>
        <input
          ref={inputHonorarios}
          type="file"
          accept={ACCEPT_COMPROBANTE}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void enviarHonorarios(file);
          }}
        />
        <input
          ref={inputImpuestos}
          type="file"
          accept={ACCEPT_COMPROBANTE}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void enviarImpuesto(file);
          }}
        />
        {capa}
      </>
    );
  }
);

export default PortalMenuMas;
