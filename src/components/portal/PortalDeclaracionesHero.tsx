"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  CircleCheck,
  ClipboardList,
  FileText,
  PenLine,
  Receipt,
  Search,
} from "lucide-react";
import PortalMontoAnimado from "@/components/portal/PortalMontoAnimado";
import VelocimetroVencimiento from "@/components/portal/VelocimetroVencimiento";
import { CLASE_PULSO } from "@/components/portal/BotonPulso";
import { usePrefiereSinMovimiento } from "@/components/portal/PortalCelebracionPago";
import { formatMontoImpuesto } from "@/lib/cumplimiento";

export type PastillaObligacion = {
  id: string;
  etiqueta: string;
  color: string;
};

type Concepto = { etiqueta: string; monto: number };

type Props = {
  mes: string;
  anio: number;
  hrefPrev: string;
  hrefNext: string;
  puedePrev: boolean;
  puedeNext: boolean;
  esVigente: boolean;
  hrefVigente: string;
  etiquetaVigente: string;
  obligaciones: PastillaObligacion[];
  activaId: string;
  onElegir: (id: string) => void;
  listo: boolean;
  pagado: boolean;
  vencida: boolean;
  monto: number;
  conceptos: Concepto[];
  linea?: string;
  fechaVence?: string;
  paso: number;
  nombrePaso: string;
  color: string;
  onSubir: () => void;
  onPendientes: () => void;
  descarga: ReactNode;
};

