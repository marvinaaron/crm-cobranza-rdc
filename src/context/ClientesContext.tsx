"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  type ReactNode,
  type SetStateAction,
} from "react";
import {
  Cliente,
  Periodo,
  getPeriodoHoy,
  getPeriodoFiscalVigente,
  generarAniosDisponibles,
  calcularEstado,
  periodoAnioStr,
  periodoLabel,
  esMismoPeriodo,
  asegurarClienteIngresosDiversos,
  ID_INGRESOS_DIVERSOS,
  nuevoIdDescuento,
  nuevoIdPagoAdicional,
  nuevoIdExtraEsperado,
  esIngresoGeneralCliente,
  getMontoPagado,
  fechaNacimientoDeRFC,
  formatearFechaNacimientoCorta,
  type Descuento,
  type ExtraEsperado,
  type MetodoPago,
  type PagoRealizado,
  type CuentaBancoDespacho,
  type OpcionesPagoCaja,
} from "@/lib/clientes";
import {
  type ComprobantePago,
  contarComprobantesNuevos,
  getComprobantePeriodo as findComprobante,
  getComprobantesCliente as listarComprobantesCliente,
  getComprobantesExtra as listarComprobantesExtra,
  nuevoIdComprobante,
} from "@/lib/comprobantes";
import {
  type MarcaRecordatorio,
  type ScriptCorreo,
  type ViaContacto,
  nuevoIdMarca,
  nuevoIdScript,
  periodoKeyStr,
} from "@/lib/recordatorios";
import {
  type Presupuesto,
  type ServicioCatalogo,
  type EstadoPresupuesto,
  type PrecioRegimen,
  type RegimenClave,
  nuevoIdPresupuesto,
  nuevoIdServicio,
  nuevoTokenPublico,
  siguienteFolio,
  CATALOGO_DEFAULT,
} from "@/lib/presupuestos";
import type { TipoCorreoCobranza } from "@/lib/correo";
import { buildAdminPushExtras, buildClientePushExtras } from "@/lib/push/payload";
import {
  type FacturaPago,
  facturaPdfDisponible,
  folioDesdeArchivoFactura,
  getFacturaPeriodo as findFactura,
  nuevoIdFactura,
} from "@/lib/facturas";
import {
  type RegistroCumplimiento,
  type TipoDocumentoSingular,
  getCumplimientoPeriodo as findCumplimiento,
  nuevoIdCumplimiento,
  nuevoIdDocumento,
  registroPersistible,
  bloquesVacios,
  asegurarBloques,
  MAX_PDF_EMA_EBA,
  nuevoIdLinea,
  consolidarFederalesLineasCaptura,
  getTotalImpuestos,
  getFechaLimitePrincipal,
  getSubtotalCategoria,
  type CategoriaId,
  type HistorialFechaLimite,
  periodoVencidoSinPago,
  formatMontoImpuesto,
  formatFechaLimiteImpuesto,
  lineaExtemporaneaVigente,
  MAX_LINEAS_EXTEMPORANEAS,
  getFechaLimiteCategoria,
  getFechaLimiteEfectivaCategoria,
} from "@/lib/cumplimiento";
import { limiteVencido } from "@/lib/cumplimiento-fechas";
import {
  aplicarMarcasEscalamiento,
  planificarRecordatoriosFiscales,
  limpiarEscalamientosFecha,
} from "@/lib/portal/recordatorios-fiscales";
import { hrefDeclaraciones } from "@/lib/portal/href-declaraciones";
import {
  categoriasHabilitadasCliente,
  categoriaAplicaCliente,
  categoriasConPagoEnPreview,
} from "@/lib/config-cumplimiento-cliente";
import {
  type PagoImpuestoHistorial,
  crearEntradaHistorial,
  upsertHistorialEntry,
} from "@/lib/historial-impuestos";
import {
  notificarClientePagoValidado,
  enviarCorreoEventoResend,
  prepararAdjuntoFactura,
  type OpcionesCorreoEvento,
  type ResultadoEnvioCorreoEvento,
} from "@/lib/correo-eventos";
import {
  type Notificacion,
  type DestinatarioNotificacion,
  type TipoNotificacion,
  nuevoIdNotificacion,
  normalizarNotificaciones,
  claveIdentidadNotificacion,
  debeEnviarPush,
  notificacionEnMatrizAdmin,
  hrefDestinoNotificacion,
} from "@/lib/notificaciones";
import {
  cargarCrmDesdeNube,
  consultarVersionCrmNube,
  extraerPdfsAStorage,
  fusionarStoragePathsEnPayload,
  esAbortoFetch,
  paginaEnSegundoPlano,
  esRutaPortal,
  guardarCrmEnNube,
  jsonSinDataEmpotrado,
  versionCrmNubeActual,
  type ClaveGranular,
  type GranularNube,
} from "@/lib/crm-cloud-sync";
import { getSupabaseBrowser } from "@/lib/supabase/browser";
import CrmCloudBanner from "@/components/CrmCloudBanner";
import {
  CATEGORIA_META,
  categoriaTieneAlgunDocumento,
  documentosCategoriaCompletos,
} from "@/lib/cumplimiento-categorias";
import { cuerpoLineaCapturaSat } from "@/lib/sat-linea-captura";
import { getWorkflowMesCliente } from "@/lib/cobranza-workflow";
import {
  type RegistroRepse,
  type PeriodoRepse,
  type TipoDocumentoRepse,
  REPSE_META,
  nuevoIdRegistroRepse,
  nuevoIdDocRepse,
  periodoRepseLabel,
} from "@/lib/repse";
import {
  type Encargo,
  type TipoEncargo,
  type EstadoEncargo,
  type ArchivoEncargo,
  type EntregaEncargo,
  nuevoIdEncargo,
  normalizarEncargo,
  claveMesEncargo,
  ESTADO_ENCARGO_META,
  datosFacturaUnicaEncargo,
  esFacturaUnica,
  formatImporteFacturaEncargo,
  nombreCortoEncargo,
  tituloEncargoPortal,
} from "@/lib/encargos";
import {
  type EstadoPendiente,
  type Pendiente,
  normalizarPendiente,
  nuevoIdPendiente,
  isoHoy,
  pendienteDeEncargo,
  tituloPendienteDesdeEncargo,
  fechasPendienteDesdeEncargo,
} from "@/lib/pendientes";

type ArchivoAdjunto = {
  nombreArchivo: string;
  tipoMime: string;
  dataUrl: string;
  storagePath?: string;
};

type MetadataCumplimiento = {
  montoImpuesto: number;
  fechaLimite: string;
};

export type LineaPreviewInput = {
  etiqueta: string;
  monto: number;
  fechaLimite: string;
  aFavor?: boolean;
};

export type PreviewImpuestosInput = {
  federales: LineaPreviewInput[];
  imss: { activo: boolean; monto: number; fechaLimite: string };
  estatales: { activo: boolean; monto: number; fechaLimite: string };
};

type ClientesContextValue = {
  listaClientes: Cliente[];
  comprobantes: ComprobantePago[];
  facturas: FacturaPago[];
  cumplimiento: RegistroCumplimiento[];
  historialImpuestos: PagoImpuestoHistorial[];
  /** true cuando ya se cargó el estado desde Supabase (evita “sin documentos” antes de cargar). */
  datosListos: boolean;
  /** true cuando terminó el intento inicial de carga (éxito o agotar reintentos). */
  cargaInicialTerminada: boolean;
  cloudSyncError: string | null;
  cloudSincronizando: boolean;
  /** Hay un GET a la nube en curso (splash no debe mostrar error). */
  nubeCargando: boolean;
  recargarDesdeNube: () => Promise<void>;
  /** Fuerza guardado inmediato en la nube (sin esperar el debounce). */
  guardarEnNubeAhora: () => Promise<boolean>;
  ultimaSyncEn: number | null;
  periodo: Periodo;
  periodoHoy: Periodo;
  /** Mes vencido respecto al calendario (periodo fiscal vigente). */
  periodoFiscalVigente: Periodo;
  aniosDisponibles: number[];
  comprobantesNuevos: number;
  setListaClientes: React.Dispatch<React.SetStateAction<Cliente[]>>;
  setPeriodoMes: (mes: number) => void;
  setPeriodoAnio: (anio: number) => void;
  irAPeriodoActual: () => void;
  irAPeriodoFiscalVigente: () => void;
  irAPeriodo: (p: Periodo) => void;
  actualizarCliente: (cliente: Cliente) => void;
  eliminarCliente: (clienteId: number) => Promise<void>;
  registrarPago: (
    clienteId: number,
    periodoPago: Periodo,
    monto: number,
    nota?: string,
    opciones?: OpcionesPagoCaja
  ) => Cliente | null;
  quitarPago: (clienteId: number, periodoPago: Periodo) => Cliente | null;
  /** Registra un servicio adicional (extra a honorarios). Permite múltiples por mes. */
  registrarServicioAdicional: (
    clienteId: number,
    periodoPago: Periodo,
    monto: number,
    concepto: string,
    nota?: string,
    opciones?: OpcionesPagoCaja
  ) => Cliente | null;
  eliminarServicioAdicional: (
    clienteId: number,
    pagoId: string
  ) => Cliente | null;
  /**
   * Registra un movimiento en la bolsa "Ingresos diversos" (sin cliente fijo).
   * A diferencia de un pago de honorarios, permite VARIOS movimientos en el
   * mismo mes (cada uno con su id), para llevar un libro de ingresos sueltos.
   */
  registrarIngresoDiverso: (
    periodoPago: Periodo,
    monto: number,
    concepto?: string,
    nota?: string
  ) => Cliente | null;
  /** Elimina un movimiento puntual de la bolsa "Ingresos diversos" por id. */
  eliminarIngresoDiverso: (pagoId: string) => Cliente | null;
  /** Agrega un cargo extra por cobrar con periodo contable asignado. */
  agregarExtraEsperado: (
    clienteId: number,
    concepto: string,
    montoTotal: number,
    periodo: Periodo,
    nota?: string
  ) => Cliente | null;
  /** Edita los datos de un extra esperado (concepto, monto, periodo, nota). */
  editarExtraEsperado: (
    clienteId: number,
    extraId: string,
    datos: {
      concepto: string;
      montoTotal: number;
      periodo: Periodo;
      nota?: string;
    }
  ) => Cliente | null;
  /** Elimina un extra esperado y sus abonos vinculados. */
  eliminarExtraEsperado: (clienteId: number, extraId: string) => Cliente | null;
  /** Registra un abono parcial contra un extra esperado (cuenta como cobrado del mes). */
  registrarAbonoExtraEsperado: (
    clienteId: number,
    extraId: string,
    periodoPago: Periodo,
    monto: number,
    nota?: string,
    opciones?: OpcionesPagoCaja
  ) => Cliente | null;
  // ---- Centro de Recordatorios ----
  /** Bitácora de "ya contacté a este cliente este mes". */
  recordatorioLog: MarcaRecordatorio[];
  /** Biblioteca de plantillas/scripts reutilizables para correos. */
  scriptsCorreo: ScriptCorreo[];
  /** Registra que se contactó al cliente (automático al enviar o manual). */
  marcarRecordatorio: (
    clienteId: number,
    periodoPago: Periodo,
    tipo: TipoCorreoCobranza,
    via: ViaContacto
  ) => void;
  /** Quita todas las marcas de contacto de un cliente para un periodo. */
  quitarMarcaRecordatorioMes: (clienteId: number, periodoKey: string) => void;
  agregarScriptCorreo: (titulo: string, cuerpo: string) => ScriptCorreo | null;
  editarScriptCorreo: (id: string, titulo: string, cuerpo: string) => void;
  eliminarScriptCorreo: (id: string) => void;
  // ---- Presupuestos ----
  presupuestos: Presupuesto[];
  catalogoServicios: ServicioCatalogo[];
  /** Crea un presupuesto (con folio automático). Devuelve el creado. */
  agregarPresupuesto: (
    data: Omit<Presupuesto, "id" | "folio" | "creadoEn" | "estado"> &
      Partial<Pick<Presupuesto, "estado" | "folio">>
  ) => Presupuesto;
  actualizarPresupuesto: (
    id: string,
    cambios: Partial<Presupuesto>
  ) => Presupuesto | null;
  eliminarPresupuesto: (id: string) => void;
  /**
   * Devuelve el token público del presupuesto, generándolo y guardándolo si
   * aún no tiene. Sirve para construir el link de aceptación `/p/[token]`.
   */
  asegurarTokenPresupuesto: (id: string) => string;
  /**
   * Asigna token + marca enviado y guarda en la nube de inmediato. Úsalo al
   * compartir la liga pública para evitar el "No encontramos esta propuesta".
   */
  prepararLigaPublica: (id: string) => Promise<string>;
  /** Cambia el estado de un presupuesto y registra la fecha del cambio. */
  cambiarEstadoPresupuesto: (
    id: string,
    estado: EstadoPresupuesto
  ) => Presupuesto | null;
  /** Catálogo editable de servicios reutilizables. */
  agregarServicioCatalogo: (
    s: Omit<ServicioCatalogo, "id">
  ) => ServicioCatalogo;
  editarServicioCatalogo: (
    id: string,
    cambios: Partial<Omit<ServicioCatalogo, "id">>
  ) => void;
  eliminarServicioCatalogo: (id: string) => void;
  /** Honorarios base por régimen (para autollenar presupuestos). */
  preciosRegimen: PrecioRegimen[];
  setPrecioRegimen: (clave: RegimenClave, precio: number) => void;
  /** Aplica (o reemplaza) un descuento puntual al mes/año indicado. */
  aplicarDescuento: (
    clienteId: number,
    periodoPago: Periodo,
    datos: { tipo: "monto" | "porcentaje"; valor: number; motivo: string }
  ) => Cliente | null;
  eliminarDescuento: (
    clienteId: number,
    descuentoId: string
  ) => Cliente | null;
  subirComprobante: (
    clienteId: number,
    periodos: Periodo[],
    archivo: ArchivoAdjunto
  ) => ComprobantePago;
  /** Sube un comprobante para un cargo "Extra por cobrar" (queda en validación). */
  subirComprobanteExtra: (
    clienteId: number,
    extraEsperadoId: string,
    periodoPago: Periodo,
    monto: number,
    archivo: ArchivoAdjunto
  ) => ComprobantePago;
  /** Valida un comprobante de extra y registra el abono correspondiente. */
  validarComprobanteExtra: (comprobanteId: string) => ComprobantePago | null;
  getComprobantePeriodo: (clienteId: number, periodo: Periodo) => ComprobantePago | undefined;
  getComprobantesCliente: (clienteId: number) => ComprobantePago[];
  getComprobantesExtra: (
    clienteId: number,
    extraEsperadoId: string
  ) => ComprobantePago[];
  marcarComprobanteVisto: (id: string) => void;
  validarComprobantePago: (
    comprobanteId: string,
    opciones?: {
      enviarCorreo?: boolean;
      clienteActualizado?: Cliente;
      correoOpciones?: OpcionesCorreoEvento;
    }
  ) => Promise<{
    comprobante: ComprobantePago | null;
    correo?: ResultadoEnvioCorreoEvento;
  }>;
  revertirValidacionComprobante: (
    comprobanteId: string,
    opciones?: { revertirPagosVinculados?: boolean }
  ) => ComprobantePago | null;
  eliminarComprobantePagoHonorarios: (
    comprobanteId: string,
    opciones?: { notificarCliente?: boolean; revertirPagosVinculados?: boolean }
  ) => void;
  subirFactura: (
    clienteId: number,
    periodo: Periodo,
    archivo: ArchivoAdjunto,
    monto?: number
  ) => FacturaPago;
  getFacturaPeriodo: (clienteId: number, periodo: Periodo) => FacturaPago | undefined;
  eliminarFactura: (id: string) => void;
  enviarCorreoFactura: (
    clienteId: number,
    periodo: Periodo,
    factura?: FacturaPago
  ) => Promise<ResultadoEnvioCorreoEvento>;
  getCumplimientoPeriodo: (
    clienteId: number,
    periodo: Periodo
  ) => RegistroCumplimiento | undefined;
  subirDocumentoCumplimiento: (
    clienteId: number,
    periodo: Periodo,
    tipo: TipoDocumentoSingular,
    archivo: ArchivoAdjunto,
    metadata?: MetadataCumplimiento,
    lineaId?: string,
    slotIndex?: number,
    referenciaSat?: string
  ) => RegistroCumplimiento;
  actualizarMetadataCumplimiento: (
    clienteId: number,
    periodo: Periodo,
    metadata: MetadataCumplimiento
  ) => RegistroCumplimiento | null;
  eliminarDocumentoCumplimiento: (
    clienteId: number,
    periodo: Periodo,
    tipo: TipoDocumentoSingular,
    lineaId?: string,
    slotIndex?: number
  ) => void;
  agregarDocumentoOtros: (
    clienteId: number,
    periodo: Periodo,
    archivo: ArchivoAdjunto
  ) => RegistroCumplimiento;
  eliminarDocumentoOtros: (
    clienteId: number,
    periodo: Periodo,
    archivoId: string
  ) => void;
  agregarArchivoNomina: (
    clienteId: number,
    periodo: Periodo,
    archivo: ArchivoAdjunto
  ) => RegistroCumplimiento;
  eliminarArchivoNomina: (
    clienteId: number,
    periodo: Periodo,
    archivoId: string
  ) => void;
  marcarCumplimientoNotificado: (clienteId: number, periodo: Periodo) => void;
  marcarContabilidadIniciada: (clienteId: number, periodo: Periodo) => void;
  revertirContabilidadIniciada: (clienteId: number, periodo: Periodo) => void;
  guardarCierreContable: (
    clienteId: number,
    periodo: Periodo,
    datos: { ingresos: number; gastos: number; ventasExentas?: number }
  ) => void;
  revertirCierreContable: (clienteId: number, periodo: Periodo) => void;
  revertirPreviewPublicado: (clienteId: number, periodo: Periodo) => void;
  revertirConfirmacionPreview: (clienteId: number, periodo: Periodo) => void;
  marcarSinPagoImpuestos: (
    clienteId: number,
    periodo: Periodo,
    motivo?: "sin_operaciones" | "saldo_favor" | "otro"
  ) => void;
  revertirSinPagoImpuestos: (clienteId: number, periodo: Periodo) => void;
  /**
   * Captura/actualiza el saldo a favor (ISR / IVA) del periodo. Aplica con
   * o sin modo "sin pago". Pasar { activo: false } limpia el bloque.
   */
  actualizarSaldoFavor: (
    clienteId: number,
    periodo: Periodo,
    saldo: {
      activo: boolean;
      lineas?: { etiqueta: string; monto: number }[];
    }
  ) => void;
  marcarVencimientoNotificado: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId
  ) => void;
  publicarPreviewImpuestos: (
    clienteId: number,
    periodo: Periodo,
    datos: PreviewImpuestosInput
  ) => RegistroCumplimiento;
  marcarPreviewNotificado: (clienteId: number, periodo: Periodo) => void;
  confirmarPreviewCliente: (clienteId: number, periodo: Periodo) => RegistroCumplimiento | null;
  marcarDudaPrevioCliente: (clienteId: number, periodo: Periodo) => RegistroCumplimiento | null;
  liberarDudaPrevioAdmin: (clienteId: number, periodo: Periodo) => RegistroCumplimiento | null;
  pedirLineaCapturaCliente: (clienteId: number, periodo: Periodo) => RegistroCumplimiento | null;
  confirmarPreviewCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId
  ) => RegistroCumplimiento | null;
  subirComprobantePagoImpuestos: (
    clienteId: number,
    periodo: Periodo,
    archivo: ArchivoAdjunto
  ) => RegistroCumplimiento | null;
  subirComprobantePagoCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId,
    archivo: ArchivoAdjunto
  ) => RegistroCumplimiento | null;
  eliminarComprobantePagoCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId
  ) => void;
  validarPagoCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId,
    opciones?: { fechaPago?: string }
  ) => Promise<RegistroCumplimiento | null>;
  /** Marca pagado sin comprobante del cliente (cualquier mes). */
  marcarPagoManualCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId
  ) => Promise<RegistroCumplimiento | null>;
  revertirValidacionPagoCategoria: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId
  ) => Promise<void>;
  notificaciones: Notificacion[];
  notificacionesAdmin: Notificacion[];
  notificacionesAdminNoLeidas: number;
  notificacionesCliente: (clienteId: number) => Notificacion[];
  notificacionesClienteNoLeidas: (clienteId: number) => number;
  marcarNotificacionLeida: (id: string) => void;
  marcarNotificacionesLeidas: (
    destinatario: DestinatarioNotificacion,
    clienteId?: number
  ) => void;
  borrarNotificaciones: (
    destinatario: DestinatarioNotificacion,
    clienteId?: number
  ) => void;
  agregarNotificacion: (n: {
    tipo: TipoNotificacion;
    destinatario: DestinatarioNotificacion;
    clienteId: number;
    periodo: Periodo;
    categoria?: CategoriaId;
    escalamientoClave?: string;
    titulo: string;
    detalle?: string;
    href?: string;
  }) => void;
  marcarRecordatorioLimiteEnviado: (clienteId: number, periodo: Periodo) => void;
  marcarPreLimiteEnviado: (clienteId: number, periodo: Periodo) => void;
  /** Marca el paso de la barra de correos de cumplimiento. */
  marcarCorreoCumplimientoPaso: (
    clienteId: number,
    periodo: Periodo,
    tipo: "listo" | "pre_limite" | "recordatorio_limite" | "cerrado" | "sin_pago"
  ) => void;
  eliminarPreviewImpuestos: (clienteId: number, periodo: Periodo) => void;
  publicarExtemporaneo: (
    clienteId: number,
    periodo: Periodo,
    categoria: CategoriaId,
    linea: { monto: number; fechaLimite: string; etiqueta?: string },
    archivo?: ArchivoAdjunto,
    opts?: { reemplazarUltima?: boolean }
  ) => Promise<RegistroCumplimiento>;
  guardarFechaLimiteDeclaracion: (
    clienteId: number,
    periodo: Periodo,
    fechaIso: string
  ) => void;
  getHistorialImpuestosCliente: (
    clienteId: number,
    categoria?: CategoriaId
  ) => PagoImpuestoHistorial[];
  registrosRepse: RegistroRepse[];
  getRegistroRepseCliente: (
    clienteId: number,
    periodo: PeriodoRepse
  ) => RegistroRepse | undefined;
  subirDocumentoRepse: (
    clienteId: number,
    periodo: PeriodoRepse,
    tipo: TipoDocumentoRepse,
    archivo: ArchivoAdjunto
  ) => RegistroRepse;
  eliminarDocumentoRepse: (
    clienteId: number,
    periodo: PeriodoRepse,
    tipo: TipoDocumentoRepse
  ) => void;
  encargos: Encargo[];
  getEncargosCliente: (clienteId: number) => Encargo[];
  crearEncargo: (params: {
    clienteId: number;
    titulo: string;
    tipo: TipoEncargo;
    nota?: string;
    fechaCompromiso?: string;
    cantidadFacturas?: number;
    facturaImporteDepositado?: number;
    facturaReceptor?: string;
    adjuntosCliente?: ArchivoEncargo[];
    notasCliente?: { grupo?: number; texto: string }[];
    creadoPor: "admin" | "cliente";
  }) => Encargo;
  actualizarEstadoEncargo: (
    encargoId: string,
    estado: EstadoEncargo
  ) => Encargo | null;
  /** Rebota al cliente con una nota obligatoria. Pasa a Con error. */
  rebotarEncargo: (encargoId: string, nota: string) => Encargo | null;
  /** El cliente abrió o descargó una completada. */
  marcarSolicitudVista: (encargoId: string) => void;
  /** Quita una completada solo de la vista del cliente. */
  ocultarSolicitudCliente: (encargoId: string) => void;
  /** Edita una solicitud (cliente o admin). Notifica al admin si la edita el cliente. */
  editarEncargo: (
    encargoId: string,
    params: {
      titulo: string;
      tipo: TipoEncargo;
      nota?: string;
      cantidadFacturas?: number;
      facturaImporteDepositado?: number;
      facturaReceptor?: string;
      adjuntosCliente?: ArchivoEncargo[];
      notasCliente?: { grupo?: number; texto: string }[];
      editadoPor: "admin" | "cliente";
      /** Vuelve a Solicitada y limpia el rebote. */
      reenvio?: boolean;
    }
  ) => Encargo | null;
  guardarEntregasEncargo: (
    encargoId: string,
    entregas: EntregaEncargo[],
    opts?: { marcarListo?: boolean; enviadaPorCorreo?: boolean }
  ) => Encargo | null;
  /** Borra los archivos cargados de un mes (deja solo el texto/folios). */
  liberarArchivosMes: (claveMes: string) => number;
  eliminarEncargo: (encargoId: string) => void;
  pendientes: Pendiente[];
  crearPendiente: (params: {
    titulo: string;
    clienteId: number | null;
    inicio: string;
    fin: string;
    deadlineInterno?: string;
    estado?: EstadoPendiente;
    encargoId?: string;
  }) => Pendiente;
  crearPendienteDesdeEncargo: (encargoId: string) => Pendiente | null;
  actualizarPendiente: (
    id: string,
    patch: Partial<
      Pick<
        Pendiente,
        "titulo" | "clienteId" | "inicio" | "fin" | "deadlineInterno" | "estado"
      >
    >
  ) => void;
  eliminarPendiente: (id: string) => void;
};

