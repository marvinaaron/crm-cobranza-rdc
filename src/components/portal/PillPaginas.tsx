"use client";

import { useEffect, useState, type ReactNode } from "react";
import PillDeslizable from "@/components/ui/PillDeslizable";

type Opcion<T extends string> = { value: T; label: string; disabled?: boolean };

type Props<T extends string> = {
  opciones: Opcion<T>[];
  value: T;
  onChange: (v: T) => void;
  paneles: Record<T, ReactNode>;
  acento?: "marca" | "portal" | "claro";
  size?: "md" | "sm";
  className?: string;
  pillClassName?: string;
  scrollable?: boolean;
  compact?: boolean;
  label?: string;
  /** Control segmentado. Solo Honorarios y la ventana Pagar. */
  segmento?: boolean;
};

/**
 * Píldora iOS: el contenido se desliza SOLO si arrastras o tocas la píldora.
 * El cuerpo de la página no se puede swipear.
 */
export default function PillPaginas<T extends string>({
  opciones,
  value,
  onChange,
  paneles,
  acento = "portal",
  size = "md",
  className = "",
  pillClassName = "",
  scrollable = false,
  compact = false,
  label,
  segmento = false,
}: Props<T>) {
  const n = opciones.length;
  const idx = Math.max(0, opciones.findIndex((o) => o.value === value));
  const [progress, setProgress] = useState(idx);
  const [arrastrando, setArrastrando] = useState(false);

  useEffect(() => {
    if (!arrastrando) setProgress(idx);
  }, [idx, arrastrando]);

  const irA = (v: T) => {
    setArrastrando(false);
    const i = opciones.findIndex((o) => o.value === v);
    setProgress(i < 0 ? 0 : i);
    onChange(v);
  };

  return (
    <div className={className}>
      {segmento ? (
        <div className="flex h-10 rounded-[12px] bg-[#e8e8f0] p-1" role="tablist" aria-label={label}>
          {opciones.map((op) => {
            const activa = op.value === value;
            return (
              <button
                key={op.value}
                type="button"
                role="tab"
                aria-selected={activa}
                disabled={op.disabled}
                onClick={() => irA(op.value)}
                className={`flex-1 rounded-[10px] text-[13px] font-semibold transition-all duration-200 ${
                  activa
                    ? "bg-white text-[#1a164d] shadow-[0_1px_3px_rgba(26,22,77,0.06)]"
                    : "text-[#6b6b85]"
                }`}
              >
                {op.label}
              </button>
            );
          })}
        </div>
      ) : (
        <PillDeslizable
          acento={acento}
          size={size}
          label={label}
          className={pillClassName}
          scrollable={scrollable}
          compact={compact}
          opciones={opciones}
          value={value}
          onChange={irA}
          progress={n > 1 ? progress : undefined}
          instantThumb={arrastrando}
          onScrub={
            n > 1
              ? (p) => {
                  setArrastrando(true);
                  setProgress(p);
                }
              : undefined
          }
        />
      )}
      <div className="mt-3 overflow-x-clip overscroll-x-none [touch-action:pan-y]">
        <div
          className="flex w-full items-start gap-6 [touch-action:pan-y]"
          style={{
            transform: `translate3d(calc(${-progress} * (100% + 1.5rem)), 0, 0)`,
            transition: arrastrando
              ? "none"
              : segmento
                ? "transform 200ms ease"
                : "transform 300ms cubic-bezier(0.32, 0.72, 0, 1)",
          }}
        >
          {opciones.map((op) => (
            <div key={op.value} className="w-full min-w-full shrink-0 basis-full">
              {paneles[op.value]}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
