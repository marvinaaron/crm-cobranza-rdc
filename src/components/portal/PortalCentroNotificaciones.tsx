"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  CircleAlert,
  CircleCheck,
  ClipboardList,
  Cog,
  FileText,
  Info,
  KeyRound,
  PenLine,
  Receipt,
  Search,
  Trash2,
  Banknote,
  Bell,
  Calendar,
  Clock,
  X,
  type LucideIcon,
} from "lucide-react";
import { MESES_NOM, type Periodo } from "@/lib/clientes";
import {
  esAvisoHonorariosCliente,
  esAvisoImpuestosCliente,
  hrefDestinoNotificacion,
  pasoCierreDeNotificacion,
  textoAvanceCierre,
  type Notificacion,
} from "@/lib/notificaciones";
import { hrefDeclaraciones, type AnclaDeclaraciones } from "@/lib/portal/href-declaraciones";

const ICONOS_PASO = [Cog, PenLine, Search, ClipboardList, FileText, Receipt, CircleCheck] as const;

type Fila = {
  key: string;
  titulo: string;
  apoyo?: string;
  fecha: string;
  reloj: boolean;
  cuando: string;
  leida: boolean;
  href: string;
  ids: string[];
  Icono: LucideIcon;
  color: string;
};

type Props = {
  lista: Notificacion[];
  onMarcarLeida: (id: string) => void;
  onMarcarTodas: () => void;
  onBorrarTodas: () => void;
  onCerrar: () => void;
};

/** Tiempo relativo del panel del cliente. Reloj = minutos u horas. */
function tiempoAviso(iso: string, ahora = Date.now()): { fecha: string; reloj: boolean } {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return { fecha: "", reloj: true };
  const diff = Math.max(0, ahora - t);
  const min = Math.floor(diff / 60000);
  if (min < 60) return { fecha: `hace ${Math.max(1, min)} min`, reloj: true };
  const horas = Math.floor(min / 60);
  if (horas < 24) return { fecha: `hace ${horas} h`, reloj: true };
  const dias = Math.floor(horas / 24);
  if (dias < 30) {
    return { fecha: dias === 1 ? "hace 1 día" : `hace ${dias} días`, reloj: false };
  }
  const meses = Math.floor(dias / 30);
  if (meses < 12) {
    return { fecha: meses === 1 ? "hace 1 mes" : `hace ${meses} meses`, reloj: false };
  }
  const anios = Math.floor(meses / 12);
  return { fecha: anios === 1 ? "hace 1 año" : `hace ${anios} años`, reloj: false };
}

function nombreMes(p: Periodo): string {
  return MESES_NOM[p.mes] ?? "";
}

