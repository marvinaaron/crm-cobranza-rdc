"use client";

import type { ReactNode } from "react";
import {
  ANILLO_EASE,
  ANILLO_MS,
  useAnilloFill,
  useEnVista,
  useTrazoSuave,
} from "@/hooks/useAnilloFill";

type Props = {
  size?: number;
  stroke?: number;
  value: number;
  max?: number;
  color?: string;
  trackColor?: string;
  /** Arco 270° (gauge) o círculo completo. */
  arc?: "full" | "gauge";
  delayMs?: number;
  children?: ReactNode;
  className?: string;
  /** Tamaño en pantalla. La geometría sigue usando `size` como viewBox. */
  box?: string;
  /** Duración del llenado al aparecer. */
  durationMs?: number;
  /** Si el padre ya observa la vista, se usa esa señal. */
  enPantalla?: boolean;
  "aria-label"?: string;
};

/**
 * Anillo de progreso: extremos redondeados, pista gris.
 * Al aparecer, solo se anima el trazo, de vacío a su valor, en 1.6s.
 */
export default function PortalRingProgress({
  size = 80,
  stroke = 12,
  value,
  max = 100,
  color = "var(--portal-navy)",
  trackColor = "var(--portal-track)",
  arc = "full",
  delayMs = 0,
  children,
  className = "",
  box,
  durationMs = ANILLO_MS,
  enPantalla,
  "aria-label": ariaLabel,
}: Props) {
  const propio = useEnVista<HTMLSpanElement>();
  const visible = enPantalla ?? propio.visible;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const arcLen = arc === "gauge" ? (270 / 360) * circ : circ;
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const offset = useAnilloFill(arcLen, pct, delayMs, visible);
  const suave = useTrazoSuave(visible, delayMs, durationMs);

  return (
    <span
      ref={propio.ref}
      className={`relative inline-flex shrink-0 ${className}`}
      style={{ width: box ?? size, height: box ?? size }}
      role="img"
      aria-label={ariaLabel}
    >
      <svg
        width={box ? "100%" : size}
        height={box ? "100%" : size}
        viewBox={box ? `0 0 ${size} ${size}` : undefined}
        className={arc === "gauge" ? "rotate-[135deg]" : "-rotate-90"}
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={arc === "gauge" ? `${arcLen} ${circ}` : undefined}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={arc === "gauge" ? `${arcLen} ${circ}` : circ}
          strokeDashoffset={offset}
          style={{
            transitionProperty: "stroke-dashoffset",
            transitionDuration: suave ? `${durationMs}ms` : "0ms",
            transitionTimingFunction: ANILLO_EASE,
          }}
        />
      </svg>
      {children ? (
        <span className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          {children}
        </span>
      ) : null}
    </span>
  );
}
