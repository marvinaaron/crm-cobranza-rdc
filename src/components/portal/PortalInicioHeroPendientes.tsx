"use client";

import { useEffect, useRef, useState } from "react";
import { fmtMxn } from "@/components/portal/portal-ui";

export type SlideHeroPendiente = {
  id: string;
  titulo: string;
  estado: string;
  monto: number | null;
  cta: string;
};

const CARD =
  "flex w-full items-center rounded-[var(--portal-radius-md)] px-3.5 py-3 text-left";
const CARD_STYLE = {
  backgroundColor: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.12)",
} as const;

/**
 * Carrusel de pendientes del hero. El punto activo se llena en 5s.
 * Tocar o deslizar pausa el avance 8s y reinicia el llenado.
 */
export default function PortalInicioHeroPendientes({
  slides,
  onOpen,
}: {
  slides: SlideHeroPendiente[];
  onOpen: (id: string) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(0);
  const pausaHasta = useRef(0);
  const programatico = useRef(false);
  const limpiarProg = useRef(0);
  const origenX = useRef(0);
  const movio = useRef(false);
  const asentar = useRef(0);
  const [index, setIndex] = useState(0);
  const [anilloKey, setAnilloKey] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const aplicar = () => setReduce(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);

  useEffect(() => {
    indexRef.current = 0;
    setIndex(0);
    const el = scrollerRef.current;
    if (el) el.scrollTo({ left: 0, behavior: "auto" });
  }, [slides.length]);

  useEffect(() => {
    if (slides.length < 2 || reduce) return;
    let cancelado = false;
    let timer = 0;
    const programar = () => {
      const espera = Math.max(0, pausaHasta.current - Date.now()) || 5000;
      timer = window.setTimeout(() => {
        if (cancelado) return;
        if (pausaHasta.current > Date.now()) {
          programar();
          return;
        }
        const next = (indexRef.current + 1) % slides.length;
        indexRef.current = next;
        setIndex(next);
        const el = scrollerRef.current;
        if (el) marcarScroll(el, next);
        setAnilloKey((k) => k + 1);
        programar();
      }, espera);
    };
    programar();
    return () => {
      cancelado = true;
      window.clearTimeout(timer);
    };
  }, [slides.length, reduce, anilloKey]);

  const tocar = () => {
    pausaHasta.current = Date.now() + 8000;
    setAnilloKey((k) => k + 1);
  };

  const irA = (i: number) => {
    const el = scrollerRef.current;
    const next = Math.max(0, Math.min(slides.length - 1, i));
    indexRef.current = next;
    setIndex(next);
    if (el) marcarScroll(el, next);
    tocar();
  };

  const marcarScroll = (el: HTMLDivElement, i: number) => {
    programatico.current = true;
    el.scrollTo({
      left: i * el.clientWidth,
      behavior: reduce ? "auto" : "smooth",
    });
    window.clearTimeout(limpiarProg.current);
    limpiarProg.current = window.setTimeout(() => {
      programatico.current = false;
    }, 450);
  };

  const alAsentar = () => {
    const el = scrollerRef.current;
    if (!el || el.clientWidth <= 0) return;
    const i = Math.max(
      0,
      Math.min(slides.length - 1, Math.round(el.scrollLeft / el.clientWidth))
    );
    if (programatico.current) {
      programatico.current = false;
      if (i !== indexRef.current) {
        indexRef.current = i;
        setIndex(i);
      }
      return;
    }
    if (i === indexRef.current) return;
    indexRef.current = i;
    setIndex(i);
    tocar();
  };

  if (slides.length === 0) {
    return (
      <div
        className="relative z-[3] mt-4 flex items-center gap-3 rounded-[var(--portal-radius-md)] px-3.5 py-3"
        style={{
          backgroundColor: "rgba(47,158,107,0.18)",
          border: "1px solid rgba(47,158,107,0.35)",
        }}
      >
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: "#2f9e6b" }}
          aria-hidden
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
        <div className="min-w-0">
          <p className="text-[16px] font-semibold leading-snug text-white">¡Estás al día!</p>
          <p className="mt-0.5 text-[13px] font-medium leading-snug" style={{ color: "rgba(255,255,255,0.75)" }}>
            No tienes pagos pendientes
          </p>
        </div>
      </div>
    );
  }

  const varios = slides.length > 1;

  return (
    <div className="relative z-[3] mt-4">
      <div
        ref={scrollerRef}
        className={`rdc-carrusel-x flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain ${
          varios ? "" : "overflow-x-hidden"
        }`}
        role="region"
        aria-roledescription="carrusel"
        aria-label="Pendientes que requieren tu atención"
        onPointerDown={(e) => {
          origenX.current = e.clientX;
          movio.current = false;
          if (varios) tocar();
        }}
        onPointerMove={(e) => {
          if (Math.abs(e.clientX - origenX.current) > 8) movio.current = true;
        }}
        onScroll={() => {
          if (!varios || programatico.current) return;
          window.clearTimeout(asentar.current);
          asentar.current = window.setTimeout(alAsentar, 80);
        }}
        onScrollEnd={() => {
          if (!varios) return;
          if (programatico.current) {
            programatico.current = false;
            window.clearTimeout(limpiarProg.current);
            return;
          }
          window.clearTimeout(asentar.current);
          alAsentar();
        }}
      >
        {slides.map((slide) => (
          <button
            key={slide.id}
            type="button"
            className={`${CARD} min-w-full shrink-0 snap-start`}
            style={CARD_STYLE}
            onClick={() => {
              if (movio.current) return;
              onOpen(slide.id);
            }}
          >
            <SlideCuerpo slide={slide} />
          </button>
        ))}
      </div>
      {varios ? (
        <div className="mt-2 flex items-center justify-center gap-2">
          {slides.map((slide, i) =>
            i === index ? (
              <PuntoActivo key={anilloKey} ciclo={anilloKey} reduce={reduce} />
            ) : (
              <button
                key={slide.id}
                type="button"
                className="h-2 w-2 rounded-full bg-white/30"
                aria-label={`Ver pendiente ${i + 1}`}
                onClick={() => irA(i)}
              />
            )
          )}
        </div>
      ) : null}
    </div>
  );
}