function unirMeses(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]}`;
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

function mesesDe(avisos: Notificacion[]): Periodo[] {
  const map = new Map<string, Periodo>();
  for (const n of avisos) map.set(`${n.periodo.anio}-${n.periodo.mes}`, n.periodo);
  return [...map.values()].sort((a, b) => a.anio - b.anio || a.mes - b.mes);
}

function laMasNueva(avisos: Notificacion[]): Notificacion {
  return avisos.reduce((a, b) => (a.createdAt >= b.createdAt ? a : b));
}

function tituloClaro(titulo: string): string {
  const limpio = titulo.replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, "").trim();
  return limpio || titulo;
}

function anclaDelPaso(paso: number): AnclaDeclaraciones | null {
  if (paso === 3 || paso === 4) return "previo-validacion";
  if (paso === 5) return "documentos-periodo";
  if (paso === 6) return "comprobante";
  return null;
}

function iconoSuelto(n: Notificacion): { Icono: LucideIcon; color: string } {
  if (n.tipo === "cobranza_comprobante_rechazado") {
    return { Icono: CircleAlert, color: "text-[#c0392b] dark:text-[#ff6b81]" };
  }
  if (
    n.tipo === "encargo_listo_cliente" ||
    n.tipo === "cobranza_factura_disponible" ||
    n.tipo === "cobranza_pago_validado"
  ) {
    return { Icono: CircleCheck, color: "text-[#8e8e93] dark:text-[#a0a0b8]" };
  }
  if (n.tipo === "efirma_vence_pronto") {
    return { Icono: KeyRound, color: "text-[#8e8e93] dark:text-[#a0a0b8]" };
  }
  if (n.tipo.startsWith("encargo_")) {
    return { Icono: ClipboardList, color: "text-[#8e8e93] dark:text-[#a0a0b8]" };
  }
  return { Icono: Info, color: "text-[#8e8e93] dark:text-[#a0a0b8]" };
}

function armarFilas(lista: Notificacion[]): Fila[] {
  const filas: Fila[] = [];
  const honorarios = lista.filter(esAvisoHonorariosCliente);
  const impuestos = lista.filter(esAvisoImpuestosCliente);
  const usados = new Set<string>();

  if (honorarios.length > 0) {
    const meses = mesesDe(honorarios);
    const reciente = laMasNueva(honorarios);
    const nombres = meses.map(nombreMes);
    const n = meses.length;
    filas.push({
      key: "honorarios",
      titulo: n === 1 ? "1 mes de honorarios pendiente" : `${n} meses de honorarios pendientes`,
      apoyo: unirMeses(nombres),
      ...tiempoAviso(reciente.createdAt),
      cuando: reciente.createdAt,
      leida: honorarios.every((a) => !!a.leidaEn),
      href: "/portal/honorarios",
      ids: honorarios.map((a) => a.id),
      Icono: Banknote,
      color: "text-[#2f9e6b]",
    });
    for (const a of honorarios) usados.add(a.id);
  }

  if (impuestos.length > 0) {
    const meses = mesesDe(impuestos);
    const reciente = laMasNueva(impuestos);
    const vencido = impuestos.some(
      (a) => a.tipo === "vencimiento_sin_pago" || /vencid/i.test(a.titulo)
    );
    const nombres = meses.map(nombreMes);
    const uno = meses[0] ?? reciente.periodo;
    const titulo =
      vencido && meses.length === 1
        ? `Impuestos de ${nombreMes(uno)} vencidos`
        : vencido
          ? "Impuestos vencidos"
          : meses.length === 1
            ? `Impuestos de ${nombreMes(uno)}`
            : "Impuestos por pagar";
    filas.push({
      key: "impuestos",
      titulo,
      apoyo: meses.length > 1 ? unirMeses(nombres) : undefined,
      ...tiempoAviso(reciente.createdAt),
      cuando: reciente.createdAt,
      leida: impuestos.every((a) => !!a.leidaEn),
      href: hrefDeclaraciones(vencido ? meses.find((m) =>
        impuestos.some(
          (a) =>
            a.periodo.mes === m.mes &&
            a.periodo.anio === m.anio &&
            (a.tipo === "vencimiento_sin_pago" || /vencid/i.test(a.titulo))
        )
      ) ?? uno : uno, "documentos-periodo"),
      ids: impuestos.map((a) => a.id),
      Icono: FileText,
      color: "text-[#c0392b] dark:text-[#ff6b81]",
    });
    for (const a of impuestos) usados.add(a.id);
  }

  const cierrePorMes = new Map<string, Notificacion[]>();
  for (const n of lista) {
    if (usados.has(n.id)) continue;
    const paso = pasoCierreDeNotificacion(n);
    if (!paso) continue;
    const key = `${n.periodo.anio}-${n.periodo.mes}`;
    const arr = cierrePorMes.get(key) ?? [];
    arr.push(n);
    cierrePorMes.set(key, arr);
  }
  for (const [key, avisos] of cierrePorMes) {
    const n = laMasNueva(avisos);
    const paso = n.cierrePaso ?? pasoCierreDeNotificacion(n) ?? 1;
    const mes = nombreMes(n.periodo);
    const texto = textoAvanceCierre(paso, mes);
    const Icono = ICONOS_PASO[Math.min(7, Math.max(1, paso)) - 1] ?? CircleCheck;
    filas.push({
      key: `cierre-${key}`,
      titulo: texto.titulo,
      apoyo: texto.apoyo,
      ...tiempoAviso(n.createdAt),
      cuando: n.createdAt,
      leida: avisos.every((a) => !!a.leidaEn),
      href: hrefDeclaraciones(n.periodo, anclaDelPaso(paso)),
      ids: avisos.map((a) => a.id),
      Icono,
      color: paso >= 7 ? "text-[#2f9e6b]" : "text-[#2563eb] dark:text-[#8eb0ff]",
    });
    for (const a of avisos) usados.add(a.id);
  }

  for (const n of lista) {
    if (usados.has(n.id) || n.tipo === "admin_previo_publicado") continue;
    const { Icono, color } = iconoSuelto(n);
    filas.push({
      key: n.id,
      titulo: tituloClaro(n.titulo),
      apoyo: n.detalle?.trim() || undefined,
      ...tiempoAviso(n.createdAt),
      cuando: n.createdAt,
      leida: !!n.leidaEn,
      href: hrefDestinoNotificacion(n),
      ids: [n.id],
      Icono,
      color,
    });
  }

  filas.sort((a, b) => b.cuando.localeCompare(a.cuando));
  return filas;
}

function BotonPulsoAccion({
  onClick,
  className,
  icono,
  children,
}: {
  onClick: () => void;
  className: string;
  icono: ReactNode;
  children: ReactNode;
}) {
  const [onda, setOnda] = useState(0);
  return (
    <button
      type="button"
      onClick={() => {
        setOnda((n) => n + 1);
        onClick();
      }}
      className={`relative inline-flex items-center gap-1.5 bg-transparent p-0 text-[14px] font-medium transition-transform duration-150 ease-out active:scale-95 ${className}`}
    >
      <span className="relative inline-flex">
        {onda > 0 ? (
          <span
            key={onda}
            aria-hidden
            className="rdc-aviso-onda pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 rounded-full bg-current"
          />
        ) : null}
        {icono}
      </span>
      {children}
    </button>
  );
}

export default function PortalCentroNotificaciones({
  lista,
  onMarcarLeida,
  onMarcarTodas,
  onBorrarTodas,
  onCerrar,
}: Props) {
  const router = useRouter();
  const filas = useMemo(() => armarFilas(lista), [lista]);
  const sinLeer = filas.filter((f) => !f.leida).length;
  const [campana, setCampana] = useState(0);

  useEffect(() => {
    setCampana(1);
  }, []);

  function sonarCampana() {
    setCampana((n) => n + 1);
  }

  function abrir(fila: Fila) {
    for (const id of fila.ids) onMarcarLeida(id);
    window.setTimeout(() => {
      onCerrar();
      router.push(fila.href);
    }, 180);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <style>{`
        @keyframes rdc-aviso-onda {
          from { transform: translate(-50%, -50%) scale(0.6); opacity: 0.28; }
          to { transform: translate(-50%, -50%) scale(2.6); opacity: 0; }
        }
        .rdc-aviso-onda { animation: rdc-aviso-onda 280ms ease-out forwards; }
        @keyframes rdc-campana-suena {
          0% { transform: rotate(0deg); }
          12% { transform: rotate(15deg); }
          28% { transform: rotate(-13deg); }
          44% { transform: rotate(10deg); }
          60% { transform: rotate(-8deg); }
          76% { transform: rotate(5deg); }
          88% { transform: rotate(-3deg); }
          100% { transform: rotate(0deg); }
        }
        .rdc-campana-suena {
          transform-origin: top center;
          animation: rdc-campana-suena 600ms ease-out;
        }
        .rdc-aviso-nueva { background-color: rgba(26, 22, 77, 0.05); }
        html.dark .rdc-aviso-nueva { background-color: rgba(255, 255, 255, 0.05); }
        @media (prefers-reduced-motion: reduce) {
          .rdc-aviso-onda, .rdc-campana-suena { animation: none; }
        }
      `}</style>
      <header className="shrink-0 bg-[linear-gradient(to_bottom,#ffffff,#f5f5f9)] pt-[max(14px,env(safe-area-inset-top))] dark:bg-[linear-gradient(to_bottom,#1a1930,#0f0e1a)]">
        <div className="flex items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Bell
              key={campana}
              size={22}
              strokeWidth={1.75}
              className={`shrink-0 text-[var(--portal-ink)] dark:text-white ${campana > 0 ? "rdc-campana-suena" : ""}`}
              aria-hidden
            />
            <h1 className="truncate text-[22px] font-bold tracking-tight text-[var(--portal-ink)] dark:text-white">
              Notificaciones
            </h1>
            {sinLeer > 0 ? (
              <span
                className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#FF3B30] text-[12px] font-bold leading-none text-white"
                style={sinLeer > 9 ? { paddingLeft: 5, paddingRight: 5 } : undefined}
              >
                {sinLeer > 99 ? "99+" : sinLeer}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onCerrar}
            className="grid h-9 w-9 shrink-0 place-items-center bg-transparent text-[#3a3a42] dark:text-white"
          >
            <X size={20} strokeWidth={1.75} />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 px-4">
          <BotonPulsoAccion
            onClick={() => {
              sonarCampana();
              onMarcarTodas();
            }}
            className="text-[#1a1a1a] dark:text-white"
            icono={<CheckCheck size={16} strokeWidth={1.75} aria-hidden />}
          >
            Marcar todas
          </BotonPulsoAccion>
          <BotonPulsoAccion
            onClick={() => {
              sonarCampana();
              onBorrarTodas();
            }}
            className="text-[#c0392b]"
            icono={<Trash2 size={16} strokeWidth={1.75} aria-hidden />}
          >
            Borrar todas
          </BotonPulsoAccion>
        </div>
        <div className="mt-3 h-px bg-[#eef0f4] dark:bg-[#2a2944]" />
      </header>

      <div className="rdc-notif-lista min-h-0 flex-1 overflow-y-auto overscroll-none bg-[#f5f5f9] pb-[max(12px,env(safe-area-inset-bottom))] dark:bg-[#0f0e1a]" style={{ overscrollBehavior: "none" }}>
        {filas.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-[#8e8e93] dark:text-[#a0a0b8]">
            <Bell size={36} strokeWidth={1.5} aria-hidden />
            <p className="mt-2 text-[15px]">No tienes notificaciones</p>
          </div>
        ) : (
          <ul>
            {filas.map((fila) => {
              const Icono = fila.Icono;
              return (
                <li key={fila.key} className="border-b border-[var(--portal-line)] px-2 py-1">
                  <button
                    type="button"
                    onClick={() => abrir(fila)}
                    className={`flex h-[76px] w-full items-center gap-3 rounded-[12px] px-2 text-left transition-[background-color,opacity] duration-300 ease-out ${
                      fila.leida ? "bg-transparent opacity-50" : "rdc-aviso-nueva"
                    }`}
                  >
                    <Icono
                      size={22}
                      strokeWidth={1.75}
                      className={`shrink-0 ${fila.color}`}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-[15px] font-bold leading-5 text-[var(--portal-ink)]">
                          {fila.titulo}
                        </span>
                        <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-[11px] font-normal leading-none text-[#1a164d] dark:text-white">
                          {fila.fecha}
                          {fila.reloj ? (
                            <Clock size={12} strokeWidth={1.75} aria-hidden />
                          ) : (
                            <Calendar size={12} strokeWidth={1.75} aria-hidden />
                          )}
                        </span>
                      </span>
                      <span className="mt-0.5 flex items-start gap-2">
                        <span className="h-5 min-w-0 flex-1 truncate text-[13px] leading-5 text-[var(--portal-text-secondary)]">
                          {fila.apoyo || "\u00a0"}
                        </span>
                        {fila.leida ? null : (
                          <span
                            className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#FF3B30]"
                            aria-label="Sin leer"
                          />
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
