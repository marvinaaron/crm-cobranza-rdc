"use client";

import { useRef, useState, type MutableRefObject, type ReactNode } from "react";
import {
  CUENTAS_BANCARIAS_PORTAL,
  type CuentaBancariaPortal,
} from "@/lib/datos-bancarios";
import { DESPACHO_NOMBRE } from "@/lib/correo";
import PortalSection from "@/components/portal/PortalSection";
import PillPaginas from "@/components/portal/PillPaginas";
import { fmtMxn } from "@/components/portal/portal-ui";

type Props = {
  montoReferencia?: number;
  className?: string;
  /** Sin tarjeta PortalSection (dentro de selector de método). */
  embedded?: boolean;
  /** Tarjeta de banco de la ventana Pagar. */
  visual?: boolean;
  onClabeCopiada?: () => void;
  onMontoCopiado?: () => void;
};

export default function DatosTransferenciaPortal({
  montoReferencia,
  className,
  embedded = false,
  visual = false,
  onClabeCopiada,
  onMontoCopiado,
}: Props) {
  const [banco, setBanco] = useState<CuentaBancariaPortal["id"]>("bbva");
  const [copiada, setCopiada] = useState(false);
  const [copiadaMonto, setCopiadaMonto] = useState(false);
  const timerClabe = useRef<number | null>(null);
  const timerMonto = useRef<number | null>(null);

  const vibrar = () => {
    try {
      navigator.vibrate?.(12);
    } catch {
      /* escritorio */
    }
  };

  const marcar = (
    cual: "clabe" | "monto",
    timer: MutableRefObject<number | null>,
    set: (v: boolean) => void
  ) => {
    set(true);
    vibrar();
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => set(false), 2000);
    if (cual === "clabe") onClabeCopiada?.();
    if (cual === "monto") onMontoCopiado?.();
  };

  const copiarClabe = async (c: CuentaBancariaPortal) => {
    try {
      await navigator.clipboard.writeText(c.clabe.replace(/\s+/g, ""));
      setBanco(c.id);
      marcar("clabe", timerClabe, setCopiada);
    } catch {
      setCopiada(false);
    }
  };

  const copiarMonto = async () => {
    if (montoReferencia == null || montoReferencia <= 0) return;
    try {
      await navigator.clipboard.writeText(montoReferencia.toFixed(2));
      marcar("monto", timerMonto, setCopiadaMonto);
    } catch {
      setCopiadaMonto(false);
    }
  };

  const elegirBanco = (id: CuentaBancariaPortal["id"]) => {
    setBanco(id);
    setCopiada(false);
  };

  const cuenta = CUENTAS_BANCARIAS_PORTAL.find((c) => c.id === banco) ?? CUENTAS_BANCARIAS_PORTAL[0];

  if (visual) {
    const cuerpo = (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          {CUENTAS_BANCARIAS_PORTAL.map((c) => {
            const activo = c.id === banco;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => elegirBanco(c.id)}
                aria-pressed={activo}
                aria-label={c.banco}
                className={`relative flex h-[72px] items-center justify-center rounded-2xl border-2 bg-white ${
                  activo ? "border-[#1a164d]" : "border-[#eef0f4]"
                }`}
              >
                <img
                  src={c.id === "bbva" ? "/bancos/bbva.svg" : "/bancos/revolut.svg"}
                  alt=""
                  className={`h-[22px] w-auto ${activo ? "" : "opacity-60"}`}
                />
                {activo ? (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-[#1a164d] text-white" aria-hidden>
                    <CheckIcon size={12} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="rounded-2xl border border-[#eef0f4] bg-white p-4 shadow-[0_1px_3px_rgba(26,22,77,0.06)]">
          <p className="text-[12px] text-[#8a8aa0]">Titular</p>
          <p className="mt-0.5 text-[15px] font-semibold text-[#1a164d]">{cuenta.titular}</p>
          <div className="mt-3">
            <CajaDato
              etiqueta="CLABE interbancaria"
              valor={cuenta.clabeDisplay}
              listo={copiada}
              onCopiar={() => void copiarClabe(cuenta)}
            />
          </div>
        </div>
      </div>
    );
    return <div className={className}>{cuerpo}</div>;
  }

  const contenido = (
    <div className="space-y-4">
      {montoReferencia != null && montoReferencia > 0 ? (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] text-slate-500">Monto a transferir</p>
            <p className="mt-0.5 text-[28px] font-bold text-slate-900 tabular-nums leading-none">
              {fmtMxn(montoReferencia, 2)}
            </p>
            <p className="mt-1 text-[13px] text-slate-500">SPEI · sin comisión</p>
          </div>
          <span className="shrink-0 mt-1 w-11 h-11 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center">
            <TransferIcon />
          </span>
        </div>
      ) : (
        <p className="text-[15px] text-slate-500 leading-snug">
          Transferencia SPEI, sin costo de procesamiento.
        </p>
      )}

      <PillPaginas
        acento="portal"
        label="Cuenta para transferir"
        value={banco}
        onChange={elegirBanco}
        opciones={CUENTAS_BANCARIAS_PORTAL.map((c) => ({
          value: c.id,
          label: c.banco,
        }))}
        paneles={Object.fromEntries(
          CUENTAS_BANCARIAS_PORTAL.map((c) => [
            c.id,
            <div
              key={c.id}
              className="rounded-2xl bg-white ring-1 ring-slate-200 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.35)] p-4"
            >
              <p className="text-[13px] text-slate-500">Titular</p>
              <p className="text-[17px] font-semibold text-slate-900">{c.titular}</p>
              <p className="mt-3 text-[13px] text-slate-500">CLABE interbancaria</p>
              <div className="mt-1 flex items-center gap-2">
                <p
                  className="min-w-0 flex-1 text-[20px] font-bold text-slate-900 tabular-nums tracking-wide leading-snug"
                  onCopy={(e) => {
                    e.preventDefault();
                    e.clipboardData.setData("text/plain", c.clabe.replace(/\s+/g, ""));
                  }}
                >
                  {c.clabeDisplay}
                </p>
                <button
                  type="button"
                  onClick={() => void copiarClabe(c)}
                  title={copiada && banco === c.id ? "CLABE copiada" : "Copiar CLABE al portapapeles"}
                  aria-label={copiada && banco === c.id ? "CLABE copiada" : "Copiar CLABE al portapapeles"}
                  className={`shrink-0 h-11 w-11 rounded-xl flex items-center justify-center transition-colors ${
                    copiada && banco === c.id
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-slate-100 text-slate-500 hover:bg-[var(--portal-navy-soft)] hover:text-[var(--portal-navy)]"
                  }`}
                >
                  {copiada && banco === c.id ? <CheckIcon /> : <CopiarIcon />}
                </button>
              </div>
              {c.nota ? (
                <p className="mt-2 text-[13px] text-slate-500 leading-snug">{c.nota}</p>
              ) : null}
            </div>,
          ])
        ) as Record<CuentaBancariaPortal["id"], ReactNode>}
      />

      <p className="text-[13px] text-slate-400 leading-snug">
        Después de transferir, sube tu comprobante para que {DESPACHO_NOMBRE}{" "}
        lo valide.
      </p>
    </div>
  );

  if (embedded) {
    return <div className={className}>{contenido}</div>;
  }

  return (
    <PortalSection title="Pago por transferencia" className={className}>
      {contenido}
    </PortalSection>
  );
}

function TransferIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M8 3 4 7l4 4" />
      <path d="M4 7h16" />
      <path d="m16 21 4-4-4-4" />
      <path d="M20 17H4" />
    </svg>
  );
}

function CopiarIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect width="14" height="14" x="8" y="8" rx="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CajaDato({
  etiqueta,
  valor,
  listo,
  onCopiar,
}: {
  etiqueta: string;
  valor: string;
  listo: boolean;
  onCopiar: () => void;
}) {
  return (
    <div className="rounded-xl bg-[#f5f5f9] p-[14px]">
      <p className="text-[11px] uppercase tracking-[0.5px] text-[#8a8aa0]">{etiqueta}</p>
      <div className="mt-1 flex items-center gap-3">
        <p className="min-w-0 flex-1 text-[20px] font-bold leading-none tabular-nums text-[#1a164d]">
          {valor}
        </p>
        <button
          type="button"
          onClick={onCopiar}
          aria-label={listo ? `${etiqueta} copiada` : `Copiar ${etiqueta}`}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(26,22,77,0.12)] ${
            listo ? "text-[#2f9e6b]" : "text-[#1a164d]"
          }`}
        >
          {listo ? <CheckIcon /> : <CopiarIcon />}
        </button>
      </div>
    </div>
  );
}

function CheckIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