const ClientesContext = createContext<ClientesContextValue | null>(null);

function camposCajaPago(opciones?: OpcionesPagoCaja): {
  fechaPago: string;
  metodoPago: MetodoPago;
  cuentaBanco?: CuentaBancoDespacho;
} {
  const metodoPago = opciones?.metodoPago ?? "transferencia";
  return {
    fechaPago: opciones?.fechaPago ?? new Date().toISOString().slice(0, 10),
    metodoPago,
    ...(metodoPago === "transferencia" && opciones?.cuentaBanco
      ? { cuentaBanco: opciones.cuentaBanco }
      : metodoPago === "transferencia"
        ? { cuentaBanco: "bbva" as const }
        : {}),
  };
}

function actualizarPagosCliente(
  cliente: Cliente,
  periodoPago: Periodo,
  monto: number | null,
  nota?: string,
  comprobanteId?: string,
  fechaPago?: string,
  metodoPago?: MetodoPago,
  cuentaBanco?: CuentaBancoDespacho
): Cliente {
  const anioStr = periodoAnioStr(periodoPago);
  const esHonorariosMes = (p: (typeof cliente.pagosRealizados)[number]) =>
    p.mes === periodoPago.mes &&
    p.anio === anioStr &&
    (p.tipo === "honorarios" || !p.tipo);

  // Quitar pago del mes: elimina todos los abonos de honorarios de ese periodo.
  if (monto === null || monto <= 0) {
    const pagosRealizados = cliente.pagosRealizados.filter((p) => !esHonorariosMes(p));
    return {
      ...cliente,
      pagosRealizados,
      estado: calcularEstado({ ...cliente, pagosRealizados }, getPeriodoHoy()),
    };
  }

  // Abono nuevo: se suma al mes (varios depósitos parciales). Antes se
  // reemplazaba el monto y un segundo abono borraba el primero.
  const pagosRealizados = [
    ...cliente.pagosRealizados,
    {
      mes: periodoPago.mes,
      anio: anioStr,
      monto,
      tipo: "honorarios" as const,
      ...(nota?.trim() ? { nota: nota.trim() } : {}),
      ...(comprobanteId ? { comprobanteId } : {}),
      fechaPago: fechaPago ?? new Date().toISOString().slice(0, 10),
      metodoPago: metodoPago ?? "transferencia",
      ...((metodoPago ?? "transferencia") === "transferencia"
        ? { cuentaBanco: cuentaBanco ?? "bbva" }
        : {}),
    },
  ];

  return {
    ...cliente,
    pagosRealizados,
    estado: calcularEstado({ ...cliente, pagosRealizados }, getPeriodoHoy()),
  };
}

