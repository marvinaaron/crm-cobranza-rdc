"use client";

import { useEffect, useRef, useState } from "react";
import { fmtMxn } from "@/components/portal/portal-ui";
import { usePrefiereSinMovimiento } from "@/components/portal/PortalCelebracionPago";

type Direccion = "sube" | "baja" | "quieto";

type Trozo = { key: string; char: string; digito: boolean };

function trozos(texto: string): Trozo[] {
  const chars = [...texto];
  let lugar = 0;
  const alReves: Trozo[] = [];
  for (let i = chars.length - 1; i >= 0; i--) {
    const char = chars[i];
    if (/\d/.test(char)) {
      alReves.push({ key: `d${lugar}`, char, digito: true });
      lugar += 1;
    } else {
      alReves.push({
        key: `f${chars.length - 1 - i}${char}`,
        char,
        digito: false,
      });
    }
  }
  return alReves.reverse();
}

function CeldaDigito({ char, dir }: { char: string; dir: Direccion }) {
  const previo = useRef<string | null>(null);
  const [sale, setSale] = useState<string | null>(null);
  const [entra, setEntra] = useState(false);

  useEffect(() => {
    const viejo = previo.current;
    previo.current = char;
    if (dir === "quieto" || viejo === char) return;
    if (viejo != null) setSale(viejo);
    setEntra(true);
    const id = window.setTimeout(() => {
      setSale(null);
      setEntra(false);
    }, 300);
    return () => window.clearTimeout(id);
  }, [char, dir]);

  const claseEntra =
    entra && dir === "baja"
      ? "rdc-digito-entra-abajo"
      : entra && dir === "sube"
        ? "rdc-digito-entra-arriba"
        : "";
  const claseSale =
    dir === "baja" ? "rdc-digito-sale-arriba" : "rdc-digito-sale-abajo";

  return (
    <span className={`${CAJA} w-[1ch]`}>
      {sale ? (
        <span className={`absolute inset-0 block h-[1em] text-center leading-[1em] ${claseSale}`}>
          {sale}
        </span>
      ) : null}
      <span className={`block h-[1em] text-center leading-[1em] ${claseEntra}`}>{char}</span>
    </span>
  );
}

const CAJA =
  "relative inline-block h-[1em] overflow-hidden align-baseline tabular-nums leading-[1em]";

function CajaFija({ char }: { char: string }) {
  return (
    <span className={CAJA}>
      <span className="block h-[1em] leading-[1em]">{char}</span>
    </span>
  );
}

export default function AnimatedAmount({
  value,
  decimals = 2,
  className = "",
}: {
  value: number;
  decimals?: number;
  className?: string;
}) {
  const quieto = usePrefiereSinMovimiento();
  const texto = fmtMxn(Number.isFinite(value) ? value : 0, decimals);
  const previo = useRef(value);
  const dirRef = useRef<Direccion>("quieto");
  if (previo.current !== value) {
    dirRef.current = value < previo.current ? "baja" : "sube";
    previo.current = value;
  }
  const dir: Direccion = quieto ? "quieto" : dirRef.current;

  return (
    <span
      className={`inline-flex items-baseline tabular-nums leading-none ${className}`}
      style={{ lineHeight: 1 }}
      aria-label={texto}
    >
      <span aria-hidden className="inline-flex items-baseline leading-none" style={{ lineHeight: 1 }}>
        {trozos(texto).map((t) =>
          t.digito ? (
            <CeldaDigito key={t.key} char={t.char} dir={dir} />
          ) : (
            <CajaFija key={t.key} char={t.char} />
          )
        )}
      </span>
      <style>{`
        @keyframes rdc-digito-entra-arriba {
          from { transform: translateY(-100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes rdc-digito-sale-abajo {
          from { transform: translateY(0); opacity: 1; }
          to { transform: translateY(100%); opacity: 0; }
        }
        @keyframes rdc-digito-entra-abajo {
          from { transform: translateY(100%); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        @keyframes rdc-digito-sale-arriba {
          from { transform: translateY(0); opacity: 1; }
          to { transform: translateY(-100%); opacity: 0; }
        }
        .rdc-digito-entra-arriba { animation: rdc-digito-entra-arriba 300ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        .rdc-digito-sale-abajo { animation: rdc-digito-sale-abajo 300ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        .rdc-digito-entra-abajo { animation: rdc-digito-entra-abajo 300ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        .rdc-digito-sale-arriba { animation: rdc-digito-sale-arriba 300ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        @media (prefers-reduced-motion: reduce) {
          .rdc-digito-entra-arriba, .rdc-digito-sale-abajo,
          .rdc-digito-entra-abajo, .rdc-digito-sale-arriba { animation: none; }
        }
      `}</style>
    </span>
  );
}
