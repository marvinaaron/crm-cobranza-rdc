"use client";

import { useEffect, useState } from "react";
import { MESES_NOM } from "@/lib/clientes";
import { PORTAL_URGENCIA } from "@/components/portal/portal-ui";
import { waLinkPortal } from "@/lib/portal/whatsapp";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalRingProgress from "@/components/portal/ui/PortalRingProgress";

const VIGENCIA_TOTAL = 1461;

type CertEstado = {
  tiene: boolean;
  diasRestantes?: number;
  vigenciaFin?: string;
  vigenciaFinLabel?: string;
};

type Payload = {
  efirma?: CertEstado;
  sello?: { tiene: boolean; diasRestantes?: number; vigenciaFin?: string };
};

function fmtVence(iso?: string, label?: string) {
  if (label) return label;
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${MESES_NOM[d.getMonth()].slice(0, 3).toLowerCase()} ${d.getFullYear()}`;
}

function mesTitulo(mes: string): string {
  const limpio = mes.toLocaleLowerCase("es-MX");
  return (
    MESES_NOM.find((nombre) => nombre.toLocaleLowerCase("es-MX") === limpio) ??
    mes.charAt(0).toUpperCase() + mes.slice(1)
  );
}

/** "Vence 16 Octubre 2027". Solo la card de e.firma. */
function venceCorto(iso?: string, label?: string): string | null {
  const largo = label?.trim().match(/^(\d{1,2})\s+de\s+([a-záéíóúñ]+)\s+de\s+(\d{4})$/i);
  if (largo) return `Vence ${largo[1]} ${mesTitulo(largo[2])} ${largo[3]}`;
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const partes = new Intl.DateTimeFormat("es-MX", {
    timeZone: "America/Mexico_City",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).formatToParts(d);
  const dia = partes.find((p) => p.type === "day")?.value;
  const mes = Number(partes.find((p) => p.type === "month")?.value);
  const anio = partes.find((p) => p.type === "year")?.value;
  if (!dia || !mes || !anio || !MESES_NOM[mes - 1]) return null;
  return `Vence ${dia} ${MESES_NOM[mes - 1]} ${anio}`;
}

function tonoCert(dias: number) {
  if (dias < 0 || dias < 60) {
    return {
      stroke: PORTAL_URGENCIA.danger,
      estado: dias < 0 ? "Vencido" : "Por vencer",
      cls: "text-[var(--portal-danger)]",
    };
  }
  if (dias <= 180) {
    return {
      stroke: PORTAL_URGENCIA.warn,
      estado: "Por vencer",
      cls: "text-[var(--portal-warn-ink)]",
    };
  }
  return {
    stroke: PORTAL_URGENCIA.ok,
    estado: "Vigente",
    cls: "text-[var(--portal-ok)]",
  };
}

export default function PortalInicioCertificados() {
  const [data, setData] = useState<Payload | null>(null);
  const { contador } = usePortalContadorAsignado();

  useEffect(() => {
    let vivo = true;
    void fetch("/api/portal/documentos-fiscales", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Payload | null) => {
        if (vivo) setData(d);
      })
      .catch(() => {
        if (vivo) setData(null);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const wa = waLinkPortal(
    contador?.telefono,
    "Hola, necesito ayuda con mis certificados (e.firma / CSD)."
  );
  const efirma = data?.efirma;
  const sello = data?.sello;

  return (
    <section id="certificados">
      <PortalSectionTitle
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
        }
      >
        Mis certificados
      </PortalSectionTitle>

      <div className="grid grid-cols-2 gap-2 min-[431px]:gap-3">
        <CertCard
          nombre="e.firma"
          tiene={Boolean(efirma?.tiene)}
          dias={efirma?.tiene ? Number(efirma.diasRestantes ?? 0) : null}
          venceLabel={fmtVence(efirma?.vigenciaFin, efirma?.vigenciaFinLabel)}
          textoVence={venceCorto(efirma?.vigenciaFin, efirma?.vigenciaFinLabel)}
          renovarHref={wa}
          delayMs={0}
          vacioLabel="Sin e.firma"
        />
        <CertCard
          nombre="Sellos digitales (CSD)"
          tiene={Boolean(sello?.tiene)}
          dias={
            sello?.tiene ? Number(sello.diasRestantes ?? VIGENCIA_TOTAL) : null
          }
          venceLabel={
            sello?.tiene ? fmtVence(sello.vigenciaFin) ?? "Registrados" : null
          }
          renovarHref={wa}
          solicitarHref={wa}
          delayMs={80}
          vacioLabel="Sin sellos"
        />
      </div>
    </section>
  );
}

function CertCard({
  nombre,
  tiene,
  dias,
  venceLabel,
  textoVence,
  renovarHref,
  solicitarHref,
  delayMs,
  vacioLabel,
}: {
  nombre: string;
  tiene: boolean;
  dias: number | null;
  venceLabel: string | null;
  textoVence?: string | null;
  renovarHref: string;
  solicitarHref?: string;
  delayMs: number;
  vacioLabel: string;
}) {
  const diasSafe = dias ?? 0;
  const pct =
    tiene && dias != null
      ? Math.max(
          0,
          Math.min(100, Math.round((Math.max(0, diasSafe) / VIGENCIA_TOTAL) * 100))
        )
      : 0;

  if (!tiene || dias == null) {
    return (
      <PortalCard className="min-h-[88px] flex flex-col justify-between bg-slate-100/80 dark:bg-white/5 shadow-none">
        <p className="text-[clamp(15px,4.2vw,18px)] font-semibold leading-tight text-[var(--portal-text-secondary)]">
          {nombre}
        </p>
        <div className="mt-2 flex items-center justify-between gap-2 whitespace-nowrap">
          <p className="min-w-0 text-[clamp(11px,3.2vw,13px)] font-medium text-slate-400">
            {vacioLabel}
          </p>
          {solicitarHref ? (
            <a
              href={solicitarHref}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 text-[clamp(11px,3.2vw,13px)] font-semibold text-[var(--portal-navy)]"
            >
              Solicitar ›
            </a>
          ) : null}
        </div>
      </PortalCard>
    );
  }

  const t = tonoCert(dias);
  const mostrarRenovar = dias < 60;

  return (
    <PortalCard className="min-h-[88px] flex items-center gap-3 !p-3.5">
      <PortalRingProgress
        size={56}
        stroke={6}
        box="clamp(48px, 14vw, 56px)"
        value={pct}
        max={100}
        color={t.stroke}
        delayMs={delayMs}
      >
        <span className="text-[14px] font-bold tabular-nums text-[var(--portal-ink)] dark:text-white">
          {Math.max(0, dias)}
        </span>
        <span className="text-[10px] font-medium text-[var(--portal-text-secondary)]">
          días
        </span>
      </PortalRingProgress>
      <div className="min-w-0 flex-1">
        <p className="text-[clamp(15px,4.2vw,18px)] font-semibold leading-tight text-[var(--portal-ink)] dark:text-white">
          {nombre}
        </p>
        <p className={`mt-0.5 text-[clamp(11px,3.2vw,13px)] font-semibold ${t.cls}`}>
          {dias < 0 ? "Vencido" : t.estado}
        </p>
        {textoVence ? (
          <p className="mt-0.5 line-clamp-2 text-[clamp(11px,3.2vw,13px)] font-medium leading-tight text-[var(--portal-text-secondary)]">
            {textoVence}
          </p>
        ) : venceLabel ? (
          <p className="mt-0.5 text-[clamp(11px,3.2vw,13px)] font-medium leading-tight text-[var(--portal-text-secondary)]">
            vence {venceLabel}
          </p>
        ) : null}
        {mostrarRenovar ? (
          <a
            href={renovarHref}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-[var(--portal-fs-xs)] font-semibold text-[var(--portal-navy)]"
          >
            Renovar ›
          </a>
        ) : null}
      </div>
    </PortalCard>
  );
}
