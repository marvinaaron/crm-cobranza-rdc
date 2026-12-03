"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

export const ANILLO_MS = 1600;
export const ANILLO_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

/** Misma curva que el trazo, para que el número termine junto con el arco. */
export function curvaAnillo(t: number): number {
  const x1 = 0.22;
  const y1 = 1;
  const x2 = 0.36;
  const y2 = 1;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (u: number) => ((ax * u + bx) * u + cx) * u;
  const sampleY = (u: number) => ((ay * u + by) * u + cy) * u;
  let u = t;
  for (let i = 0; i < 8; i++) {
    const dx = (3 * ax * u + 2 * bx) * u + cx;
    if (Math.abs(dx) < 1e-6) break;
    u -= (sampleX(u) - t) / dx;
  }
  return sampleY(Math.min(1, Math.max(0, u)));
}

/** El elemento está lo bastante dentro de la pantalla como para animarse. */
export function useEnVista<T extends Element>(): {
  ref: RefObject<T | null>;
  visible: boolean;
} {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entrada]) => setVisible(entrada.isIntersecting),
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return { ref, visible };
}

/**
 * Arranca el anillo vacío y, al estar en pantalla, anima hasta `pct`.
 * Salir y volver a entrar repite la entrada. Un cambio de `pct` con el
 * anillo ya visible no la reinicia: el trazo salta al nuevo valor.
 * `visible` en false deja el arco vacío (salvo reducir movimiento).
 */
export function useAnilloFill(
  circunferencia: number,
  pct: number,
  delayMs = 0,
  visible = true
): number {
  const reduce = usePrefersReducedMotion();
  const target = circunferencia * (1 - Math.max(0, Math.min(100, pct)) / 100);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (reduce) {
      setListo(true);
      return;
    }
    if (!visible) {
      setListo(false);
      return;
    }
    setListo(false);
    let inner = 0;
    let outer = 0;
    const start = window.setTimeout(() => {
      outer = requestAnimationFrame(() => {
        inner = requestAnimationFrame(() => setListo(true));
      });
    }, Math.max(0, delayMs));
    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [reduce, delayMs, circunferencia, visible]);

  if (reduce) return target;
  return listo ? target : circunferencia;
}

/** true solo durante la entrada de 1.6s. Después el trazo no se transiciona. */
export function useTrazoSuave(visible: boolean, delayMs = 0, durationMs = ANILLO_MS): boolean {
  const reduce = usePrefersReducedMotion();
  const [suave, setSuave] = useState(false);

  useEffect(() => {
    if (!visible || reduce) {
      setSuave(false);
      return;
    }
    setSuave(true);
    const t = window.setTimeout(() => setSuave(false), delayMs + durationMs + 80);
    return () => window.clearTimeout(t);
  }, [visible, reduce, delayMs, durationMs]);

  return suave && !reduce;
}