export default function PortalDeclaracionesHero({
  mes,
  anio,
  hrefPrev,
  hrefNext,
  puedePrev,
  puedeNext,
  esVigente,
  hrefVigente,
  etiquetaVigente,
  obligaciones,
  activaId,
  onElegir,
  listo,
  pagado,
  vencida,
  monto,
  conceptos,
  linea,
  fechaVence,
  paso,
  nombrePaso,
  color,
  onSubir,
  onPendientes,
  descarga,
}: Props) {
  const quieto = usePrefiereSinMovimiento();
  const pct = Math.round((Math.min(7, Math.max(1, paso)) / 7) * 100);
  const [fill, setFill] = useState(quieto ? pct : 0);
  const colorPastilla = obligaciones.find((o) => o.id === activaId)?.color ?? color;

  useEffect(() => {
    document.documentElement.style.setProperty("--rdc-hero", color);
    window.dispatchEvent(new Event("rdc-hero"));
    return () => {
      document.documentElement.style.removeProperty("--rdc-hero");
    };
  }, [color]);

  useEffect(() => {
    if (quieto) {
      setFill(pct);
      return;
    }
    setFill(0);
    const id = requestAnimationFrame(() => setFill(pct));
    return () => cancelAnimationFrame(id);
  }, [pct, color, quieto, activaId]);

  const copiar = async (texto: string, set: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(texto);
      set(true);
      window.setTimeout(() => set(false), 2000);
    } catch {
      set(false);
    }
  };

  return (
    <section
      className="rdc-hero-tope rdc-hero-tarjeta relative -mx-3 overflow-hidden text-white min-[431px]:-mx-4 sm:-mx-6 md:mx-0"
      style={{
        background: "linear-gradient(to bottom, #2b2d33, #1c1d22)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0"
        style={{
          height: `${Math.min(100, fill + 15)}%`,
          background: `linear-gradient(to top, ${color} 0%, ${color} ${(fill / Math.max(fill + 15, 1)) * 100}%, transparent 100%)`,
          transition: quieto ? "none" : "height 800ms ease-out, background 400ms ease-out",
        }}
      />
      <div
        className={`rdc-hero-aire relative px-5 pt-[calc(env(safe-area-inset-top)+3.5rem+12px)] ${
          listo || pagado ? "pb-5" : "pb-3"
        }`}
      >
        <div className="md:flex md:items-center md:gap-6">
        <div className="min-w-0 md:min-w-[280px] md:flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <Link
                href={hrefPrev}
                aria-disabled={!puedePrev}
                className={`flex h-8 w-8 items-center justify-center ${puedePrev ? "" : "pointer-events-none opacity-30"}`}
                aria-label="Mes anterior"
              >
                ‹
              </Link>
              <p className="text-[22px] font-bold leading-none">{mes}</p>
              <Link
                href={hrefNext}
                aria-disabled={!puedeNext}
                className={`flex h-8 w-8 items-center justify-center ${puedeNext ? "" : "pointer-events-none opacity-30"}`}
                aria-label="Mes siguiente"
              >
                ›
              </Link>
              <p className="ml-1 text-[22px] font-bold leading-none">{anio}</p>
            </div>
          </div>
          <div className="text-white [&_button]:text-white">{descarga}</div>
        </div>
        {obligaciones.length > 1 ? (
          <div className="mt-3 flex gap-2">
            {obligaciones.map((ob) => {
              const activa = ob.id === activaId;
              return (
                <button
                  key={ob.id}
                  type="button"
                  onClick={() => onElegir(ob.id)}
                  className="rounded-full px-3 py-1 text-[13px] font-semibold transition-colors duration-400"
                  style={{
                    backgroundColor: activa ? "#ffffff" : "rgba(255,255,255,0.15)",
                    color: activa ? ob.color : "#ffffff",
                    transition: "background-color 400ms ease, color 400ms ease",
                  }}
                >
                  {ob.etiqueta}
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="mt-2 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            {!esVigente ? (
              <p className="mb-2 text-[12px] text-white/80">
                Estás viendo un mes anterior ·{" "}
                <Link href={hrefVigente} className="font-semibold text-white">
                  Ir a {etiquetaVigente}
                </Link>
              </p>
            ) : null}
            <button
              type="button"
              onClick={onPendientes}
              className="text-[12px] font-semibold text-white/80"
            >
              Ver pendientes ›
            </button>
          </div>
          <div
            key={`${mes}-${anio}-${activaId}-${paso}`}
            className={`shrink-0 text-white ${quieto ? "" : "rdc-paso-fade"}`}
          >
            <IconoPaso paso={paso} quieto={quieto} />
          </div>
        </div>
        </div>

        <div className="mt-3 md:mt-0 md:w-[min(280px,36%)] md:shrink-0">
        {pagado ? (
          <div className="text-center">
            <p className="text-[48px] font-bold leading-none">✓</p>
            <p className="mt-1 text-[28px] font-extrabold">¡Pagado! 🎉</p>
          </div>
        ) : listo ? (
          <HeroListo
            monto={monto}
            conceptos={conceptos}
            linea={linea}
            fechaVence={fechaVence}
            vencida={vencida}
            colorPastilla={colorPastilla}
            onSubir={onSubir}
            copiar={copiar}
          />
        ) : (
          <HeroCalculando mes={mes} paso={paso} nombrePaso={nombrePaso} />
        )}
        </div>
        </div>
      </div>
      <style>{`@keyframes rdc-paso-fade{from{opacity:0}to{opacity:1}}.rdc-paso-fade{animation:rdc-paso-fade 200ms ease}@keyframes rdc-engranaje{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.rdc-paso-fade,.rdc-engranaje{animation:none}}`}</style>
    </section>
  );
}

const ICONOS_PASO = [PenLine, Search, ClipboardList, FileText, Receipt, CircleCheck] as const;

function IconoPaso({ paso, quieto }: { paso: number; quieto: boolean }) {
  const n = Math.min(7, Math.max(1, paso));
  if (n === 1) {
    return (
      <span
        className="inline-flex"
        style={quieto ? undefined : { animation: "rdc-engranaje 4s linear infinite" }}
      >
        <Engrane />
      </span>
    );
  }
  const Icono = ICONOS_PASO[n - 2] ?? CircleCheck;
  return <Icono size={36} strokeWidth={1.75} aria-hidden />;
}

function HeroListo({
  monto,
  conceptos,
  linea,
  fechaVence,
  vencida,
  onSubir,
  copiar,
}: {
  monto: number;
  conceptos: Concepto[];
  linea?: string;
  fechaVence?: string;
  vencida: boolean;
  colorPastilla: string;
  onSubir: () => void;
  copiar: (texto: string, set: (v: boolean) => void) => Promise<void>;
}) {
  const [montoCopiado, setMontoCopiado] = useState(false);
  const [lineaCopiada, setLineaCopiada] = useState(false);
  const textos = conceptos.map((c) => `${c.etiqueta} ${formatMontoImpuesto(c.monto)}`);
  const lineas =
    textos.length <= 3
      ? textos
      : [textos[0], textos[1], `+${textos.length - 2} más`];
  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-white/70">Total a pagar</p>
          <div className="mt-2 flex items-center gap-2">
            <p className="text-[46px] font-black leading-none tabular-nums">
              <PortalMontoAnimado value={monto} />
            </p>
            <button
              type="button"
              disabled={vencida}
              onClick={() => void copiar(monto.toFixed(2), setMontoCopiado)}
              aria-label={
                vencida ? "Línea vencida" : montoCopiado ? "Monto copiado" : "Copiar monto"
              }
              className={`flex h-5 w-5 shrink-0 items-center justify-center ${
                vencida
                  ? "cursor-not-allowed text-white opacity-35"
                  : montoCopiado
                    ? "text-[#2f9e6b]"
                    : "text-white"
              }`}
            >
              {montoCopiado && !vencida ? <Paloma /> : <Copiar />}
            </button>
            {lineas.length > 0 ? (
              <ul className="min-w-0 pt-1 text-[12px] leading-4 text-white/80">
                {lineas.map((t) => (
                  <li key={t} className="truncate">
                    {t}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {linea ? (
            <div className="mt-2">
              <p className="text-[12px] text-white/70">Línea de captura</p>
              <div className="mt-1 flex items-center gap-2">
                <p
                  className={`min-w-0 truncate text-[19px] font-bold tabular-nums tracking-[0.5px] ${
                    vencida ? "text-white/50 line-through" : ""
                  }`}
                >
                  {linea}
                </p>
                <button
                  type="button"
                  disabled={vencida}
                  onClick={() => void copiar(linea.replace(/\s+/g, ""), setLineaCopiada)}
                  aria-label={
                    vencida
                      ? "Línea vencida"
                      : lineaCopiada
                        ? "Línea copiada"
                        : "Copiar línea de captura"
                  }
                  className={`flex h-5 w-5 shrink-0 items-center justify-center ${
                    vencida
                      ? "cursor-not-allowed text-white opacity-35"
                      : lineaCopiada
                        ? "text-[#2f9e6b]"
                        : "text-white"
                  }`}
                >
                  {lineaCopiada && !vencida ? <Paloma /> : <Copiar />}
                </button>
              </div>
            </div>
          ) : null}
          {vencida ? (
            <p className="mt-2 text-[12px] text-white/80">
              El plazo ya pasó. Si ya pagaste, sube tu comprobante.
            </p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-center gap-2">
          {vencida ? (
            <span className="rdc-hero-blanco inline-flex items-center gap-1.5 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1a164d]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF3B30]" aria-hidden />
              Vencida
            </span>
          ) : null}
          {fechaVence ? (
            <VelocimetroVencimiento fechaIso={fechaVence} sobreOscuro />
          ) : null}
        </div>
      </div>
      <button
        type="button"
        onClick={onSubir}
        className={`${CLASE_PULSO} rdc-hero-blanco mt-4 flex h-[54px] w-full items-center justify-center rounded-[14px] bg-white text-[15px] font-semibold text-[#1a164d]`}
      >
        Subir comprobante
      </button>
    </div>
  );
}

function HeroCalculando({
  mes,
  paso,
  nombrePaso,
}: {
  mes: string;
  paso: number;
  nombrePaso: string;
}) {
  return (
    <div>
      <p className="text-[28px] font-extrabold leading-tight">Estamos calculando tus impuestos</p>
      <p className="mt-2 text-[14px] text-white/70">
        Tu contador está preparando tu declaración de {mes}. Te avisaremos cuando esté lista.
      </p>
      <span
        className="mt-2 inline-flex rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold"
        aria-label={`Paso ${paso} de 7, ${nombrePaso}`}
      >
        En proceso · Paso {paso} de 7
      </span>
    </div>
  );
}

function Copiar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function Paloma() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function Engrane() {
  return (
    <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}
