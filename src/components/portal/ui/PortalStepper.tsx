"use client";

export type PasoStepper = {
  id: string;
  label: string;
};

type Props = {
  pasos: PasoStepper[];
  actual: number;
  className?: string;
};

/**
 * Stepper horizontal: una sola línea continua entre círculos (z-index encima).
 * Completado verde · actual navy · pendiente borde gris.
 */
export default function PortalStepper({
  pasos,
  actual,
  className = "",
}: Props) {
  const n = Math.max(1, pasos.length);

  return (
    <ol className={`relative grid items-start ${className}`} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
      {/* Línea continua de borde a borde del primer al último círculo */}
      {n > 1 ? (
        <span
          className="pointer-events-none absolute top-[14px] h-0.5"
          style={{
            left: `calc(100% / ${n} / 2)`,
            right: `calc(100% / ${n} / 2)`,
            backgroundColor: "var(--portal-track, #e8e8f0)",
          }}
          aria-hidden
        >
          <span
            className="absolute inset-y-0 left-0"
            style={{
              width:
                actual <= 0
                  ? "0%"
                  : actual >= n - 1
                    ? "100%"
                    : `${(actual / (n - 1)) * 100}%`,
              backgroundColor: "var(--portal-ok, #2f9e6b)",
            }}
          />
        </span>
      ) : null}

      {pasos.map((p, i) => {
        const done = i < actual;
        const current = i === actual;
        return (
          <li
            key={p.id}
            className="relative z-[1] flex flex-col items-center min-w-0"
          >
            <span
              className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                done || current ? "text-white" : "text-[#6b6b80]"
              }`}
              style={
                done
                  ? { backgroundColor: "var(--portal-ok, #2f9e6b)" }
                  : current
                    ? {
                        backgroundColor: "var(--portal-btn, #1a164d)",
                        boxShadow: "0 0 0 4px rgba(26,22,77,0.12)",
                      }
                    : {
                        backgroundColor: "var(--portal-card, #ffffff)",
                        border: "1.5px solid var(--portal-step-line, #c9c9d6)",
                      }
              }
            >
              {done ? (
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M20 6 9 17l-5-5" />
                </svg>
              ) : (
                i + 1
              )}
            </span>
            <p
              className={`mt-1.5 text-[12px] text-center truncate w-full ${
                done || current
                  ? "font-semibold text-[#1a164d]"
                  : "font-medium text-[#6b6b80]"
              }`}
            >
              {p.label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
