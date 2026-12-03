"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  COLORES_PORTADA,
  PORTADA_DEFAULT,
  imagenPortada,
  type TipoPortada,
} from "@/lib/portal/portada";

const MASCARA =
  "linear-gradient(180deg, #000 0%, #000 30%, rgba(0,0,0,.75) 45%, rgba(0,0,0,.45) 58%, rgba(0,0,0,.2) 70%, rgba(0,0,0,.06) 82%, transparent 92%)";

export function useFotoDelMes() {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    fetch("/api/portal/portada-mes", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { url?: string | null } | null) => {
        if (vivo) setUrl(d?.url ?? null);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);
  return url;
}

export function PortadaCapa({
  tipo,
  color,
  propiaUrl,
  mesUrl,
}: {
  tipo: TipoPortada;
  color?: string | null;
  propiaUrl?: string | null;
  mesUrl?: string | null;
}) {
  if (tipo === "ninguna") return null;
  const imagen = imagenPortada({ tipo, propiaUrl, mesUrl });
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-[340px]"
      style={{
        WebkitMaskImage: MASCARA,
        maskImage: MASCARA,
        backgroundColor: tipo === "color" ? color || COLORES_PORTADA[0] : undefined,
        backgroundImage: imagen ? `url("${imagen}")` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center 38%",
      }}
    >
      <div
        className="absolute inset-x-0 top-0 h-[110px]"
        style={{ background: "linear-gradient(180deg, rgba(0,0,0,.35), transparent)" }}
      />
    </div>
  );
}

/** El nombre del régimen cabe siempre en una sola línea. */
export function LineaRegimen({ texto }: { texto: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let s = 15;
    el.style.fontSize = "15px";
    while (s > 9 && el.scrollWidth > el.clientWidth + 1) {
      s -= 0.5;
      el.style.fontSize = `${s}px`;
    }
  }, [texto]);
  return (
    <p
      ref={ref}
      className="w-full whitespace-nowrap text-center font-semibold text-[#4b4f63] dark:text-[#b8bacb]"
      style={{ fontSize: 15 }}
    >
      {texto}
    </p>
  );
}

