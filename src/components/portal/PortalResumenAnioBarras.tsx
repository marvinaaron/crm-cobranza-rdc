"use client";

import Link from "next/link";

export type EstadoMesBarra =
  | "a_tiempo"
  | "tarde"
  | "en_revision"
  | "pendiente"
  | "futuro"
  | "sin_cuota";

export type MesBarraAnio = {
  mes: number;
  label: string;
  estado: EstadoMesBarra;
};

const COLOR_MES: Record<EstadoMesBarra, string> = {
  a_tiempo: "bg-emerald-500",
  tarde: "bg-amber-400",
  en_revision: "bg-[#8a8aa0]",
  pendiente: "bg-rose-500",
  futuro: "bg-slate-200 dark:bg-white/15",
  sin_cuota: "bg-slate-100 dark:bg-white/10",
};

type Props = {
  meses: MesBarraAnio[];
  pendientes: number;
  pagarHref?: string;
  pagarLabel?: string;
  alDia: string;
  onPagar?: () => void;
  onMes?: (mes: number) => void;
};

/** Barras del Resumen del año (Perfil). Mismas pastillas, iniciales y leyenda. */
export default function PortalResumenAnioBarras({
  meses,
  pendientes,
  pagarHref,
  pagarLabel = "Pagar ahora",
  alDia,
  onPagar,
  onMes,
}: Props) {
  return (
    <>
      <div className="flex gap-1">
        {meses.map((m) => {
          const barra = (
            <>
              <div
                className={`h-2.5 w-full rounded-full ${COLOR_MES[m.estado]}`}
                title={m.label}
              />
              <p className="mt-1 text-center text-[9px] font-bold text-slate-400">{m.label}</p>
            </>
          );
          return (
            <div key={m.mes} className="min-w-0 flex-1">
              {onMes ? (
                <button type="button" onClick={() => onMes(m.mes)} className="w-full">
                  {barra}
                </button>
              ) : (
                barra
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-3 text-[11px] font-medium text-slate-500">
        <span className="inline-flex items-center gap-1">
          <i className="h-2 w-2 rounded-full bg-emerald-500" /> A tiempo
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2 w-2 rounded-full bg-amber-400" /> Tarde
        </span>
        <span className="inline-flex items-center gap-1">
          <i className="h-2 w-2 rounded-full bg-rose-500" /> Pendiente
        </span>
        {meses.some((m) => m.estado === "en_revision") ? (
          <span className="inline-flex items-center gap-1">
            <i className="h-2 w-2 rounded-full bg-[#8a8aa0]" /> En revisión
          </span>
        ) : null}
      </div>
      {pendientes > 0 ? (
        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">
            Tienes {pendientes} mes{pendientes === 1 ? "" : "es"} pendiente
            {pendientes === 1 ? "" : "s"}
          </p>
          {pagarHref ? (
            <Link
              href={pagarHref}
              onClick={onPagar}
              className="shrink-0 rounded-xl px-3.5 py-2 text-[13px] font-semibold text-white"
              style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
            >
              {pagarLabel}
            </Link>
          ) : null}
        </div>
      ) : (
        <p className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">{alDia}</p>
      )}
    </>
  );
}
