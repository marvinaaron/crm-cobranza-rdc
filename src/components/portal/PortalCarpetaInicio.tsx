"use client";

import { useEffect, useMemo, useState } from "react";
import type { Cliente } from "@/lib/clientes";
import { useClientes } from "@/context/ClientesContext";
import {
  recolectarCarpetaDocumentos,
  type ArchivoCarpeta,
  type CarpetaId,
} from "@/lib/portal/carpeta-documentos";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";

type Props = { cliente: Cliente };

const ACCESOS: {
  id: CarpetaId;
  label: string;
  icon: "doc" | "recibo" | "escudo" | "carpeta";
}[] = [
  { id: "declaraciones", label: "Declaraciones", icon: "doc" },
  { id: "lineas", label: "Líneas", icon: "recibo" },
  { id: "fiscales", label: "Fiscales", icon: "escudo" },
  { id: "honorarios", label: "Honorarios", icon: "carpeta" },
];

type ResumenFiscales = {
  efirma?: { tiene: boolean; vigenciaFin?: string };
  sello?: { tiene: boolean };
  documentos?: {
    constancia?: { nombreArchivo: string; subidoEn: string } | null;
    opinion?: { nombreArchivo: string; subidoEn: string } | null;
  };
};

function archivosFiscalesDe(resumen: ResumenFiscales | null): ArchivoCarpeta[] {
  if (!resumen) return [];
  const out: ArchivoCarpeta[] = [];
  if (resumen.documentos?.constancia) {
    out.push({
      id: "fiscal-csf",
      carpeta: "fiscales",
      titulo: "Constancia",
      fechaIso: resumen.documentos.constancia.subidoEn,
      nombreArchivo: resumen.documentos.constancia.nombreArchivo,
    });
  }
  if (resumen.documentos?.opinion) {
    out.push({
      id: "fiscal-opinion",
      carpeta: "fiscales",
      titulo: "Opinión",
      fechaIso: resumen.documentos.opinion.subidoEn,
      nombreArchivo: resumen.documentos.opinion.nombreArchivo,
    });
  }
  if (resumen.efirma?.tiene) {
    out.push({
      id: "fiscal-efirma",
      carpeta: "fiscales",
      titulo: "e.firma",
      fechaIso: resumen.efirma.vigenciaFin ?? "",
      nombreArchivo: "efirma.cer",
    });
  }
  if (resumen.sello?.tiene) {
    out.push({
      id: "fiscal-csd",
      carpeta: "fiscales",
      titulo: "CSD",
      fechaIso: "",
      nombreArchivo: "CSD",
    });
  }
  return out;
}

function LineIcon({ tipo }: { tipo: (typeof ACCESOS)[number]["icon"] }) {
  const p = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };
  if (tipo === "doc") {
    return (
      <svg {...p}>
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    );
  }
  if (tipo === "recibo") {
    return (
      <svg {...p}>
        <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
        <path d="M8 10h8M8 14h5" />
      </svg>
    );
  }
  if (tipo === "escudo") {
    return (
      <svg {...p}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    );
  }
  return (
    <svg {...p}>
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9l-.81-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
    </svg>
  );
}

function abrirPerfilArchivos(carpeta?: CarpetaId) {
  window.dispatchEvent(
    new CustomEvent("rdc:abrir-perfil-archivos", {
      detail: carpeta ? { carpeta } : {},
    })
  );
}

export default function PortalCarpetaInicio({ cliente }: Props) {
  const { cumplimiento, facturas } = useClientes();
  const [fiscales, setFiscales] = useState<ArchivoCarpeta[]>([]);

  useEffect(() => {
    let vivo = true;
    void fetch("/api/portal/documentos-fiscales", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: ResumenFiscales) => {
        if (vivo) setFiscales(archivosFiscalesDe(data));
      })
      .catch(() => {
        if (vivo) setFiscales([]);
      });
    return () => {
      vivo = false;
    };
  }, [cliente.id]);

  const archivos = useMemo(
    () => [
      ...recolectarCarpetaDocumentos(cliente, cumplimiento, facturas),
      ...fiscales,
    ],
    [cliente, cumplimiento, facturas, fiscales]
  );

  return (
    <section className="px-1">
      <PortalSectionTitle
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9l-.81-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
          </svg>
        }
        action={
          <button
            type="button"
            onClick={() => abrirPerfilArchivos()}
            className="text-[var(--portal-fs-sm)] font-semibold text-[var(--portal-navy)]"
          >
            Ver todos ›
          </button>
        }
      >
        Mis archivos
      </PortalSectionTitle>

      <PortalCard padding={false} className="px-2 py-3.5">
        <div className="grid grid-cols-4 gap-1">
          {ACCESOS.map((c) => {
            const del = archivos.filter((a) => a.carpeta === c.id);
            const n = del.length;
            const vacia = n === 0;
            const nuevo = del.some((a) => {
              const t = new Date(a.fechaIso).getTime();
              return (
                Number.isFinite(t) && Date.now() - t < 1000 * 60 * 60 * 24 * 7
              );
            });
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => abrirPerfilArchivos(c.id)}
                className="flex flex-col items-center gap-1.5 px-1 py-1 active:scale-[0.98] transition-transform"
              >
                <span className="relative">
                  <span
                    className={
                      vacia
                        ? "text-slate-300 dark:text-slate-600"
                        : "text-[var(--portal-navy)]"
                    }
                  >
                    <LineIcon tipo={c.icon} />
                  </span>
                  {nuevo ? (
                    <i
                      className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--portal-navy)]"
                      aria-hidden
                    />
                  ) : null}
                </span>
                <span
                  className={`text-[var(--portal-fs-xs)] font-medium leading-tight text-center ${
                    vacia
                      ? "text-slate-300"
                      : "text-[var(--portal-ink)] dark:text-slate-200"
                  }`}
                >
                  {c.label}
                </span>
                <span
                  className={`text-[11px] tabular-nums ${
                    vacia
                      ? "text-slate-300"
                      : "text-[var(--portal-text-secondary)]"
                  }`}
                >
                  {n}
                </span>
              </button>
            );
          })}
        </div>
      </PortalCard>
    </section>
  );
}