function Palomita() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden className="absolute bottom-0.5 right-0.5">
      <path d="M20 6 9 17l-5-5" fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 6 9 17l-5-5" fill="none" stroke="#2f9e6b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function EstrellaMes() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M12 2.2 14.7 8.2 21.2 8.9 16.4 13.2 17.8 19.6 12 16.4 6.2 19.6 7.6 13.2 2.8 8.9 9.3 8.2Z"
        fill="#f5b301"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PalomitaFuera() {
  return (
    <span className="pointer-events-none absolute -right-2 -top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#2f9e6b]">
      <svg width="11" height="11" viewBox="0 0 24 24" aria-hidden>
        <path d="M20 6 9 17l-5-5" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

function MarcoImagen({
  selected,
  onClick,
  children,
  label,
  dashed,
  fondoBlanco,
  estrella,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  label: ReactNode;
  dashed?: boolean;
  fondoBlanco?: boolean;
  estrella?: boolean;
}) {
  return (
    <div className="flex w-11 shrink-0 flex-col items-center">
      <div className="relative h-11 w-11">
        <button
          type="button"
          onClick={onClick}
          className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-[14px] border ${
            dashed ? "border-dashed border-[#c5c5d4]" : "border-[#eef0f4]"
          } ${selected ? "outline outline-2 outline-offset-1 outline-[#1a164d] dark:outline-white" : ""}`}
          style={fondoBlanco ? { backgroundColor: "#ffffff" } : undefined}
        >
          {children}
        </button>
        {estrella ? (
          <span className={`pointer-events-none absolute -top-2 z-10 ${selected ? "-left-2" : "-right-2"}`}>
            <EstrellaMes />
          </span>
        ) : null}
        {selected ? <PalomitaFuera /> : null}
      </div>
      <div className="mt-1 flex h-4 items-center justify-center whitespace-nowrap text-[11px] leading-none text-[#8a8aa6]">
        {label}
      </div>
    </div>
  );
}

export function SelectorPortada({
  tipo,
  color,
  propiaUrl,
  mesUrl,
  subiendo,
  onTipo,
  onColor,
  onSubir,
}: {
  tipo: TipoPortada;
  color: string;
  propiaUrl?: string | null;
  mesUrl?: string | null;
  subiendo?: boolean;
  onTipo: (t: TipoPortada) => void;
  onColor: (c: string) => void;
  onSubir: (file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [tip, setTip] = useState(false);
  const imagenMes = mesUrl || PORTADA_DEFAULT;

  return (
    <div className="rdc-portada-card p-4">
      <p className="text-[12px] font-semibold text-[#4b4f63] dark:text-[#b8bacb]">Imagen</p>
      <div className="mt-3 flex items-start justify-between overflow-visible">
        <MarcoImagen selected={tipo === "default"} onClick={() => onTipo("default")} label="Default">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={PORTADA_DEFAULT} alt="" className="h-full w-full object-cover" />
        </MarcoImagen>
        <div className="relative">
          <MarcoImagen
            selected={tipo === "mes"}
            onClick={() => onTipo("mes")}
            estrella
            label={
              <>
                Del mes
                <button
                  type="button"
                  aria-label="Qué es la foto del mes"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTip((v) => !v);
                  }}
                  className="ml-0.5 inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border border-[#3b9cff] bg-transparent text-[8px] font-bold leading-none text-[#3b9cff]"
                >
                  !
                </button>
              </>
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagenMes} alt="" className="h-full w-full object-cover" />
          </MarcoImagen>
          {tip ? (
            <span className="absolute left-1/2 top-full z-20 mt-1 w-48 -translate-x-1/2 rounded-xl bg-[#1a164d] px-3 py-2 text-left text-[11px] font-medium leading-snug text-white shadow-lg">
              Cada mes se pone automáticamente una imagen nueva alusiva a la temporada.
            </span>
          ) : null}
        </div>
        {propiaUrl ? (
          <MarcoImagen selected={tipo === "propia"} onClick={() => onTipo("propia")} label="Mi foto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={propiaUrl} alt="" className="h-full w-full object-cover" />
          </MarcoImagen>
        ) : null}
        <MarcoImagen dashed label="Subir foto" selected={false} onClick={() => inputRef.current?.click()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8a8aa6" strokeWidth="1.8" aria-hidden>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <circle cx="8.5" cy="10" r="1.4" />
            <path d="m21 16-5.2-5.2a1.5 1.5 0 0 0-2.1 0L4 19" />
          </svg>
          {subiendo ? <span className="absolute inset-0 bg-white/70" /> : null}
        </MarcoImagen>
        <MarcoImagen
          selected={tipo === "ninguna"}
          onClick={() => onTipo("ninguna")}
          label="Sin fondo"
          fondoBlanco
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8a8aa6" strokeWidth="1.8" aria-hidden>
            <circle cx="12" cy="12" r="8" />
            <path d="m6 18 12-12" />
          </svg>
        </MarcoImagen>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onSubir(file);
        }}
      />

      <p className="mt-4 text-[12px] font-semibold text-[#4b4f63] dark:text-[#b8bacb]">Color</p>
      <div
        className="-mr-4 mt-3 flex gap-2 overflow-x-auto pr-6"
        style={{ scrollbarWidth: "none" }}
      >
        {COLORES_PORTADA.map((c) => {
          const on = tipo === "color" && color.toLowerCase() === c;
          return (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => onColor(c)}
              className={`relative h-11 w-11 shrink-0 rounded-[14px] ${
                on ? "outline outline-2 outline-offset-1 outline-[#1a164d] dark:outline-white" : ""
              }`}
              style={{ backgroundColor: c }}
            >
              {on ? <Palomita /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
