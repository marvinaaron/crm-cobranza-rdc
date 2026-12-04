"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  type DocumentoHacienda,
  formatFechaCumplimiento,
  esArchivoXml,
} from "@/lib/cumplimiento";
import { abrirPdfEnNuevaPestana, descargarArchivo, esUrlArchivo } from "@/lib/pdf-blob";
import VisorArchivoModal, { VisorArchivo } from "@/components/VisorArchivo";
import { esVistaImagen } from "@/lib/archivos";
import { useScrollLock } from "@/hooks/useScrollLock";

type Props = {
  documento: DocumentoHacienda;
  titulo: string;
  subtitulo?: string;
  onClose: () => void;
  /** Hoja del portal para Línea de captura y Declaración. */
  hoja?: boolean;
  /** Franja sobre la vista previa, p. ej. línea vencida. */
  aviso?: string;
};

const CloseIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="3"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const FileIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);

function IconoVer() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function IconoAbrir() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function IconoCompartir() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  );
}

function IconoDescargar() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

const CLASE_ACCION =
  "rdc-doc-accion flex-1 min-w-[80px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest disabled:opacity-40";

export default function ModalDocumentoPortal({
  documento,
  titulo,
  subtitulo,
  onClose,
  hoja = false,
  aviso,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [visorAmpliado, setVisorAmpliado] = useState(false);
  const [salida, setSalida] = useState(false);
  const cerrar = () => {
    if (salida) return;
    setSalida(true);
    window.setTimeout(onClose, 350);
  };
  useScrollLock(true);
  useEffect(() => setMounted(true), []);
  const esXml = esArchivoXml(documento);
  const url = documento.dataUrl?.trim() ?? "";
  const sePuedeAbrir = esUrlArchivo(url);
  const esFoto = esVistaImagen({
    tipoMime: documento.tipoMime,
    nombreArchivo: documento.nombreArchivo,
    dataUrl: documento.dataUrl,
  });

  if (!mounted) return null;

  if (hoja) {
    const meta = [documento.nombreArchivo, formatFechaCumplimiento(documento.subidoEn)]
      .filter(Boolean)
      .join(" · ");
    const compartir = async () => {
      if (!sePuedeAbrir) return;
      try {
        const respuesta = await fetch(url);
        const blob = await respuesta.blob();
        const archivo = new File([blob], documento.nombreArchivo || "documento.pdf", {
          type: blob.type || documento.tipoMime || "application/pdf",
        });
        if (navigator.canShare?.({ files: [archivo] })) {
          await navigator.share({ files: [archivo], title: titulo });
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
      abrirPdfEnNuevaPestana(url);
    };
    return createPortal(
      <div className={`rdc-hoja fixed inset-0 z-[70] flex items-end justify-center ${salida ? "rdc-saliendo" : ""}`}>
        <div className={`rdc-scrim absolute inset-0 ${salida ? "rdc-saliendo" : ""}`} onClick={cerrar} aria-hidden />
        <div className="rdc-hoja-panel relative flex max-h-[92vh] w-full flex-col rounded-t-[20px] bg-[#f5f5f9]">
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-[#d5d5e0]" aria-hidden />
          <div className="flex items-start gap-3 px-4 pb-2 pt-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-[16px] font-bold text-[#1a164d]">{titulo}</h2>
              <p className="truncate text-[12px] text-[#8a8aa0]">{meta}</p>
            </div>
            <button
              type="button"
              onClick={cerrar}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[#1a164d]"
              aria-label="Cerrar"
            >
              <CloseIcon />
            </button>
          </div>
          {aviso ? (
            <p className="mx-4 mb-2 rounded-lg bg-[#eef0f4] px-3 py-2 text-[12px] text-[#6b6b80]">
              {aviso}
            </p>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3" data-rdc-scroll-allow>
            {!esXml && sePuedeAbrir ? (
              <div className="overflow-hidden rounded-[16px] border border-[#eef0f4] bg-white">
                <VisorArchivo
                  dataUrl={url}
                  nombreArchivo={documento.nombreArchivo}
                  tipoMime={documento.tipoMime}
                  altura="h-[62vh]"
                />
              </div>
            ) : (
              <p className="rounded-[16px] border border-[#eef0f4] bg-white p-4 text-[13px] text-[#6b6b80]">
                Este archivo no tiene vista previa.
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-1">
            <button
              type="button"
              disabled={!sePuedeAbrir}
              onClick={() => descargarArchivo(url, documento.nombreArchivo)}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#1a164d] text-[14px] font-semibold text-white disabled:opacity-40"
            >
              <IconoDescargar />
              Descargar
            </button>
            <button
              type="button"
              disabled={!sePuedeAbrir}
              onClick={() => void compartir()}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#e8e8f0] text-[14px] font-semibold text-[#1a164d] disabled:opacity-40"
            >
              <IconoCompartir />
              Compartir
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className={`rdc-hoja fixed inset-0 z-[70] flex items-end justify-center ${salida ? "rdc-saliendo" : ""}`}>
      <div
        className={`rdc-scrim absolute inset-0 ${salida ? "rdc-saliendo" : ""}`}
        onClick={cerrar}
        aria-hidden
      />
      <div className="rdc-hoja-panel rdc-glass-sheet rdc-sheet-anim rdc-sheet-up relative bg-white dark:bg-slate-900 w-full border border-slate-100 dark:border-white/10 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="rdc-sheet-handle mt-2.5 mb-1 lg:hidden" aria-hidden />
        <div className="p-6 border-b border-slate-50 dark:border-white/10 flex justify-between items-start gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
              Documento fiscal
            </p>
            <h2 className="text-lg font-black text-slate-800 uppercase tracking-tight leading-snug">
              {titulo}
            </h2>
            {subtitulo && (
              <p className="text-xs font-bold text-slate-500 mt-1">{subtitulo}</p>
            )}
          </div>
          <button
            type="button"
            onClick={cerrar}
            className="p-2 text-slate-300 hover:text-red-500"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto" data-rdc-scroll-allow>
          <div className="rounded-2xl bg-[var(--portal-navy-soft)] border border-[var(--portal-navy-border)] p-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-white text-[var(--portal-navy)] shrink-0">
                <FileIcon />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-black uppercase tracking-widest text-[var(--portal-navy)]">
                  {esXml ? "Archivo XML" : esFoto ? "Foto / captura" : "PDF"}
                </p>
                <p className="text-xs font-bold text-slate-700 truncate mt-1">
                  {documento.nombreArchivo}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {formatFechaCumplimiento(documento.subidoEn)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {!esXml && sePuedeAbrir && (
                <button
                  type="button"
                  onClick={() => setVisorAmpliado(true)}
                  className={CLASE_ACCION}
                >
                  <IconoVer />
                  Ver
                </button>
              )}
              {!esXml && sePuedeAbrir && (
                <button
                  type="button"
                  onClick={() => abrirPdfEnNuevaPestana(url)}
                  className={CLASE_ACCION}
                >
                  <IconoAbrir />
                  Abrir
                </button>
              )}
              <button
                type="button"
                onClick={() => descargarArchivo(url, documento.nombreArchivo)}
                disabled={!sePuedeAbrir}
                className={CLASE_ACCION}
              >
                <IconoDescargar />
                Descargar
              </button>
            </div>
          </div>

          {!esXml && sePuedeAbrir && (
            <VisorArchivo
              dataUrl={url}
              nombreArchivo={documento.nombreArchivo}
              tipoMime={documento.tipoMime}
              altura="h-[55vh]"
            />
          )}
        </div>
      </div>
      {visorAmpliado && sePuedeAbrir && (
        <VisorArchivoModal
          dataUrl={url}
          nombreArchivo={documento.nombreArchivo}
          tipoMime={documento.tipoMime}
          titulo={titulo}
          onClose={() => setVisorAmpliado(false)}
        />
      )}
    </div>,
    document.body
  );
}
