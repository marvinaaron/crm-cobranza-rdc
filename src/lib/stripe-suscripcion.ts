import {
  type Cliente,
  type Periodo,
  getCompromisoBrutoMes,
  getFechaPagoHonorarios,
  getPeriodoHoy,
  listarMesesCobrables,
} from "@/lib/clientes";

export type EstadoSuscripcionHonorarios = "activo" | "pausado" | "cancelado";

export type SuscripcionHonorariosPublica = {
  estado: EstadoSuscripcionHonorarios;
  proximoCobro: string | null;
  cobroFallido: boolean;
};

export const TIPO_SUSCRIPCION_HONORARIOS = "honorarios_suscripcion";

const ZONA = "America/Mexico_City";

/** Día de vencimiento del plan, acotado al mes. */
export function diaVencimientoPlan(cliente: Cliente, periodo: Periodo): number {
  const dias = new Date(periodo.anio, periodo.mes + 1, 0).getDate();
  const dia = Number(cliente.fechaPago);
  if (!Number.isFinite(dia) || dia < 1) return 1;
  return Math.min(Math.floor(dia), dias);
}

function partesHoy(ahora: Date): { anio: number; mes: number; dia: number } {
  const texto = new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
  const [anio, mes, dia] = texto.split("-").map(Number);
  return { anio, mes, dia };
}

/**
 * Próximo día de vencimiento, a las 12:00 de Ciudad de México.
 * Stripe exige que `billing_cycle_anchor` sea futuro.
 */
export function anclaProximoCobroUnix(diaPlan: number, ahora = new Date()): number {
  const hoy = partesHoy(ahora);
  let anio = hoy.anio;
  let mes = hoy.mes;
  let dia = Math.min(diaPlan, new Date(anio, mes, 0).getDate());
  const candidato = new Date(
    `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}T12:00:00-06:00`
  );
  if (candidato.getTime() <= ahora.getTime() + 60_000) {
    mes += 1;
    if (mes > 12) {
      mes = 1;
      anio += 1;
    }
    dia = Math.min(diaPlan, new Date(anio, mes, 0).getDate());
  }
  return Math.floor(
    new Date(
      `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}T12:00:00-06:00`
    ).getTime() / 1000
  );
}

export function fechaMexicoDeUnix(unix: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(unix * 1000));
}

export function periodoMexicoDeUnix(unix: number): Periodo {
  const fecha = fechaMexicoDeUnix(unix);
  const [anio, mes] = fecha.split("-").map(Number);
  return { mes: mes - 1, anio };
}

const MESES_CORTOS = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

/** «24 dic» a partir de YYYY-MM-DD. */
export function etiquetaProximoCobro(iso: string | null): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [, m, d] = iso.split("-").map(Number);
  const nombre = MESES_CORTOS[(m ?? 1) - 1] ?? "";
  return `${d} ${nombre}`;
}

/**
 * Meses del año en curso ya vencidos o pagados después de su día.
 * La oferta aparece con 2 o más.
 */
export function contarMesesTardeOPendientes(
  cliente: Cliente,
  hoy: Periodo = getPeriodoHoy()
): number {
  const cobrables = listarMesesCobrables(cliente, { mes: hoy.mes, anio: hoy.anio }).filter(
    (m) => m.periodo.anio === hoy.anio && m.compromiso > 0
  );
  let n = 0;
  for (const row of cobrables) {
    if (!row.pagadoCompleto) {
      n += 1;
      continue;
    }
    const fecha = getFechaPagoHonorarios(cliente, row.periodo);
    if (!fecha) continue;
    const dia = diaVencimientoPlan(cliente, row.periodo);
    const limite = `${row.periodo.anio}-${String(row.periodo.mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    if (fecha > limite) n += 1;
  }
  return n;
}

/** Honorario del plan del mes en curso, sin descuentos de un solo mes. */
export function honorarioPlanMensual(cliente: Cliente, hoy: Periodo = getPeriodoHoy()): number {
  return getCompromisoBrutoMes(cliente, hoy);
}