export function ClientesProvider({ children }: { children: ReactNode }) {
  const periodoHoy = useMemo(() => getPeriodoHoy(), []);
  const periodoFiscalVigente = useMemo(() => getPeriodoFiscalVigente(), []);
  const [periodo, setPeriodo] = useState<Periodo>(periodoHoy);
  const [listaClientes, setListaClientes] = useState<Cliente[]>([]);
  const [comprobantes, setComprobantes] = useState<ComprobantePago[]>([]);
  const [facturas, setFacturas] = useState<FacturaPago[]>([]);
  const [cumplimiento, setCumplimientoState] = useState<RegistroCumplimiento[]>(
    []
  );
  const [historialImpuestos, setHistorialImpuestos] = useState<PagoImpuestoHistorial[]>([]);
  const [notificaciones, setNotificaciones] = useState<Notificacion[]>([]);
  // Espejo de `notificaciones` para calcular el conteo exacto (badge del
  // ícono de la app) al momento de mandar la push, sin esperar al render.
  const notificacionesRef = useRef<Notificacion[]>([]);
  /** Pushes en cola hasta que el guardado en la nube confirme. */
  const pendingPushesRef = useRef<
    Map<
      string,
      {
        firma: string;
        destinatario: DestinatarioNotificacion;
        clienteId: number;
        url: string;
        body: unknown;
      }
    >
  >(new Map());
  /** Firma (identidad + texto) ya enviada → timestamp, para no repetir reintentos. */
  const pushEnviadaEnRef = useRef<Map<string, number>>(new Map());
  const drenarPushesRef = useRef<() => void>(() => {});
  const PUSH_DEDUPE_MS = 15 * 60 * 1000;
  const [registrosRepse, setRegistrosRepse] = useState<RegistroRepse[]>([]);
  const [encargos, setEncargos] = useState<Encargo[]>([]);
  const [pendientes, setPendientes] = useState<Pendiente[]>([]);
  const [recordatorioLog, setRecordatorioLog] = useState<MarcaRecordatorio[]>([]);
  const [scriptsCorreo, setScriptsCorreo] = useState<ScriptCorreo[]>([]);
  const [presupuestos, setPresupuestos] = useState<Presupuesto[]>([]);
  const [catalogoServicios, setCatalogoServicios] = useState<ServicioCatalogo[]>([]);
  const [preciosRegimen, setPreciosRegimen] = useState<PrecioRegimen[]>([]);
  const [hydrated, setHydrated] = useState(false);
  /** true solo tras una carga exitosa desde la nube (no basta con "intentamos cargar"). */
  const [cargaInicialOk, setCargaInicialOk] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [ultimaSyncEn, setUltimaSyncEn] = useState<number | null>(null);
  const [cloudSincronizando, setCloudSincronizando] = useState(false);
  const [nubeCargando, setNubeCargando] = useState(true);
  const omitirGuardadoRef = useRef(true);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushEnCursoRef = useRef<Promise<boolean> | null>(null);
  // Reintentos automáticos del guardado en la nube (errores transitorios).
  const reintentoGuardadoRef = useRef(0);
  const reintentoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Solo permitimos GUARDAR si ya cargamos bien desde la nube al menos una vez.
  // Evita que un estado vacío (carga inicial fallida) sobreescriba datos reales.
  const cargaOkRef = useRef(false);
  const cargaEnVueloRef = useRef<Promise<boolean> | null>(null);
  const recargarAlVisibleRef = useRef(false);
  const localGenRef = useRef(0);
  const nubeVersionRef = useRef<string | null>(null);
  const flushEscribioRef = useRef(false);
  const TIMEOUT_CARGA_MS = 45_000;
  const INTERVALO_SYNC_ESCRITORIO_MS = 180_000;
  // Snapshot vivo del estado para poder hacer flush a la nube en cualquier
  // momento (antes de recargar) sin depender de closures viejos.
  const estadoNubeRef = useRef<Parameters<typeof guardarCrmEnNube>[0] | null>(
    null
  );
  /** Actualiza cumplimiento y sincroniza `estadoNubeRef` al instante (antes del debounce). */
  const setCumplimiento = useCallback(
    (action: SetStateAction<RegistroCumplimiento[]>) => {
      setCumplimientoState((prev) => {
        const next = typeof action === "function" ? action(prev) : action;
        if (estadoNubeRef.current) {
          estadoNubeRef.current = {
            ...estadoNubeRef.current,
            cumplimiento: next,
          };
        }
        return next;
      });
    },
    []
  );
  // Línea base de lo último guardado/cargado (JSON por sección) para detectar
  // qué secciones cambiaron y subir solo esas (guardado incremental).
  type ClaveNube = keyof NonNullable<typeof estadoNubeRef.current>;
  const baselineRef = useRef<Record<string, string> | null>(null);
  // Caché de serialización por sección: guardamos la referencia del objeto y su
  // JSON. Como el estado es inmutable (cada cambio crea una referencia nueva),
  // si la referencia no cambió el JSON tampoco, y evitamos volver a serializar
  // secciones pesadas (comprobantes/facturas con base64) en cada guardado.
  const serializadoRef = useRef<Record<string, { ref: unknown; json: string }>>(
    {}
  );
  const serializarSeccion = useCallback((k: string, valor: unknown): string => {
    const cache = serializadoRef.current[k];
    if (cache && cache.ref === valor) return cache.json;
    const json = jsonSinDataEmpotrado(valor);
    serializadoRef.current[k] = { ref: valor, json };
    return json;
  }, []);
  const aniosDisponibles = useMemo(() => generarAniosDisponibles(), []);

  const calcularBaseline = useCallback(
    (estado: NonNullable<typeof estadoNubeRef.current>): Record<string, string> => {
      const out: Record<string, string> = {};
      for (const k of Object.keys(estado) as ClaveNube[]) {
        out[k] = jsonSinDataEmpotrado(estado[k]);
      }
      return out;
    },
    []
  );

  // Caché local del último estado cargado: permite "entrar al instante" con los
  // datos previos mientras la nube responde (stale-while-revalidate). Solo
  // acelera la VISTA; el guardado real sigue gobernado por la carga de nube.
  const CACHE_KEY = "rdc-crm-cache-admin-v1";
  const leerCache = useCallback(():
    | Awaited<ReturnType<typeof cargarCrmDesdeNube>>
    | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }, []);
  const escribirCache = useCallback(
    (estado: NonNullable<typeof estadoNubeRef.current>) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.setItem(CACHE_KEY, jsonSinDataEmpotrado(estado));
      } catch {
        // Cuota llena u otro fallo: el caché es opcional, lo ignoramos.
      }
    },
    []
  );

  useEffect(() => {
    notificacionesRef.current = notificaciones;
  }, [notificaciones]);

  const aplicarPayloadNube = useCallback(
    (data: Awaited<ReturnType<typeof cargarCrmDesdeNube>>) => {
      const normalizado = {
        clientes: data.clientes,
        comprobantes: data.comprobantes,
        facturas: data.facturas,
        cumplimiento: data.cumplimiento,
        historialImpuestos: data.historialImpuestos,
        notificaciones: normalizarNotificaciones(data.notificaciones ?? []),
        repse: data.repse ?? [],
        encargos: (data.encargos ?? []).map(normalizarEncargo),
        pendientes: (data.pendientes ?? [])
          .map(normalizarPendiente)
          .filter((p): p is Pendiente => p != null),
        recordatorioLog: data.recordatorioLog ?? [],
        scriptsCorreo: data.scriptsCorreo ?? [],
        presupuestos: data.presupuestos ?? [],
        catalogoServicios: data.catalogoServicios ?? [],
        preciosRegimen: data.preciosRegimen ?? [],
      };
      setListaClientes(normalizado.clientes);
      setComprobantes(normalizado.comprobantes);
      setFacturas(normalizado.facturas);
      setCumplimiento(normalizado.cumplimiento);
      setHistorialImpuestos(normalizado.historialImpuestos);
      setNotificaciones(normalizado.notificaciones);
      setRegistrosRepse(normalizado.repse);
      setEncargos(normalizado.encargos);
      setPendientes(normalizado.pendientes);
      setRecordatorioLog(normalizado.recordatorioLog);
      setScriptsCorreo(normalizado.scriptsCorreo);
      setPresupuestos(normalizado.presupuestos);
      setCatalogoServicios(normalizado.catalogoServicios);
      setPreciosRegimen(normalizado.preciosRegimen);
      return normalizado;
    },
    []
  );

  const cargarDesdeNube = useCallback(async (): Promise<boolean> => {
    if (cargaEnVueloRef.current) return cargaEnVueloRef.current;

    const genAlIniciar = localGenRef.current;
    const trabajo = (async () => {
      if (paginaEnSegundoPlano()) {
        recargarAlVisibleRef.current = true;
        return false;
      }
      setNubeCargando(true);
      const t0 = Date.now();
      try {
        const data = await cargarCrmDesdeNube({ timeoutMs: TIMEOUT_CARGA_MS });
        if (localGenRef.current !== genAlIniciar) {
          recargarAlVisibleRef.current = true;
          return false;
        }
        omitirGuardadoRef.current = true;
        const normalizado = aplicarPayloadNube(data);
        baselineRef.current = calcularBaseline(normalizado);
        escribirCache(normalizado);
        nubeVersionRef.current = versionCrmNubeActual();
        setCloudSyncError(null);
        setUltimaSyncEn(Date.now());
        cargaOkRef.current = true;
        setCargaInicialOk(true);
        recargarAlVisibleRef.current = false;
        return true;
      } catch (e) {
        if (esAbortoFetch(e)) {
          const porTimeout = Date.now() - t0 >= TIMEOUT_CARGA_MS - 500;
          if (paginaEnSegundoPlano() || !porTimeout) {
            recargarAlVisibleRef.current = true;
            return false;
          }
          setCloudSyncError("La conexión tardó demasiado. Reintenta.");
          return false;
        }
        const msg =
          e instanceof Error ? e.message : "No se pudieron cargar los datos.";
        setCloudSyncError(msg);
        return false;
      } finally {
        setNubeCargando(false);
      }
    })();

    cargaEnVueloRef.current = trabajo;
    void trabajo.finally(() => {
      if (cargaEnVueloRef.current === trabajo) cargaEnVueloRef.current = null;
    });
    return trabajo;
  }, [aplicarPayloadNube, escribirCache]);

  drenarPushesRef.current = () => {
    if (typeof window === "undefined") return;
    const jobs = [...pendingPushesRef.current.values()];
    pendingPushesRef.current.clear();
    const ahora = Date.now();
    for (const job of jobs) {
      const previa = pushEnviadaEnRef.current.get(job.firma);
      if (previa != null && ahora - previa < PUSH_DEDUPE_MS) continue;
      pushEnviadaEnRef.current.set(job.firma, ahora);
      fetch(job.url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(job.body),
      }).catch(() => {});
    }
  };

  // Guarda inmediatamente lo que haya pendiente en la nube. Se usa antes de
  // recargar para no pisar cambios locales recientes (ej. un script recién
  // creado) que aún no han pasado por el debounce de 800ms.
  const flushGuardado = useCallback(async (): Promise<boolean> => {
    if (flushEnCursoRef.current) {
      await flushEnCursoRef.current;
      return flushGuardado();
    }

    const inner = (async (): Promise<boolean> => {
    flushEscribioRef.current = false;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const payload0 = estadoNubeRef.current;
    if (!payload0) return true;
    if (!cargaOkRef.current) return false;
    if (!payload0.clientes || payload0.clientes.length === 0) return true;
    if (reintentoTimerRef.current) {
      clearTimeout(reintentoTimerRef.current);
      reintentoTimerRef.current = null;
    }

    let payload = payload0;
    const baselinePre = baselineRef.current;
    const soloIds = {
      cumplimiento: new Set<string>(),
      comprobantes: new Set<string>(),
      facturas: new Set<string>(),
    };
    if (baselinePre) {
      for (const k of ["cumplimiento", "comprobantes", "facturas"] as const) {
        try {
          const prev = JSON.parse(baselinePre[k]) as { id?: string }[];
          const actuales = payload0[k] as { id?: string }[];
          const prevJson = new Map(
            prev.map((x) => [x.id ?? "", jsonSinDataEmpotrado(x)])
          );
          for (const x of actuales) {
            if (!x.id) continue;
            if (prevJson.get(x.id) !== jsonSinDataEmpotrado(x)) soloIds[k].add(x.id);
          }
        } catch {
          /* extraer todos */
        }
      }
    }
    let extraerTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      const extraido = await Promise.race([
        extraerPdfsAStorage(
          payload0,
          baselinePre
            ? {
                cumplimiento: soloIds.cumplimiento,
                comprobantes: soloIds.comprobantes,
                facturas: soloIds.facturas,
              }
            : undefined
        ),
        new Promise<never>((_, reject) => {
          extraerTimer = setTimeout(
            () =>
              reject(
                new Error("La subida del PDF tardó demasiado. Reintenta.")
              ),
            45_000
          );
        }),
      ]);
      const actual = estadoNubeRef.current ?? extraido;
      payload = fusionarStoragePathsEnPayload(actual, extraido);
      estadoNubeRef.current = payload;
      const cambioCum = payload.cumplimiento !== actual.cumplimiento;
      const cambioComp = payload.comprobantes !== actual.comprobantes;
      const cambioFac = payload.facturas !== actual.facturas;
      if (cambioCum || cambioComp || cambioFac) {
        omitirGuardadoRef.current = true;
        if (cambioCum) setCumplimientoState(payload.cumplimiento);
        if (cambioComp) setComprobantes(payload.comprobantes);
        if (cambioFac) setFacturas(payload.facturas);
      }
    } catch (e) {
      const msg =
        e instanceof Error ? e.message : "No se pudo subir el PDF a la nube.";
      setCloudSyncError(msg);
      return false;
    } finally {
      if (extraerTimer) clearTimeout(extraerTimer);
    }

    const baseline = baselineRef.current;
    const snapshot: Record<string, string> = {};
    let clavesCambiadas: ClaveNube[] | undefined;
    if (baseline) {
      const cambiadas: ClaveNube[] = [];
      for (const k of Object.keys(payload) as ClaveNube[]) {
        const s = serializarSeccion(k, payload[k]);
        snapshot[k] = s;
        if (s !== baseline[k]) cambiadas.push(k);
      }
      if (cambiadas.length === 0) {
        drenarPushesRef.current();
        return true;
      }
      clavesCambiadas = cambiadas;
    }

    const CLAVES_GRANULARES: ClaveGranular[] = [
      "cumplimiento",
      "comprobantes",
      "facturas",
    ];
    let granular: GranularNube | undefined;
    if (baseline && clavesCambiadas && !esRutaPortal()) {
      for (const k of clavesCambiadas) {
        if (!CLAVES_GRANULARES.includes(k as ClaveGranular)) continue;
        try {
          const prev = JSON.parse(baseline[k]) as { id?: unknown }[];
          const actuales = payload[k] as unknown as { id?: unknown }[];
          const conIdValido = (x: { id?: unknown }) =>
            typeof x?.id === "string" && x.id !== "";
          if (!prev.every(conIdValido) || !actuales.every(conIdValido)) continue;
          const prevJson = new Map(
            prev.map((x) => [x.id as string, jsonSinDataEmpotrado(x)])
          );
          const upserts = actuales.filter(
            (x) => prevJson.get(x.id as string) !== jsonSinDataEmpotrado(x)
          );
          const idsActuales = new Set(actuales.map((x) => x.id as string));
          const eliminar = [...prevJson.keys()].filter(
            (id) => !idsActuales.has(id)
          );
          granular = granular ?? { upserts: {}, eliminar: {} };
          granular.upserts[k as ClaveGranular] = upserts as { id: string }[];
          granular.eliminar[k as ClaveGranular] = eliminar;
        } catch {
          /* sección completa */
        }
      }
    }

    setCloudSincronizando(true);
    const MAX_REINTENTOS = 4;
    for (let intento = 0; intento <= MAX_REINTENTOS; intento++) {
      try {
        await guardarCrmEnNube(payload, clavesCambiadas, granular);
        flushEscribioRef.current = true;
        setCloudSyncError(null);
        reintentoGuardadoRef.current = 0;
        if (baseline && clavesCambiadas) {
          for (const k of clavesCambiadas) baseline[k] = snapshot[k];
        } else {
          baselineRef.current = calcularBaseline(payload);
        }
        drenarPushesRef.current();
        return true;
      } catch (e) {
        const abortado = esAbortoFetch(e);
        const msg =
          e instanceof Error ? e.message : "Error al guardar en la nube.";
        if (
          intento < MAX_REINTENTOS &&
          (abortado || !paginaEnSegundoPlano()) &&
          !msg.includes("demasiado")
        ) {
          await new Promise((r) =>
            setTimeout(r, Math.min(800 * 2 ** intento, 8000))
          );
          continue;
        }
        if (!abortado) setCloudSyncError(msg);
        return false;
      } finally {
        setCloudSincronizando(false);
      }
    }
    return false;
    })();

    flushEnCursoRef.current = inner;
    try {
      const ok = await inner;
      return ok;
    } finally {
      flushEnCursoRef.current = null;
    }
  }, []);

  const recargarDesdeNube = useCallback(async () => {
    const ok = await flushGuardado();
    if (!ok) return;
    await cargarDesdeNube();
  }, [cargarDesdeNube, flushGuardado]);

  useEffect(() => {
    let cancelado = false;
    omitirGuardadoRef.current = true;

    // Entrada instantánea: si hay caché local de una sesión previa (solo admin),
    // pintamos esos datos de inmediato para no quedarnos en el splash mientras
    // la nube responde. NO marca `cargaOkRef` (eso exige una carga real), así
    // que el guardado sigue bloqueado hasta confirmar con la nube.
    if (!esRutaPortal()) {
      const cache = leerCache();
      if (cache && Array.isArray(cache.clientes) && cache.clientes.length > 0) {
        aplicarPayloadNube(cache);
        setCargaInicialOk(true);
      }
    }

    // Nunca dejar el splash colgado: tras 12s mostramos reintento aunque la nube no responda.
    const maxEspera = setTimeout(() => {
      if (!cancelado) setHydrated(true);
    }, 12_000);

    void (async () => {
      // Tras login completo, la sesión en cookies puede tardar un instante.
      if (!esRutaPortal()) {
        try {
          const supabase = getSupabaseBrowser();
          for (let i = 0; i < 15 && !cancelado; i++) {
            const { data } = await supabase.auth.getSession();
            if (data.session) break;
            await new Promise((r) => setTimeout(r, 200));
          }
        } catch {
          /* ignorar */
        }
      }

      for (let intento = 0; intento < 4 && !cancelado; intento++) {
        if (paginaEnSegundoPlano()) {
          recargarAlVisibleRef.current = true;
          break;
        }
        const ok = await cargarDesdeNube();
        if (ok || cancelado) break;
        if (recargarAlVisibleRef.current) break;
        await new Promise((r) => setTimeout(r, 600 * (intento + 1)));
      }
      if (!cancelado && !recargarAlVisibleRef.current) setHydrated(true);
    })();

    return () => {
      cancelado = true;
      clearTimeout(maxEspera);
    };
  }, [cargarDesdeNube, leerCache, aplicarPayloadNube]);

  useEffect(() => {
    if (!hydrated || !esRutaPortal()) return;
    const supabase = getSupabaseBrowser();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      if (sess?.user) {
        void (async () => {
          await flushGuardado();
          await cargarDesdeNube();
        })();
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [hydrated, cargarDesdeNube, flushGuardado]);

  useEffect(() => {
    if (esRutaPortal()) return;

    const sincronizarConNube = (motivo: "visible" | "intervalo") => {
      if (document.visibilityState !== "visible") return;
      void (async () => {
        const forzar = recargarAlVisibleRef.current || !cargaOkRef.current;
        recargarAlVisibleRef.current = false;
        if (!forzar && !hydrated) return;
        if (cargaOkRef.current) {
          const ok = await flushGuardado();
          if (!ok) return;
          if (!forzar) {
            if (flushEscribioRef.current) {
              const v = await consultarVersionCrmNube();
              if (v) nubeVersionRef.current = v;
              return;
            }
            const v = await consultarVersionCrmNube();
            if (v && nubeVersionRef.current && v === nubeVersionRef.current) {
              return;
            }
            if (v == null && motivo === "intervalo") return;
          }
        }
        const ok = await cargarDesdeNube();
        if (ok) setHydrated(true);
        else if (!paginaEnSegundoPlano()) setHydrated(true);
      })();
    };

    const alVisible = () => sincronizarConNube("visible");
    document.addEventListener("visibilitychange", alVisible);
    window.addEventListener("pageshow", alVisible);
    const esEscritorio =
      typeof window !== "undefined" &&
      window.matchMedia("(min-width: 1024px)").matches;
    const id = esEscritorio
      ? window.setInterval(
          () => sincronizarConNube("intervalo"),
          INTERVALO_SYNC_ESCRITORIO_MS
        )
      : undefined;
    return () => {
      document.removeEventListener("visibilitychange", alVisible);
      window.removeEventListener("pageshow", alVisible);
      if (id != null) window.clearInterval(id);
    };
  }, [hydrated, cargarDesdeNube, flushGuardado]);

  useEffect(() => {
    estadoNubeRef.current = {
      clientes: listaClientes,
      comprobantes,
      facturas,
      cumplimiento,
      historialImpuestos,
      notificaciones,
      repse: registrosRepse,
      encargos,
      pendientes,
      recordatorioLog,
      scriptsCorreo,
      presupuestos,
      catalogoServicios,
      preciosRegimen,
    };
    if (!hydrated) return;
    if (omitirGuardadoRef.current) {
      omitirGuardadoRef.current = false;
      return;
    }
    localGenRef.current += 1;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      void flushGuardado();
    }, 800);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    listaClientes,
    comprobantes,
    facturas,
    cumplimiento,
    historialImpuestos,
    notificaciones,
    registrosRepse,
    encargos,
    pendientes,
    recordatorioLog,
    scriptsCorreo,
    presupuestos,
    catalogoServicios,
    preciosRegimen,
    hydrated,
    flushGuardado,
  ]);

  // Recordatorios fiscales escalonados (cron diario + fallback al abrir CRM).
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      const hoy = new Date();
      const planes = planificarRecordatoriosFiscales({
        clientes: listaClientes,
        cumplimiento,
        hoy,
      });
      if (!planes.length) return;

      for (const p of planes) {
        agregarNotificacion({
          tipo: p.tipo,
          destinatario: p.destinatario,
          clienteId: p.clienteId,
          periodo: p.periodo,
          categoria: p.categoria,
          escalamientoClave: p.escalamientoClave,
          titulo: p.titulo,
          detalle: p.detalle,
          href: p.href,
        });
      }

      const marcas = aplicarMarcasEscalamiento(
        { cumplimiento, clientes: listaClientes },
        planes,
        hoy.toISOString()
      );
      if (marcas.cumplimiento !== cumplimiento) {
        setCumplimiento(marcas.cumplimiento);
      }
      if (marcas.clientes !== listaClientes) {
        setListaClientes(marcas.clientes);
      }
    }, 600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cumplimiento, hydrated, listaClientes]);

  const comprobantesNuevos = useMemo(
    () => contarComprobantesNuevos(comprobantes, periodo),
    [comprobantes, periodo]
  );

  const setPeriodoMes = useCallback((mes: number) => {
    setPeriodo((prev) => ({ ...prev, mes }));
  }, []);

  const setPeriodoAnio = useCallback((anio: number) => {
    setPeriodo((prev) => ({ ...prev, anio }));
  }, []);

  const irAPeriodoActual = useCallback(() => {
    setPeriodo(getPeriodoHoy());
  }, []);

  const irAPeriodoFiscalVigente = useCallback(() => {
    setPeriodo(getPeriodoFiscalVigente());
  }, []);

  const irAPeriodo = useCallback((p: Periodo) => {
    setPeriodo((prev) => (esMismoPeriodo(prev, p) ? prev : p));
  }, []);

  const agregarNotificacion = useCallback(
    (n: {
      tipo: TipoNotificacion;
      destinatario: DestinatarioNotificacion;
      clienteId: number;
      periodo: Periodo;
      categoria?: CategoriaId;
      escalamientoClave?: string;
      titulo: string;
      detalle?: string;
      href?: string;
      encargoId?: string;
    }) => {
      const nueva: Notificacion = {
        id: nuevoIdNotificacion(),
        createdAt: new Date().toISOString(),
        ...n,
        href: hrefDestinoNotificacion(n),
      };
      const esMismaAlerta = (p: Notificacion) =>
        !p.leidaEn &&
        p.tipo === nueva.tipo &&
        p.destinatario === nueva.destinatario &&
        p.clienteId === nueva.clienteId &&
        p.periodo.mes === nueva.periodo.mes &&
        p.periodo.anio === nueva.periodo.anio &&
        (p.categoria ?? null) === (nueva.categoria ?? null) &&
        (p.escalamientoClave ?? null) === (nueva.escalamientoClave ?? null) &&
        (p.encargoId ?? null) === (nueva.encargoId ?? null);

      if (
        n.destinatario === "cliente" &&
        n.tipo === "admin_previo_publicado"
      ) {
        return;
      }

      if (notificacionesRef.current.some(esMismaAlerta)) return;

      setNotificaciones((prev) => {
        if (prev.some(esMismaAlerta)) return prev;
        return normalizarNotificaciones([nueva, ...prev]);
      });

      const enviarPush = debeEnviarPush(nueva.destinatario, nueva.tipo);

      // Conteo exacto de no leídas tras agregar esta — para el badge rojo del
      // ícono de la app (PWA instalada). Se calcula sobre el espejo en ref,
      // que mantenemos al día aquí mismo para soportar varias notificaciones
      // en el mismo tick (p. ej. al crear un encargo: admin + cliente).
      const listaActualizada = normalizarNotificaciones([
        nueva,
        ...notificacionesRef.current,
      ]);
      notificacionesRef.current = listaActualizada;
      const badgeCount =
        nueva.destinatario === "admin"
          ? listaActualizada.filter(
              (n) =>
                n.destinatario === "admin" &&
                !n.leidaEn &&
                notificacionEnMatrizAdmin(n.tipo)
            ).length
          : listaActualizada.filter(
              (n) =>
                n.destinatario === "cliente" &&
                n.clienteId === nueva.clienteId &&
                !n.leidaEn
            ).length;

      // Push solo cuando el guardado en la nube confirme (flushGuardado).
      // Si el mismo evento se reintenta, se reemplaza la cola: una sola push.
      if (typeof window === "undefined") return;
      if (!enviarPush) return;
      const identidad = claveIdentidadNotificacion(nueva);
      const firma = `${identidad}::${nueva.titulo}::${nueva.detalle ?? ""}`;
      const enviadaEn = pushEnviadaEnRef.current.get(firma);
      if (enviadaEn != null && Date.now() - enviadaEn < PUSH_DEDUPE_MS) return;

      if (nueva.destinatario === "admin") {
        const extrasAdmin = buildAdminPushExtras({
          tipo: nueva.tipo,
          clienteId: nueva.clienteId,
          href: nueva.href,
        });
        pendingPushesRef.current.set(identidad, {
          firma,
          destinatario: "admin",
          clienteId: nueva.clienteId,
          url: "/api/admin/push/broadcast",
          body: {
            payload: {
              title: nueva.titulo,
              body: nueva.detalle ?? "Hay actividad nueva del cliente.",
              url: extrasAdmin.url,
              tag: `admin-${nueva.tipo}-${nueva.clienteId}-${nueva.periodo.anio}-${nueva.periodo.mes}`,
              renotify: false,
              requireInteraction: extrasAdmin.requireInteraction,
              actions: extrasAdmin.actions,
              data: {
                tipo: nueva.tipo,
                clienteId: nueva.clienteId,
                notificacionId: nueva.id,
                actionUrls: extrasAdmin.actionUrls,
                badgeCount,
              },
            },
          },
        });
        return;
      }

      const extras = buildClientePushExtras({
        tipo: nueva.tipo,
        href: nueva.href,
      });
      pendingPushesRef.current.set(identidad, {
        firma,
        destinatario: "cliente",
        clienteId: nueva.clienteId,
        url: "/api/admin/push/notificar-cliente",
        body: {
          clienteId: nueva.clienteId,
          payload: {
            title: nueva.titulo,
            body:
              nueva.detalle ??
              "Tienes una nueva actualización en tu portal.",
            url: extras.url,
            tag: `cli-${nueva.clienteId}-${nueva.escalamientoClave ?? nueva.tipo}-${nueva.periodo.anio}-${nueva.periodo.mes}-${nueva.categoria ?? "x"}`,
            renotify: false,
            requireInteraction: extras.requireInteraction,
            actions: extras.actions,
            data: {
              tipo: nueva.tipo,
              actionUrls: extras.actionUrls,
              badgeCount,
            },
          },
        },
      });
    },
    []
  );

  /**
   * Si el cliente alcanzó el paso 7 (workflow "completado") en este
   * periodo, dispara una push celebratoria UNA sola vez. Se llama
   * después de cada acción del CRM que pueda completar el flujo:
   * validar pago de honorarios, subir factura, validar pago de
   * categoría o subir declaración en ceros. La dedupe se persiste en
   * `cierreMesNotificadoEn` del registro de cumplimiento, así no se
   * vuelve a mandar aunque el cliente lea o borre la notificación.
   *
   * Definido aquí (antes del primer useCallback que lo consume) para
   * evitar temporal-dead-zone en las dependencias.
   */
  const notificarCierreSiCorresponde = useCallback(
    (clienteId: number, p: Periodo) => {
      const cli = listaClientes.find((c) => c.id === clienteId);
      if (!cli) return;
      const registro = findCumplimiento(cumplimiento, clienteId, p);
      if (registro?.cierreMesNotificadoEn) return;
      const workflow = getWorkflowMesCliente(cli, p, registro);
      if (!workflow.esCompleto) return;
      const ahora = new Date().toISOString();
      // Si existe registro, marcamos para que la dedupe sea persistente
      // aún si el cliente lee/borra la push. Si no existe (caso edge:
      // cliente sin nada en cumplimiento), confiamos en la dedupe
      // nativa de `agregarNotificacion` por (tipo + clienteId + periodo).
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        if (existente.cierreMesNotificadoEn) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? { ...r, cierreMesNotificadoEn: ahora, actualizadoEn: ahora }
            : r
        );
      });
      agregarNotificacion({
        tipo: "cierre_mes_completado",
        destinatario: "cliente",
        clienteId,
        periodo: p,
        titulo: `🎉 ¡Mes de ${periodoLabel(p)} cerrado con éxito!`,
        detalle:
          "Cumplimiento al 100%. Gracias por tu confianza. Nos vemos el próximo mes con todo listo de nuevo.",
        href: hrefDeclaraciones(p),
      });
    },
    [listaClientes, cumplimiento, agregarNotificacion]
  );

  const marcarNotificacionLeida = useCallback((id: string) => {
    setNotificaciones((prev) =>
      normalizarNotificaciones(
        prev.map((n) =>
          n.id === id && !n.leidaEn ? { ...n, leidaEn: new Date().toISOString() } : n
        )
      )
    );
  }, []);

  const marcarNotificacionesLeidas = useCallback(
    (destinatario: DestinatarioNotificacion, clienteId?: number) => {
      const ahora = new Date().toISOString();
      setNotificaciones((prev) =>
        normalizarNotificaciones(
          prev.map((n) => {
            if (n.leidaEn) return n;
            if (n.destinatario !== destinatario) return n;
            if (clienteId != null && n.clienteId !== clienteId) return n;
            if (
              destinatario === "admin" &&
              clienteId == null &&
              !notificacionEnMatrizAdmin(n.tipo)
            ) {
              return n;
            }
            return { ...n, leidaEn: ahora };
          })
        )
      );
    },
    []
  );

  const borrarNotificaciones = useCallback(
    (destinatario: DestinatarioNotificacion, clienteId?: number) => {
      setNotificaciones((prev) =>
        normalizarNotificaciones(
          prev.filter((n) => {
            if (n.destinatario !== destinatario) return true;
            if (clienteId != null && n.clienteId !== clienteId) return true;
            if (
              destinatario === "admin" &&
              clienteId == null &&
              !notificacionEnMatrizAdmin(n.tipo)
            ) {
              return true;
            }
            return false;
          })
        )
      );
    },
    []
  );

  // Detecta cumpleaños del día y emite una notificación al admin (una por
  // cliente y por año). Sólo aplica del lado admin (no en el portal del
  // cliente, donde la lista está limitada al propio cliente).
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (esRutaPortal()) return;
    if (!listaClientes.length) return;
    const hoy = new Date();
    const anioHoy = hoy.getFullYear();
    const mesHoy = hoy.getMonth();
    const diaHoy = hoy.getDate();
    for (const c of listaClientes) {
      if (esIngresoGeneralCliente(c)) continue;
      if (!c.activo) continue;
      const fecha = fechaNacimientoDeRFC(c.rfc, c.esPersonaMoral);
      if (!fecha) continue;
      if (fecha.mes !== mesHoy || fecha.dia !== diaHoy) continue;
      const yaNotificadoAdmin = notificaciones.some(
        (n) =>
          n.tipo === "admin_cumpleanos_cliente" &&
          n.destinatario === "admin" &&
          n.clienteId === c.id &&
          new Date(n.createdAt).getFullYear() === anioHoy
      );
      if (yaNotificadoAdmin) continue;
      agregarNotificacion({
        tipo: "admin_cumpleanos_cliente",
        destinatario: "admin",
        clienteId: c.id,
        periodo: { mes: mesHoy, anio: anioHoy },
        titulo: `🎂 Hoy cumple ${c.razonSocial}`,
        detalle: "Toca para felicitarlo con el correo de la casa. ¡No lo dejes pasar!",
        href: `/clientes#cliente=${c.id}`,
      });
    }
  }, [listaClientes, notificaciones, agregarNotificacion]);

  const notificacionesAdmin = useMemo(
    () =>
      [...notificaciones]
        .filter((n) => n.destinatario === "admin")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notificaciones]
  );

  const notificacionesAdminNoLeidas = useMemo(
    () =>
      notificacionesAdmin.filter(
        (n) => !n.leidaEn && notificacionEnMatrizAdmin(n.tipo)
      ).length,
    [notificacionesAdmin]
  );

  const notificacionesCliente = useCallback(
    (clienteId: number) =>
      [...notificaciones]
        .filter((n) => n.destinatario === "cliente" && n.clienteId === clienteId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notificaciones]
  );

  const notificacionesClienteNoLeidas = useCallback(
    (clienteId: number) =>
      notificaciones.filter(
        (n) => n.destinatario === "cliente" && n.clienteId === clienteId && !n.leidaEn
      ).length,
    [notificaciones]
  );

  const nombreCliente = useCallback(
    (clienteId: number): string => {
      const c = listaClientes.find((x) => x.id === clienteId);
      return c?.razonSocial ?? `Cliente #${clienteId}`;
    },
    [listaClientes]
  );

  const actualizarCliente = useCallback(
    (cliente: Cliente) => {
      const conEstado = { ...cliente, estado: calcularEstado(cliente, periodoHoy) };
      setListaClientes((prev) =>
        prev.map((c) => (c.id === conEstado.id ? conEstado : c))
      );
      // Mantén sincronizado el snapshot del portal del cliente (si tiene
      // acceso). Esto NO bloquea el guardado local: si falla lo ignoramos.
      void (async () => {
        try {
          const { snapshotDeCliente } = await import("@/lib/portal/snapshot");
          await fetch("/api/portal/sincronizar", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              clienteId: conEstado.id,
              snapshot: snapshotDeCliente(conEstado),
            }),
          });
        } catch {
          // sin red / sin acceso al portal: el guardado local ya pasó
        }
      })();
    },
    [periodoHoy]
  );

  /**
   * Borra al cliente completamente: del CRM, de Supabase Auth (si tenía
   * acceso al portal) y de todos los módulos relacionados (comprobantes,
   * facturas, pagos, cumplimiento, historial, notificaciones).
   */
  const eliminarCliente = useCallback(
    async (clienteId: number) => {
      // 1. Quitar el acceso de Supabase Auth (si existe). Si falla no
      //    bloqueamos la limpieza local.
      try {
        await fetch("/api/portal/acceso", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ clienteId }),
        });
      } catch {
        // ignorar: limpiamos local de todos modos
      }

      // 2. Limpieza local de todas las colecciones relacionadas.
      setListaClientes((prev) => prev.filter((c) => c.id !== clienteId));
      setComprobantes((prev) => prev.filter((c) => c.clienteId !== clienteId));
      setFacturas((prev) => prev.filter((f) => f.clienteId !== clienteId));
      setCumplimiento((prev) => prev.filter((r) => r.clienteId !== clienteId));
      setHistorialImpuestos((prev) =>
        prev.filter((h) => h.clienteId !== clienteId)
      );
      setNotificaciones((prev) =>
        prev.filter((n) => n.clienteId !== clienteId)
      );
      setRegistrosRepse((prev) => prev.filter((r) => r.clienteId !== clienteId));
      setEncargos((prev) => prev.filter((e) => e.clienteId !== clienteId));
    },
    []
  );

  const registrarPago = useCallback(
    (
      clienteId: number,
      periodoPago: Periodo,
      monto: number,
      nota?: string,
      opciones?: OpcionesPagoCaja
    ): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          actualizado = actualizarPagosCliente(
            c,
            periodoPago,
            monto,
            nota,
            opciones?.comprobanteId,
            opciones?.fechaPago,
            opciones?.metodoPago,
            opciones?.cuentaBanco
          );
          return actualizado;
        })
      );
      setComprobantes((prev) =>
        prev.map((c) =>
          c.clienteId === clienteId &&
          c.mes === periodoPago.mes &&
          c.anio === periodoPago.anio
            ? { ...c, estado: "aceptado" as const, visto: true }
            : c
        )
      );
      if (actualizado && opciones?.enviarCorreo) {
        setTimeout(
          () =>
            void notificarClientePagoValidado(actualizado!, periodoPago, {
              montoPagado: monto,
            }),
          300
        );
      }
      return actualizado;
    },
    []
  );

  const quitarPago = useCallback(
    (clienteId: number, periodoPago: Periodo): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          actualizado = actualizarPagosCliente(c, periodoPago, null);
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const registrarServicioAdicional = useCallback(
    (
      clienteId: number,
      periodoPago: Periodo,
      monto: number,
      concepto: string,
      nota?: string,
      opciones?: OpcionesPagoCaja
    ): Cliente | null => {
      if (monto <= 0 || !concepto.trim()) return null;
      const anioStr = periodoAnioStr(periodoPago);
      const nuevoPago: PagoRealizado = {
        id: nuevoIdPagoAdicional(),
        mes: periodoPago.mes,
        anio: anioStr,
        monto,
        tipo: "adicional",
        concepto: concepto.trim(),
        ...(nota?.trim() ? { nota: nota.trim() } : {}),
        ...(opciones ? camposCajaPago(opciones) : {}),
      };
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const pagosRealizados = [...c.pagosRealizados, nuevoPago];
          actualizado = {
            ...c,
            pagosRealizados,
            estado: calcularEstado({ ...c, pagosRealizados }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const eliminarServicioAdicional = useCallback(
    (clienteId: number, pagoId: string): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const pagosRealizados = c.pagosRealizados.filter(
            (p) => !(p.tipo === "adicional" && p.id === pagoId)
          );
          if (pagosRealizados.length === c.pagosRealizados.length) return c;
          actualizado = {
            ...c,
            pagosRealizados,
            estado: calcularEstado({ ...c, pagosRealizados }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const registrarIngresoDiverso = useCallback(
    (
      periodoPago: Periodo,
      monto: number,
      concepto?: string,
      nota?: string
    ): Cliente | null => {
      if (monto <= 0) return null;
      const anioStr = periodoAnioStr(periodoPago);
      // Se guarda como honorarios (es el ingreso propio de la bolsa) pero con
      // id, para poder tener varios movimientos por mes y borrarlos uno a uno.
      const nuevoPago: PagoRealizado = {
        id: nuevoIdPagoAdicional(),
        mes: periodoPago.mes,
        anio: anioStr,
        monto,
        tipo: "honorarios",
        ...(concepto?.trim() ? { concepto: concepto.trim() } : {}),
        ...(nota?.trim() ? { nota: nota.trim() } : {}),
        fechaPago: new Date().toISOString().slice(0, 10),
        metodoPago: "transferencia",
      };
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== ID_INGRESOS_DIVERSOS) return c;
          const pagosRealizados = [...c.pagosRealizados, nuevoPago];
          actualizado = {
            ...c,
            pagosRealizados,
            estado: calcularEstado({ ...c, pagosRealizados }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const eliminarIngresoDiverso = useCallback(
    (pagoId: string): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== ID_INGRESOS_DIVERSOS) return c;
          const pagosRealizados = c.pagosRealizados.filter(
            (p) => p.id !== pagoId
          );
          if (pagosRealizados.length === c.pagosRealizados.length) return c;
          actualizado = {
            ...c,
            pagosRealizados,
            estado: calcularEstado({ ...c, pagosRealizados }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const agregarExtraEsperado = useCallback(
    (
      clienteId: number,
      concepto: string,
      montoTotal: number,
      periodo: Periodo,
      nota?: string
    ): Cliente | null => {
      if (montoTotal <= 0 || !concepto.trim()) return null;
      const nuevo: ExtraEsperado = {
        id: nuevoIdExtraEsperado(),
        concepto: concepto.trim(),
        montoTotal,
        periodoMes: periodo.mes,
        periodoAnio: periodoAnioStr(periodo),
        ...(nota?.trim() ? { nota: nota.trim() } : {}),
        creadoEn: new Date().toISOString(),
      };
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const extrasEsperados = [...(c.extrasEsperados ?? []), nuevo];
          actualizado = { ...c, extrasEsperados };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const editarExtraEsperado = useCallback(
    (
      clienteId: number,
      extraId: string,
      datos: {
        concepto: string;
        montoTotal: number;
        periodo: Periodo;
        nota?: string;
      }
    ): Cliente | null => {
      if (datos.montoTotal <= 0 || !datos.concepto.trim()) return null;
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const extrasEsperados = (c.extrasEsperados ?? []).map((e) => {
            if (e.id !== extraId) return e;
            const editado: ExtraEsperado = {
              ...e,
              concepto: datos.concepto.trim(),
              montoTotal: datos.montoTotal,
              periodoMes: datos.periodo.mes,
              periodoAnio: periodoAnioStr(datos.periodo),
            };
            const notaLimpia = datos.nota?.trim();
            if (notaLimpia) editado.nota = notaLimpia;
            else delete editado.nota;
            return editado;
          });
          actualizado = { ...c, extrasEsperados };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const eliminarExtraEsperado = useCallback(
    (clienteId: number, extraId: string): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const extrasEsperados = (c.extrasEsperados ?? []).filter(
            (e) => e.id !== extraId
          );
          if (extrasEsperados.length === (c.extrasEsperados ?? []).length)
            return c;
          const pagosRealizados = c.pagosRealizados.filter(
            (p) => p.extraEsperadoId !== extraId
          );
          actualizado = {
            ...c,
            extrasEsperados,
            pagosRealizados,
            estado: calcularEstado(
              { ...c, extrasEsperados, pagosRealizados },
              getPeriodoHoy()
            ),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const registrarAbonoExtraEsperado = useCallback(
    (
      clienteId: number,
      extraId: string,
      periodoPago: Periodo,
      monto: number,
      nota?: string,
      opciones?: OpcionesPagoCaja
    ): Cliente | null => {
      if (monto <= 0) return null;
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const extra = (c.extrasEsperados ?? []).find((e) => e.id === extraId);
          if (!extra) return c;
          const abonado = c.pagosRealizados
            .filter(
              (p) => p.tipo === "adicional" && p.extraEsperadoId === extraId
            )
            .reduce((a, p) => a + p.monto, 0);
          const saldo = Math.max(0, extra.montoTotal - abonado);
          if (monto > saldo) return c;
          const anioStr = periodoAnioStr(periodoPago);
          const caja = camposCajaPago({
            metodoPago: "transferencia",
            ...opciones,
          });
          const nuevoPago: PagoRealizado = {
            id: nuevoIdPagoAdicional(),
            mes: periodoPago.mes,
            anio: anioStr,
            monto,
            tipo: "adicional",
            concepto: extra.concepto,
            extraEsperadoId: extraId,
            ...(nota?.trim() ? { nota: nota.trim() } : {}),
            ...caja,
          };
          const pagosRealizados = [...c.pagosRealizados, nuevoPago];
          actualizado = {
            ...c,
            pagosRealizados,
            estado: calcularEstado({ ...c, pagosRealizados }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  // ---- Centro de Recordatorios ----

  const marcarRecordatorio = useCallback(
    (
      clienteId: number,
      periodoPago: Periodo,
      tipo: TipoCorreoCobranza,
      via: ViaContacto
    ) => {
      const nueva: MarcaRecordatorio = {
        id: nuevoIdMarca(),
        clienteId,
        periodoKey: periodoKeyStr(periodoPago),
        tipo,
        via,
        contactadoEn: new Date().toISOString(),
      };
      setRecordatorioLog((prev) => [...prev, nueva]);
    },
    []
  );

  const quitarMarcaRecordatorioMes = useCallback(
    (clienteId: number, periodoKey: string) => {
      setRecordatorioLog((prev) =>
        prev.filter(
          (m) => !(m.clienteId === clienteId && m.periodoKey === periodoKey)
        )
      );
    },
    []
  );

  const agregarScriptCorreo = useCallback(
    (titulo: string, cuerpo: string): ScriptCorreo | null => {
      const t = titulo.trim();
      const c = cuerpo.trim();
      if (!t || !c) return null;
      const nuevo: ScriptCorreo = {
        id: nuevoIdScript(),
        titulo: t,
        cuerpo: c,
        creadoEn: new Date().toISOString(),
      };
      setScriptsCorreo((prev) => [nuevo, ...prev]);
      return nuevo;
    },
    []
  );

  const editarScriptCorreo = useCallback(
    (id: string, titulo: string, cuerpo: string) => {
      const t = titulo.trim();
      const c = cuerpo.trim();
      if (!t || !c) return;
      setScriptsCorreo((prev) =>
        prev.map((s) =>
          s.id === id
            ? { ...s, titulo: t, cuerpo: c, actualizadoEn: new Date().toISOString() }
            : s
        )
      );
    },
    []
  );

  const eliminarScriptCorreo = useCallback((id: string) => {
    setScriptsCorreo((prev) => prev.filter((s) => s.id !== id));
  }, []);

  // ---- Presupuestos ----
  const agregarPresupuesto = useCallback(
    (
      data: Omit<Presupuesto, "id" | "folio" | "creadoEn" | "estado"> &
        Partial<Pick<Presupuesto, "estado" | "folio">>
    ): Presupuesto => {
      const ahora = new Date().toISOString();
      let creado!: Presupuesto;
      setPresupuestos((prev) => {
        const folio = data.folio ?? siguienteFolio(prev);
        creado = {
          ...data,
          id: nuevoIdPresupuesto(),
          folio,
          estado: data.estado ?? "borrador",
          creadoEn: ahora,
          actualizadoEn: ahora,
        };
        return [creado, ...prev];
      });
      return creado;
    },
    []
  );

  const actualizarPresupuesto = useCallback(
    (id: string, cambios: Partial<Presupuesto>): Presupuesto | null => {
      let actualizado: Presupuesto | null = null;
      setPresupuestos((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          actualizado = {
            ...p,
            ...cambios,
            id: p.id,
            folio: cambios.folio ?? p.folio,
            actualizadoEn: new Date().toISOString(),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const eliminarPresupuesto = useCallback((id: string) => {
    setPresupuestos((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const asegurarTokenPresupuesto = useCallback((id: string): string => {
    let token = "";
    setPresupuestos((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        token = p.token || nuevoTokenPublico();
        if (p.token) return p;
        return { ...p, token, actualizadoEn: new Date().toISOString() };
      })
    );
    return token;
  }, []);

  /**
   * Prepara un presupuesto para compartir por liga pública: le asigna token si
   * no tiene, lo marca como "enviado" si estaba en borrador y **persiste de
   * inmediato en la nube** (sin esperar el debounce) para que el link
   * `/p/[token]` lo encuentre al abrirse. Devuelve el token.
   */
  const prepararLigaPublica = useCallback(
    async (id: string): Promise<string> => {
      let token = "";
      let nuevos: Presupuesto[] = [];
      const ahora = new Date().toISOString();
      setPresupuestos((prev) => {
        nuevos = prev.map((p) => {
          if (p.id !== id) return p;
          token = p.token || nuevoTokenPublico();
          const estado = p.estado === "borrador" ? "enviado" : p.estado;
          return {
            ...p,
            token,
            estado,
            enviadoEn:
              p.enviadoEn ?? (estado === "enviado" ? ahora : p.enviadoEn),
            actualizadoEn: ahora,
          };
        });
        return nuevos;
      });

      // Guardado inmediato a la nube con el array recién calculado (evita el
      // ref desactualizado y el retraso del debounce de 800ms).
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const base = estadoNubeRef.current;
      if (base) {
        setCloudSincronizando(true);
        try {
          // Solo sube la sección de presupuestos (no todo el estado).
          await guardarCrmEnNube({ ...base, presupuestos: nuevos }, ["presupuestos"]);
          setCloudSyncError(null);
          if (baselineRef.current) {
            baselineRef.current.presupuestos = JSON.stringify(nuevos);
          }
        } catch (e) {
          setCloudSyncError(
            e instanceof Error ? e.message : "Error al guardar en la nube."
          );
        } finally {
          setCloudSincronizando(false);
        }
      }
      return token;
    },
    []
  );

  const cambiarEstadoPresupuesto = useCallback(
    (id: string, estado: EstadoPresupuesto): Presupuesto | null => {
      let actualizado: Presupuesto | null = null;
      const ahora = new Date().toISOString();
      setPresupuestos((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const extra: Partial<Presupuesto> = {};
          if (estado === "enviado") extra.enviadoEn = ahora;
          if (estado === "aceptado") extra.aceptadoEn = ahora;
          if (estado === "rechazado") extra.rechazadoEn = ahora;
          actualizado = {
            ...p,
            ...extra,
            estado,
            actualizadoEn: ahora,
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const agregarServicioCatalogo = useCallback(
    (s: Omit<ServicioCatalogo, "id">): ServicioCatalogo => {
      const nuevo: ServicioCatalogo = { ...s, id: nuevoIdServicio() };
      setCatalogoServicios((prev) => {
        // Si todavía no se ha personalizado, partimos del catálogo default
        // para no perder los servicios base al agregar el primero.
        const base = prev.length ? prev : [...CATALOGO_DEFAULT];
        return [...base, nuevo];
      });
      return nuevo;
    },
    []
  );

  const editarServicioCatalogo = useCallback(
    (id: string, cambios: Partial<Omit<ServicioCatalogo, "id">>) => {
      setCatalogoServicios((prev) => {
        const base = prev.length ? prev : [...CATALOGO_DEFAULT];
        return base.map((s) => (s.id === id ? { ...s, ...cambios } : s));
      });
    },
    []
  );

  const eliminarServicioCatalogo = useCallback((id: string) => {
    setCatalogoServicios((prev) => {
      const base = prev.length ? prev : [...CATALOGO_DEFAULT];
      return base.filter((s) => s.id !== id);
    });
  }, []);

  const setPrecioRegimen = useCallback(
    (clave: RegimenClave, precio: number) => {
      const limpio = Math.max(0, Math.round(Number(precio) || 0));
      setPreciosRegimen((prev) => {
        const sin = prev.filter((p) => p.clave !== clave);
        return [...sin, { clave, precio: limpio }];
      });
    },
    []
  );

  const aplicarDescuento = useCallback(
    (
      clienteId: number,
      periodoPago: Periodo,
      datos: { tipo: "monto" | "porcentaje"; valor: number; motivo: string }
    ): Cliente | null => {
      if (datos.valor <= 0 || !datos.motivo.trim()) return null;
      const anioStr = periodoAnioStr(periodoPago);
      const ahora = new Date().toISOString();
      const nuevo: Descuento = {
        id: nuevoIdDescuento(),
        mes: periodoPago.mes,
        anio: anioStr,
        tipo: datos.tipo,
        valor: datos.valor,
        motivo: datos.motivo.trim(),
        aplicadoEn: ahora,
      };
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          // Reemplaza si ya hay descuento ese mes (un descuento activo por mes).
          const restantes = (c.descuentos ?? []).filter(
            (d) => !(d.mes === periodoPago.mes && d.anio === anioStr)
          );
          const descuentos = [...restantes, nuevo];
          actualizado = {
            ...c,
            descuentos,
            estado: calcularEstado({ ...c, descuentos }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const eliminarDescuento = useCallback(
    (clienteId: number, descuentoId: string): Cliente | null => {
      let actualizado: Cliente | null = null;
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const descuentos = (c.descuentos ?? []).filter(
            (d) => d.id !== descuentoId
          );
          if (descuentos.length === (c.descuentos?.length ?? 0)) return c;
          actualizado = {
            ...c,
            descuentos,
            estado: calcularEstado({ ...c, descuentos }, getPeriodoHoy()),
          };
          return actualizado;
        })
      );
      return actualizado;
    },
    []
  );

  const getComprobantePeriodo = useCallback(
    (clienteId: number, p: Periodo) => findComprobante(comprobantes, clienteId, p),
    [comprobantes]
  );

  const getComprobantesCliente = useCallback(
    (clienteId: number) => listarComprobantesCliente(comprobantes, clienteId),
    [comprobantes]
  );

  const getComprobantesExtra = useCallback(
    (clienteId: number, extraEsperadoId: string) =>
      listarComprobantesExtra(comprobantes, clienteId, extraEsperadoId),
    [comprobantes]
  );

  const subirComprobante = useCallback(
    (
      clienteId: number,
      periodos: Periodo[],
      archivo: ArchivoAdjunto
    ): ComprobantePago => {
      if (periodos.length === 0) {
        throw new Error("Debe declarar al menos un periodo para el comprobante.");
      }
      const primero = periodos[0];
      const nuevo: ComprobantePago = {
        id: nuevoIdComprobante(),
        clienteId,
        mes: primero.mes,
        anio: primero.anio,
        periodos,
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
        visto: false,
        estado: "pendiente",
        ...(archivo.storagePath ? { storagePath: archivo.storagePath } : {}),
      };
      // Multi-comprobante: NO borramos los anteriores. El cliente puede subir varios.
      setComprobantes((prev) => [...prev, nuevo]);
      const labels = periodos
        .map((p) => periodoLabel(p))
        .join(", ");
      agregarNotificacion({
        tipo: "cobranza_cliente_subio_comprobante",
        destinatario: "admin",
        clienteId,
        periodo: primero,
        titulo: `💸 ${nombreCliente(clienteId)} subió comprobante · ${labels}`,
        detalle: "Ábrelo, revísalo y valida el pago para cerrar el ciclo.",
        href: `/cobranza?cliente=${clienteId}&filtro=comprobantes&revisar=1`,
      });
      return nuevo;
    },
    [agregarNotificacion, nombreCliente]
  );

  const subirComprobanteExtra = useCallback(
    (
      clienteId: number,
      extraEsperadoId: string,
      periodoPago: Periodo,
      monto: number,
      archivo: ArchivoAdjunto
    ): ComprobantePago => {
      if (monto <= 0) {
        throw new Error("El monto del comprobante debe ser mayor a cero.");
      }
      const cli = listaClientes.find((c) => c.id === clienteId);
      const extra = (cli?.extrasEsperados ?? []).find(
        (e) => e.id === extraEsperadoId
      );
      const nuevo: ComprobantePago = {
        id: nuevoIdComprobante(),
        clienteId,
        mes: periodoPago.mes,
        anio: periodoPago.anio,
        periodos: [periodoPago],
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
        visto: false,
        estado: "pendiente",
        extraEsperadoId,
        montoDeclarado: monto,
        conceptoExtra: extra?.concepto,
      };
      setComprobantes((prev) => [...prev, nuevo]);
      agregarNotificacion({
        tipo: "cobranza_cliente_subio_comprobante",
        destinatario: "admin",
        clienteId,
        periodo: periodoPago,
        titulo: `💸 ${nombreCliente(clienteId)} subió comprobante · ${
          extra?.concepto ?? "Trabajo adicional"
        }`,
        detalle:
          "Es un abono a trabajo adicional. Revísalo y valídalo para aplicar el pago.",
        href: `/cobranza?cliente=${clienteId}&filtro=comprobantes&revisar=1`,
      });
      return nuevo;
    },
    [agregarNotificacion, nombreCliente, listaClientes]
  );

  const marcarComprobanteVisto = useCallback((id: string) => {
    setComprobantes((prev) =>
      prev.map((c) => (c.id === id ? { ...c, visto: true } : c))
    );
  }, []);

  const validarComprobanteExtra = useCallback(
    (comprobanteId: string): ComprobantePago | null => {
      const comp = comprobantes.find((c) => c.id === comprobanteId);
      if (!comp || !comp.extraEsperadoId || comp.estado === "aceptado") {
        return null;
      }
      const monto = comp.montoDeclarado ?? 0;
      const abono = registrarAbonoExtraEsperado(
        comp.clienteId,
        comp.extraEsperadoId,
        { mes: comp.mes, anio: Number(comp.anio) },
        monto,
        "Abono validado desde comprobante del cliente."
      );
      if (!abono) return null;
      let actualizado: ComprobantePago | null = null;
      setComprobantes((prev) => {
        const next = prev.map((c) =>
          c.id === comprobanteId
            ? { ...c, estado: "aceptado" as const, visto: true }
            : c
        );
        actualizado = next.find((c) => c.id === comprobanteId) ?? null;
        return next;
      });
      agregarNotificacion({
        tipo: "cobranza_pago_validado",
        destinatario: "cliente",
        clienteId: comp.clienteId,
        periodo: { mes: comp.mes, anio: Number(comp.anio) },
        titulo: `🎉 ¡Tu pago de ${
          comp.conceptoExtra ?? "trabajo adicional"
        } fue validado!`,
        detalle: "Aplicamos tu abono. ¡Gracias por tu confianza!",
        href: "/portal/honorarios",
      });
      return actualizado;
    },
    [comprobantes, registrarAbonoExtraEsperado, agregarNotificacion]
  );

  const validarComprobantePago = useCallback(
    async (
      comprobanteId: string,
      opciones?: {
        enviarCorreo?: boolean;
        clienteActualizado?: Cliente;
        correoOpciones?: OpcionesCorreoEvento;
      }
    ): Promise<{
      comprobante: ComprobantePago | null;
      correo?: ResultadoEnvioCorreoEvento;
    }> => {
      let actualizado: ComprobantePago | null = null;
      let yaEstabaValidado = false;
      let snapshot: ComprobantePago | undefined;
      setComprobantes((prev) => {
        const existente = prev.find((c) => c.id === comprobanteId);
        if (!existente) return prev;
        snapshot = existente;
        yaEstabaValidado = existente.estado === "aceptado";
        const next = prev.map((c) =>
          c.id === existente.id
            ? { ...c, estado: "aceptado" as const, visto: true }
            : c
        );
        actualizado = next.find((c) => c.id === existente.id) ?? null;
        return next;
      });
      if (actualizado && !yaEstabaValidado && snapshot) {
        const periodoNotif = snapshot.periodos[0] ?? {
          mes: snapshot.mes,
          anio: Number(snapshot.anio),
        };
        agregarNotificacion({
          tipo: "cobranza_pago_validado",
          destinatario: "cliente",
          clienteId: snapshot.clienteId,
          periodo: periodoNotif,
          titulo: `🎉 ¡Tu pago de ${periodoLabel(periodoNotif)} fue validado!`,
          detalle:
            "Gracias por tu confianza. En un momento tu factura estará lista en tu portal.",
          href: "/portal/honorarios",
        });
        notificarCierreSiCorresponde(snapshot.clienteId, periodoNotif);

        const debeEnviarCorreo = opciones?.enviarCorreo === true;
        let correo: ResultadoEnvioCorreoEvento | undefined;
        if (debeEnviarCorreo) {
          const client =
            opciones?.clienteActualizado ??
            listaClientes.find((c) => c.id === snapshot!.clienteId);
          if (client?.email?.trim()) {
            const ligados = client.pagosRealizados.filter(
              (p) => p.comprobanteId === comprobanteId
            );
            const distribucionDesdePagos = ligados.map((p) => ({
              periodo: { mes: p.mes, anio: Number(p.anio) },
              monto: p.monto,
            }));
            const totalDesdePagos = distribucionDesdePagos.reduce(
              (s, d) => s + d.monto,
              0
            );
            const correoOpciones: OpcionesCorreoEvento =
              opciones?.correoOpciones ??
              (distribucionDesdePagos.length > 0
                ? {
                    montoPagado: totalDesdePagos,
                    distribucion: distribucionDesdePagos,
                  }
                : {});
            const periodoCorreo =
              opciones?.correoOpciones?.distribucion?.[0]?.periodo ??
              periodoNotif;
            correo = await notificarClientePagoValidado(
              client,
              periodoCorreo,
              correoOpciones
            );
          }
        }
        return { comprobante: actualizado, correo };
      }
      return { comprobante: actualizado };
    },
    [agregarNotificacion, notificarCierreSiCorresponde, listaClientes]
  );

  /** Quita todos los pagos del cliente que fueron registrados desde el comprobante indicado. */
  const removerPagosDelComprobante = useCallback(
    (clienteId: number, comprobanteId: string) => {
      setListaClientes((prev) =>
        prev.map((c) => {
          if (c.id !== clienteId) return c;
          const restantes = c.pagosRealizados.filter(
            (p) => p.comprobanteId !== comprobanteId
          );
          if (restantes.length === c.pagosRealizados.length) return c;
          return {
            ...c,
            pagosRealizados: restantes,
            estado: calcularEstado(
              { ...c, pagosRealizados: restantes },
              periodoHoy
            ),
          };
        })
      );
    },
    [periodoHoy]
  );

  const revertirValidacionComprobante = useCallback(
    (
      comprobanteId: string,
      opciones?: { revertirPagosVinculados?: boolean }
    ): ComprobantePago | null => {
      let actualizado: ComprobantePago | null = null;
      let snapshot: ComprobantePago | null = null;
      setComprobantes((prev) => {
        const existente = prev.find((c) => c.id === comprobanteId);
        if (!existente || existente.estado !== "aceptado") return prev;
        snapshot = existente;
        const next = prev.map((c) =>
          c.id === existente.id ? { ...c, estado: "pendiente" as const } : c
        );
        actualizado = next.find((c) => c.id === existente.id) ?? null;
        return next;
      });
      if (snapshot && opciones?.revertirPagosVinculados !== false) {
        removerPagosDelComprobante(
          (snapshot as ComprobantePago).clienteId,
          (snapshot as ComprobantePago).id
        );
      }
      return actualizado;
    },
    [removerPagosDelComprobante]
  );

  const eliminarComprobantePagoHonorarios = useCallback(
    (
      comprobanteId: string,
      opciones?: { notificarCliente?: boolean; revertirPagosVinculados?: boolean }
    ) => {
      let snapshot: ComprobantePago | null = null;
      setComprobantes((prev) => {
        const existente = prev.find((c) => c.id === comprobanteId);
        if (!existente) return prev;
        snapshot = existente;
        return prev.filter((c) => c.id !== comprobanteId);
      });
      if (snapshot && opciones?.revertirPagosVinculados !== false) {
        removerPagosDelComprobante(
          (snapshot as ComprobantePago).clienteId,
          (snapshot as ComprobantePago).id
        );
      }
      if (snapshot && opciones?.notificarCliente !== false) {
        const periodoNotif = (snapshot as ComprobantePago).periodos[0];
        agregarNotificacion({
          tipo: "cobranza_comprobante_rechazado",
          destinatario: "cliente",
          clienteId: (snapshot as ComprobantePago).clienteId,
          periodo: periodoNotif,
          titulo: `No pudimos validar tu comprobante de ${periodoLabel(periodoNotif)}`,
          detalle:
            "El pago no aparece en nuestra cuenta. Sube una captura clara del SPEI o escríbenos y lo revisamos contigo.",
          href: "/portal/honorarios#comprobante",
        });
      }
    },
    [agregarNotificacion, removerPagosDelComprobante]
  );

  const getFacturaPeriodo = useCallback(
    (clienteId: number, p: Periodo) => findFactura(facturas, clienteId, p),
    [facturas]
  );

  const subirFactura = useCallback(
    (
      clienteId: number,
      p: Periodo,
      archivo: ArchivoAdjunto,
      monto?: number
    ): FacturaPago => {
      const previo = findFactura(facturas, clienteId, p);
      const nuevo: FacturaPago = {
        id: nuevoIdFactura(),
        clienteId,
        mes: p.mes,
        anio: p.anio,
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
        ...(typeof monto === "number" && monto > 0 ? { monto } : {}),
        ...(archivo.storagePath ? { storagePath: archivo.storagePath } : {}),
        ...(previo?.correoEnviadoEn
          ? { correoEnviadoEn: previo.correoEnviadoEn }
          : {}),
      };
      setFacturas((prev) => [
        ...prev.filter(
          (f) =>
            !(
              f.clienteId === clienteId &&
              f.mes === p.mes &&
              f.anio === p.anio
            )
        ),
        nuevo,
      ]);
      agregarNotificacion({
        tipo: "cobranza_factura_disponible",
        destinatario: "cliente",
        clienteId,
        periodo: p,
        titulo: `🧾 ¡Tu factura de ${periodoLabel(p)} ya está lista!`,
        detalle: "Pasa a tu portal cuando gustes a descargarla. Gracias por tu confianza.",
        href: "/portal/honorarios",
      });
      notificarCierreSiCorresponde(clienteId, p);
      return nuevo;
    },
    [agregarNotificacion, notificarCierreSiCorresponde, facturas]
  );

  const enviarCorreoFactura = useCallback(
    async (
      clienteId: number,
      periodo: Periodo,
      facturaDirecta?: FacturaPago
    ): Promise<ResultadoEnvioCorreoEvento> => {
      const client = listaClientes.find((c) => c.id === clienteId);
      const factura =
        facturaDirecta ?? findFactura(facturas, clienteId, periodo);
      if (!client) {
        return { ok: false, error: "No se encontró el cliente." };
      }
      if (!factura || !facturaPdfDisponible(factura)) {
        return {
          ok: false,
          error: "Sube el PDF de la factura antes de enviar el correo.",
        };
      }
      const montoPagado =
        typeof factura.monto === "number" && factura.monto > 0
          ? factura.monto
          : getMontoPagado(client, periodo);
      try {
        const adjunto = await prepararAdjuntoFactura(factura);
        const correo = await enviarCorreoEventoResend(
          client,
          periodo,
          "pago_confirmado",
          {
            montoPagado: montoPagado > 0 ? montoPagado : undefined,
            folioFactura: folioDesdeArchivoFactura(
              factura.nombreArchivo,
              factura.dataUrl
            ),
            adjuntos: adjunto.adjuntos,
            storageAdjuntos: adjunto.storageAdjuntos,
          }
        );
        setFacturas((prev) =>
          prev.map((f) =>
            f.id === factura.id
              ? correo.ok
                ? {
                    ...f,
                    correoEnviadoEn: new Date().toISOString(),
                    correoError: undefined,
                  }
                : { ...f, correoError: correo.error }
              : f
          )
        );
        return correo;
      } catch (e) {
        const error =
          e instanceof Error ? e.message : "No se pudo enviar el correo.";
        setFacturas((prev) =>
          prev.map((f) => (f.id === factura.id ? { ...f, correoError: error } : f))
        );
        return { ok: false, error };
      }
    },
    [listaClientes, facturas]
  );

  const eliminarFactura = useCallback((id: string) => {
    setFacturas((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const getCumplimientoPeriodo = useCallback(
    (clienteId: number, p: Periodo) =>
      findCumplimiento(cumplimiento, clienteId, p),
    [cumplimiento]
  );

  const upsertCumplimiento = useCallback(
    (
      prev: RegistroCumplimiento[],
      clienteId: number,
      p: Periodo,
      patch: Partial<RegistroCumplimiento>
    ): RegistroCumplimiento[] => {
      const existente = findCumplimiento(prev, clienteId, p);
      const ahora = new Date().toISOString();
      if (existente) {
        return prev.map((r) =>
          r.id === existente.id
            ? { ...r, ...patch, actualizadoEn: ahora }
            : r
        );
      }
      const vacio = bloquesVacios();
      const nuevo: RegistroCumplimiento = {
        id: nuevoIdCumplimiento(),
        clienteId,
        mes: p.mes,
        anio: p.anio,
        montoImpuesto: patch.montoImpuesto ?? 0,
        fechaLimite: patch.fechaLimite ?? "",
        aplicaImss: patch.aplicaImss ?? false,
        federales: patch.federales ?? vacio.federales,
        imss: patch.imss ?? vacio.imss,
        estatales: patch.estatales ?? vacio.estatales,
        otros: patch.otros ?? [],
        actualizadoEn: ahora,
        ...patch,
      };
      return [...prev, nuevo];
    },
    []
  );

  const aplicarDocumentoEnRegistro = (
    base: RegistroCumplimiento,
    tipo: TipoDocumentoSingular,
    doc: RegistroCumplimiento["federales"]["declaracion"],
    lineaId?: string,
    slotIndex?: number,
    referenciaSat?: string
  ): RegistroCumplimiento => {
    const r = asegurarBloques({ ...base });

    const ponerEnSlot = (
      arr: NonNullable<RegistroCumplimiento["federales"]["declaracion"]>[],
      archivo: NonNullable<typeof doc>
    ) => {
      const next = [...arr];
      const slot =
        slotIndex !== undefined
          ? slotIndex
          : next.length < MAX_PDF_EMA_EBA
            ? next.length
            : MAX_PDF_EMA_EBA - 1;
      if (slot >= 0 && slot < MAX_PDF_EMA_EBA) {
        if (slot < next.length) next[slot] = archivo;
        else next.push(archivo);
      }
      return next.slice(0, MAX_PDF_EMA_EBA);
    };

    if (tipo === "declaracion") {
      r.federales = { ...r.federales, declaracion: doc };
    } else if (tipo === "ema" && doc) {
      r.imss = { ...r.imss, ema: ponerEnSlot(r.imss.ema, doc) };
    } else if (tipo === "eba" && doc) {
      r.imss = { ...r.imss, eba: ponerEnSlot(r.imss.eba, doc) };
    } else if (tipo === "sipare" || tipo === "imss") {
      r.imss = { ...r.imss, sipare: doc };
    } else if (tipo === "impuestos") {
      // Siempre una sola línea de captura SAT (desglose en conceptos).
      const consolidadas = consolidarFederalesLineasCaptura(r.federales.lineasCaptura);
      const baseLinea = consolidadas[0] ?? {
        id: nuevoIdLinea(),
        etiqueta: "Línea de captura",
        monto: 0,
        fechaLimite: r.fechaLimite,
      };
      const referencia =
        cuerpoLineaCapturaSat(referenciaSat ?? baseLinea.referencia ?? "") || undefined;
      r.federales = {
        ...r.federales,
        lineasCaptura: [{ ...baseLinea, documento: doc, referencia }],
      };
    } else if (tipo === "estatales") {
      const lineas = [...r.estatales.lineasCaptura];
      const idx = lineaId
        ? lineas.findIndex((l) => l.id === lineaId)
        : lineas.findIndex((l) => !l.documento);
      if (idx >= 0) {
        lineas[idx] = { ...lineas[idx], documento: doc };
      } else {
        lineas.push({
          id: nuevoIdLinea(),
          etiqueta: "Impuesto 3% nómina",
          monto: r.estatales.monto,
          fechaLimite: r.estatales.fechaLimite,
          documento: doc,
        });
      }
      r.estatales = { ...r.estatales, lineasCaptura: lineas };
    } else if (tipo === "otros" && doc) {
      r.otros = [...r.otros, doc];
    }
    r.montoImpuesto = getTotalImpuestos(r);
    r.fechaLimite = getFechaLimitePrincipal(r);
    r.aplicaImss = r.imss.activo;
    return r;
  };

  const subirDocumentoCumplimiento = useCallback(
    (
      clienteId: number,
      p: Periodo,
      tipo: TipoDocumentoSingular,
      archivo: ArchivoAdjunto,
      _metadata?: MetadataCumplimiento,
      lineaId?: string,
      slotIndex?: number,
      referenciaSat?: string
    ): RegistroCumplimiento => {
      const doc = {
        id: nuevoIdDocumento(),
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
        ...(archivo.storagePath ? { storagePath: archivo.storagePath } : {}),
      };
      let resultado: RegistroCumplimiento | undefined;
      let categoriasReciensCompletadas: CategoriaId[] = [];
      let cierreSinPago = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const ahora = new Date().toISOString();
        if (!existente) {
          const vacio = bloquesVacios();
          const nuevo = aplicarDocumentoEnRegistro(
            {
              id: nuevoIdCumplimiento(),
              clienteId,
              mes: p.mes,
              anio: p.anio,
              montoImpuesto: 0,
              fechaLimite: "",
              aplicaImss: false,
              federales: vacio.federales,
              imss: vacio.imss,
              estatales: vacio.estatales,
              otros: [],
              actualizadoEn: ahora,
            },
            tipo,
            doc,
            lineaId,
            slotIndex,
            referenciaSat
          );
          nuevo.actualizadoEn = ahora;
          resultado = nuevo;
          categoriasReciensCompletadas = (
            ["federales", "imss", "estatales"] as CategoriaId[]
          ).filter((cat) => documentosCategoriaCompletos(nuevo, cat));
          return [...prev, nuevo];
        }
        const actualizado = aplicarDocumentoEnRegistro(
          existente,
          tipo,
          doc,
          lineaId,
          slotIndex,
          referenciaSat
        );
        actualizado.actualizadoEn = ahora;
        const next = prev.map((r) => (r.id === existente.id ? actualizado : r));
        resultado = actualizado;
        const yaCerradoSinPagoAntes =
          !!existente.sinPagoImpuestos &&
          categoriaTieneAlgunDocumento(existente, "federales");
        cierreSinPago =
          !!actualizado.sinPagoImpuestos &&
          tipo === "declaracion" &&
          categoriaTieneAlgunDocumento(actualizado, "federales") &&
          !yaCerradoSinPagoAntes;
        categoriasReciensCompletadas = (
          ["federales", "imss", "estatales"] as CategoriaId[]
        ).filter(
          (cat) =>
            documentosCategoriaCompletos(actualizado, cat) &&
            !documentosCategoriaCompletos(existente, cat)
        );
        return next;
      });
      const nombre = nombreCliente(clienteId);
      if (cierreSinPago) {
        agregarNotificacion({
          tipo: "admin_sin_pago",
          destinatario: "admin",
          clienteId,
          periodo: p,
        titulo: `🎯 Cerrado en ceros · ${nombre} · ${periodoLabel(p)}`,
        detalle: "Declaración subida. Flujo marcado como completado.",
          href: "/cumplimiento",
        });
        notificarCierreSiCorresponde(clienteId, p);
      } else {
        for (const cat of categoriasReciensCompletadas) {
          agregarNotificacion({
            tipo: "admin_documentos_listos",
            destinatario: "admin",
            clienteId,
            periodo: p,
            categoria: cat,
            titulo: `📑 Docs publicados · ${nombre} · ${CATEGORIA_META[cat].label} ${periodoLabel(p)}`,
            detalle: "Declaración y línea de captura listas en el portal.",
            href: "/cumplimiento",
          });
        }
        const cli = listaClientes.find((c) => c.id === clienteId);
        const avisarCliente = cli
          ? categoriaAplicaCliente(cli, "federales")
            ? categoriasReciensCompletadas.includes("federales")
            : categoriasReciensCompletadas.length > 0
          : categoriasReciensCompletadas.includes("federales");
        if (avisarCliente) {
          const montoFmt = formatMontoImpuesto(resultado?.montoImpuesto ?? 0);
          const fechaLim = resultado?.fechaLimite?.trim()
            ? formatFechaLimiteImpuesto(resultado.fechaLimite)
            : "";
          agregarNotificacion({
            tipo: "admin_documentos_listos",
            destinatario: "cliente",
            clienteId,
            periodo: p,
            titulo: `💰 Impuestos listos · ${montoFmt}`,
            detalle: fechaLim
              ? `Ya subimos tu declaración y línea de captura. Paga antes del ${fechaLim}.`
              : `Ya subimos tu declaración y línea de captura · ${periodoLabel(p)}`,
            href: hrefDeclaraciones(p),
          });
        }
      }
      return resultado!;
    },
    [agregarNotificacion, listaClientes, nombreCliente, notificarCierreSiCorresponde]
  );

  const actualizarMetadataCumplimiento = useCallback(
    (
      clienteId: number,
      p: Periodo,
      metadata: MetadataCumplimiento
    ): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        const next = upsertCumplimiento(prev, clienteId, p, {
          montoImpuesto: metadata.montoImpuesto,
          fechaLimite: metadata.fechaLimite,
        });
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      return resultado;
    },
    [upsertCumplimiento]
  );

  const eliminarDocumentoCumplimiento = useCallback(
    (
      clienteId: number,
      p: Periodo,
      tipo: TipoDocumentoSingular,
      lineaId?: string,
      slotIndex?: number
    ) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        let actualizado = asegurarBloques({ ...existente });
        if (tipo === "declaracion") {
          actualizado.federales = { ...actualizado.federales, declaracion: undefined };
        } else if (tipo === "ema") {
          actualizado.imss = {
            ...actualizado.imss,
            ema:
              slotIndex !== undefined
                ? actualizado.imss.ema.filter((_, i) => i !== slotIndex)
                : [],
          };
        } else if (tipo === "eba") {
          actualizado.imss = {
            ...actualizado.imss,
            eba:
              slotIndex !== undefined
                ? actualizado.imss.eba.filter((_, i) => i !== slotIndex)
                : [],
          };
        } else if (tipo === "sipare" || tipo === "imss") {
          actualizado.imss = { ...actualizado.imss, sipare: undefined };
        } else if (tipo === "impuestos") {
          const consolidadas = consolidarFederalesLineasCaptura(
            actualizado.federales.lineasCaptura
          );
          actualizado.federales = {
            ...actualizado.federales,
            lineasCaptura: consolidadas.map((l) => ({
              ...l,
              documento: undefined,
              referencia: undefined,
            })),
          };
        } else if (tipo === "estatales") {
          actualizado.estatales = {
            ...actualizado.estatales,
            lineasCaptura: actualizado.estatales.lineasCaptura.map((l) =>
              !lineaId || l.id === lineaId ? { ...l, documento: undefined } : l
            ),
          };
        }
        actualizado.actualizadoEn = new Date().toISOString();
        if (!registroPersistible(actualizado)) {
          return prev.filter((r) => r.id !== existente.id);
        }
        return prev.map((r) => (r.id === existente.id ? actualizado : r));
      });
    },
    []
  );

  const eliminarPreviewImpuestos = useCallback((clienteId: number, p: Periodo) => {
    setCumplimiento((prev) => {
      const next = prev.filter(
        (r) =>
          !(
            r.clienteId === clienteId &&
            r.mes === p.mes &&
            r.anio === p.anio
          )
      );
      return next;
    });
  }, []);

  const agregarArchivoNomina = useCallback(
    (clienteId: number, p: Periodo, archivo: ArchivoAdjunto): RegistroCumplimiento => {
      const doc = {
        id: nuevoIdDocumento(),
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
      };
      let resultado: RegistroCumplimiento | undefined;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const vacio = bloquesVacios();
        const base = existente
          ? asegurarBloques(existente)
          : ({
              id: nuevoIdCumplimiento(),
              clienteId,
              mes: p.mes,
              anio: p.anio,
              montoImpuesto: 0,
              fechaLimite: "",
              aplicaImss: false,
              federales: vacio.federales,
              imss: vacio.imss,
              estatales: vacio.estatales,
              otros: [],
              actualizadoEn: new Date().toISOString(),
            } satisfies RegistroCumplimiento);
        const actualizado: RegistroCumplimiento = {
          ...base,
          estatales: {
            ...base.estatales,
            nominas: [...base.estatales.nominas, doc],
          },
          actualizadoEn: new Date().toISOString(),
        };
        const next = existente
          ? prev.map((r) => (r.id === existente.id ? actualizado : r))
          : [...prev, actualizado];
        resultado = actualizado;
        return next;
      });
      return resultado!;
    },
    []
  );

  const eliminarArchivoNomina = useCallback(
    (clienteId: number, p: Periodo, archivoId: string) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        const base = asegurarBloques(existente);
        const actualizado: RegistroCumplimiento = {
          ...base,
          estatales: {
            ...base.estatales,
            nominas: base.estatales.nominas.filter((d) => d.id !== archivoId),
          },
          actualizadoEn: new Date().toISOString(),
        };
        if (!registroPersistible(actualizado)) {
          return prev.filter((r) => r.id !== existente.id);
        }
        return prev.map((r) => (r.id === existente.id ? actualizado : r));
      });
    },
    []
  );

  const agregarDocumentoOtros = useCallback(
    (clienteId: number, p: Periodo, archivo: ArchivoAdjunto): RegistroCumplimiento => {
      return subirDocumentoCumplimiento(clienteId, p, "otros", archivo);
    },
    [subirDocumentoCumplimiento]
  );

  const eliminarDocumentoOtros = useCallback(
    (clienteId: number, p: Periodo, archivoId: string) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        const base = asegurarBloques(existente);
        const actualizado: RegistroCumplimiento = {
          ...base,
          otros: base.otros.filter((d) => d.id !== archivoId),
          actualizadoEn: new Date().toISOString(),
        };
        if (!registroPersistible(actualizado)) {
          return prev.filter((r) => r.id !== existente.id);
        }
        return prev.map((r) => (r.id === existente.id ? actualizado : r));
      });
    },
    []
  );

  const publicarPreviewImpuestos = useCallback(
    (clienteId: number, p: Periodo, datos: PreviewImpuestosInput): RegistroCumplimiento => {
      const ahora = new Date().toISOString();
      const cliente = listaClientes.find((c) => c.id === clienteId);
      const cats = cliente ? categoriasHabilitadasCliente(cliente) : (["federales", "imss", "estatales"] as CategoriaId[]);
      let resultado: RegistroCumplimiento | undefined;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        // Si el cliente ya validó, al ajustar montos pedimos revalidación —
        // pero NUNCA borramos PDFs ni comprobantes (bug histórico).
        const reiniciarValidacionCliente = !!existente?.clienteConfirmoPreviewEn;
        const base = existente ? asegurarBloques(existente) : null;

        const federales = {
          declaracion: base?.federales.declaracion,
          lineasCaptura: cats.includes("federales") && datos.federales.length > 0
            ? (() => {
                const conceptos = datos.federales.map((l) => ({
                  etiqueta: l.etiqueta.trim() || "Impuestos federales",
                  monto: l.monto,
                  aFavor: l.aFavor === true,
                }));
                const total = conceptos.reduce(
                  (s, c) => s + (c.aFavor ? 0 : c.monto),
                  0
                );
                const fechaLimite =
                  datos.federales.find((l) => l.fechaLimite.trim())?.fechaLimite.trim() ??
                  "";
                // Una sola línea de captura SAT: se preserva el PDF si ya existía.
                const docPrevio = base?.federales.lineasCaptura.find(
                  (x) => !!x.documento
                )?.documento;
                const idPrevio = base?.federales.lineasCaptura[0]?.id;
                return [
                  {
                    id: idPrevio ?? nuevoIdLinea(),
                    etiqueta: "Línea de captura",
                    monto: total,
                    fechaLimite,
                    conceptos,
                    documento: docPrevio,
                  },
                ];
              })()
            : [],
        };

        const imssActivo = cats.includes("imss") && datos.imss.activo;
        const imss = {
          activo: imssActivo,
          monto: imssActivo ? datos.imss.monto : 0,
          fechaLimite: imssActivo ? datos.imss.fechaLimite : "",
          ema: base?.imss.ema ?? [],
          eba: base?.imss.eba ?? [],
          sipare: base?.imss.sipare,
        };

        const estatalesActivo = cats.includes("estatales") && datos.estatales.activo;
        let estatalesLineas = base?.estatales.lineasCaptura ?? [];
        if (
          estatalesActivo &&
          datos.estatales.monto > 0 &&
          datos.estatales.fechaLimite
        ) {
          if (estatalesLineas.length === 0) {
            estatalesLineas = [
              {
                id: nuevoIdLinea(),
                etiqueta: "Impuestos estatales",
                monto: datos.estatales.monto,
                fechaLimite: datos.estatales.fechaLimite,
              },
            ];
          } else {
            // Actualiza montos/fechas sin tocar PDFs ya subidos.
            estatalesLineas = estatalesLineas.map((l, idx) =>
              idx === 0
                ? {
                    ...l,
                    monto: datos.estatales.monto,
                    fechaLimite: datos.estatales.fechaLimite,
                  }
                : l
            );
          }
        }
        const estatales = {
          activo: estatalesActivo,
          monto: estatalesActivo ? datos.estatales.monto : 0,
          fechaLimite: estatalesActivo ? datos.estatales.fechaLimite : "",
          nominas: base?.estatales.nominas ?? [],
          lineasCaptura: estatalesLineas,
        };

        const actualizado: RegistroCumplimiento = {
          ...(base ?? {}),
          id: existente?.id ?? nuevoIdCumplimiento(),
          clienteId,
          mes: p.mes,
          anio: p.anio,
          federales,
          imss,
          estatales,
          otros: base?.otros ?? [],
          montoImpuesto: 0,
          fechaLimite: "",
          aplicaImss: imssActivo,
          extemporaneo: base?.extemporaneo ?? {},
          previewPublicadoEn: ahora,
          previewNotificadoEn: existente?.previewNotificadoEn,
          clienteConfirmoPreviewEn: reiniciarValidacionCliente
            ? undefined
            : existente?.clienteConfirmoPreviewEn,
          clientePidioLineaCapturaEn: reiniciarValidacionCliente
            ? undefined
            : existente?.clientePidioLineaCapturaEn,
          clienteDudaPrevioEn: reiniciarValidacionCliente
            ? undefined
            : existente?.clienteDudaPrevioEn,
          previewValidacionCategorias: reiniciarValidacionCliente
            ? undefined
            : existente?.previewValidacionCategorias,
          comprobantePago: existente?.comprobantePago,
          comprobantePagoSubidoEn: existente?.comprobantePagoSubidoEn,
          comprobantePagoCategorias: existente?.comprobantePagoCategorias,
          comprobantePagoCategoriasSubidoEn:
            existente?.comprobantePagoCategoriasSubidoEn,
          pagoValidadoCategorias: existente?.pagoValidadoCategorias,
          pagoMarcadoManualCategorias: existente?.pagoMarcadoManualCategorias,
          notificadoEn: existente?.notificadoEn,
          preLimiteEnviadoEn: existente?.preLimiteEnviadoEn,
          recordatorioLimiteEnviadoEn: existente?.recordatorioLimiteEnviadoEn,
          ultimoCorreoTipo: existente?.ultimoCorreoTipo,
          actualizadoEn: ahora,
        };

        const conTotales = asegurarBloques(actualizado);
        conTotales.montoImpuesto = getTotalImpuestos(conTotales);
        conTotales.fechaLimite = getFechaLimitePrincipal(conTotales);

        const next = existente
          ? prev.map((r) => (r.id === existente.id ? conTotales : r))
          : [...prev, conTotales];
        resultado = conTotales;
        return next;
      });
      const nombre = nombreCliente(clienteId);
      const montoFmt = formatMontoImpuesto(resultado?.montoImpuesto ?? 0);
      const fechaLim = resultado?.fechaLimite?.trim()
        ? formatFechaLimiteImpuesto(resultado.fechaLimite)
        : "";
      agregarNotificacion({
        tipo: "admin_previo_publicado",
        destinatario: "admin",
        clienteId,
        periodo: p,
        titulo: `Preliminar publicado · ${nombre} · ${periodoLabel(p)}`,
        detalle: `${montoFmt}${fechaLim ? ` · vence ${fechaLim}` : ""}`,
        href: "/cumplimiento",
      });
      return resultado!;
    },
    [listaClientes, agregarNotificacion, nombreCliente]
  );

  const marcarPreviewNotificado = useCallback((clienteId: number, p: Periodo) => {
    setCumplimiento((prev) => {
      const existente = findCumplimiento(prev, clienteId, p);
      if (!existente) return prev;
      return prev.map((r) =>
        r.id === existente.id
          ? { ...r, previewNotificadoEn: new Date().toISOString() }
          : r
      );
    });
  }, []);

  const marcarContabilidadIniciada = useCallback(
    (clienteId: number, p: Periodo) => {
      const ahora = new Date().toISOString();
      let yaEstaba = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (existente) {
          yaEstaba = !!existente.contabilidadIniciadaEn;
          if (yaEstaba) return prev;
          return prev.map((r) =>
            r.id === existente.id
              ? {
                  ...r,
                  contabilidadIniciadaEn: ahora,
                  actualizadoEn: ahora,
                }
              : r
          );
        }
        const vacio = bloquesVacios();
        const nuevo: RegistroCumplimiento = {
          id: nuevoIdCumplimiento(),
          clienteId,
          mes: p.mes,
          anio: p.anio,
          montoImpuesto: 0,
          fechaLimite: "",
          aplicaImss: false,
          federales: vacio.federales,
          imss: vacio.imss,
          estatales: vacio.estatales,
          otros: [],
          contabilidadIniciadaEn: ahora,
          actualizadoEn: ahora,
        };
        return [...prev, nuevo];
      });
      if (yaEstaba) return;
      const nombre = nombreCliente(clienteId);
      agregarNotificacion({
        tipo: "admin_contabilidad_iniciada",
        destinatario: "cliente",
        clienteId,
        periodo: p,
        titulo: `⚙️ Ya estamos trabajando en tu contabilidad de ${periodoLabel(p)}`,
        detalle:
          "Te avisamos cuando tu declaración y línea de captura estén listas.",
        href: hrefDeclaraciones(p),
      });
      agregarNotificacion({
        tipo: "admin_contabilidad_iniciada",
        destinatario: "admin",
        clienteId,
        periodo: p,
        titulo: `⚙️ Contabilidad iniciada · ${nombre} · ${periodoLabel(p)}`,
        detalle: "Pendiente publicar el preliminar.",
        href: "/cumplimiento",
      });
    },
    [agregarNotificacion, nombreCliente]
  );

  const revertirContabilidadIniciada = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.contabilidadIniciadaEn) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                contabilidadIniciadaEn: undefined,
                actualizadoEn: new Date().toISOString(),
              }
            : r
        );
      });
    },
    []
  );

  const guardarCierreContable = useCallback(
    (
      clienteId: number,
      p: Periodo,
      datos: { ingresos: number; gastos: number; ventasExentas?: number }
    ) => {
      const ahora = new Date().toISOString();
      const redondear = (n: number) => Math.max(0, Math.round(n * 100) / 100);
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const cierre = {
          ingresos: redondear(datos.ingresos),
          gastos: redondear(datos.gastos),
          ventasExentas:
            datos.ventasExentas != null && datos.ventasExentas > 0
              ? redondear(datos.ventasExentas)
              : undefined,
          capturadoEn: ahora,
        };
        if (existente) {
          return prev.map((r) =>
            r.id === existente.id
              ? { ...r, cierreContable: cierre, actualizadoEn: ahora }
              : r
          );
        }
        const vacio = bloquesVacios();
        const nuevo: RegistroCumplimiento = {
          id: nuevoIdCumplimiento(),
          clienteId,
          mes: p.mes,
          anio: p.anio,
          montoImpuesto: 0,
          fechaLimite: "",
          aplicaImss: false,
          federales: vacio.federales,
          imss: vacio.imss,
          estatales: vacio.estatales,
          otros: [],
          cierreContable: cierre,
          actualizadoEn: ahora,
        };
        return [...prev, nuevo];
      });
    },
    []
  );

  const revertirCierreContable = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.cierreContable) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                cierreContable: undefined,
                actualizadoEn: new Date().toISOString(),
              }
            : r
        );
      });
    },
    []
  );

  const revertirPreviewPublicado = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                previewPublicadoEn: undefined,
                previewNotificadoEn: undefined,
                clienteConfirmoPreviewEn: undefined,
                clientePidioLineaCapturaEn: undefined,
                clienteDudaPrevioEn: undefined,
                actualizadoEn: new Date().toISOString(),
              }
            : r
        );
      });
    },
    []
  );

  const revertirConfirmacionPreview = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.clienteConfirmoPreviewEn) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                clienteConfirmoPreviewEn: undefined,
                actualizadoEn: new Date().toISOString(),
              }
            : r
        );
      });
    },
    []
  );

  const marcarSinPagoImpuestos = useCallback(
    (
      clienteId: number,
      p: Periodo,
      motivo?: "sin_operaciones" | "saldo_favor" | "otro"
    ) => {
      const ahora = new Date().toISOString();
      let yaEstaba = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const lineaCero = {
          id: nuevoIdLinea(),
          etiqueta: "Línea de captura",
          monto: 0,
          fechaLimite: "",
        };
        if (existente) {
          yaEstaba = !!existente.sinPagoImpuestos;
          if (yaEstaba) return prev;
          const base = asegurarBloques(existente);
          return prev.map((r) =>
            r.id === existente.id
              ? {
                  ...r,
                  sinPagoImpuestos: true,
                  sinPagoMarcadoEn: ahora,
                  sinPagoMotivo: motivo,
                  previewPublicadoEn: undefined,
                  clienteConfirmoPreviewEn: undefined,
                  clientePidioLineaCapturaEn: undefined,
                  clienteDudaPrevioEn: undefined,
                  previewValidacionCategorias: undefined,
                  montoImpuesto: 0,
                  fechaLimite: "",
                  federales: {
                    ...base.federales,
                    lineasCaptura:
                      base.federales.lineasCaptura.length > 0
                        ? base.federales.lineasCaptura
                        : [lineaCero],
                  },
                  actualizadoEn: ahora,
                }
              : r
          );
        }
        const vacio = bloquesVacios();
        const nuevo: RegistroCumplimiento = {
          id: nuevoIdCumplimiento(),
          clienteId,
          mes: p.mes,
          anio: p.anio,
          montoImpuesto: 0,
          fechaLimite: "",
          aplicaImss: false,
          federales: { ...vacio.federales, lineasCaptura: [lineaCero] },
          imss: vacio.imss,
          estatales: vacio.estatales,
          otros: [],
          sinPagoImpuestos: true,
          sinPagoMarcadoEn: ahora,
          sinPagoMotivo: motivo,
          actualizadoEn: ahora,
        };
        return [...prev, nuevo];
      });
      if (yaEstaba) return;
      const nombre = nombreCliente(clienteId);
      agregarNotificacion({
        tipo: "admin_sin_pago",
        destinatario: "admin",
        clienteId,
        periodo: p,
        titulo: `🙌 Sin pago · ${nombre} · ${periodoLabel(p)}`,
        detalle: "Pendiente subir la declaración al SAT.",
        href: "/cumplimiento",
      });
    },
    [agregarNotificacion, nombreCliente]
  );

  const revertirSinPagoImpuestos = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.sinPagoImpuestos) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                sinPagoImpuestos: false,
                sinPagoMarcadoEn: undefined,
                sinPagoMotivo: undefined,
                actualizadoEn: new Date().toISOString(),
              }
            : r
        );
      });
    },
    []
  );

  const actualizarSaldoFavor = useCallback(
    (
      clienteId: number,
      p: Periodo,
      saldo: {
        activo: boolean;
        lineas?: { etiqueta: string; monto: number }[];
      }
    ) => {
      const ahora = new Date().toISOString();
      const limpiar = (n?: number): number => {
        const v = Number(n);
        if (!Number.isFinite(v) || v < 0) return 0;
        return Math.round(v * 100) / 100;
      };
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const lineas = (saldo.lineas ?? []).map((l) => ({
          etiqueta: l.etiqueta.trim() || "ISR",
          monto: limpiar(l.monto),
        }));
        const patch: Partial<RegistroCumplimiento> = {
          saldoFavor: saldo.activo
            ? {
                activo: true,
                lineas,
                capturadoEn: ahora,
              }
            : undefined,
        };
        if (existente?.sinPagoImpuestos) {
          patch.sinPagoMotivo = saldo.activo
            ? "saldo_favor"
            : existente.sinPagoMotivo === "saldo_favor"
              ? undefined
              : existente.sinPagoMotivo;
        }
        return upsertCumplimiento(prev, clienteId, p, patch);
      });
    },
    [upsertCumplimiento]
  );

  const marcarVencimientoNotificado = useCallback(
    (clienteId: number, p: Periodo, categoria: CategoriaId) => {
      const ahora = new Date().toISOString();
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        if (existente.vencimientoNotificadoEn?.[categoria]) return prev;
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                vencimientoNotificadoEn: {
                  ...(r.vencimientoNotificadoEn ?? {}),
                  [categoria]: ahora,
                },
                actualizadoEn: ahora,
              }
            : r
        );
      });
    },
    []
  );


  const aplicarValidacionPreview = useCallback(
    (
      reg: RegistroCumplimiento,
      clienteId: number,
      categorias: CategoriaId[]
    ): RegistroCumplimiento => {
      const ahora = new Date().toISOString();
      const cliente = listaClientes.find((c) => c.id === clienteId);
      const bloques = asegurarBloques(reg);
      const pendientes = cliente
        ? categoriasConPagoEnPreview(cliente, bloques)
        : categorias;
      const validacion: Partial<Record<CategoriaId, string>> = {
        ...reg.previewValidacionCategorias,
      };
      for (const cat of categorias) {
        validacion[cat] = ahora;
      }
      const todasValidadas = pendientes.every((cat) => !!validacion[cat]);
      return {
        ...reg,
        previewValidacionCategorias: validacion,
        clienteConfirmoPreviewEn: todasValidadas
          ? ahora
          : reg.clienteConfirmoPreviewEn,
        actualizadoEn: ahora,
      };
    },
    [listaClientes]
  );

  const confirmarPreviewCliente = useCallback(
    (clienteId: number, p: Periodo): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      let yaCompletoAntes = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        yaCompletoAntes = !!existente.clienteConfirmoPreviewEn;
        const cliente = listaClientes.find((c) => c.id === clienteId);
        const cats = cliente
          ? categoriasConPagoEnPreview(cliente, asegurarBloques(existente))
          : (["federales", "imss", "estatales"] as CategoriaId[]);
        const next = prev.map((r) =>
          r.id === existente.id
            ? aplicarValidacionPreview(r, clienteId, cats)
            : r
        );
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      const r1 = resultado as RegistroCumplimiento | null;
      if (r1?.clienteConfirmoPreviewEn && !yaCompletoAntes) {
        agregarNotificacion({
          tipo: "cliente_previo_validado",
          destinatario: "admin",
          clienteId,
          periodo: p,
          titulo: `👁️ ${nombreCliente(clienteId)} revisó el previo · ${periodoLabel(p)}`,
          detalle: "El cliente ya vio los montos. Puedes continuar con documentos fiscales.",
          href: "/cumplimiento",
        });
      }
      return resultado;
    },
    [aplicarValidacionPreview, listaClientes, agregarNotificacion, nombreCliente]
  );

  const pedirLineaCapturaCliente = useCallback(
    (clienteId: number, p: Periodo): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      let yaPedida = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        yaPedida = !!existente.clientePidioLineaCapturaEn;
        const ahora = new Date().toISOString();
        const cliente = listaClientes.find((c) => c.id === clienteId);
        const cats = cliente
          ? categoriasConPagoEnPreview(cliente, asegurarBloques(existente))
          : (["federales", "imss", "estatales"] as CategoriaId[]);
        const next = prev.map((r) => {
          if (r.id !== existente.id) return r;
          const validado = aplicarValidacionPreview(r, clienteId, cats);
          return {
            ...validado,
            clientePidioLineaCapturaEn: r.clientePidioLineaCapturaEn ?? ahora,
            clienteDudaPrevioEn: undefined,
            actualizadoEn: ahora,
          };
        });
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      if (!yaPedida && resultado) {
        agregarNotificacion({
          tipo: "cliente_previo_validado",
          destinatario: "admin",
          clienteId,
          periodo: p,
          escalamientoClave: "linea_captura",
          titulo: `📥 ${nombreCliente(clienteId)} pidió su línea de captura · ${periodoLabel(p)}`,
          detalle:
            "El cliente quiere declaración y línea de captura. Continúa en el paso 5.",
          href: "/cumplimiento",
        });
      }
      return resultado;
    },
    [aplicarValidacionPreview, listaClientes, agregarNotificacion, nombreCliente]
  );

  const marcarDudaPrevioCliente = useCallback(
    (clienteId: number, p: Periodo): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      let yaPausado = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        yaPausado = !!existente.clienteDudaPrevioEn;
        if (yaPausado) {
          resultado = existente;
          return prev;
        }
        const ahora = new Date().toISOString();
        const next = prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                clienteDudaPrevioEn: ahora,
                actualizadoEn: ahora,
              }
            : r
        );
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      return resultado;
    },
    []
  );

  const liberarDudaPrevioAdmin = useCallback(
    (clienteId: number, p: Periodo): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        const ahora = new Date().toISOString();
        const cliente = listaClientes.find((c) => c.id === clienteId);
        const cats = cliente
          ? categoriasConPagoEnPreview(cliente, asegurarBloques(existente))
          : (["federales", "imss", "estatales"] as CategoriaId[]);
        const next = prev.map((r) => {
          if (r.id !== existente.id) return r;
          const validado = aplicarValidacionPreview(r, clienteId, cats);
          return {
            ...validado,
            clienteDudaPrevioEn: undefined,
            actualizadoEn: ahora,
          };
        });
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      return resultado;
    },
    [aplicarValidacionPreview, listaClientes]
  );

  const confirmarPreviewCategoria = useCallback(
    (
      clienteId: number,
      p: Periodo,
      categoria: CategoriaId
    ): RegistroCumplimiento | null => {
      let resultado: RegistroCumplimiento | null = null;
      let yaCompletoAntes = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.previewPublicadoEn) return prev;
        yaCompletoAntes = !!existente.clienteConfirmoPreviewEn;
        const next = prev.map((r) =>
          r.id === existente.id
            ? aplicarValidacionPreview(r, clienteId, [categoria])
            : r
        );
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      const r2 = resultado as RegistroCumplimiento | null;
      if (r2?.clienteConfirmoPreviewEn && !yaCompletoAntes) {
        agregarNotificacion({
          tipo: "cliente_previo_validado",
          destinatario: "admin",
          clienteId,
          periodo: p,
          titulo: `👁️ ${nombreCliente(clienteId)} revisó el previo · ${periodoLabel(p)}`,
          detalle: "El cliente ya vio los montos. Puedes continuar con documentos fiscales.",
          href: "/cumplimiento",
        });
      }
      return resultado;
    },
    [aplicarValidacionPreview, agregarNotificacion, nombreCliente]
  );

  const subirComprobantePagoImpuestos = useCallback(
    (
      clienteId: number,
      p: Periodo,
      archivo: ArchivoAdjunto
    ): RegistroCumplimiento | null => {
      const doc = {
        id: nuevoIdDocumento(),
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
      };
      let resultado: RegistroCumplimiento | null = null;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        const ahora = new Date().toISOString();
        const reg = asegurarBloques(existente);
        const cliente = listaClientes.find((c) => c.id === clienteId);
        const cats = cliente
          ? categoriasHabilitadasCliente(cliente)
          : (["federales", "imss", "estatales"] as CategoriaId[]);

        const next = prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                comprobantePago: doc,
                comprobantePagoSubidoEn: ahora,
                actualizadoEn: ahora,
              }
            : r
        );
        resultado = findCumplimiento(next, clienteId, p) ?? null;

        if (cliente && resultado) {
          const nuevas: PagoImpuestoHistorial[] = [];
          for (const cat of cats) {
            const montoExt = resultado.extemporaneo?.[cat]?.lineas[0]?.monto;
            const monto =
              montoExt ??
              getSubtotalCategoria(reg, cat);
            if (monto <= 0) continue;
            const fecha =
              resultado.extemporaneo?.[cat]?.lineas[0]?.fechaLimite ??
              reg.fechaLimite;
            nuevas.push(
              crearEntradaHistorial(clienteId, cat, p, monto, fecha, ahora)
            );
          }
          if (nuevas.length) {
            setHistorialImpuestos((h) =>
              nuevas.reduce((acc, e) => upsertHistorialEntry(acc, e), h)
            );
          }
        }

        return next;
      });
      return resultado;
    },
    [listaClientes]
  );

  const subirComprobantePagoCategoria = useCallback(
    (
      clienteId: number,
      p: Periodo,
      categoria: CategoriaId,
      archivo: ArchivoAdjunto
    ): RegistroCumplimiento | null => {
      const doc = {
        id: nuevoIdDocumento(),
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: new Date().toISOString(),
      };
      let resultado: RegistroCumplimiento | null = null;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const ahora = new Date().toISOString();
        if (!existente) {
          const vacio = bloquesVacios();
          const nuevo: RegistroCumplimiento = {
            id: nuevoIdCumplimiento(),
            clienteId,
            mes: p.mes,
            anio: p.anio,
            montoImpuesto: 0,
            fechaLimite: "",
            aplicaImss: false,
            federales: vacio.federales,
            imss: vacio.imss,
            estatales: vacio.estatales,
            otros: [],
            comprobantePagoCategorias: { [categoria]: doc },
            comprobantePagoCategoriasSubidoEn: { [categoria]: ahora },
            actualizadoEn: ahora,
          };
          resultado = nuevo;
          return [...prev, nuevo];
        }
        const reg = asegurarBloques(existente);
        const next = prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                comprobantePagoCategorias: {
                  ...(r.comprobantePagoCategorias ?? {}),
                  [categoria]: doc,
                },
                comprobantePagoCategoriasSubidoEn: {
                  ...(r.comprobantePagoCategoriasSubidoEn ?? {}),
                  [categoria]: ahora,
                },
                actualizadoEn: ahora,
              }
            : r
        );
        resultado = findCumplimiento(next, clienteId, p) ?? null;

        const montoExt = resultado?.extemporaneo?.[categoria]?.lineas[0]?.monto;
        const monto = montoExt ?? getSubtotalCategoria(reg, categoria);
        const fechaLim =
          resultado?.extemporaneo?.[categoria]?.lineas[0]?.fechaLimite ||
          getFechaLimiteCategoria(reg, categoria) ||
          reg.fechaLimite;
        const mesVencido = Boolean(fechaLim && limiteVencido(fechaLim));
        if (resultado && monto > 0 && !mesVencido) {
          setHistorialImpuestos((h) =>
            upsertHistorialEntry(
              h,
              crearEntradaHistorial(clienteId, categoria, p, monto, fechaLim, ahora)
            )
          );
        }

        return next;
      });
      if (resultado) {
        agregarNotificacion({
          tipo: "cliente_subio_comprobante",
          destinatario: "admin",
          clienteId,
          periodo: p,
          categoria,
          titulo: `📥 Comprobante de ${CATEGORIA_META[categoria].label} · ${nombreCliente(clienteId)} · ${periodoLabel(p)}`,
          detalle: "Revísalo y márcalo como validado para cerrar el ciclo.",
          href: "/cumplimiento",
        });
      }
      return resultado;
    },
    [agregarNotificacion, nombreCliente]
  );

  const eliminarComprobantePagoCategoria = useCallback(
    (clienteId: number, p: Periodo, categoria: CategoriaId) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.comprobantePagoCategorias?.[categoria]) return prev;
        return prev.map((r) => {
          if (r.id !== existente.id) return r;
          const mapaDocs = { ...(r.comprobantePagoCategorias ?? {}) };
          const mapaFechas = { ...(r.comprobantePagoCategoriasSubidoEn ?? {}) };
          const mapaValid = { ...(r.pagoValidadoCategorias ?? {}) };
          delete mapaDocs[categoria];
          delete mapaFechas[categoria];
          delete mapaValid[categoria];
          return {
            ...r,
            comprobantePagoCategorias: mapaDocs,
            comprobantePagoCategoriasSubidoEn: mapaFechas,
            pagoValidadoCategorias: mapaValid,
            actualizadoEn: new Date().toISOString(),
          };
        });
      });
    },
    []
  );

  const validarPagoCategoria = useCallback(
    async (
      clienteId: number,
      p: Periodo,
      categoria: CategoriaId,
      opciones?: { fechaPago?: string }
    ): Promise<RegistroCumplimiento | null> => {
      let resultado: RegistroCumplimiento | null = null;
      let yaValidadoAntes = false;
      const fechaPago = opciones?.fechaPago;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        yaValidadoAntes = !!existente.pagoValidadoCategorias?.[categoria];
        const ahora = new Date().toISOString();
        const next = prev.map((r) => {
          if (r.id !== existente.id) return r;
          return {
            ...r,
            pagoValidadoCategorias: {
              ...(r.pagoValidadoCategorias ?? {}),
              [categoria]: ahora,
            },
            pagoFechaCategorias: fechaPago
              ? { ...(r.pagoFechaCategorias ?? {}), [categoria]: fechaPago }
              : r.pagoFechaCategorias,
            actualizadoEn: ahora,
          };
        });
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      if (resultado && !yaValidadoAntes) {
        agregarNotificacion({
          tipo: "admin_pago_validado",
          destinatario: "cliente",
          clienteId,
          periodo: p,
          categoria,
          titulo: `✅ ¡Pago de ${CATEGORIA_META[categoria].label} confirmado · ${periodoLabel(p)}!`,
          detalle: "Gracias, quedas al corriente. Vamos por la siguiente.",
          href: hrefDeclaraciones(p),
        });
        notificarCierreSiCorresponde(clienteId, p);
        if (fechaPago) {
          const reg = asegurarBloques(resultado);
          const monto =
            reg.extemporaneo?.[categoria]?.lineas[0]?.monto ??
            getSubtotalCategoria(reg, categoria);
          const fechaLim =
            reg.extemporaneo?.[categoria]?.lineas[0]?.fechaLimite ||
            getFechaLimiteCategoria(reg, categoria) ||
            reg.fechaLimite;
          if (monto > 0) {
            setHistorialImpuestos((h) =>
              upsertHistorialEntry(
                h,
                crearEntradaHistorial(
                  clienteId,
                  categoria,
                  p,
                  monto,
                  fechaLim,
                  new Date(`${fechaPago}T12:00:00`).toISOString()
                )
              )
            );
          }
        }
      }
      await flushGuardado();
      return resultado;
    },
    [agregarNotificacion, notificarCierreSiCorresponde, flushGuardado]
  );

  const marcarPagoManualCategoria = useCallback(
    async (
      clienteId: number,
      p: Periodo,
      categoria: CategoriaId
    ): Promise<RegistroCumplimiento | null> => {
      let resultado: RegistroCumplimiento | null = null;
      let yaValidadoAntes = false;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        yaValidadoAntes = !!existente.pagoValidadoCategorias?.[categoria];
        const ahora = new Date().toISOString();
        const next = prev.map((r) => {
          if (r.id !== existente.id) return r;
          return {
            ...r,
            pagoValidadoCategorias: {
              ...(r.pagoValidadoCategorias ?? {}),
              [categoria]: ahora,
            },
            pagoMarcadoManualCategorias: {
              ...(r.pagoMarcadoManualCategorias ?? {}),
              [categoria]: ahora,
            },
            actualizadoEn: ahora,
          };
        });
        resultado = findCumplimiento(next, clienteId, p) ?? null;
        return next;
      });
      if (resultado && !yaValidadoAntes) {
        agregarNotificacion({
          tipo: "admin_pago_validado",
          destinatario: "cliente",
          clienteId,
          periodo: p,
          categoria,
          titulo: `✅ Pago de ${CATEGORIA_META[categoria].label} confirmado · ${periodoLabel(p)}`,
          detalle:
            "Tu contador confirmó el pago. Quedas al corriente en este periodo.",
          href: hrefDeclaraciones(p),
        });
        notificarCierreSiCorresponde(clienteId, p);
      }
      await flushGuardado();
      return resultado;
    },
    [agregarNotificacion, notificarCierreSiCorresponde, flushGuardado]
  );

  const revertirValidacionPagoCategoria = useCallback(
    async (clienteId: number, p: Periodo, categoria: CategoriaId) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente?.pagoValidadoCategorias?.[categoria]) return prev;
        return prev.map((r) => {
          if (r.id !== existente.id) return r;
          const mapa = { ...(r.pagoValidadoCategorias ?? {}) };
          delete mapa[categoria];
          const mapaManual = { ...(r.pagoMarcadoManualCategorias ?? {}) };
          delete mapaManual[categoria];
          const mapaFecha = { ...(r.pagoFechaCategorias ?? {}) };
          delete mapaFecha[categoria];
          return {
            ...r,
            pagoValidadoCategorias: mapa,
            pagoMarcadoManualCategorias: mapaManual,
            pagoFechaCategorias: mapaFecha,
            actualizadoEn: new Date().toISOString(),
          };
        });
      });
      await flushGuardado();
    },
    [flushGuardado]
  );

  const guardarFechaLimiteDeclaracion = useCallback(
    (clienteId: number, p: Periodo, fechaIso: string) => {
      const fecha = fechaIso.trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return;
      const ahora = new Date().toISOString();
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const vacio = bloquesVacios();
        const base = existente
          ? asegurarBloques(existente)
          : ({
              id: nuevoIdCumplimiento(),
              clienteId,
              mes: p.mes,
              anio: p.anio,
              montoImpuesto: 0,
              fechaLimite: fecha,
              aplicaImss: false,
              federales: vacio.federales,
              imss: vacio.imss,
              estatales: vacio.estatales,
              otros: [],
              actualizadoEn: ahora,
            } satisfies RegistroCumplimiento);

        if (existente && base.fechaLimiteDeclaracion === fecha) return prev;

        const anterior =
          base.fechaLimiteDeclaracion ||
          getFechaLimiteEfectivaCategoria(base, "federales") ||
          base.fechaLimite;
        const historial: HistorialFechaLimite[] = [
          ...(base.historialFechasLimite ?? []),
        ];
        if (anterior && anterior !== fecha) {
          historial.push({
            fecha: anterior,
            reemplazadaEn: ahora,
            motivo: "ajuste_sat",
          });
        }

        const futura = !limiteVencido(fecha);
        const alertas = futura
          ? limpiarEscalamientosFecha(base.alertasEscalamientoEn, [
              "sat",
              "federales",
            ])
          : base.alertasEscalamientoEn;
        const vencNotif = { ...(base.vencimientoNotificadoEn ?? {}) };
        if (futura) delete vencNotif.federales;

        let federales = base.federales;
        if (
          federales.lineasCaptura[0] &&
          !lineaExtemporaneaVigente(base, "federales")
        ) {
          federales = {
            ...federales,
            lineasCaptura: federales.lineasCaptura.map((l, i) =>
              i === 0 ? { ...l, fechaLimite: fecha } : l
            ),
          };
        }

        let extemporaneo = base.extemporaneo;
        const extFed = base.extemporaneo?.federales;
        if (extFed?.lineas.length) {
          const lineas = [...extFed.lineas];
          const last = lineas[lineas.length - 1];
          if (last) {
            lineas[lineas.length - 1] = { ...last, fechaLimite: fecha };
            extemporaneo = {
              ...base.extemporaneo,
              federales: { ...extFed, lineas },
            };
          }
        }

        const actualizado: RegistroCumplimiento = {
          ...base,
          fechaLimiteDeclaracion: fecha,
          fechaLimite: fecha,
          historialFechasLimite: historial,
          alertasEscalamientoEn: alertas,
          vencimientoNotificadoEn: vencNotif,
          federales,
          extemporaneo,
          actualizadoEn: ahora,
        };

        return existente
          ? prev.map((r) => (r.id === existente.id ? actualizado : r))
          : [...prev, actualizado];
      });
      void flushGuardado();
    },
    [flushGuardado]
  );

  const publicarExtemporaneo = useCallback(
    async (
      clienteId: number,
      p: Periodo,
      categoria: CategoriaId,
      linea: { monto: number; fechaLimite: string; etiqueta?: string },
      archivo?: ArchivoAdjunto,
      opts?: { reemplazarUltima?: boolean }
    ): Promise<RegistroCumplimiento> => {
      const ahora = new Date().toISOString();
      const docNuevo = archivo
        ? {
            id: nuevoIdDocumento(),
            nombreArchivo: archivo.nombreArchivo,
            tipoMime: archivo.tipoMime,
            dataUrl: archivo.dataUrl,
            subidoEn: ahora,
          }
        : undefined;
      let resultado: RegistroCumplimiento | undefined;
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        const vacio = bloquesVacios();
        const base = existente
          ? asegurarBloques(existente)
          : ({
              id: nuevoIdCumplimiento(),
              clienteId,
              mes: p.mes,
              anio: p.anio,
              montoImpuesto: 0,
              fechaLimite: "",
              aplicaImss: false,
              federales: vacio.federales,
              imss: vacio.imss,
              estatales: vacio.estatales,
              otros: [],
              extemporaneo: {},
              actualizadoEn: ahora,
            } satisfies RegistroCumplimiento);

        const previas = base.extemporaneo?.[categoria]?.lineas ?? [];
        const vigente = previas[previas.length - 1];
        const fechaAnterior =
          vigente?.fechaLimite ||
          getFechaLimiteCategoria(base, categoria) ||
          base.fechaLimite;
        const reemplazar =
          (!!opts?.reemplazarUltima && !!vigente) ||
          previas.length >= MAX_LINEAS_EXTEMPORANEAS;
        const nuevaLinea = {
          id: reemplazar && vigente ? vigente.id : nuevoIdLinea(),
          etiqueta: linea.etiqueta?.trim() || "Pago extemporáneo",
          monto: linea.monto,
          fechaLimite: linea.fechaLimite,
          documento: docNuevo ?? vigente?.documento,
          fechaLimiteAnterior:
            (reemplazar ? vigente?.fechaLimiteAnterior : undefined) ||
            fechaAnterior,
        };
        const lineas = reemplazar
          ? [...previas.slice(0, -1), nuevaLinea]
          : [...previas, nuevaLinea];

        const historial: HistorialFechaLimite[] = [
          ...(base.historialFechasLimite ?? []),
        ];
        if (fechaAnterior && fechaAnterior !== linea.fechaLimite) {
          historial.push({
            fecha: fechaAnterior,
            reemplazadaEn: ahora,
            motivo: "extemporaneo",
          });
        }

        const futura = !limiteVencido(linea.fechaLimite);
        const alertas = futura
          ? limpiarEscalamientosFecha(base.alertasEscalamientoEn, [categoria])
          : base.alertasEscalamientoEn;

        const actualizado: RegistroCumplimiento = {
          ...base,
          fechaLimite: linea.fechaLimite,
          historialFechasLimite: historial,
          alertasEscalamientoEn: alertas,
          extemporaneo: {
            ...base.extemporaneo,
            [categoria]: { lineas, publicadoEn: ahora },
          },
          actualizadoEn: ahora,
        };

        const next = existente
          ? prev.map((r) => (r.id === existente.id ? actualizado : r))
          : [...prev, actualizado];
        resultado = actualizado;
        return next;
      });

      if (!resultado) {
        throw new Error("No se pudo armar el registro de pago extemporáneo.");
      }

      const nombre = nombreCliente(clienteId);
      const catLabel = CATEGORIA_META[categoria].label;
      agregarNotificacion({
        tipo: "admin_extemporaneo_publicado",
        destinatario: "cliente",
        clienteId,
        periodo: p,
        categoria,
        titulo: `⚠️ Nueva línea de captura · ${catLabel} · ${periodoLabel(p)}`,
        detalle:
          "El plazo venció. Ya tienes una línea extemporánea lista para pagar (incluye recargos).",
        href: "/portal/cumplimiento#pago-extemporaneo",
      });
      agregarNotificacion({
        tipo: "admin_extemporaneo_publicado",
        destinatario: "admin",
        clienteId,
        periodo: p,
        categoria,
        titulo: `Extemporáneo publicado · ${nombre} · ${catLabel}`,
        detalle: `${formatMontoImpuesto(linea.monto)} · vence ${linea.fechaLimite}`,
        href: "/cumplimiento",
      });

      await flushGuardado();
      return resultado;
    },
    [agregarNotificacion, flushGuardado, nombreCliente]
  );

  const getHistorialImpuestosCliente = useCallback(
    (clienteId: number, categoria?: CategoriaId) => {
      return historialImpuestos.filter(
        (h) => h.clienteId === clienteId && (!categoria || h.categoria === categoria)
      );
    },
    [historialImpuestos]
  );

  const getRegistroRepseCliente = useCallback(
    (clienteId: number, p: PeriodoRepse) =>
      registrosRepse.find(
        (r) =>
          r.clienteId === clienteId &&
          r.cuatrimestre === p.cuatrimestre &&
          r.anio === p.anio
      ),
    [registrosRepse]
  );

  const subirDocumentoRepse = useCallback(
    (
      clienteId: number,
      p: PeriodoRepse,
      tipo: TipoDocumentoRepse,
      archivo: ArchivoAdjunto
    ): RegistroRepse => {
      const ahora = new Date().toISOString();
      const doc = {
        id: nuevoIdDocRepse(),
        nombreArchivo: archivo.nombreArchivo,
        tipoMime: archivo.tipoMime,
        dataUrl: archivo.dataUrl,
        subidoEn: ahora,
      };
      let actualizado: RegistroRepse | null = null;
      setRegistrosRepse((prev) => {
        const existente = prev.find(
          (r) =>
            r.clienteId === clienteId &&
            r.cuatrimestre === p.cuatrimestre &&
            r.anio === p.anio
        );
        const base: RegistroRepse =
          existente ?? {
            id: nuevoIdRegistroRepse(),
            clienteId,
            cuatrimestre: p.cuatrimestre,
            anio: p.anio,
            actualizadoEn: ahora,
          };
        actualizado = {
          ...base,
          [tipo]: doc,
          actualizadoEn: ahora,
        };
        return existente
          ? prev.map((r) => (r.id === existente.id ? actualizado! : r))
          : [...prev, actualizado!];
      });

      const nombre = nombreCliente(clienteId);
      const meta = REPSE_META[tipo];
      const etiquetaPeriodo = periodoRepseLabel(p);
      agregarNotificacion({
        tipo: "admin_sin_pago",
        destinatario: "cliente",
        clienteId,
        periodo: { mes: 0, anio: p.anio },
        titulo: `📄 ¡Lista tu Declaración ${meta.label} ${etiquetaPeriodo}!`,
        detalle: `Ya quedó cargada en tu portal (${meta.autoridad}). Pásate a descargarla cuando gustes.`,
        href: "/portal/cumplimiento",
      });
      agregarNotificacion({
        tipo: "admin_sin_pago",
        destinatario: "admin",
        clienteId,
        periodo: { mes: 0, anio: p.anio },
      titulo: `📄 ${meta.label} ${etiquetaPeriodo} subida · ${nombre}`,
      detalle: "Ya está en su portal. Verifica que el complementario quede completo.",
        href: "/cumplimiento",
      });
      return actualizado!;
    },
    [agregarNotificacion, nombreCliente]
  );

  const eliminarDocumentoRepse = useCallback(
    (clienteId: number, p: PeriodoRepse, tipo: TipoDocumentoRepse) => {
      setRegistrosRepse((prev) =>
        prev
          .map((r) => {
            if (
              r.clienteId !== clienteId ||
              r.cuatrimestre !== p.cuatrimestre ||
              r.anio !== p.anio
            )
              return r;
            const next: RegistroRepse = {
              ...r,
              actualizadoEn: new Date().toISOString(),
            };
            delete (next as Partial<RegistroRepse>)[tipo];
            return next;
          })
          .filter((r) => r.icsoe || r.sisub)
      );
    },
    []
  );

  const getEncargosCliente = useCallback(
    (clienteId: number) =>
      encargos
        .filter((e) => e.clienteId === clienteId)
        .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn)),
    [encargos]
  );

  const crearEncargo = useCallback(
    (params: {
      clienteId: number;
      titulo: string;
      tipo: TipoEncargo;
      nota?: string;
      fechaCompromiso?: string;
      cantidadFacturas?: number;
      facturaImporteDepositado?: number;
      facturaReceptor?: string;
      adjuntosCliente?: ArchivoEncargo[];
      notasCliente?: { grupo?: number; texto: string }[];
      creadoPor: "admin" | "cliente";
    }): Encargo => {
      const ahora = new Date().toISOString();
      const datosFactura = datosFacturaUnicaEncargo(params);
      const encargo: Encargo = {
        id: nuevoIdEncargo(),
        clienteId: params.clienteId,
        titulo: params.titulo.trim(),
        tipo: params.tipo,
        nota: params.nota?.trim() || undefined,
        estado: "recibido",
        fechaCompromiso: params.fechaCompromiso || undefined,
        cantidadFacturas:
          params.tipo === "factura" ? params.cantidadFacturas : undefined,
        ...datosFactura,
        adjuntosCliente:
          params.adjuntosCliente && params.adjuntosCliente.length
            ? params.adjuntosCliente
            : undefined,
        notasCliente:
          params.notasCliente && params.notasCliente.length
            ? params.notasCliente
            : undefined,
        creadoPor: params.creadoPor,
        creadoEn: ahora,
        actualizadoEn: ahora,
        historial: [{ en: ahora, estado: "recibido" }],
      };
      setEncargos((prev) => [encargo, ...prev]);

      const nombre =
        listaClientes.find((c) => c.id === params.clienteId)?.razonSocial ??
        "Cliente";
      const periodo = getPeriodoHoy();

      if (params.creadoPor === "cliente") {
        const partes: string[] = [];
        if (encargo.tipo === "factura" && encargo.cantidadFacturas) {
          partes.push(
            `${encargo.cantidadFacturas} factura${encargo.cantidadFacturas === 1 ? "" : "s"}`
          );
        }
        if (
          esFacturaUnica(encargo) &&
          encargo.facturaImporteDepositado != null
        ) {
          partes.push(
            formatImporteFacturaEncargo(encargo.facturaImporteDepositado)
          );
        }
        if (esFacturaUnica(encargo) && encargo.facturaReceptor) {
          partes.push(`a ${encargo.facturaReceptor}`);
        }
        if (encargo.adjuntosCliente?.length) {
          partes.push(
            `${encargo.adjuntosCliente.length} archivo${encargo.adjuntosCliente.length === 1 ? "" : "s"} adjunto${encargo.adjuntosCliente.length === 1 ? "" : "s"}`
          );
        }
        if (encargo.notasCliente?.length) {
          partes.push(
            `${encargo.notasCliente.length} indicación${encargo.notasCliente.length === 1 ? "" : "es"}`
          );
        }
        const resumen = partes.length ? ` (${partes.join(" · ")})` : "";
        agregarNotificacion({
          tipo: "encargo_solicitud_cliente",
          destinatario: "admin",
          clienteId: params.clienteId,
          periodo,
          encargoId: encargo.id,
          titulo: `📋 ${nombre} pidió: ${encargo.titulo}`,
          detalle: (encargo.nota ?? "Revisa el encargo en la consola.") + resumen,
          href: "/encargos",
        });
        agregarNotificacion({
          tipo: "encargo_estado_cliente",
          destinatario: "cliente",
          clienteId: params.clienteId,
          periodo,
          encargoId: encargo.id,
          titulo: `Recibimos tu solicitud: ${encargo.titulo}`,
          detalle: "Tu contador ya lo tiene en su lista. Te avisamos cuando avance.",
          href: "/portal/encargos",
        });
      } else {
        agregarNotificacion({
          tipo: "encargo_estado_cliente",
          destinatario: "cliente",
          clienteId: params.clienteId,
          periodo,
          encargoId: encargo.id,
          titulo: `Registramos tu solicitud: ${encargo.titulo}`,
          detalle: "Puedes ver el avance en Solicitudes del portal.",
          href: "/portal/encargos",
        });
      }

      return encargo;
    },
    [agregarNotificacion, listaClientes]
  );

  const actualizarEstadoEncargo = useCallback(
    (encargoId: string, estado: EstadoEncargo): Encargo | null => {
      const prev = encargos.find((e) => e.id === encargoId);
      if (!prev) return null;
      const ahora = new Date().toISOString();
      const actualizado: Encargo = {
        ...prev,
        estado,
        actualizadoEn: ahora,
        listoEn: estado === "listo" ? ahora : prev.listoEn,
        notaRebote: estado === "con_error" ? prev.notaRebote : undefined,
        tramosAlRebotar: estado === "con_error" ? prev.tramosAlRebotar : undefined,
        historial: [
          ...(prev.historial ?? []),
          { en: ahora, estado },
        ],
      };
      setEncargos((lista) =>
        lista.map((e) => (e.id === encargoId ? actualizado : e))
      );

      const meta = ESTADO_ENCARGO_META[estado];
      const periodo = getPeriodoHoy();
      const tituloBase = actualizado.titulo;

      if (estado === "listo") {
        agregarNotificacion({
          tipo: "encargo_listo_cliente",
          destinatario: "cliente",
          clienteId: actualizado.clienteId,
          periodo,
          encargoId: actualizado.id,
          titulo: `🎉 ¡Listo! ${tituloBase}`,
          detalle: "Te lo enviamos por correo. Revisa tu bandeja de entrada.",
          href: "/portal/encargos",
        });
      } else if (prev.estado !== estado) {
        agregarNotificacion({
          tipo: "encargo_estado_cliente",
          destinatario: "cliente",
          clienteId: actualizado.clienteId,
          periodo,
          encargoId: actualizado.id,
          titulo: `${meta.label}: ${tituloBase}`,
          detalle: meta.detalleCliente,
          href: "/portal/encargos",
        });
      }

      return actualizado;
    },
    [agregarNotificacion, encargos]
  );

  const rebotarEncargo = useCallback(
    (encargoId: string, nota: string): Encargo | null => {
      const texto = nota.trim();
      if (!texto) return null;
      const prev = encargos.find((e) => e.id === encargoId);
      if (!prev) return null;
      const ahora = new Date().toISOString();
      const tramos = prev.estado === "con_error"
        ? prev.tramosAlRebotar ?? 1
        : ESTADO_ENCARGO_META[prev.estado].paso;
      const actualizado: Encargo = {
        ...prev,
        estado: "con_error",
        notaRebote: texto,
        tramosAlRebotar: tramos,
        actualizadoEn: ahora,
        historial: [
          ...(prev.historial ?? []),
          { en: ahora, estado: "con_error", nota: texto },
        ],
      };
      setEncargos((lista) =>
        lista.map((e) => (e.id === encargoId ? actualizado : e))
      );
      agregarNotificacion({
        tipo: "encargo_estado_cliente",
        destinatario: "cliente",
        clienteId: actualizado.clienteId,
        periodo: getPeriodoHoy(),
        encargoId: actualizado.id,
        titulo: `Tu contador necesita información en tu solicitud de ${tituloEncargoPortal(actualizado)}`,
        detalle: texto,
        href: "/portal/encargos",
      });
      return actualizado;
    },
    [agregarNotificacion, encargos]
  );

  const marcarSolicitudVista = useCallback((encargoId: string) => {
    const ahora = new Date().toISOString();
    setEncargos((lista) =>
      lista.map((e) =>
        e.id === encargoId && !e.vistaEn ? { ...e, vistaEn: ahora } : e
      )
    );
  }, []);

  const ocultarSolicitudCliente = useCallback((encargoId: string) => {
    const ahora = new Date().toISOString();
    setEncargos((lista) =>
      lista.map((e) =>
        e.id === encargoId ? { ...e, ocultaCliente: true, actualizadoEn: ahora } : e
      )
    );
  }, []);

  const editarEncargo = useCallback(
    (
      encargoId: string,
      params: {
        titulo: string;
        tipo: TipoEncargo;
        nota?: string;
        cantidadFacturas?: number;
        facturaImporteDepositado?: number;
        facturaReceptor?: string;
        adjuntosCliente?: ArchivoEncargo[];
        notasCliente?: { grupo?: number; texto: string }[];
        editadoPor: "admin" | "cliente";
        reenvio?: boolean;
      }
    ): Encargo | null => {
      const prev = encargos.find((e) => e.id === encargoId);
      if (!prev) return null;
      const ahora = new Date().toISOString();
      const datosFactura = datosFacturaUnicaEncargo(params);
      const actualizado: Encargo = {
        ...prev,
        titulo: params.titulo.trim(),
        tipo: params.tipo,
        nota: params.nota?.trim() || undefined,
        cantidadFacturas:
          params.tipo === "factura" ? params.cantidadFacturas : undefined,
        ...datosFactura,
        adjuntosCliente:
          params.adjuntosCliente !== undefined
            ? params.adjuntosCliente.length
              ? params.adjuntosCliente
              : undefined
            : prev.adjuntosCliente,
        notasCliente:
          params.notasCliente !== undefined
            ? params.notasCliente.length
              ? params.notasCliente
              : undefined
            : prev.notasCliente,
        estado: params.reenvio ? "recibido" : prev.estado,
        notaRebote: params.reenvio ? undefined : prev.notaRebote,
        tramosAlRebotar: params.reenvio ? undefined : prev.tramosAlRebotar,
        historial: params.reenvio
          ? [...(prev.historial ?? []), { en: ahora, estado: "recibido" }]
          : prev.historial,
        actualizadoEn: ahora,
        editadoEn: ahora,
      };
      setEncargos((lista) =>
        lista.map((e) => (e.id === encargoId ? actualizado : e))
      );

      if (params.editadoPor === "cliente") {
        const nombre =
          listaClientes.find((c) => c.id === actualizado.clienteId)
            ?.razonSocial ?? "Cliente";
        agregarNotificacion({
          tipo: "encargo_editado_cliente",
          destinatario: "admin",
          clienteId: actualizado.clienteId,
          periodo: getPeriodoHoy(),
          encargoId: actualizado.id,
          titulo: `✏️ ${nombre} editó su solicitud: ${actualizado.titulo}`,
          detalle:
            actualizado.nota ??
            "Revisa los cambios de la solicitud en la consola.",
          href: "/encargos",
        });
      }

      return actualizado;
    },
    [agregarNotificacion, encargos, listaClientes]
  );

  const guardarEntregasEncargo = useCallback(
    (
      encargoId: string,
      entregas: EntregaEncargo[],
      opts?: { marcarListo?: boolean; enviadaPorCorreo?: boolean }
    ): Encargo | null => {
      const prev = encargos.find((e) => e.id === encargoId);
      if (!prev) return null;
      const ahora = new Date().toISOString();
      const limpias = entregas.filter(
        (e) => e.folio.trim().length > 0 || (e.archivos?.length ?? 0) > 0
      );
      const marcarListo = opts?.marcarListo ?? false;
      const porCorreo = Boolean(opts?.enviadaPorCorreo) && marcarListo;
      const actualizado: Encargo = {
        ...prev,
        entregas: limpias.length ? limpias : undefined,
        estado: marcarListo ? "listo" : prev.estado,
        actualizadoEn: ahora,
        listoEn: marcarListo ? ahora : prev.listoEn,
        enviadaPorCorreo: porCorreo ? true : marcarListo ? false : prev.enviadaPorCorreo,
        enviadaPorCorreoEn: porCorreo ? ahora : marcarListo ? undefined : prev.enviadaPorCorreoEn,
        notaRebote: marcarListo ? undefined : prev.notaRebote,
        tramosAlRebotar: marcarListo ? undefined : prev.tramosAlRebotar,
        vistaEn: marcarListo && prev.estado !== "listo" ? undefined : prev.vistaEn,
        historial:
          marcarListo && prev.estado !== "listo"
            ? [
                ...(prev.historial ?? []),
                {
                  en: ahora,
                  estado: "listo",
                  nota: porCorreo ? "Enviada por correo" : undefined,
                },
              ]
            : prev.historial,
      };
      setEncargos((lista) =>
        lista.map((e) => (e.id === encargoId ? actualizado : e))
      );

      if (marcarListo && prev.estado !== "listo") {
        const folios = limpias.map((e) => e.folio.trim()).filter(Boolean);
        const porCorreoSinArchivo = porCorreo && limpias.every((e) => !(e.archivos?.length));
        const resumen = porCorreoSinArchivo
          ? "Revisa tu bandeja de entrada (y spam)."
          : folios.length > 0
            ? `Facturas: ${folios.join(", ")}.`
            : "Ya puedes verla en Solicitudes.";
        agregarNotificacion({
          tipo: "encargo_listo_cliente",
          destinatario: "cliente",
          clienteId: actualizado.clienteId,
          periodo: getPeriodoHoy(),
          encargoId: actualizado.id,
          titulo: porCorreoSinArchivo
            ? `Tu ${nombreCortoEncargo(actualizado)} ya está lista, te la enviamos por correo`
            : `🎉 ¡Listo! ${actualizado.titulo}`,
          detalle: resumen,
          href: "/portal/encargos",
        });
      }

      return actualizado;
    },
    [agregarNotificacion, encargos]
  );

  const liberarArchivosMes = useCallback((claveMes: string): number => {
    let afectados = 0;
    setEncargos((prev) =>
      prev.map((e) => {
        if (claveMesEncargo(e) !== claveMes) return e;
        const teniaArchivos =
          (e.adjuntosCliente?.length ?? 0) > 0 ||
          (e.entregas?.some((ent) => (ent.archivos?.length ?? 0) > 0) ?? false);
        if (!teniaArchivos) return e;
        afectados += 1;
        return {
          ...e,
          adjuntosCliente: undefined,
          entregas: e.entregas?.map((ent) => ({
            id: ent.id,
            folio: ent.folio,
          })),
          archivosLiberados: true,
        };
      })
    );
    return afectados;
  }, []);

  const eliminarEncargo = useCallback((encargoId: string) => {
    setEncargos((prev) => prev.filter((e) => e.id !== encargoId));
  }, []);

  const crearPendiente = useCallback(
    (params: {
      titulo: string;
      clienteId: number | null;
      inicio: string;
      fin: string;
      deadlineInterno?: string;
      estado?: EstadoPendiente;
      encargoId?: string;
    }): Pendiente => {
      const ahora = new Date().toISOString();
      const inicio = params.inicio || isoHoy();
      const fin = params.fin && params.fin >= inicio ? params.fin : inicio;
      const creado: Pendiente = {
        id: nuevoIdPendiente(),
        titulo: params.titulo.trim() || "Pendiente",
        clienteId: params.clienteId,
        estado: params.estado ?? "por_hacer",
        inicio,
        fin,
        deadlineInterno: params.deadlineInterno || undefined,
        encargoId: params.encargoId,
        creadoEn: ahora,
        actualizadoEn: ahora,
      };
      setPendientes((prev) => [creado, ...prev]);
      return creado;
    },
    []
  );

  const crearPendienteDesdeEncargo = useCallback(
    (encargoId: string): Pendiente | null => {
      const encargo = encargos.find((e) => e.id === encargoId);
      if (!encargo) return null;
      const existente = pendienteDeEncargo(pendientes, encargoId);
      if (existente) return existente;
      const fechas = fechasPendienteDesdeEncargo(encargo);
      return crearPendiente({
        titulo: tituloPendienteDesdeEncargo(encargo),
        clienteId: encargo.clienteId,
        ...fechas,
        encargoId: encargo.id,
      });
    },
    [encargos, pendientes, crearPendiente]
  );

  const actualizarPendiente = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          Pendiente,
          "titulo" | "clienteId" | "inicio" | "fin" | "deadlineInterno" | "estado"
        >
      >
    ) => {
      setPendientes((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          const inicio = patch.inicio ?? p.inicio;
          const finRaw = patch.fin ?? p.fin;
          const next: Pendiente = {
            ...p,
            ...patch,
            inicio,
            fin: finRaw < inicio ? inicio : finRaw,
            deadlineInterno:
              patch.deadlineInterno === ""
                ? undefined
                : patch.deadlineInterno ?? p.deadlineInterno,
            actualizadoEn: new Date().toISOString(),
          };
          return next;
        })
      );
    },
    []
  );

  const eliminarPendiente = useCallback((id: string) => {
    setPendientes((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const marcarRecordatorioLimiteEnviado = useCallback((clienteId: number, p: Periodo) => {
    setCumplimiento((prev) => {
      const existente = findCumplimiento(prev, clienteId, p);
      if (!existente) return prev;
      const ahora = new Date().toISOString();
      return prev.map((r) =>
        r.id === existente.id
          ? {
              ...r,
              recordatorioLimiteEnviadoEn: ahora,
              ultimoCorreoTipo: "recordatorio_limite",
            }
          : r
      );
    });
  }, []);

  const marcarPreLimiteEnviado = useCallback((clienteId: number, p: Periodo) => {
    setCumplimiento((prev) => {
      const existente = findCumplimiento(prev, clienteId, p);
      if (!existente) return prev;
      const ahora = new Date().toISOString();
      return prev.map((r) =>
        r.id === existente.id
          ? {
              ...r,
              preLimiteEnviadoEn: ahora,
              ultimoCorreoTipo: "pre_limite",
            }
          : r
      );
    });
  }, []);

  const marcarCumplimientoNotificado = useCallback(
    (clienteId: number, p: Periodo) => {
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        const ahora = new Date().toISOString();
        const yaHabia = Boolean(existente.notificadoEn);
        return prev.map((r) =>
          r.id === existente.id
            ? {
                ...r,
                notificadoEn: ahora,
                // Primera notificación = listo; reenvíos en cierre conservan/avanzan a cerrado si ya había listo.
                ultimoCorreoTipo: yaHabia
                  ? existente.ultimoCorreoTipo === "listo" ||
                    existente.ultimoCorreoTipo === "pre_limite" ||
                    existente.ultimoCorreoTipo === "recordatorio_limite"
                    ? "cerrado"
                    : (existente.ultimoCorreoTipo ?? "listo")
                  : "listo",
              }
            : r
        );
      });
    },
    []
  );

  const marcarCorreoCumplimientoPaso = useCallback(
    (
      clienteId: number,
      p: Periodo,
      tipo: "listo" | "pre_limite" | "recordatorio_limite" | "cerrado" | "sin_pago"
    ) => {
      const ahora = new Date().toISOString();
      setCumplimiento((prev) => {
        const existente = findCumplimiento(prev, clienteId, p);
        if (!existente) return prev;
        return prev.map((r) => {
          if (r.id !== existente.id) return r;
          if (tipo === "pre_limite") {
            return {
              ...r,
              preLimiteEnviadoEn: ahora,
              ultimoCorreoTipo: "pre_limite",
            };
          }
          if (tipo === "recordatorio_limite") {
            return {
              ...r,
              recordatorioLimiteEnviadoEn: ahora,
              ultimoCorreoTipo: "recordatorio_limite",
            };
          }
          if (tipo === "cerrado" || tipo === "sin_pago") {
            return {
              ...r,
              notificadoEn: ahora,
              ultimoCorreoTipo: tipo,
            };
          }
          return {
            ...r,
            notificadoEn: ahora,
            ultimoCorreoTipo: "listo",
          };
        });
      });
    },
    []
  );

  return (
    <ClientesContext.Provider
      value={{
        listaClientes,
        comprobantes,
        facturas,
        cumplimiento,
        historialImpuestos,
        datosListos: cargaInicialOk,
        cargaInicialTerminada: hydrated,
        cloudSyncError,
        cloudSincronizando,
        nubeCargando,
        recargarDesdeNube,
        guardarEnNubeAhora: flushGuardado,
        ultimaSyncEn,
        periodo,
        periodoHoy,
        periodoFiscalVigente,
        aniosDisponibles,
        comprobantesNuevos,
        setListaClientes,
        setPeriodoMes,
        setPeriodoAnio,
        irAPeriodoActual,
        irAPeriodoFiscalVigente,
        irAPeriodo,
        actualizarCliente,
        eliminarCliente,
        registrarPago,
        quitarPago,
        registrarServicioAdicional,
        eliminarServicioAdicional,
        registrarIngresoDiverso,
        eliminarIngresoDiverso,
        agregarExtraEsperado,
        editarExtraEsperado,
        eliminarExtraEsperado,
        registrarAbonoExtraEsperado,
        recordatorioLog,
        scriptsCorreo,
        marcarRecordatorio,
        quitarMarcaRecordatorioMes,
        agregarScriptCorreo,
        editarScriptCorreo,
        eliminarScriptCorreo,
        presupuestos,
        catalogoServicios,
        agregarPresupuesto,
        actualizarPresupuesto,
        eliminarPresupuesto,
        asegurarTokenPresupuesto,
        prepararLigaPublica,
        cambiarEstadoPresupuesto,
        agregarServicioCatalogo,
        editarServicioCatalogo,
        eliminarServicioCatalogo,
        preciosRegimen,
        setPrecioRegimen,
        aplicarDescuento,
        eliminarDescuento,
        subirComprobante,
        subirComprobanteExtra,
        validarComprobanteExtra,
        getComprobantePeriodo,
        getComprobantesCliente,
        getComprobantesExtra,
        marcarComprobanteVisto,
        validarComprobantePago,
        revertirValidacionComprobante,
        eliminarComprobantePagoHonorarios,
        subirFactura,
        getFacturaPeriodo,
        eliminarFactura,
        enviarCorreoFactura,
        getCumplimientoPeriodo,
        subirDocumentoCumplimiento,
        actualizarMetadataCumplimiento,
        eliminarDocumentoCumplimiento,
        agregarDocumentoOtros,
        eliminarDocumentoOtros,
        agregarArchivoNomina,
        eliminarArchivoNomina,
        marcarCumplimientoNotificado,
        marcarContabilidadIniciada,
        revertirContabilidadIniciada,
        guardarCierreContable,
        revertirCierreContable,
        revertirPreviewPublicado,
        revertirConfirmacionPreview,
        marcarSinPagoImpuestos,
        revertirSinPagoImpuestos,
        actualizarSaldoFavor,
        marcarVencimientoNotificado,
        publicarPreviewImpuestos,
        marcarPreviewNotificado,
        confirmarPreviewCliente,
        marcarDudaPrevioCliente,
        liberarDudaPrevioAdmin,
        pedirLineaCapturaCliente,
        confirmarPreviewCategoria,
        subirComprobantePagoImpuestos,
        subirComprobantePagoCategoria,
        eliminarComprobantePagoCategoria,
        validarPagoCategoria,
        marcarPagoManualCategoria,
        revertirValidacionPagoCategoria,
        notificaciones,
        notificacionesAdmin,
        notificacionesAdminNoLeidas,
        notificacionesCliente,
        notificacionesClienteNoLeidas,
        marcarNotificacionLeida,
        marcarNotificacionesLeidas,
        borrarNotificaciones,
        agregarNotificacion,
        marcarRecordatorioLimiteEnviado,
        marcarPreLimiteEnviado,
        marcarCorreoCumplimientoPaso,
        eliminarPreviewImpuestos,
        publicarExtemporaneo,
        guardarFechaLimiteDeclaracion,
        getHistorialImpuestosCliente,
        registrosRepse,
        getRegistroRepseCliente,
        subirDocumentoRepse,
        eliminarDocumentoRepse,
        encargos,
        getEncargosCliente,
        crearEncargo,
        actualizarEstadoEncargo,
        rebotarEncargo,
        marcarSolicitudVista,
        ocultarSolicitudCliente,
        editarEncargo,
        guardarEntregasEncargo,
        liberarArchivosMes,
        eliminarEncargo,
        pendientes,
        crearPendiente,
        crearPendienteDesdeEncargo,
        actualizarPendiente,
        eliminarPendiente,
      }}
    >
      {!esRutaPortal() && (
        <CrmCloudBanner
          error={cloudSyncError}
          sincronizando={cloudSincronizando}
        />
      )}
      {children}
    </ClientesContext.Provider>
  );
}

export function useClientes() {
  const ctx = useContext(ClientesContext);
  if (!ctx) throw new Error("useClientes debe usarse dentro de ClientesProvider");
  return ctx;
}

export { aplicarCambioHonorarios } from "@/lib/clientes";
export { calcularEstado } from "@/lib/clientes";
