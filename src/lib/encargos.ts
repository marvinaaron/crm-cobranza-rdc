/**
 * Encargos — solicitudes personalizadas del cliente (facturas, documentos,
 * trámites) fuera del flujo mensual de cumplimiento.
 *
 * El admin las registra desde WhatsApp/redes; el cliente puede pedirlas
 * desde el portal. Ambos ven el estatus en tiempo real.
 */

export type TipoEncargo = "factura" | "documento" | "tramite" | "otro";

export type EstadoEncargo =
  | "recibido"
  | "en_proceso"
  | "listo"
  | "con_error";

/** Un cambio de estado, con la fecha en que ocurrió. */
export type CambioEncargo = {
  en: string;
  estado: EstadoEncargo;
  nota?: string;
};

export type ArchivoEncargo = {
  nombreArchivo: string;
  tipoMime: string;
  /** Ruta del archivo en Supabase Storage (bucket "encargos"). */
  path?: string;
  /** URL firmada temporal para abrir/descargar; se llena al leer del servidor. */
  url?: string;
  /** Legacy: contenido embebido en base64 (en desuso, se migró a Storage). */
  dataUrl?: string;
  subidoEn: string;
  /** Nota propia del archivo (qué es / a qué factura corresponde). */
  nota?: string;
  /** Para tipo "factura": a qué factura pertenece (1-based). */
  grupo?: number;
};

/** URL utilizable para abrir/descargar un adjunto (firmada o legacy embebida). */
export function urlArchivoEncargo(a: ArchivoEncargo): string | undefined {
  return a.url ?? a.dataUrl;
}

/**
 * Una factura entregada por el admin como respuesta. El `folio` (texto) es lo
 * que queda en el histórico; los `archivos` (PDF/XML) son opcionales y se
 * pueden liberar al cierre de mes para no saturar la memoria.
 */
export type EntregaEncargo = {
  id: string;
  folio: string;
  archivos?: ArchivoEncargo[];
};

export type Encargo = {
  id: string;
  clienteId: number;
  titulo: string;
  tipo: TipoEncargo;
  nota?: string;
  estado: EstadoEncargo;
  /** ISO date YYYY-MM-DD */
  fechaCompromiso?: string;
  /** Solo para tipo "factura": cuántas facturas pidió el cliente. */
  cantidadFacturas?: number;
  /** Solo 1 factura: importe que depositó el cliente (MXN). */
  facturaImporteDepositado?: number;
  /** Solo 1 factura: RFC o razón social del receptor de la factura. */
  facturaReceptor?: string;
  /** Archivos que el cliente sube al pedir (CSF, fotos de lo que facturar, etc.). */
  adjuntosCliente?: ArchivoEncargo[];
  /** Texto que el cliente escribe sobre qué debe llevar cada factura (sin archivo). */
  notasCliente?: { grupo?: number; texto: string }[];
  /** Facturas/documentos que el admin entregó como respuesta (folio + PDF/XML opcional). */
  entregas?: EntregaEncargo[];
  /** Los archivos cargados fueron liberados al cierre de mes (solo queda el texto). */
  archivosLiberados?: boolean;
  creadoPor: "admin" | "cliente";
  creadoEn: string;
  actualizadoEn: string;
  /** Nota obligatoria cuando el contador rebota la solicitud. */
  notaRebote?: string;
  /** Cuántos tramos llevaba al pasar a Con error (1–3). */
  tramosAlRebotar?: number;
  /** Completada sin archivos: se mandó por correo. */
  enviadaPorCorreo?: boolean;
  enviadaPorCorreoEn?: string;
  /** El cliente abrió o descargó la solicitud completada. */
  vistaEn?: string;
  /** Oculta la completada solo en el portal del cliente. */
  ocultaCliente?: boolean;
  historial?: CambioEncargo[];
  /** Última vez que se editó el contenido de la solicitud (título, notas, archivos). */
  editadoEn?: string;
  listoEn?: string;
};

export const MAX_FACTURAS_POR_ENCARGO = 10;
export const MAX_ADJUNTO_BYTES = 8 * 1024 * 1024;

/** Valida un archivo adjunto del cliente (PDF o imagen, máx 8 MB). */
export function validarAdjuntoEncargo(file: File): string | null {
  const esPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const esImagen = file.type.startsWith("image/");
  if (!esPdf && !esImagen) return "Solo se aceptan archivos PDF o imágenes.";
  if (file.size > MAX_ADJUNTO_BYTES) return "Cada archivo no debe superar 8 MB.";
  return null;
}

