"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { type Cliente, type Periodo, periodoLabel } from "@/lib/clientes";
import { useClientes } from "@/context/ClientesContext";
import {
  asegurarBloques,
  previewPublicado,
  clienteConfirmoPreview,
  contabilidadIniciada,
  cierreContableCapturado,
  esSinPagoImpuestos,
  algunDocumentoFiscalSubido,
  algunComprobantePagoCargado,
  todosPagosValidados,
  FLUJO_CUMPLIMIENTO_LABELS,
} from "@/lib/cumplimiento";
import { categoriasConPagoEnPreview } from "@/lib/config-cumplimiento-cliente";

type EstadoPaso = "pendiente" | "actual" | "completo" | "omitido";

type Paso = {
  id: string;
  label: string;
  estado: EstadoPaso;
};

type Props = {
  cliente: Cliente;
  periodo: Periodo;
  variante?: "ancho" | "compacto" | "inicio";
  /**
   * Admin: paso que se está editando (1–7). Solo UI; no muta el registro.
   * Si se pasa `onSeleccionarPaso`, los círculos son clickeables.
   */
  pasoSeleccionado?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  onSeleccionarPaso?: (paso: 1 | 2 | 3 | 4 | 5 | 6 | 7) => void;
  /**
   * Admin: verde = completo, gris = pendiente/faltante.
   * (El portal sigue con el estilo azul del paso actual.)
   */
  esquemaVerdeGris?: boolean;
  /** Portal: puntos un poco más grandes que el rail del admin. */
  puntosGrandes?: boolean;
  /** Portal: al tocar un punto se explica qué es ese paso. */
  explicarAlTocar?: boolean;
  /** Color de la obligación para los pasos hechos y el actual. */
  acento?: string;
  /** Portal: muestra este paso (1–7) de la obligación elegida. */
  pasoForzado?: number;
};

/** Etiquetas de los pills, tomadas de la fuente única (portal = admin = cobranza). */
const PILL_LABEL: Record<string, string> = {
  "por-trabajar": FLUJO_CUMPLIMIENTO_LABELS.por_trabajar,
  iniciando: FLUJO_CUMPLIMIENTO_LABELS.iniciando_contabilidad,
  preliminar: FLUJO_CUMPLIMIENTO_LABELS.preliminar,
  aceptacion: FLUJO_CUMPLIMIENTO_LABELS.aceptacion,
  declaraciones: FLUJO_CUMPLIMIENTO_LABELS.declaraciones,
  pago: FLUJO_CUMPLIMIENTO_LABELS.pago,
  completado: FLUJO_CUMPLIMIENTO_LABELS.completado,
};

/** Texto de la línea de estado según el paso activo del cliente. */
const STATUS_TEXT: Record<string, string> = {
  "por-trabajar": "Tu contador está recibiendo los documentos del periodo",
  iniciando: "Tu contador está iniciando el cierre de este periodo",
  preliminar: "Resumen de tu mes listo · ingresos, gastos e impuestos",
  aceptacion: "Resumen visto · preparamos tu declaración",
  declaraciones: "Tus declaraciones están listas · sube tu comprobante de pago",
  pago: "Recibimos tu comprobante · tu contador lo está validando",
  completado: "Periodo completado y archivado",
};

/** Qué es cada punto del rail (portal: al tocar). */
const EXPLICACION_PASO: Record<string, string> = {
  "por-trabajar": "Sin iniciar. Tu contador aún recibe los documentos de este periodo.",
  iniciando: "En preparación. Tu despacho ya empezó el cierre contable del mes.",
  preliminar: "Revisión de impuestos. Aquí ves ingresos, gastos y cuánto pagar.",
  aceptacion: "Resumen. Ya viste las cifras y preparamos tu declaración.",
  declaraciones: "Declarando. Ya tienes declaración y línea de captura para pagar.",
  pago: "Confirmando pago. Subiste el comprobante y tu contador lo valida.",
  completado: "Completado. El mes quedó presentado, pagado y archivado.",
};

const CheckIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export default function FlujoCumplimientoTimeline({
  cliente,
  periodo,
  variante = "ancho",
  pasoSeleccionado,
  onSeleccionarPaso,
  esquemaVerdeGris = false,
  puntosGrandes = false,
  explicarAlTocar = false,
  acento,
  pasoForzado,
}: Props) {
  const { getCumplimientoPeriodo } = useClientes();
  const registro = getCumplimientoPeriodo(cliente.id, periodo);

  const pasos = useMemo<Paso[]>(() => {
    const reg = registro ? asegurarBloques(registro) : undefined;

    const iniciado = contabilidadIniciada(reg);
    const cierreOk = cierreContableCapturado(reg);
    const sinPago = esSinPagoImpuestos(reg);
    const previoOk = previewPublicado(reg);
    const validadoPreview = clienteConfirmoPreview(reg);
    const catsPago = reg ? categoriasConPagoEnPreview(cliente, reg) : [];
    const catsFiltro = catsPago.length > 0 ? catsPago : undefined;
    const algunDocSubido = algunDocumentoFiscalSubido(reg, catsFiltro);
    const algunComprob = algunComprobantePagoCargado(reg, catsFiltro);
    const todoValidado =
      (previoOk && catsPago.length === 0) ||
      todosPagosValidados(reg, catsFiltro);

    const items: Omit<Paso, "estado">[] = [
      { id: "por-trabajar", label: FLUJO_CUMPLIMIENTO_LABELS.por_trabajar },
      { id: "iniciando", label: FLUJO_CUMPLIMIENTO_LABELS.iniciando_contabilidad },
      { id: "preliminar", label: FLUJO_CUMPLIMIENTO_LABELS.preliminar },
      { id: "aceptacion", label: FLUJO_CUMPLIMIENTO_LABELS.aceptacion },
      { id: "declaraciones", label: FLUJO_CUMPLIMIENTO_LABELS.declaraciones },
      { id: "pago", label: FLUJO_CUMPLIMIENTO_LABELS.pago },
      { id: "completado", label: FLUJO_CUMPLIMIENTO_LABELS.completado },
    ];

    // Modo "Sin pago de impuestos": se omiten Preliminar, Aceptación y Pago.
    // El flujo se reduce a: Por trabajar → Iniciando → Declaraciones → Completado.
    if (sinPago) {
      const completos = [
        iniciado || cierreOk || algunDocSubido,
        cierreOk || algunDocSubido,
        false,                        // Preliminar (omitido)
        false,                        // Aceptación (omitido)
        algunDocSubido,               // Declaraciones
        false,                        // Pago (omitido)
        algunDocSubido,               // Completado
      ];
      return items.map((paso, i) => {
        if (i === 2 || i === 3 || i === 5) {
          return { ...paso, estado: "omitido" as EstadoPaso };
        }
        const ok = completos[i];
        // Para el paso "actual" usamos el primer hito relevante no completo.
        const previoRelevanteOk = (() => {
          if (i === 0) return true;
          if (i === 4) return completos[1]; // Declaraciones depende de Iniciando
          if (i === 6) return completos[4]; // Completado depende de Declaraciones
          return completos[i - 1];
        })();
        const estado: EstadoPaso = ok
          ? "completo"
          : previoRelevanteOk
            ? "actual"
            : "pendiente";
        return { ...paso, estado };
      });
    }

    // Cada índice es "este hito ya se alcanzó". Si el admin marca el pago
    // (o no hay nada que pagar), Completado se cumple aunque no haya PDF de
    // comprobante: los pasos anteriores también quedan en verde.
    const completos = [
      iniciado || cierreOk || previoOk,
      cierreOk || previoOk,
      previoOk,
      validadoPreview || algunDocSubido,
      algunDocSubido,
      algunComprob || todoValidado,
      todoValidado,
    ];
    for (let i = completos.length - 2; i >= 0; i--) {
      if (completos[i + 1]) completos[i] = true;
    }

    return items.map((paso, i) => {
      const ok = completos[i];
      const pasoPrevioOk = i === 0 ? true : completos[i - 1];
      const estado: EstadoPaso = ok
        ? "completo"
        : pasoPrevioOk
          ? "actual"
          : "pendiente";
      return { ...paso, estado };
    });
  }, [cliente, registro]);

  const pasosRelevantes = pasos.filter((p) => p.estado !== "omitido");
  const totalCompletados = pasosRelevantes.filter(
    (p) => p.estado === "completo"
  ).length;
  const porcentaje =
    pasosRelevantes.length === 0
      ? 0
      : Math.round((totalCompletados / pasosRelevantes.length) * 100);
  const sinPagoActivo = pasos.some((p) => p.estado === "omitido");

  // Variante compacta para el inicio del portal: barra de progreso, pills
  // de los pasos con scroll horizontal y una línea de estado pulsante.
  // Reutiliza exactamente la misma derivación de `pasos` de arriba.
  if (variante === "inicio") {
    const total = pasosRelevantes.length;
    const completado = total > 0 && totalCompletados === total;
    const pasoActual = pasos.find((p) => p.estado === "actual");
    const pasoNum = completado
      ? total
      : Math.min(totalCompletados + 1, Math.max(total, 1));
    const fillPct = total === 0 ? 0 : Math.round((pasoNum / total) * 100);
    const pasoEstado = completado ? pasos[pasos.length - 1] : pasoActual;
    const statusText = pasoEstado ? STATUS_TEXT[pasoEstado.id] ?? "" : "";

    return (
      <section className="rdc-card bg-white dark:bg-slate-900 rounded-[18px] border border-slate-100 dark:border-white/10 shadow-sm px-4 py-4 sm:px-5">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold text-blue-900 leading-tight truncate">
              Tu cierre de {periodoLabel(periodo)}
            </p>
            <p className="text-[11px] font-semibold text-indigo-600 mt-0.5">
              {completado ? "Completado" : `Paso ${pasoNum} de ${total}`}
            </p>
          </div>
          <Link
            href="/portal/cumplimiento"
            className="shrink-0 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Ver más →
          </Link>
        </header>

        <div className="my-2 h-1 rounded bg-indigo-500/[0.12] overflow-hidden">
          <div
            className="h-full rounded bg-gradient-to-r from-indigo-600 to-violet-600 transition-[width] duration-700 ease-out"
            style={{ width: `${fillPct}%` }}
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 hidden sm:flex [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {pasos.map((paso) => {
            const completo = paso.estado === "completo";
            const actual = paso.estado === "actual";
            const label = PILL_LABEL[paso.id] ?? paso.label;
            const clase = actual
              ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold shadow-[0_2px_8px_rgba(99,102,241,0.3)]"
              : completo
                ? "bg-indigo-500/10 border border-indigo-500/25 text-indigo-600"
                : "bg-black/[0.04] dark:bg-white/5 text-[rgba(30,27,75,0.3)] dark:text-white/25";
            return (
              <Link
                key={paso.id}
                href="/portal/cumplimiento"
                className={`shrink-0 px-2.5 py-[5px] rounded-[20px] text-[10px] whitespace-nowrap transition-colors ${clase}`}
              >
                {completo ? "✓ " : ""}
                {label}
              </Link>
            );
          })}
        </div>

        {statusText && (
          <div className="flex items-center gap-1.5 mt-2">
            <span className="rdc-pulse-dot w-1.5 h-1.5 rounded-full bg-indigo-600 shrink-0" />
            <p className="text-[11px] text-[rgba(30,27,75,0.6)] dark:text-white/50 leading-snug">
              {statusText}
            </p>
          </div>
        )}
      </section>
    );
  }

  if (variante === "compacto" && esquemaVerdeGris) {
    const pasosPortal =
      pasoForzado && pasoForzado >= 1
        ? pasos.map((paso, i) => ({
            ...paso,
            estado:
              paso.estado === "omitido"
                ? ("omitido" as EstadoPaso)
                : i + 1 < pasoForzado
                  ? ("completo" as EstadoPaso)
                  : i + 1 === pasoForzado
                    ? ("actual" as EstadoPaso)
                    : ("pendiente" as EstadoPaso),
          }))
        : pasos;
    const hechos = pasosPortal.filter((p) => p.estado === "completo").length;
    const relevantes = pasosPortal.filter((p) => p.estado !== "omitido").length;
    const porcentajePortal =
      relevantes === 0 ? 0 : Math.round((hechos / relevantes) * 100);
    return (
      <RailVerdeGris
        pasos={pasosPortal}
        porcentaje={porcentajePortal}
        pasoSeleccionado={pasoSeleccionado}
        onSeleccionarPaso={onSeleccionarPaso}
        puntosGrandes={puntosGrandes}
        explicarAlTocar={explicarAlTocar}
        acento={acento}
      />
    );
  }

  return (
    <section
      className={`rounded-2xl bg-white border border-slate-100 shadow-sm ${
        variante === "ancho" ? "px-5 sm:px-6 py-4 sm:py-5" : "px-4 py-4"
      }`}
    >
      <header className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            Avance del periodo {sinPagoActivo && <span className="text-slate-500">· Sin pago</span>}
          </p>
          <p className="text-sm font-black text-slate-700">
            {totalCompletados === pasosRelevantes.length
              ? "¡Ciclo completado!"
              : `Paso ${Math.min(totalCompletados + 1, pasosRelevantes.length)} de ${pasosRelevantes.length}`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            Progreso
          </p>
          <p className="text-base font-black text-emerald-600 tabular-nums">
            {porcentaje}%
          </p>
        </div>
      </header>

      <ol className="relative flex items-start justify-between gap-2">
        {pasos.map((paso, i) => {
          const completo = paso.estado === "completo";
          const actual = paso.estado === "actual";
          const omitido = paso.estado === "omitido";
          const num = (i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
          const seleccionado = pasoSeleccionado === num;
          const siguiente = pasos[i + 1];
          const conectorActivo = completo;
          const conectorParcial = !completo && siguiente && actual;
          const clickable = !!onSeleccionarPaso && !omitido;

          const circuloPortal = omitido
            ? "bg-slate-50 text-slate-300 border-dashed border-slate-200"
            : completo
              ? "bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-100"
              : actual
                ? "bg-white text-blue-700 border-blue-500 ring-4 ring-blue-100"
                : "bg-white text-slate-400 border-slate-200";

          // Admin: solo verde (listo) / gris (faltante). El seleccionado lleva anillo.
          const circuloAdmin = omitido
            ? "bg-slate-50 text-slate-300 border-dashed border-slate-200"
            : completo
              ? "bg-emerald-500 text-white border-emerald-500 shadow-md shadow-emerald-100"
              : "bg-white text-slate-400 border-slate-300";
          const anilloSeleccionado = seleccionado
            ? completo
              ? "ring-4 ring-emerald-200"
              : "ring-4 ring-slate-300"
            : "";

          const circulo = esquemaVerdeGris
            ? `${circuloAdmin} ${anilloSeleccionado}`
            : circuloPortal;

          const conector = omitido
            ? "bg-slate-100"
            : esquemaVerdeGris
              ? completo
                ? "bg-emerald-500"
                : "bg-slate-200"
              : conectorActivo
                ? "bg-emerald-500"
                : conectorParcial
                  ? "bg-gradient-to-r from-blue-400 to-slate-200"
                  : "bg-slate-200";

          return (
            <li
              key={paso.id}
              className="relative flex-1 flex flex-col items-center text-center min-w-0"
            >
              {i < pasos.length - 1 && (
                <span
                  aria-hidden
                  className={`absolute top-4 left-1/2 w-full h-0.5 ${conector}`}
                />
              )}
              {clickable ? (
                <button
                  type="button"
                  onClick={() => onSeleccionarPaso?.(num)}
                  title={`Editar paso ${num} · ${paso.label}`}
                  className={`relative z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[11px] font-black border-2 transition-all cursor-pointer hover:scale-105 ${circulo}`}
                >
                  {omitido ? "—" : completo ? <CheckIcon /> : num}
                </button>
              ) : (
                <span
                  title={
                    omitido
                      ? `${paso.label} · no aplica (sin pago)`
                      : paso.label
                  }
                  className={`relative z-10 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[11px] font-black border-2 transition-all ${circulo}`}
                >
                  {omitido ? "—" : completo ? <CheckIcon /> : num}
                </span>
              )}
              {esquemaVerdeGris && (
                <span
                  className={`mt-1.5 text-[9px] font-bold leading-tight line-clamp-2 px-0.5 ${
                    omitido
                      ? "text-slate-300"
                      : completo
                        ? "text-emerald-700"
                        : "text-slate-400"
                  }`}
                >
                  {paso.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function RailVerdeGris({
  pasos,
  porcentaje,
  pasoSeleccionado,
  onSeleccionarPaso,
  puntosGrandes,
  explicarAlTocar,
  acento,
}: {
  pasos: Paso[];
  porcentaje: number;
  pasoSeleccionado?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  onSeleccionarPaso?: (paso: 1 | 2 | 3 | 4 | 5 | 6 | 7) => void;
  puntosGrandes: boolean;
  explicarAlTocar: boolean;
  acento?: string;
}) {
  const idxActual = pasos.findIndex((p) => p.estado === "actual");
  const pasoEnCurso =
    idxActual >= 0
      ? pasos[idxActual]
      : porcentaje >= 100
        ? pasos[pasos.length - 1]
        : pasos[0];
  const [inspeccion, setInspeccion] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7 | null>(
    null
  );
  const pasoEdit = pasos[Math.max(0, (pasoSeleccionado ?? 1) - 1)];
  const etiquetaDerecha = onSeleccionarPaso
    ? pasoEdit?.label
    : pasoEnCurso?.label;
  const pasoExplicado =
    inspeccion != null ? pasos[inspeccion - 1] : pasoEnCurso;
  const explicacion = pasoExplicado
    ? EXPLICACION_PASO[pasoExplicado.id] ??
      STATUS_TEXT[pasoExplicado.id] ??
      pasoExplicado.label
    : "";

  const tam = puntosGrandes
    ? { normal: "h-3.5 w-3.5", foco: "h-4 w-4" }
    : { normal: "h-2 w-2", foco: "h-2.5 w-2.5" };
  const portal = explicarAlTocar && !onSeleccionarPaso;
  const pasoNum =
    idxActual >= 0 ? idxActual + 1 : porcentaje >= 100 ? pasos.length : 1;
  const nombrePaso = pasoEnCurso
    ? (EXPLICACION_PASO[pasoEnCurso.id] ?? pasoEnCurso.label).split(".")[0]
    : "";

  return (
    <div>
      <div className="flex items-center gap-3">
        <ol className="flex-1 flex items-center min-w-0">
          {pasos.map((paso, i) => {
            const completo = paso.estado === "completo";
            const omitido = paso.estado === "omitido";
            const num = (i + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
            const seleccionado =
              (pasoSeleccionado ?? inspeccion) === num ||
              (!onSeleccionarPaso &&
                inspeccion == null &&
                paso.estado === "actual");
            const clickable =
              (!omitido && !!onSeleccionarPaso) ||
              (!omitido && explicarAlTocar);
            const actualPortal = portal && paso.estado === "actual";
            const dot = portal
              ? omitido
                ? "bg-[#e8e8f0]"
                : completo || actualPortal
                  ? ""
                  : "bg-[#e8e8f0]"
              : omitido
                ? "bg-slate-200"
                : completo
                  ? "bg-emerald-500"
                  : seleccionado
                    ? "bg-white ring-2 ring-slate-400 ring-offset-2"
                    : "bg-white ring-2 ring-slate-300";
            const nodo = (
              <span
                className={`relative z-10 block rounded-full transition-all ${
                  actualPortal
                    ? "h-[14px] w-[14px]"
                    : portal
                      ? "h-2.5 w-2.5"
                      : seleccionado
                        ? tam.foco
                        : tam.normal
                } ${dot}`}
                style={
                  portal && acento && (completo || actualPortal)
                    ? { backgroundColor: acento }
                    : undefined
                }
              />
            );
            return (
              <li
                key={paso.id}
                className={`flex items-center ${
                  i < pasos.length - 1 ? "flex-1 min-w-0" : "shrink-0"
                }`}
              >
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSeleccionarPaso?.(num);
                      if (explicarAlTocar) {
                        setInspeccion((prev) => (prev === num ? null : num));
                      }
                    }}
                    title={paso.label}
                    aria-label={paso.label}
                    className="relative z-10 p-1.5 -m-1"
                  >
                    {nodo}
                  </button>
                ) : (
                  <span title={paso.label} className="relative z-10 p-1 -m-1">
                    {nodo}
                  </span>
                )}
                {i < pasos.length - 1 ? (
                  <span
                    aria-hidden
                    className={`h-0.5 flex-1 rounded-full ${
                      portal
                        ? omitido || !completo
                          ? "bg-[#e8e8f0]"
                          : ""
                        : omitido
                          ? "bg-slate-100"
                          : completo
                            ? "bg-emerald-400"
                            : "bg-slate-200"
                    }`}
                    style={portal && acento && completo ? { backgroundColor: acento } : undefined}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        {portal ? null : (
          <p className="shrink-0 text-[11px] font-semibold text-slate-500 tabular-nums inline-flex items-center gap-1">
            {porcentaje >= 100 ? (
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white text-[11px] font-bold">
                ✓
              </span>
            ) : null}
            {etiquetaDerecha ?? ""}
            <span className="ml-0.5 font-bold text-emerald-600">{porcentaje}%</span>
          </p>
        )}
      </div>
      {portal ? (
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <p className="min-w-0 text-[13px] font-semibold text-[#1a164d]">
            Paso {pasoNum} de {pasos.length} · {nombrePaso}
          </p>
          <p
            className="shrink-0 text-[13px] font-semibold tabular-nums"
            style={{ color: acento ?? "#2f9e6b" }}
          >
            {porcentaje}%
          </p>
        </div>
      ) : null}
      {explicarAlTocar && inspeccion != null && explicacion ? (
        <p className="mt-2 text-[13px] text-slate-500 leading-snug">
          {explicacion}
        </p>
      ) : null}
    </div>
  );
}
