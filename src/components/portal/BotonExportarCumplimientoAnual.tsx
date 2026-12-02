"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type Cliente } from "@/lib/clientes";
import { useClientes } from "@/context/ClientesContext";
import { usePeriodoFiscal } from "@/hooks/usePeriodoPortal";
import { CATEGORIA_META } from "@/lib/cumplimiento";
import {
  construirExportCumplimientoAnualCliente,
  exportarCumplimientoAnualClientePdf,
  exportarImpuestosPagadosClientePdf,
} from "@/lib/cumplimiento-export";

type Props = {
  cliente: Cliente;
  claro?: boolean;
};

export default function BotonExportarCumplimientoAnual({ cliente, claro = false }: Props) {
  const { getCumplimientoPeriodo, getHistorialImpuestosCliente } = useClientes();
  const { periodoVista } = usePeriodoFiscal();
  const anio = periodoVista.anio;
  const [menu, setMenu] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [exportando, setExportando] = useState<"anual" | "pagados" | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menu) return;
    const colocar = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      setPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    };
    colocar();
    const onDown = (e: MouseEvent) => {
      const nodo = e.target as Node;
      if (rootRef.current?.contains(nodo) || menuRef.current?.contains(nodo)) return;
      setMenu(false);
    };
    window.addEventListener("scroll", colocar, true);
    window.addEventListener("resize", colocar);
    document.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("scroll", colocar, true);
      window.removeEventListener("resize", colocar);
      document.removeEventListener("mousedown", onDown);
    };
  }, [menu]);

  async function exportarAnual() {
    if (exportando) return;
    setExportando("anual");
    try {
      const datos = construirExportCumplimientoAnualCliente({
        cliente,
        anio,
        getRegistro: (p) => getCumplimientoPeriodo(cliente.id, p),
      });
      await exportarCumplimientoAnualClientePdf(datos, cliente, anio);
    } finally {
      setExportando(null);
      setMenu(false);
    }
  }

  async function exportarPagados() {
    if (exportando) return;
    setExportando("pagados");
    try {
      const hist = getHistorialImpuestosCliente(cliente.id).filter(
        (h) => h.anio === anio
      );
      await exportarImpuestosPagadosClientePdf(
        cliente,
        anio,
        hist.map((h) => ({
          mes: h.mes,
          categoria: CATEGORIA_META[h.categoria]?.label ?? h.categoria,
          monto: h.monto,
          pagadoEn: h.pagadoEn,
        }))
      );
    } finally {
      setExportando(null);
      setMenu(false);
    }
  }

  function toggleMenu() {
    if (menu) {
      setMenu(false);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (r) setPos({ top: r.bottom + 6, right: window.innerWidth - r.right });
    setMenu(true);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={btnRef}
        type="button"
        onClick={toggleMenu}
        disabled={!!exportando}
        className={`inline-flex h-10 w-10 items-center justify-center disabled:opacity-50 ${claro ? "text-white" : "text-[#1a164d]"}`}
        aria-label={`Exportar ${anio} en PDF`}
        aria-expanded={menu}
      >
        <DownloadIcon />
      </button>

      {menu && pos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              className="fixed z-[60] w-56 rounded-xl bg-white p-1.5 shadow-[0_8px_24px_rgba(26,22,77,0.12)]"
              style={{ top: pos.top, right: pos.right }}
            >
              <OpcionPdf
                nombre={exportando === "anual" ? "Preparando…" : "Cumplimiento anual"}
                onClick={() => void exportarAnual()}
              />
              <OpcionPdf
                nombre={exportando === "pagados" ? "Preparando…" : "Impuestos pagados"}
                onClick={() => void exportarPagados()}
              />
            </div>,
            document.body
          )
        : null}
    </div>
  );
}

function OpcionPdf({ nombre, onClick }: { nombre: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-[#f5f5f9]"
    >
      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f5f5f9] text-[#1a164d]">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M8 13h8M8 17h5" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold leading-tight text-[#1a164d]">{nombre}</span>
        <span className="mt-0.5 block text-[11px] text-[#8a8aa0]">PDF</span>
      </span>
    </button>
  );
}

function DownloadIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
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
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