export const TIPOS_ENCARGO: TipoEncargo[] = [
  "factura",
  "documento",
  "tramite",
  "otro",
];

export const ESTADOS_ENCARGO: EstadoEncargo[] = [
  "recibido",
  "en_proceso",
  "listo",
];

/**
 * Normaliza estados legacy. El estado "esperando_cliente" se eliminó del flujo;
 * cualquier solicitud guardada con ese valor se trata como "en_proceso".
 */
export function normalizarEstadoEncargo(estado: string): EstadoEncargo {
  if (estado === "esperando_cliente") return "en_proceso";
  if (estado === "con_error") return "con_error";
  return (ESTADOS_ENCARGO as string[]).includes(estado)
    ? (estado as EstadoEncargo)
    : "recibido";
}

/** Aplica la normalización de estado a un encargo (datos provenientes de la nube). */
export function normalizarEncargo<T extends { estado: string }>(
  e: T
): T & { estado: EstadoEncargo } {
  return { ...e, estado: normalizarEstadoEncargo(e.estado) };
}

export const TIPO_ENCARGO_META: Record<
  TipoEncargo,
  { label: string; chip: string }
> = {
  factura: { label: "Factura", chip: "bg-violet-100 text-violet-700" },
  documento: { label: "Documento", chip: "bg-blue-100 text-blue-700" },
  tramite: { label: "Trámite", chip: "bg-emerald-100 text-emerald-700" },
  otro: { label: "Otro", chip: "bg-slate-100 text-slate-600" },
};

export const ESTADO_ENCARGO_META: Record<
  EstadoEncargo,
  {
    label: string;
    /** Chip de estado (semáforo: gris → amarillo → verde). */
    chip: string;
    /** Color de relleno de la barra de progreso. */
    barra: string;
    /** Punto/dot de color del semáforo. */
    dot: string;
    detalleCliente: string;
    paso: number;
  }
> = {
  recibido: {
    label: "Solicitada",
    chip: "bg-blue-100 text-blue-700",
    barra: "bg-blue-600",
    dot: "bg-blue-600",
    detalleCliente: "Lo recibimos. Pronto empezamos a trabajarlo.",
    paso: 1,
  },
  en_proceso: {
    label: "En proceso",
    chip: "bg-amber-100 text-amber-800",
    barra: "bg-amber-400",
    dot: "bg-amber-400",
    detalleCliente: "Estamos trabajando en ello.",
    paso: 2,
  },
  listo: {
    label: "Completada",
    chip: "bg-emerald-100 text-emerald-800",
    barra: "bg-emerald-500",
    dot: "bg-emerald-500",
    detalleCliente: "Ya está lista. La ves en Solicitudes.",
    paso: 3,
  },
  con_error: {
    label: "Con error",
    chip: "bg-red-100 text-red-700",
    barra: "bg-[#FF3B30]",
    dot: "bg-[#FF3B30]",
    detalleCliente: "Tu contador necesita información.",
    paso: 1,
  },
};

export const PASOS_ENCARGO_TOTAL = 3;

