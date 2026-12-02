"use client";

import { useEffect, useState } from "react";

let cache: Set<number> | null = null;
let pedido: Promise<Set<number>> | null = null;
const oidores = new Set<(ids: Set<number>) => void>();

function cargar(): Promise<Set<number>> {
  if (cache) return Promise.resolve(cache);
  if (!pedido) {
    pedido = fetch("/api/admin/suscripciones-honorarios")
      .then(async (res) => {
        if (!res.ok) return new Set<number>();
        const data = (await res.json()) as { clienteIds?: number[] };
        return new Set((data.clienteIds ?? []).map(Number));
      })
      .catch(() => new Set<number>())
      .then((ids) => {
        cache = ids;
        oidores.forEach((fn) => fn(ids));
        return ids;
      });
  }
  return pedido;
}

/** Pastilla «Auto» en la lista de clientes. Una sola consulta para toda la página. */
export default function PildoraPagoAutomatico({ clienteId }: { clienteId: number }) {
  const [ids, setIds] = useState<Set<number> | null>(cache);

  useEffect(() => {
    oidores.add(setIds);
    void cargar().then(setIds);
    return () => {
      oidores.delete(setIds);
    };
  }, []);

  if (!ids?.has(clienteId)) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full bg-[#e9f7ef] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#2f9e6b]">
      Auto
    </span>
  );
}
