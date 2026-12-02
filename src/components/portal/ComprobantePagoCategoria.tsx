"use client";

import { useRef, useState } from "react";
import { type Periodo } from "@/lib/clientes";
import { useClientes } from "@/context/ClientesContext";
import { useConfirm } from "@/components/ConfirmProvider";
import {
  type CategoriaId,
  CATEGORIA_META,
  getComprobantePagoCategoria,
  getFechaLimiteCategoria,
  limiteVencido,
  pagoValidadoCategoria,
} from "@/lib/cumplimiento";
import { ACCEPT_COMPROBANTE, prepararArchivoComprobante } from "@/lib/archivos";
import ModalDocumentoPortal from "@/components/portal/ModalDocumentoPortal";
import PortalConfirmacionExito from "@/components/portal/PortalConfirmacionExito";
import { useFaseCargaArchivo } from "@/components/AnimacionCargaArchivo";
import { CLASE_PULSO } from "@/components/portal/BotonPulso";

type Variante = "blue" | "emerald" | "violet";

const IconoEnviar = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m22 2-7 20-4-9-9-4Z" />
    <path d="M22 2 11 13" />
  </svg>
);

const FlechaAbajoIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 5v14" />
    <path d="m6 13 6 6 6-6" />
  </svg>
);

const SubirIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 16V4" />
    <path d="m7 9 5-5 5 5" />
    <path d="M5 20h14" />
  </svg>
);

const CheckIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

type Props = {
  clienteId: number;
  periodo: Periodo;
  categoria: CategoriaId;
  variante: Variante;
  titulo?: string;
  detalle?: string;
  ocultarCategoria?: boolean;
  /** Plazo vencido y sin comprobante: pide línea nueva en lugar de subir pago. */
  lineaVencida?: boolean;
  solicitudEnviada?: boolean;
  onSolicitarLinea?: () => void;
  /** El botón de subir vive en el hero. Aquí queda el input y, si aplica, la línea extemporánea. */
  ocultarSubida?: boolean;
};