export function nuevoIdEncargo(): string {
  return `enc-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function nuevoIdEntrega(): string {
  return `ent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Agrupa los adjuntos del cliente por factura (grupo). Clave 0 = sin grupo. */
export function adjuntosPorGrupo(
  adjuntos?: ArchivoEncargo[]
): Map<number, ArchivoEncargo[]> {
  const map = new Map<number, ArchivoEncargo[]>();
  for (const a of adjuntos ?? []) {
    const k = a.grupo ?? 0;
    const arr = map.get(k) ?? [];
    arr.push(a);
    map.set(k, arr);
  }
  return map;
}

/**
 * Combina notas (texto) y adjuntos (archivos) del cliente agrupados por factura.
 * Devuelve la lista ordenada por número de factura (clave 0 = sin grupo).
 */
export function solicitudClientePorGrupo(enc: {
  adjuntosCliente?: ArchivoEncargo[];
  notasCliente?: { grupo?: number; texto: string }[];
}): { grupo: number; notas: string[]; archivos: ArchivoEncargo[] }[] {
  const map = new Map<number, { notas: string[]; archivos: ArchivoEncargo[] }>();
  const get = (k: number) => {
    const ex = map.get(k);
    if (ex) return ex;
    const nuevo = { notas: [] as string[], archivos: [] as ArchivoEncargo[] };
    map.set(k, nuevo);
    return nuevo;
  };
  for (const n of enc.notasCliente ?? []) {
    if (n.texto.trim()) get(n.grupo ?? 0).notas.push(n.texto.trim());
  }
  for (const a of enc.adjuntosCliente ?? []) {
    get(a.grupo ?? 0).archivos.push(a);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([grupo, v]) => ({ grupo, ...v }));
}

export function progresoEncargo(estado: EstadoEncargo): {
  paso: number;
  total: number;
  pct: number;
} {
  const paso = ESTADO_ENCARGO_META[estado].paso;
  const total = PASOS_ENCARGO_TOTAL;
  return { paso, total, pct: Math.round((paso / total) * 100) };
}

export function encargoAbierto(e: Encargo): boolean {
  return e.estado !== "listo";
}

/** Periodo (mes/año) al que pertenece un encargo, según su fecha de creación. */
export function periodoDeEncargo(e: Encargo): { mes: number; anio: number } {
  const d = new Date(e.creadoEn);
  return { mes: d.getMonth() + 1, anio: d.getFullYear() };
}

/** Clave 'YYYY-MM' para agrupar encargos por mes. */
export function claveMesEncargo(e: Encargo): string {
  const { mes, anio } = periodoDeEncargo(e);
  return `${anio}-${String(mes).padStart(2, "0")}`;
}

const MESES_NOMBRE = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

/** Etiqueta legible 'Junio 2026' a partir de la clave 'YYYY-MM'. */
export function labelMesEncargo(clave: string): string {
  const [anio, mes] = clave.split("-").map(Number);
  if (!anio || !mes) return clave;
  return `${MESES_NOMBRE[mes - 1]} ${anio}`;
}

export function formatFechaEncargo(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso.includes("T") ? iso : `${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatRelativoEncargo(iso: string): string {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Ahora";
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `Hace ${hrs} h`;
  const dias = Math.floor(hrs / 24);
  if (dias < 7) return `Hace ${dias} d`;
  return formatFechaEncargo(iso);
}

/** Solicitud de exactamente una factura (campos extra aplican). */
export function esFacturaUnica(enc: {
  tipo: TipoEncargo;
  cantidadFacturas?: number;
}): boolean {
  return enc.tipo === "factura" && (enc.cantidadFacturas ?? 1) === 1;
}

export function formatImporteFacturaEncargo(monto: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto);
}

/** Parsea texto de importe ($, comas) a número MXN. */
export function parseImporteFacturaEncargo(raw: string): number | undefined {
  const cleaned = raw.replace(/[$,\s]/g, "").trim();
  if (!cleaned) return undefined;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.round(n * 100) / 100;
}

/** Persiste campos de factura única solo cuando aplica (1 factura). */
export function datosFacturaUnicaEncargo(params: {
  tipo: TipoEncargo;
  cantidadFacturas?: number;
  facturaImporteDepositado?: number;
  facturaReceptor?: string;
}): Pick<Encargo, "facturaImporteDepositado" | "facturaReceptor"> {
  if (!esFacturaUnica(params)) {
    return {
      facturaImporteDepositado: undefined,
      facturaReceptor: undefined,
    };
  }
  return {
    facturaImporteDepositado: params.facturaImporteDepositado,
    facturaReceptor: params.facturaReceptor?.trim() || undefined,
  };
}

export type ClaseSolicitudPortal =
  | "factura"
  | "opinion"
  | "constancia"
  | "linea"
  | "otro";

const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

export function claseEncargoPortal(e: Encargo): ClaseSolicitudPortal {
  if (e.tipo === "factura" || /^factura\b/i.test(e.titulo)) return "factura";
  const blob = `${e.titulo}\n${e.nota ?? ""}`;
  if (/opinion-publica|opini[oó]n de cumplimiento/i.test(blob)) return "opinion";
  if (/constancia de situaci[oó]n/i.test(blob)) return "constancia";
  if (/^Obligación:/m.test(e.nota ?? "") || /extempor/i.test(blob)) return "linea";
  return "otro";
}

/** Nombre en minúscula para la frase "Tu factura ya está lista". */
export function nombreCortoEncargo(e: Encargo): string {
  const c = claseEncargoPortal(e);
  if (c === "factura") return "factura";
  if (c === "opinion") return "opinión";
  if (c === "constancia") return "constancia";
  if (c === "linea") return "línea extemporánea";
  return "solicitud";
}

function lineaNota(nota: string | undefined, etiqueta: string): string | undefined {
  if (!nota) return undefined;
  const m = nota.match(new RegExp(`^${etiqueta}:\\s*(.+)$`, "m"));
  const v = m?.[1]?.trim();
  return v || undefined;
}

export function montoEncargoPortal(e: Encargo): number | undefined {
  if (e.facturaImporteDepositado != null) return e.facturaImporteDepositado;
  const deNota = lineaNota(e.nota, "Importe");
  if (deNota) return parseImporteFacturaEncargo(deNota);
  const t = e.titulo.match(/\$\s*([\d.,]+)\s*$/);
  if (t) return parseImporteFacturaEncargo(t[1]);
  return undefined;
}

export function receptorEncargoPortal(e: Encargo): string | undefined {
  if (e.facturaReceptor?.trim()) return e.facturaReceptor.trim();
  const deNota = lineaNota(e.nota, "Cliente");
  if (deNota) return deNota;
  const t = e.titulo.match(/^Factura · (.+) · \$[\d.,]+\s*$/);
  return t?.[1]?.trim() || undefined;
}

export function descripcionEncargoPortal(e: Encargo): string {
  return lineaNota(e.nota, "Descripción") ?? "";
}

export function formatMontoSolicitud(n: number): string {
  const entero = Number.isInteger(n);
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: entero ? 0 : 2,
    maximumFractionDigits: entero ? 0 : 2,
  }).format(n);
}

export function tituloEncargoPortal(e: Encargo): string {
  if (claseEncargoPortal(e) === "factura") {
    const monto = montoEncargoPortal(e);
    return monto != null ? `Factura · ${formatMontoSolicitud(monto)}` : "Factura";
  }
  if (claseEncargoPortal(e) === "opinion") return "Opinión pública";
  return e.titulo;
}

/** Hoy · 11:20, o "1 dic". */
export function fechaSolicitudPortal(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hoy = new Date();
  const mismo =
    d.getFullYear() === hoy.getFullYear() &&
    d.getMonth() === hoy.getMonth() &&
    d.getDate() === hoy.getDate();
  if (mismo) {
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `Hoy · ${hh}:${mm}`;
  }
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

export function fechaDiaMes(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

export function subtituloEncargoPortal(e: Encargo): string {
  const fecha = fechaSolicitudPortal(e.creadoEn);
  if (claseEncargoPortal(e) === "factura") {
    const quien = receptorEncargoPortal(e);
    return quien ? `Para ${quien} · ${fecha}` : fecha;
  }
  return fecha;
}

export function tramosEncargoPortal(e: Encargo): 1 | 2 | 3 {
  if (e.estado === "con_error") {
    const n = e.tramosAlRebotar ?? 1;
    return (n >= 3 ? 3 : n === 2 ? 2 : 1) as 1 | 2 | 3;
  }
  const paso = ESTADO_ENCARGO_META[e.estado].paso;
  return (paso >= 3 ? 3 : paso === 2 ? 2 : 1) as 1 | 2 | 3;
}

export function solicitudActiva(e: Encargo): boolean {
  return e.estado === "recibido" || e.estado === "en_proceso" || e.estado === "con_error";
}

function esXmlEncargo(a: ArchivoEncargo): boolean {
  const n = a.nombreArchivo.toLowerCase();
  return a.tipoMime.includes("xml") || n.endsWith(".xml");
}

function esPdfEncargo(a: ArchivoEncargo): boolean {
  const n = a.nombreArchivo.toLowerCase();
  return a.tipoMime === "application/pdf" || n.endsWith(".pdf");
}

/** Primer PDF y primer XML que el contador entregó. */
export function archivosEntregaPortal(e: Encargo): {
  pdf?: ArchivoEncargo;
  xml?: ArchivoEncargo;
} {
  let pdf: ArchivoEncargo | undefined;
  let xml: ArchivoEncargo | undefined;
  for (const ent of e.entregas ?? []) {
    for (const a of ent.archivos ?? []) {
      if (!pdf && esPdfEncargo(a)) pdf = a;
      else if (!xml && esXmlEncargo(a)) xml = a;
    }
  }
  return { pdf, xml };
}
