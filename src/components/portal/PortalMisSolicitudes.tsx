"use client";

import { useEffect, useState } from "react";
import {
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  FileText,
  Mail,
  PenLine,
  Pencil,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { useClientes } from "@/context/ClientesContext";
import CirculoProgresoSolicitud from "@/components/portal/CirculoProgresoSolicitud";
import {
  archivosEntregaPortal,
  claseEncargoPortal,
  descripcionEncargoPortal,
  fechaDiaMes,
  montoEncargoPortal,
  receptorEncargoPortal,
  subtituloEncargoPortal,
  tituloEncargoPortal,
  tramosEncargoPortal,
  urlArchivoEncargo,
  type ArchivoEncargo,
  type Encargo,
} from "@/lib/encargos";

type SeccionId = "curso" | "error" | "listas";

const VACIO: Record<SeccionId, boolean> = { curso: true, error: true, listas: true };

function leerSecciones(clienteId: number): Record<SeccionId, boolean> {
  if (typeof window === "undefined") return VACIO;
  try {
    const raw = localStorage.getItem(`rdc-solicitudes-secciones:${clienteId}`);
    if (!raw) return VACIO;
    const p = JSON.parse(raw) as Partial<Record<SeccionId, boolean>>;
    return {
      curso: p.curso !== false,
      error: p.error !== false,
      listas: p.listas !== false,
    };
  } catch {
    return VACIO;
  }
}

function IconoTipo({ enc, size }: { enc: Encargo; size: number }) {
  const clase = claseEncargoPortal(enc);
  const props = { size, strokeWidth: 2, "aria-hidden": true as const };
  if (clase === "factura") return <FileText {...props} />;
  if (clase === "opinion") return <ShieldCheck {...props} />;
  if (clase === "constancia") return <FileText {...props} />;
  if (clase === "linea") return <CalendarClock {...props} />;
  return <PenLine {...props} />;
}

function BotonArchivo({
  etiqueta,
  tono,
  archivo,
  onAbrio,
}: {
  etiqueta: "PDF" | "XML";
  tono: "rojo" | "verde";
  archivo?: ArchivoEncargo;
  onAbrio: () => void;
}) {
  const href = archivo ? urlArchivoEncargo(archivo) : undefined;
  const chip =
    tono === "rojo" ? "bg-[#e5484d]" : "bg-[#2f9e6b]";
  const cuerpo = (
    <>
      <Download size={16} strokeWidth={2} aria-hidden />
      <span className={`rounded-[5px] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white ${chip}`}>
        {etiqueta}
      </span>
    </>
  );
  const clase =
    "flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] border border-[#eef0f4] bg-[#f5f5f9] text-[#1a164d] dark:border-[#2a2944] dark:bg-[#0f0e1a] dark:text-white";
  if (!href) {
    return (
      <span className={`${clase} opacity-40`} aria-disabled>
        {cuerpo}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onAbrio}
      className={clase}
    >
      {cuerpo}
    </a>
  );
}

function Fila({
  enc,
  circuloAbierto,
  onCirculo,
  desplegada,
  onDesplegar,
  onVista,
  onBorrar,
  onCorregir,
}: {
  enc: Encargo;
  circuloAbierto: boolean;
  onCirculo: () => void;
  desplegada: boolean;
  onDesplegar: () => void;
  onVista: () => void;
  onBorrar: () => void;
  onCorregir: () => void;
}) {
  const vista = Boolean(enc.vistaEn);
  const porCorreo = Boolean(enc.enviadaPorCorreo) && !(enc.entregas?.some((x) => (x.archivos?.length ?? 0) > 0));
  const grande = enc.estado !== "listo" || !vista || desplegada;
  const titulo = tituloEncargoPortal(enc);
  const sub = subtituloEncargoPortal(enc);
  const { pdf, xml } = archivosEntregaPortal(enc);
  const esFactura = claseEncargoPortal(enc) === "factura";
  const fechaCorreo = fechaDiaMes(enc.enviadaPorCorreoEn || enc.listoEn || enc.actualizadoEn);

  const circulo = (
    <CirculoProgresoSolicitud
      estado={enc.estado}
      tramos={tramosEncargoPortal(enc)}
      activo={circuloAbierto}
      compacto={!grande && enc.estado === "listo"}
      onToggle={onCirculo}
    >
      {!grande && enc.estado === "listo" ? (
        <Check size={14} strokeWidth={2.6} aria-hidden />
      ) : (
        <IconoTipo enc={enc} size={16} />
      )}
    </CirculoProgresoSolicitud>
  );

  const bote =
    enc.estado === "listo" ? (
      <button
        type="button"
        aria-label="Eliminar del historial"
        onClick={(e) => {
          e.stopPropagation();
          onBorrar();
        }}
        className="grid h-8 w-8 shrink-0 place-items-center bg-transparent text-[#8a8aa6]"
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        <Trash2 size={16} strokeWidth={2} aria-hidden />
      </button>
    ) : null;

  if (!grande && enc.estado === "listo") {
    return (
      <button
        type="button"
        onClick={() => {
          if (porCorreo && !vista) onVista();
          onDesplegar();
        }}
        className="flex w-full items-center gap-2.5 bg-transparent py-[9px] pl-[9px] pr-2 text-left"
        style={{ WebkitTapHighlightColor: "transparent" }}
      >
        {circulo}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold leading-tight text-[#1a164d] dark:text-white">
            {titulo}
          </span>
          <span className="mt-0.5 block truncate text-[11.5px] leading-tight text-[#8a8aa6]">
            {sub}
          </span>
        </span>
        {porCorreo ? (
          <Mail size={14} strokeWidth={2} className="shrink-0 text-[#2563eb]" aria-hidden />
        ) : (
          <span className="flex shrink-0 items-center gap-1">
            {pdf ? (
              <span className="rounded-[4px] bg-[#e5484d] px-1 py-0.5 text-[9.5px] font-bold leading-none text-white">
                PDF
              </span>
            ) : null}
            {esFactura && xml ? (
              <span className="rounded-[4px] bg-[#2f9e6b] px-1 py-0.5 text-[9.5px] font-bold leading-none text-white">
                XML
              </span>
            ) : null}
          </span>
        )}
        <ChevronDown
          size={16}
          strokeWidth={2}
          className={`shrink-0 text-[#a0a0b8] transition-transform duration-200 ${desplegada ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
    );
  }

  return (
    <div
      className="px-3 py-3"
      onClick={() => {
        if (enc.estado === "listo" && porCorreo && !vista) onVista();
      }}
    >
      <div className="flex items-start gap-3">
        {circulo}
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-[14px] font-semibold leading-tight text-[#1a164d] dark:text-white">
              {titulo}
              {enc.estado === "listo" && !vista ? (
                <span className="ml-1.5 inline-block h-2 w-2 translate-y-[-1px] rounded-full bg-[#FF3B30]" aria-label="Nuevo" />
              ) : null}
            </p>
            {bote}
            {enc.estado === "listo" && vista ? (
              <button
                type="button"
                aria-label="Compactar"
                onClick={onDesplegar}
                className="grid h-8 w-8 shrink-0 place-items-center bg-transparent text-[#a0a0b8]"
              >
                <ChevronDown size={16} strokeWidth={2} className="rotate-180 transition-transform duration-200" aria-hidden />
              </button>
            ) : null}
          </div>
          <p className="mt-0.5 text-[12px] text-[#8a8aa6]">{sub}</p>

          {enc.estado === "con_error" ? (
            <>
              <div className="mt-2 rounded-[12px] bg-[#fff1f0] px-3 py-2 dark:bg-[#3a1d24]">
                <p className="text-[11px] font-bold text-[#FF3B30]">Nota de tu contador</p>
                <p className="mt-0.5 text-[13px] leading-snug text-[#1a164d] dark:text-white">
                  {enc.notaRebote}
                </p>
              </div>
              <button
                type="button"
                onClick={onCorregir}
                className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#1a164d] text-[14px] font-semibold text-white dark:bg-[#7c3aed]"
              >
                <Pencil size={16} strokeWidth={2} aria-hidden />
                Corregir y reenviar
              </button>
            </>
          ) : null}

          {enc.estado === "listo" && porCorreo ? (
            <div className="mt-2 rounded-[12px] bg-[#eef4ff] px-3 py-2.5 dark:bg-[#1a2444]">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1a164d] dark:text-white">
                <Mail size={15} strokeWidth={2} className="text-[#2563eb]" aria-hidden />
                Te la enviamos por correo
              </p>
              <p className="mt-0.5 pl-[22px] text-[11.5px] text-[#8a8aa6]">
                Revisa tu bandeja de entrada (y spam) del {fechaCorreo}
              </p>
            </div>
          ) : null}

          {enc.estado === "listo" && !porCorreo ? (
            <div className="mt-2 flex gap-2">
              <BotonArchivo etiqueta="PDF" tono="rojo" archivo={pdf} onAbrio={onVista} />
              {esFactura ? (
                <BotonArchivo etiqueta="XML" tono="verde" archivo={xml} onAbrio={onVista} />
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function PortalMisSolicitudes({
  clienteId,
  onCorregir,
}: {
  clienteId: number;
  onCorregir: (enc: Encargo) => void;
}) {
  const { getEncargosCliente, marcarSolicitudVista, ocultarSolicitudCliente } = useClientes();
  const confirm = useConfirm();
  const [abiertas, setAbiertas] = useState<Record<SeccionId, boolean>>(() => leerSecciones(clienteId));
  const [circuloId, setCirculoId] = useState<string | null>(null);
  const [desplegadaId, setDesplegadaId] = useState<string | null>(null);

  useEffect(() => {
    setAbiertas(leerSecciones(clienteId));
  }, [clienteId]);

  useEffect(() => {
    try {
      localStorage.setItem(`rdc-solicitudes-secciones:${clienteId}`, JSON.stringify(abiertas));
    } catch {
      /* el dispositivo no guardó la preferencia */
    }
  }, [abiertas, clienteId]);

  useEffect(() => {
    if (!circuloId) return;
    const cerrar = (e: PointerEvent) => {
      const t = e.target;
      if (t instanceof Element && t.closest("[data-circulo-solicitud]")) return;
      setCirculoId(null);
    };
    document.addEventListener("pointerdown", cerrar);
    return () => document.removeEventListener("pointerdown", cerrar);
  }, [circuloId]);

  const lista = getEncargosCliente(clienteId).filter((e) => !e.ocultaCliente);
  const curso = lista.filter((e) => e.estado === "recibido" || e.estado === "en_proceso");
  const error = lista.filter((e) => e.estado === "con_error");
  const listas = lista.filter((e) => e.estado === "listo");

  const borrar = async (enc: Encargo) => {
    const ok = await confirm({
      titulo: "¿Eliminar del historial?",
      textoCancelar: "Cancelar",
      textoConfirmar: "Eliminar",
      tono: "danger",
    });
    if (ok) ocultarSolicitudCliente(enc.id);
  };

  const bloques: { id: SeccionId; titulo: string; items: Encargo[]; rojo: boolean }[] = [
    { id: "curso", titulo: "En curso", items: curso, rojo: false },
    { id: "error", titulo: "Con error", items: error, rojo: true },
    { id: "listas", titulo: "Completadas", items: listas, rojo: false },
  ];

  if (curso.length + error.length + listas.length === 0) {
    return (
      <p className="px-1 py-8 text-center text-[14px] text-[#8a8aa6]">
        Todavía no tienes solicitudes.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {bloques.map((b) => {
        if (b.items.length === 0) return null;
        const abierta = abiertas[b.id];
        const bubble = b.items.some((e) => e.id === circuloId);
        return (
          <section key={b.id}>
            <button
              type="button"
              onClick={() => setAbiertas((prev) => ({ ...prev, [b.id]: !prev[b.id] }))}
              className="flex w-full items-center gap-2 bg-transparent py-1"
              style={{ WebkitTapHighlightColor: "transparent" }}
              aria-expanded={abierta}
            >
              <span className="text-[15px] font-semibold text-[#6b6b88]">{b.titulo}</span>
              <span
                className={`ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold leading-none ${
                  b.rojo ? "bg-[#FF3B30] text-white" : "bg-[#e9e9f1] text-[#6b6b88] dark:bg-[#2a2944] dark:text-[#b8bacb]"
                }`}
              >
                {b.items.length}
              </span>
              <ChevronDown
                size={16}
                strokeWidth={2}
                className={`text-[#a0a0b8] transition-transform duration-200 ${abierta ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            <div
              className="grid transition-[grid-template-rows] duration-200 ease-out"
              style={{ gridTemplateRows: abierta ? "1fr" : "0fr" }}
            >
              <div className={abierta && bubble ? "overflow-visible" : "overflow-hidden"}>
                <div
                  className={`mt-1 overflow-visible rounded-[16px] border bg-white shadow-[0_1px_3px_rgba(26,22,77,0.06)] dark:bg-[#1a1930] ${
                    b.rojo ? "border-[#ffd6d3] dark:border-[#5a2a32]" : "border-[#eef0f4] dark:border-[#2a2944]"
                  }`}
                >
                  {b.items.map((enc, i) => (
                    <div
                      key={enc.id}
                      className={`overflow-visible ${i > 0 ? "border-t border-[#f0f1f5] dark:border-[#2a2944]" : ""}`}
                      style={{ position: "relative", zIndex: enc.id === circuloId ? 30 : 1 }}
                    >
                      <Fila
                        enc={enc}
                        circuloAbierto={circuloId === enc.id}
                        onCirculo={() => setCirculoId((id) => (id === enc.id ? null : enc.id))}
                        desplegada={desplegadaId === enc.id}
                        onDesplegar={() =>
                          setDesplegadaId((id) => (id === enc.id ? null : enc.id))
                        }
                        onVista={() => marcarSolicitudVista(enc.id)}
                        onBorrar={() => void borrar(enc)}
                        onCorregir={() => onCorregir(enc)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function datosCorreccion(enc: Encargo): {
  monto: string;
  cliente: string;
  descripcion: string;
  nota: string;
} {
  const monto = montoEncargoPortal(enc);
  return {
    monto: monto != null ? String(monto) : "",
    cliente: receptorEncargoPortal(enc) ?? "",
    descripcion: descripcionEncargoPortal(enc),
    nota: enc.nota ?? "",
  };
}