export default function ComprobantePagoCategoria({
  clienteId,
  periodo,
  categoria,
  ocultarCategoria = false,
  lineaVencida = false,
  solicitudEnviada = false,
  onSolicitarLinea,
  ocultarSubida = false,
}: Props) {
  const {
    getCumplimientoPeriodo,
    subirComprobantePagoCategoria,
    eliminarComprobantePagoCategoria,
  } = useClientes();
  const confirm = useConfirm();
  const inputRef = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const { fase, progreso, ocupado } = useFaseCargaArchivo(subiendo);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [verModal, setVerModal] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);

  const registro = getCumplimientoPeriodo(clienteId, periodo);
  const comprobante = getComprobantePagoCategoria(registro, categoria);
  const validado = pagoValidadoCategoria(registro, categoria);
  const fechaLimite = registro ? getFechaLimiteCategoria(registro, categoria) : "";
  const plazoVencido = Boolean(fechaLimite && limiteVencido(fechaLimite));
  const meta = CATEGORIA_META[categoria];

  const enviarArchivo = async (file?: File) => {
    if (!file) return;
    setError(null);
    setOk(false);
    setSubiendo(true);
    try {
      const preparado = await prepararArchivoComprobante(file);
      if (!preparado.ok) {
        setError(preparado.error);
        return;
      }
      subirComprobantePagoCategoria(clienteId, periodo, categoria, {
        nombreArchivo: preparado.nombreArchivo,
        tipoMime: preparado.tipoMime,
        dataUrl: preparado.dataUrl,
      });
      setOk(true);
      setTimeout(() => setOk(false), 5000);
    } catch {
      setError("No se pudo cargar el archivo.");
    } finally {
      setSubiendo(false);
    }
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    await enviarArchivo(file);
  };

  const onDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (ocupado) return;
    setArrastrando(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (ocupado) return;
    setArrastrando(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setArrastrando(false);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrando(false);
    if (ocupado) return;
    void enviarArchivo(e.dataTransfer.files?.[0]);
  };

  const onEliminar = async () => {
    if (!comprobante) return;
    const ok = await confirm({
      titulo: "Eliminar comprobante",
      mensaje: "Podrás subir otro en su lugar.",
      textoConfirmar: "Eliminar",
      tono: "danger",
    });
    if (!ok) return;
    eliminarComprobantePagoCategoria(clienteId, periodo, categoria);
  };

  if (validado && !comprobante && !ocupado) return null;

  const nota = ocultarCategoria ? "" : ` · ${meta.label}`;
  const enRevision = Boolean(comprobante && !validado && !ocupado && plazoVencido);

  return (
    <div>
      {ocultarSubida ? null : (
      <>
      <p className="flex items-center gap-1.5 text-[14px] font-bold text-[#1a164d]">
        <FlechaAbajoIcon />
        {lineaVencida
          ? "¿Ya pagaste? Sube tu comprobante"
          : "¿Ya pagaste? Sube tu comprobante aquí"}
      </p>
      {comprobante && !ocupado ? (
        <button
          type="button"
          onClick={() => setVerModal(true)}
          className="mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#2f9e6b] text-[15px] font-bold text-white"
        >
          <CheckIcon />
          Comprobante enviado
        </button>
      ) : (
        <button
          type="button"
          disabled={ocupado}
          onClick={() => inputRef.current?.click()}
          onDragEnter={onDragEnter}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`${CLASE_PULSO} mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-[#1a164d] text-[15px] font-bold text-white disabled:opacity-60 ${
            arrastrando ? "ring-2 ring-[#7c3aed]" : ""
          }`}
        >
          <SubirIcon />
          {ocupado ? (fase === "listo" ? "Listo" : "Cargando…") : "Subir comprobante"}
        </button>
      )}
      <p className="mt-2 text-center text-[11px] text-[#8a8aa0]">
        {comprobante && !ocupado
          ? validado
            ? `Pago confirmado${nota}`
            : enRevision
              ? "En revisión"
              : `Tu contador lo está revisando${nota}`
          : "Foto o PDF del pago del banco"}
      </p>
      {comprobante && !validado && !ocupado ? (
        <div className="mt-1.5 flex justify-end gap-3 px-1">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-[12px] font-semibold text-[#1a164d]"
          >
            Reemplazar
          </button>
          <button
            type="button"
            onClick={() => void onEliminar()}
            className="text-[12px] font-semibold text-[#c0392b]"
          >
            Eliminar
          </button>
        </div>
      ) : null}
      </>
      )}

      {lineaVencida ? (
        <div className="mt-3">
          <p className="text-[14px] font-bold text-[#1a164d]">¿Aún no pagas?</p>
          <button
            type="button"
            disabled={solicitudEnviada}
            onClick={onSolicitarLinea}
            className={`${CLASE_PULSO} mt-2 flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] px-3 font-bold disabled:cursor-default ${
              solicitudEnviada
                ? "bg-[#eef0f4] text-[13px] text-[#8a8aa0]"
                : "bg-[#e8e8f0] text-[15px] text-[#1a164d]"
            }`}
          >
            {solicitudEnviada ? (
              "Solicitud enviada · tu contador te avisará"
            ) : (
              <>
                <IconoEnviar />
                Solicitar línea extemporánea
              </>
            )}
          </button>
        </div>
      ) : null}

      <input
        id="rdc-subir-impuesto"
        ref={inputRef}
        type="file"
        accept={ACCEPT_COMPROBANTE}
        className="hidden"
        onChange={onFile}
      />
      {error && (
        <p className="text-[10px] font-bold text-red-600 text-center mt-2">{error}</p>
      )}
      {ok && (
        <PortalConfirmacionExito
          className="mt-2"
          titulo={`Comprobante de ${meta.label} recibido`}
          detalle="Tu contador lo revisará y te avisamos por notificación."
        />
      )}

      {verModal && comprobante && (
        <ModalDocumentoPortal
          documento={comprobante}
          titulo={`Comprobante · ${meta.label}`}
          subtitulo="Tu comprobante de pago"
          onClose={() => setVerModal(false)}
        />
      )}
    </div>
  );
}
