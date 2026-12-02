"use client";

import { useState, type ReactNode } from "react";
import PillPaginas from "@/components/portal/PillPaginas";
import type { MetodoPago } from "@/components/portal/metodo-pago-ui";

const METODOS: { value: MetodoPago; label: string }[] = [
  { value: "transferencia", label: "Transferencia" },
  { value: "tarjeta", label: "Tarjeta" },
];

type Props = {
  transferencia: ReactNode;
  tarjeta: ReactNode;
  inicial?: MetodoPago;
  onMetodo?: (metodo: MetodoPago) => void;
};

export default function PortalPagoMetodo({
  transferencia,
  tarjeta,
  inicial = "transferencia",
  onMetodo,
}: Props) {
  const [metodo, setMetodo] = useState<MetodoPago>(inicial);

  const elegir = (siguiente: MetodoPago) => {
    setMetodo(siguiente);
    onMetodo?.(siguiente);
  };

  return (
    <PillPaginas
      acento="portal"
      segmento
      value={metodo}
      onChange={elegir}
      opciones={METODOS}
      paneles={{
        transferencia,
        tarjeta,
      }}
    />
  );
}
