"use client";

type Props = {
  size?: number;
  strokeWidth?: number;
  /** Dibuja el círculo y después la palomita. Cada montaje vuelve a animar. */
  animar?: boolean;
  className?: string;
};

/** Círculo abierto de circle-check-big. El trazo recorre en sentido horario. */
const CIRCULO = "M21.801 10A10 10 0 1 1 17 3.335";
/** Palomita de izquierda a derecha, saliendo por arriba a la derecha. */
const PALOMA = "m9 11 3 3L22 4";

export default function IconoSolicitud({
  size = 22,
  strokeWidth = 1.75,
  animar = false,
  className = "",
}: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {animar ? (
        <style>{`
          .rdc-sol-circulo {
            stroke-dasharray: 100;
            stroke-dashoffset: 100;
            animation: rdc-sol-circulo 1s linear forwards;
          }
          .rdc-sol-paloma {
            stroke-dasharray: 100;
            stroke-dashoffset: 100;
            animation: rdc-sol-paloma 0.35s linear 1s forwards;
          }
          @keyframes rdc-sol-circulo { to { stroke-dashoffset: 0; } }
          @keyframes rdc-sol-paloma { to { stroke-dashoffset: 0; } }
          @media (prefers-reduced-motion: reduce) {
            .rdc-sol-circulo, .rdc-sol-paloma {
              animation: none;
              stroke-dashoffset: 0;
            }
          }
        `}</style>
      ) : null}
      <path className={animar ? "rdc-sol-circulo" : undefined} pathLength={100} d={CIRCULO} />
      <path className={animar ? "rdc-sol-paloma" : undefined} pathLength={100} d={PALOMA} />
    </svg>
  );
}