function PuntoActivo({ ciclo, reduce }: { ciclo: number; reduce: boolean }) {
  const [crece, setCrece] = useState(false);

  useEffect(() => {
    if (reduce) return;
    setCrece(false);
    let segundo = 0;
    const primero = requestAnimationFrame(() => {
      segundo = requestAnimationFrame(() => setCrece(true));
    });
    return () => {
      cancelAnimationFrame(primero);
      cancelAnimationFrame(segundo);
    };
  }, [ciclo, reduce]);

  return (
    <div
      className="relative h-2 w-2 overflow-hidden rounded-full bg-white/30"
      aria-current="true"
    >
      <div
        className="absolute inset-0 rounded-full bg-white"
        style={{
          transformOrigin: "center",
          transform: reduce || crece ? "scale(1)" : "scale(0)",
          transition: reduce ? "none" : "transform 5000ms linear",
        }}
      />
    </div>
  );
}

function SlideCuerpo({ slide }: { slide: SlideHeroPendiente }) {
  const muestraMonto = slide.monto != null && slide.monto > 0;
  return (
    <>
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <i className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: "#ff5c5c" }} aria-hidden />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-snug text-white">{slide.titulo}</p>
          <p className="mt-0.5 text-[13px] font-medium leading-snug" style={{ color: "#ff8a8a" }}>
            {slide.estado}
          </p>
        </div>
      </div>
      <span className="mx-[14px] h-8 w-px shrink-0 bg-white/20" aria-hidden />
      <div className="flex shrink-0 items-center gap-2.5">
        {muestraMonto ? (
          <p className="text-[20px] font-bold tabular-nums leading-none" style={{ color: "rgba(255,255,255,0.85)" }}>
            {fmtMxn(slide.monto as number)}
          </p>
        ) : null}
        <span
          className="rdc-hero-blanco inline-flex h-8 items-center justify-center rounded-full bg-white px-3.5 text-[12px] font-bold"
          style={{ color: "#1a164d" }}
        >
          {slide.cta}
        </span>
      </div>
    </>
  );
}

