"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import CropAvatarModal from "@/components/admin/CropAvatarModal";
import PortalBottomSheet from "@/components/portal/PortalBottomSheet";
import { RDC_THEME_KEY, leerTema } from "@/components/ThemeController";
import PortalEnlacesUtilidad from "@/components/portal/PortalEnlacesUtilidad";
import { FilaAdministrarPagoAutomatico } from "@/components/portal/PortalPagoAutomatico";
import PortalResumenAnioBarras, {
  type EstadoMesBarra,
} from "@/components/portal/PortalResumenAnioBarras";
import PortalContadorAsignadoCard from "@/components/portal/PortalContadorAsignadoCard";
import { PortalCampo, PortalCampoArea, PortalCampoSelect } from "@/components/portal/PortalCampo";
import { ESTADOS_MX, esClaveEstadoMx } from "@/lib/estados-mx";
import ThemeToggle from "@/components/portal/ThemeToggle";
import PushToggle from "@/components/portal/PushToggle";
import { EVENTO_ABRIR_ONBOARDING } from "@/components/portal/PortalOnboarding";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { useClientes } from "@/context/ClientesContext";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import { MapPin, Phone } from "lucide-react";
import {
  getFechaPagoHonorarios,
  getPeriodoHoy,
  getTotalPendiente,
  listarMesesCobrables,
  MESES_NOM,
  type Cliente,
  type Periodo,
} from "@/lib/clientes";
import { getFechaLimiteDate } from "@/lib/correo";
import { nombreRegimenPortal } from "@/lib/regimenes-fiscales";
import {
  LineaRegimen,
  PortadaCapa,
  SelectorPortada,
  useFotoDelMes,
} from "@/components/portal/PortadaPerfil";
import {
  COLORES_PORTADA,
  tipoPortadaDe,
  type TipoPortada,
} from "@/lib/portal/portada";
import { opinionUi } from "@/lib/sat/opinion-ui";
import { isoHoy } from "@/lib/pendientes";
import type { OpinionPublicaEstado } from "@/lib/sat/types";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import {
  mensajeWhatsAppAlContador,
  waLinkPortal,
} from "@/lib/portal/whatsapp";
import {
  getFlujoCumplimiento,
  type RegistroCumplimiento,
} from "@/lib/cumplimiento";
import { limiteVencido } from "@/lib/cumplimiento-fechas";
import {
  recolectarCarpetaDocumentos,
  type ArchivoCarpeta,
} from "@/lib/portal/carpeta-documentos";

type Props = {
  open: boolean;
  onClose: () => void;
  /** "archivos" abre Mis archivos. "datos" abre el formulario de perfil. */
  destinoInicial?: "archivos" | "datos" | "ajustes" | null;
  /** Enfoca el selector de estado al abrir el formulario. */
  enfocarEstado?: boolean;
  /** Filtra Mis archivos por carpeta (desde Inicio). */
  carpetaInicial?: string | null;
  nombre: string;
  email?: string | null;
  rfc?: string | null;
  avatarUrl?: string | null;
  onLogout: () => void | Promise<void>;
};

type Detalle =
  | "datos"
  | "seguridad"
  | "contador"
  | "apariencia"
  | "notificaciones"
  | "guia"
  | "archivos";

/** 0 = perfil · 1 = ajustes · 2 = detalle */
type Nivel = 0 | 1 | 2;

type Fila = {
  id: Detalle;
  label: string;
  desc?: string;
  icon: ReactNode;
};

const TITULO_DETALLE: Record<Detalle, string> = {
  datos: "Mi perfil",
  seguridad: "Seguridad",
  contador: "Tu contador",
  apariencia: "Apariencia",
  notificaciones: "Notificaciones",
  guia: "Guía del portal",
  archivos: "Mis archivos",
};

const IconUser = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);
const IconLock = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect width="18" height="11" x="3" y="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);
const IconContador = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const IconBell = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);
const IconTheme = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
  </svg>
);
const IconGuide = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <path d="M12 17h.01" />
  </svg>
);
const IconChevron = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m9 18 6-6-6-6" />
  </svg>
);
const IconLogout = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);
/** Lápiz relleno (sin línea inferior), para badge sobre el avatar. */
const IconEdit = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
);
const IconDownload = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="7 10 12 15 17 10" />
    <line x1="12" y1="15" x2="12" y2="3" />
  </svg>
);
const IconSort = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m3 8 4-4 4 4" />
    <path d="M7 4v16" />
    <path d="m21 16-4 4-4-4" />
    <path d="M17 20V4" />
  </svg>
);
const IconGear = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const IconArrowOut = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M7 17 17 7" />
    <path d="M8 7h9v9" />
  </svg>
);
const IconRequest = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M12 5v14" />
    <path d="M5 12h14" />
  </svg>
);

const ALIAS_MAX = 10;
const TEL_MAX = 10;
const NOTAS_MAX_PALABRAS = 100;

function digitosTelefono(v: string) {
  return v.replace(/\D/g, "").slice(0, TEL_MAX);
}

/** Formato visual: 33 3333 3333 */
function formatearTelefono(v: string) {
  const d = digitosTelefono(v);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `${d.slice(0, 2)} ${d.slice(2)}`;
  return `${d.slice(0, 2)} ${d.slice(2, 6)} ${d.slice(6)}`;
}

function contarPalabras(t: string) {
  const m = t.trim().match(/\S+/g);
  return m ? m.length : 0;
}

function limitarPalabras(t: string, max: number) {
  const partes = t.trimStart().match(/\S+|\s+/g) ?? [];
  let palabras = 0;
  let out = "";
  for (const p of partes) {
    if (/\S/.test(p)) {
      if (palabras >= max) break;
      palabras += 1;
    }
    out += p;
  }
  return out;
}
const IconCam = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
    <circle cx="12" cy="13" r="3" />
  </svg>
);
const IconCopy = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <rect width="14" height="14" x="8" y="8" rx="2" />
    <path d="M4 16V4a2 2 0 0 1 2-2h12" />
  </svg>
);
const IconFolder = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9l-.81-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
  </svg>
);
const IconDoc = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
  </svg>
);
const IconMoney = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
);
const IconWhatsApp = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
  </svg>
);

const CUENTA: Fila[] = [
  { id: "datos", label: "Mi perfil", desc: "Foto, alias y teléfono", icon: <IconUser /> },
  { id: "seguridad", label: "Seguridad", desc: "Cambiar o recuperar contraseña", icon: <IconLock /> },
  { id: "contador", label: "Tu contador", desc: "Contacto y asesoría", icon: <IconContador /> },
];

const PREFERENCIAS: Fila[] = [
  { id: "apariencia", label: "Apariencia", desc: "Tema claro, oscuro o automático", icon: <IconTheme /> },
  { id: "notificaciones", label: "Notificaciones", desc: "Activar y probar avisos", icon: <IconBell /> },
  { id: "guia", label: "Guía del portal", desc: "Inicia el tutorial del portal", icon: <IconGuide /> },
];

type BarraAnio = {
  anio: number;
  meses: { mes: number; label: string; estado: EstadoMesBarra; periodo: Periodo }[];
  pendientes: number;
  aTiempo: number;
};

function barraMesesHonorarios(cliente: Cliente): BarraAnio {
  const hoy = getPeriodoHoy();
  const anio = hoy.anio;
  const cobrables = listarMesesCobrables(cliente, { mes: 11, anio }).filter(
    (m) => m.periodo.anio === anio
  );
  const porMes = new Map(cobrables.map((m) => [m.periodo.mes, m]));

  const meses: BarraAnio["meses"] = [];
  let pendientes = 0;
  let aTiempo = 0;

  for (let mes = 0; mes < 12; mes++) {
    const label = MESES_NOM[mes]?.slice(0, 1) ?? String(mes + 1);
    const periodo = { mes, anio };
    if (anio === hoy.anio && mes > hoy.mes) {
      meses.push({ mes, label, estado: "futuro", periodo });
      continue;
    }
    const row = porMes.get(mes);
    if (!row || row.compromiso <= 0) {
      meses.push({ mes, label, estado: "sin_cuota", periodo });
      continue;
    }
    if (!row.pagadoCompleto) {
      pendientes += 1;
      meses.push({ mes, label, estado: "pendiente", periodo });
      continue;
    }
    const fechaPago = getFechaPagoHonorarios(cliente, periodo);
    const limite = getFechaLimiteDate(cliente, periodo);
    const pagoMs = fechaPago
      ? new Date(`${fechaPago}T12:00:00`).getTime()
      : null;
    const limiteMs = new Date(
      limite.getFullYear(),
      limite.getMonth(),
      limite.getDate(),
      23,
      59,
      59
    ).getTime();
    if (pagoMs != null && pagoMs <= limiteMs) {
      aTiempo += 1;
      meses.push({ mes, label, estado: "a_tiempo", periodo });
    } else {
      meses.push({ mes, label, estado: "tarde", periodo });
    }
  }

  return { anio, meses, pendientes, aTiempo };
}

function barraMesesHacienda(
  clienteId: number,
  cumplimiento: RegistroCumplimiento[]
): BarraAnio {
  const hoy = getPeriodoHoy();
  const anio = hoy.anio;
  const delAnio = cumplimiento.filter(
    (r) => r.clienteId === clienteId && r.anio === anio
  );
  const porMes = new Map(delAnio.map((r) => [r.mes, r]));

  const meses: BarraAnio["meses"] = [];
  let pendientes = 0;
  let aTiempo = 0;

  for (let mes = 0; mes < 12; mes++) {
    const label = MESES_NOM[mes]?.slice(0, 1) ?? String(mes + 1);
    const periodo = { mes, anio };
    if (anio === hoy.anio && mes > hoy.mes) {
      meses.push({ mes, label, estado: "futuro", periodo });
      continue;
    }
    const reg = porMes.get(mes);
    const flujo = getFlujoCumplimiento(reg);
    if (!reg || flujo === "por_trabajar") {
      meses.push({ mes, label, estado: "sin_cuota", periodo });
      continue;
    }
    if (flujo === "completado") {
      aTiempo += 1;
      meses.push({ mes, label, estado: "a_tiempo", periodo });
      continue;
    }
    const vencido = reg.fechaLimite ? limiteVencido(reg.fechaLimite) : false;
    if (vencido) {
      pendientes += 1;
      meses.push({ mes, label, estado: "pendiente", periodo });
    } else if (flujo === "pago") {
      meses.push({ mes, label, estado: "tarde", periodo });
    } else {
      pendientes += 1;
      meses.push({ mes, label, estado: "pendiente", periodo });
    }
  }

  return { anio, meses, pendientes, aTiempo };
}

const AVATAR_FILL = "#7c3aed"; // mismo sólido que admin (AdminTopBarAvatar)
const SHEET_BG = "var(--portal-knockout, #f2f2f7)";

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="px-4">
      <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8a8aa0]">
        {titulo}
      </p>
      <div className="overflow-hidden rounded-[16px] bg-white dark:bg-[#1a1930] [&>*+*]:relative [&>*+*]:before:absolute [&>*+*]:before:left-4 [&>*+*]:before:right-4 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-[#eef0f4] dark:[&>*+*]:before:bg-[#2a2944]">
        {children}
      </div>
    </section>
  );
}

function FilaBoton({
  item,
  onAbrir,
  extra,
}: {
  item: Fila;
  onAbrir: (id: Detalle) => void;
  extra?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onAbrir(item.id)}
      className="flex w-full items-center gap-3 px-3.5 py-3.5 text-left transition-colors active:bg-slate-50 dark:active:bg-white/5"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300">
        {item.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-slate-900 dark:text-white leading-tight">
          {item.label}
        </span>
        {item.desc ? (
          <span className="block text-[12px] font-medium text-slate-400 mt-0.5 leading-snug">
            {item.desc}
          </span>
        ) : null}
      </span>
      {extra ? (
        <span className="shrink-0 text-[13px] font-medium text-[#8a8aa0]">{extra}</span>
      ) : null}
      <span className="shrink-0 text-slate-300 dark:text-white/25">
        <IconChevron />
      </span>
    </button>
  );
}

function PanelCard({ children }: { children: ReactNode }) {
  return (
    <div className="mx-4 rounded-2xl bg-white dark:bg-[#2c2c2e] p-4 sm:p-5 space-y-4">
      {children}
    </div>
  );
}

function VistaDatosConFoto({
  avatarUrl,
  inicial,
  enfocarEstado = false,
  mesUrl,
  onVolver,
}: {
  avatarUrl?: string | null;
  inicial: string;
  enfocarEstado?: boolean;
  mesUrl: string | null;
  onVolver: () => void;
}) {
  const { perfil, refrescar } = usePortalPerfil();
  const inputRef = useRef<HTMLInputElement>(null);
  const estadoRef = useRef<HTMLSelectElement>(null);
  const [alias, setAlias] = useState("");
  const [estado, setEstado] = useState("");
  const [errorEstado, setErrorEstado] = useState(false);
  const [telefono, setTelefono] = useState("");
  const [notas, setNotas] = useState("");
  const [tipo, setTipo] = useState<TipoPortada>("default");
  const [color, setColor] = useState<string>(COLORES_PORTADA[0]);
  const [guardando, setGuardando] = useState(false);
  const [archivoCrop, setArchivoCrop] = useState<File | null>(null);
  const [msg, setMsg] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);
  const [msgFoto, setMsgFoto] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);
  const [menuFoto, setMenuFoto] = useState(false);
  const [flecha, setFlecha] = useState(false);
  const [fotoLocal, setFotoLocal] = useState<string | null>(null);
  const [fotoArchivo, setFotoArchivo] = useState<File | null>(null);
  const [fotoQuitada, setFotoQuitada] = useState(false);
  const [portadaPendiente, setPortadaPendiente] = useState<File | null>(null);
  const [portadaPreview, setPortadaPreview] = useState<string | null>(null);
  const foto = perfil?.perfil.avatarUrl ?? avatarUrl;
  const fotoMostrada = fotoQuitada ? null : fotoLocal ?? foto;
  const propiaUrl = perfil?.perfil.portadaPropiaUrl;
  const palabrasNotas = contarPalabras(notas);
  const baseLista = useRef(false);

  useLayoutEffect(() => {
    if (!perfil || baseLista.current) return;
    setAlias((perfil.perfil.nombre ?? "").slice(0, ALIAS_MAX));
    setEstado(perfil.perfil.estado ?? "");
    setTelefono(formatearTelefono(perfil.perfil.telefono ?? ""));
    setNotas(limitarPalabras(perfil.perfil.notas ?? "", NOTAS_MAX_PALABRAS));
    setTipo(tipoPortadaDe(perfil.perfil.portadaTipo));
    setColor(perfil.perfil.portadaColor || COLORES_PORTADA[0]);
    baseLista.current = true;
  }, [perfil]);

  const sucio = (() => {
    const p = perfil?.perfil;
    return (
      alias !== (p?.nombre ?? "").slice(0, ALIAS_MAX) ||
      estado !== (p?.estado ?? "") ||
      digitosTelefono(telefono) !== digitosTelefono(p?.telefono ?? "") ||
      notas.trim() !== (p?.notas ?? "").trim() ||
      tipo !== tipoPortadaDe(p?.portadaTipo) ||
      (tipo === "color" && color !== (p?.portadaColor || COLORES_PORTADA[0]))
    );
  })();
  const hayCambios = sucio || fotoQuitada || fotoArchivo != null || portadaPendiente != null;
  const mostrarFlecha = flecha && !hayCambios;

  useEffect(() => {
    if (!menuFoto) return;
    const cerrar = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setMenuFoto(false);
    };
    window.addEventListener("keydown", cerrar, true);
    return () => window.removeEventListener("keydown", cerrar, true);
  }, [menuFoto]);

  useEffect(() => {
    if (!enfocarEstado) return;
    const id = window.setTimeout(() => {
      estadoRef.current?.focus();
      estadoRef.current?.scrollIntoView({ block: "center" });
    }, 320);
    return () => window.clearTimeout(id);
  }, [enfocarEstado]);

  function limpiarPendientes() {
    if (fotoLocal) URL.revokeObjectURL(fotoLocal);
    setFotoLocal(null);
    setFotoArchivo(null);
    setFotoQuitada(false);
    if (portadaPreview) URL.revokeObjectURL(portadaPreview);
    setPortadaPreview(null);
    setPortadaPendiente(null);
  }

  function cancelar() {
    const p = perfil?.perfil;
    setAlias((p?.nombre ?? "").slice(0, ALIAS_MAX));
    setEstado(p?.estado ?? "");
    setTelefono(formatearTelefono(p?.telefono ?? ""));
    setNotas(limitarPalabras(p?.notas ?? "", NOTAS_MAX_PALABRAS));
    setTipo(tipoPortadaDe(p?.portadaTipo));
    setColor(p?.portadaColor || COLORES_PORTADA[0]);
    setErrorEstado(false);
    setMsg(null);
    setMsgFoto(null);
    setMenuFoto(false);
    setFlecha(false);
    limpiarPendientes();
    onVolver();
  }

  async function guardar() {
    if (!hayCambios) return;
    if (!esClaveEstadoMx(estado)) {
      setErrorEstado(true);
      estadoRef.current?.focus();
      return;
    }
    setErrorEstado(false);
    setGuardando(true);
    setMsg(null);
    try {
      if (fotoArchivo) {
        const fd = new FormData();
        fd.append("file", fotoArchivo);
        const rf = await fetch("/api/portal/perfil/foto", { method: "POST", body: fd });
        const df = (await rf.json()) as { error?: string };
        if (!rf.ok) {
          setMsgFoto({ tipo: "err", texto: df.error ?? "No se pudo subir la foto." });
          return;
        }
      } else if (fotoQuitada) {
        const rf = await fetch("/api/portal/perfil/foto", { method: "DELETE" });
        if (!rf.ok) {
          setMsgFoto({ tipo: "err", texto: "No se pudo quitar la foto." });
          return;
        }
      }
      if (portadaPendiente) {
        const fd = new FormData();
        fd.append("file", portadaPendiente);
        const rp = await fetch("/api/portal/perfil/portada", { method: "POST", body: fd });
        const dp = (await rp.json()) as { error?: string };
        if (!rp.ok) {
          setMsgFoto({ tipo: "err", texto: dp.error ?? "No se pudo subir la portada." });
          return;
        }
      }
      const r = await fetch("/api/portal/perfil", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: alias.trim().slice(0, ALIAS_MAX),
          estado,
          telefono: digitosTelefono(telefono) || undefined,
          notas: limitarPalabras(notas, NOTAS_MAX_PALABRAS).trim() || undefined,
          avatarUrl: perfil?.perfil.avatarUrl,
          avatarPath: perfil?.perfil.avatarPath,
          portadaTipo: tipo,
          portadaColor: color,
        }),
      });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        if (data.error === "Elige tu estado") setErrorEstado(true);
        setMsg({ tipo: "err", texto: data.error ?? "No se pudo guardar." });
        return;
      }
      setAlias(alias.trim().slice(0, ALIAS_MAX));
      setNotas(limitarPalabras(notas, NOTAS_MAX_PALABRAS).trim());
      setMsg({ tipo: "ok", texto: "Cambios guardados" });
      setFlecha(true);
      window.setTimeout(() => setMsg(null), 2200);
      await refrescar();
      limpiarPendientes();
    } finally {
      setGuardando(false);
    }
  }

  function elegirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    setMsgFoto(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setMsgFoto({ tipo: "err", texto: "Máximo 10 MB." });
      return;
    }
    setArchivoCrop(file);
  }

  function subirRecorte(blob: Blob) {
    const file = new File([blob], "avatar.jpg", { type: "image/jpeg" });
    const url = URL.createObjectURL(blob);
    if (fotoLocal) URL.revokeObjectURL(fotoLocal);
    setFotoArchivo(file);
    setFotoLocal(url);
    setFotoQuitada(false);
    setArchivoCrop(null);
    setMenuFoto(false);
    setMsgFoto(null);
  }

  function subirPortada(file: File) {
    if (file.size > 8 * 1024 * 1024) {
      setMsgFoto({ tipo: "err", texto: "La imagen no debe pesar más de 8 MB." });
      return;
    }
    const url = URL.createObjectURL(file);
    if (portadaPreview) URL.revokeObjectURL(portadaPreview);
    setPortadaPendiente(file);
    setPortadaPreview(url);
    setTipo("propia");
    setMsgFoto(null);
  }

  function quitarFoto() {
    setMenuFoto(false);
    if (fotoLocal) URL.revokeObjectURL(fotoLocal);
    setFotoLocal(null);
    setFotoArchivo(null);
    setFotoQuitada(true);
  }

  async function recortarActual() {
    setMenuFoto(false);
    if (!fotoMostrada) return;
    try {
      const r = await fetch(fotoMostrada);
      const blob = await r.blob();
      setArchivoCrop(new File([blob], "avatar.jpg", { type: blob.type || "image/jpeg" }));
    } catch {
      setMsgFoto({ tipo: "err", texto: "No se pudo abrir la foto para recortar." });
    }
  }

  const tinta = tipo === "ninguna" ? "text-[#1a164d] dark:text-white" : "text-white";

  return (
    <>
      <div className="relative min-h-full bg-[#f5f5f9] pb-8 dark:bg-[#0f0e1a]">
        <PortadaCapa tipo={tipo} color={color} propiaUrl={portadaPreview || propiaUrl} mesUrl={mesUrl} />
        <div className={`relative grid grid-cols-3 items-center px-2 pt-5 ${tinta}`}>
          <div className="flex items-center justify-start">
            {mostrarFlecha ? (
              <button
                type="button"
                onClick={() => {
                  setFlecha(false);
                  onVolver();
                }}
                className="flex h-10 w-10 items-center justify-center"
                aria-label="Volver"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
            ) : (
              <button type="button" onClick={cancelar} className="whitespace-nowrap px-1 text-[15px] font-semibold">
                Cancelar
              </button>
            )}
          </div>
          <p className="whitespace-nowrap text-center text-[17px] font-semibold">Editar perfil</p>
          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={() => void guardar()}
              disabled={guardando || !hayCambios}
              className={`whitespace-nowrap px-1 text-[15px] font-semibold ${hayCambios ? "" : "opacity-40"}`}
            >
              {guardando ? "…" : "Guardar"}
            </button>
          </div>
        </div>
        {msg?.tipo === "ok" ? (
          <p className="relative mt-1 text-center text-[13px] font-semibold text-[#2f9e6b]">{msg.texto}</p>
        ) : null}

        {menuFoto ? (
          <button
            type="button"
            aria-label="Cerrar menú"
            className="fixed inset-0 z-30 cursor-default bg-transparent"
            onClick={() => setMenuFoto(false)}
          />
        ) : null}
        <div className="relative z-40 mt-4 flex justify-center">
          <button type="button" onClick={() => setMenuFoto((v) => !v)} className="relative" aria-label="Foto de perfil">
            <span
              className="flex h-[130px] w-[130px] items-center justify-center overflow-hidden rounded-full border-4 border-white text-4xl font-bold text-white dark:border-[#0f0e1a]"
              style={{ backgroundColor: AVATAR_FILL }}
            >
              {fotoMostrada ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={fotoMostrada} alt="" className="h-full w-full object-cover" />
              ) : (
                inicial
              )}
            </span>
            <span className="absolute -bottom-1 -right-1" aria-hidden>
              <svg width="36" height="36" viewBox="0 0 24 24">
                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="none" stroke="#ffffff" strokeWidth="3.6" strokeLinejoin="round" />
                <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" fill="#1a164d" />
              </svg>
            </span>
          </button>
          {menuFoto ? (
            <div className="rdc-portada-card absolute top-[138px] z-20 w-44 overflow-hidden shadow-lg">
              <button type="button" className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-[#1a164d] dark:text-white" onClick={() => { setMenuFoto(false); inputRef.current?.click(); }}>
                Nueva foto
              </button>
              <button type="button" disabled={!fotoMostrada} className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-[#1a164d] disabled:opacity-40 dark:text-white" onClick={() => void recortarActual()}>
                Recortar
              </button>
              <button type="button" className="block w-full px-4 py-3 text-left text-[14px] font-semibold text-[#c0392b]" onClick={quitarFoto}>
                Quitar foto
              </button>
            </div>
          ) : null}
        </div>
        {msgFoto ? (
          <p className={`relative mt-2 text-center text-xs font-bold ${msgFoto.tipo === "ok" ? "text-emerald-700" : "text-rose-700"}`}>
            {msgFoto.texto}
          </p>
        ) : null}
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={elegirArchivo} />

        <div className="relative mt-6 px-4">
          <p className="mb-2 text-[13px] font-semibold text-[#4b4f63] dark:text-[#b8bacb]">Fondo de portada</p>
          <SelectorPortada
            tipo={tipo}
            color={color}
            propiaUrl={portadaPreview || propiaUrl}
            mesUrl={mesUrl}
            subiendo={false}
            onTipo={setTipo}
            onColor={(c) => {
              setColor(c);
              setTipo("color");
            }}
            onSubir={subirPortada}
          />
        </div>

      <PanelCard>

        <PortalCampo
          label="Alias"
          icono="persona"
          value={alias}
          maxLength={ALIAS_MAX}
          placeholder="Alex"
          autoComplete="nickname"
          onChange={(e) => setAlias(e.target.value.slice(0, ALIAS_MAX))}
          hint={`Así te saludamos al entrar · ${alias.length}/${ALIAS_MAX}`}
        />
        <div>
          <PortalCampoSelect
            label="Estado donde vives"
            icono={<MapPin size={16} strokeWidth={2.5} aria-hidden />}
            name="estado"
            value={estado}
            requerido
            alerta={!estado}
            selectRef={estadoRef}
            onChange={(v) => {
              setEstado(v);
              if (esClaveEstadoMx(v)) setErrorEstado(false);
            }}
          >
            <option value="">Selecciona tu estado</option>
            {ESTADOS_MX.map((e) => (
              <option key={e.clave} value={e.clave}>
                {e.nombre}
              </option>
            ))}
          </PortalCampoSelect>
          {!estado ? (
            <p className="mt-1.5 text-[11px] font-semibold text-[#F28C28]">
              Falta este dato
            </p>
          ) : null}
          {errorEstado ? (
            <p className="mt-1 text-[12px] font-semibold text-[#c0392b]">
              Elige tu estado
            </p>
          ) : null}
        </div>
        <PortalCampo
          label="Teléfono"
          icono={<Phone size={16} strokeWidth={2.5} aria-hidden />}
          type="tel"
          inputMode="numeric"
          value={telefono}
          placeholder="33 3333 3333"
          autoComplete="tel"
          onChange={(e) => setTelefono(formatearTelefono(e.target.value))}
          hint={`${digitosTelefono(telefono).length}/${TEL_MAX} dígitos`}
        />
        <div>
          <PortalCampoArea
            label="Notas"
            icono="nota"
            value={notas}
            rows={4}
            placeholder="Algo que quieras recordar…"
            onChange={(e) => setNotas(limitarPalabras(e.target.value, NOTAS_MAX_PALABRAS))}
          />
          <p
            className={`mt-1.5 text-[11px] font-semibold ${
              palabrasNotas >= NOTAS_MAX_PALABRAS ? "text-amber-700" : "text-slate-400"
            }`}
          >
            {palabrasNotas}/{NOTAS_MAX_PALABRAS} palabras
          </p>
        </div>
        {msg && msg.tipo === "err" && msg.texto !== "Elige tu estado" ? (
          <p className="text-xs font-bold text-rose-700">{msg.texto}</p>
        ) : null}
      </PanelCard>
      </div>

      <CropAvatarModal
        open={Boolean(archivoCrop)}
        file={archivoCrop}
        onConfirmar={subirRecorte}
        onCancelar={() => setArchivoCrop(null)}
      />
    </>
  );
}

function VistaSeguridad({ email }: { email?: string | null }) {
  const { recuperarContrasena } = usePortalAuth();
  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [enviandoReset, setEnviandoReset] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "ok" | "err"; texto: string } | null>(null);

  async function guardar() {
    setMsg(null);
    if (nueva !== confirmar) {
      setMsg({ tipo: "err", texto: "Las contraseñas no coinciden." });
      return;
    }
    if (nueva.length < 6) {
      setMsg({ tipo: "err", texto: "Mínimo 6 caracteres." });
      return;
    }
    setGuardando(true);
    try {
      const r = await fetch("/api/portal/perfil/contrasena", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actual, nueva }),
      });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setMsg({ tipo: "err", texto: data.error ?? "No se pudo cambiar." });
        return;
      }
      setMsg({ tipo: "ok", texto: "Contraseña actualizada." });
      setActual("");
      setNueva("");
      setConfirmar("");
    } finally {
      setGuardando(false);
    }
  }

  async function olvidar() {
    const correo = (email ?? "").trim();
    if (!correo) {
      setMsg({ tipo: "err", texto: "No hay correo asociado a esta cuenta." });
      return;
    }
    setEnviandoReset(true);
    setMsg(null);
    try {
      await recuperarContrasena(correo);
      setMsg({
        tipo: "ok",
        texto: "Te enviamos una contraseña temporal a tu correo.",
      });
    } finally {
      setEnviandoReset(false);
    }
  }

  return (
    <PanelCard>
      <div className="space-y-3">
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-0.5 mb-1.5 block">
            Contraseña actual
          </label>
          <PasswordInput value={actual} onChange={setActual} />
        </div>
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-0.5 mb-1.5 block">
            Nueva
          </label>
          <PasswordInput
            value={nueva}
            onChange={setNueva}
            invalid={nueva.length > 0 && nueva.length < 6}
          />
        </div>
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-0.5 mb-1.5 block">
            Confirmar
          </label>
          <PasswordInput
            value={confirmar}
            onChange={setConfirmar}
            invalid={confirmar.length > 0 && confirmar !== nueva}
          />
        </div>
      </div>
      {msg ? (
        <p className={`text-xs font-bold ${msg.tipo === "ok" ? "text-emerald-700" : "text-rose-700"}`}>
          {msg.texto}
        </p>
      ) : null}
      <div className="space-y-2 pt-1">
        <button
          type="button"
          onClick={() => void guardar()}
          disabled={
            guardando ||
            enviandoReset ||
            !actual ||
            !nueva ||
            !confirmar ||
            nueva.length < 6 ||
            nueva !== confirmar
          }
          className="w-full py-3.5 rounded-xl text-white text-[15px] font-semibold disabled:opacity-45"
          style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
        >
          {guardando ? "Actualizando…" : "Actualizar contraseña"}
        </button>
        <button
          type="button"
          onClick={() => void olvidar()}
          disabled={guardando || enviandoReset}
          className="w-full py-3 rounded-xl bg-white dark:bg-white/5 ring-1 ring-slate-200 dark:ring-white/10 text-slate-700 dark:text-slate-200 text-[15px] font-semibold disabled:opacity-50"
        >
          {enviandoReset ? "Enviando…" : "Olvidé mi contraseña"}
        </button>
      </div>
    </PanelCard>
  );
}

/**
 * Perfil (resumen) → Ajustes (lista) → detalle.
 * Misma altura de sheet; transición horizontal.
 */
export default function PortalPerfilMenu({
  open,
  onClose,
  destinoInicial = null,
  enfocarEstado = false,
  carpetaInicial = null,
  nombre,
  email,
  rfc,
  avatarUrl,
  onLogout,
}: Props) {
  const { cliente } = usePortalAuth();
  const { perfil, refrescar } = usePortalPerfil();
  const { contador } = usePortalContadorAsignado();
  const { cumplimiento, facturas, crearEncargo, crearPendiente, encargos } =
    useClientes();
  const [nivel, setNivel] = useState<Nivel>(0);
  const [temaGuardado, setTemaGuardado] = useState<"Claro" | "Oscuro" | "Automático">("Automático");
  useEffect(() => {
    const leer = () => {
      const t = leerTema(RDC_THEME_KEY, "auto");
      setTemaGuardado(t === "light" ? "Claro" : t === "dark" ? "Oscuro" : "Automático");
    };
    leer();
    window.addEventListener("rdc:theme-change", leer);
    return () => window.removeEventListener("rdc:theme-change", leer);
  }, []);
  const [detalle, setDetalle] = useState<Detalle>("datos");
  const [origenDetalle, setOrigenDetalle] = useState<0 | 1>(1);
  const [saliendo, setSaliendo] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [opinionEstado, setOpinionEstado] = useState<OpinionPublicaEstado | null>(null);
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const [archivoCrop, setArchivoCrop] = useState<File | null>(null);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [resumenTab, setResumenTab] = useState<"despacho" | "hacienda">("despacho");
  /** Zoom overlay sobre el panel de perfil (archivos / atajos). */
  const [zoom, setZoom] = useState<"archivos" | "declaraciones" | "honorarios" | null>(null);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [ordenArchivos, setOrdenArchivos] = useState<"az" | "za">("az");
  const [solicitandoDoc, setSolicitandoDoc] = useState<
    null | "opinion" | "constancia"
  >(null);
  const [docMsg, setDocMsg] = useState<string | null>(null);
  const [opinionVentana, setOpinionVentana] = useState<
    null | "form" | "enviada" | "visor"
  >(null);
  const [opinionCheck, setOpinionCheck] = useState(false);
  const [opinionEnviada, setOpinionEnviada] = useState(false);
  const [opinionEnviando, setOpinionEnviando] = useState(false);
  const [constanciaPedida, setConstanciaPedida] = useState(false);
  const cerrarSheetRef = useRef<(() => void) | null>(null);
  const mesUrl = useFotoDelMes();

  const abrirZoom = (id: "archivos" | "declaraciones" | "honorarios") => {
    setZoom(id);
    setDocMsg(null);
    // siguiente frame → anima scale/opacity
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setZoomVisible(true));
    });
  };

  const cerrarZoom = () => {
    setZoomVisible(false);
    window.setTimeout(() => setZoom(null), 180);
  };

  function solicitarDocumento(
    tipo: "opinion" | "constancia"
  ) {
    if (!cliente) return;
    const titulo =
      tipo === "opinion"
        ? "Opinión de Cumplimiento"
        : "Constancia de Situación Fiscal";
    setSolicitandoDoc(tipo);
    setDocMsg(null);
    try {
      crearEncargo({
        clienteId: cliente.id,
        titulo,
        tipo: "documento",
        nota: `Solicitud desde Mis archivos del portal · ${titulo}.`,
        creadoPor: "cliente",
      });
      setDocMsg(`Listo: pedimos tu ${titulo} al despacho.`);
    } catch {
      setDocMsg("No se pudo enviar la solicitud. Intenta de nuevo.");
    } finally {
      setSolicitandoDoc(null);
    }
  }

  const foto = perfil?.perfil.avatarUrl || avatarUrl || cliente?.fotoPerfilUrl || null;
  const inicial = nombre.trim().charAt(0).toUpperCase() || "C";
  const rfcCliente = (rfc ?? cliente?.rfc ?? "").trim().toUpperCase();
  const regimen = nombreRegimenPortal(cliente?.regimenFiscalClave);
  const tipoPortada = tipoPortadaDe(perfil?.perfil.portadaTipo);
  const iconoSobrePortada = tipoPortada !== "ninguna";
  const tieneConstancia = Boolean(cliente?.satPortal?.documentos?.constancia?.storagePath);
  const constanciaEnCurso =
    constanciaPedida ||
    encargos.some(
      (e) =>
        cliente != null &&
        e.clienteId === cliente.id &&
        e.creadoPor === "cliente" &&
        /constancia/i.test(e.titulo) &&
        e.estado !== "listo"
    );
  const hoy = getPeriodoHoy();
  const saldoHonorarios = cliente ? getTotalPendiente(cliente, hoy) : 0;

  const barraDespacho = useMemo(
    () => (cliente ? barraMesesHonorarios(cliente) : null),
    [cliente]
  );
  const barraHacienda = useMemo(
    () =>
      cliente ? barraMesesHacienda(cliente.id, cumplimiento) : null,
    [cliente, cumplimiento]
  );
  const barra = resumenTab === "despacho" ? barraDespacho : barraHacienda;

  const archivos = useMemo(() => {
    if (!cliente) return [] as ArchivoCarpeta[];
    return recolectarCarpetaDocumentos(cliente, cumplimiento, facturas);
  }, [cliente, cumplimiento, facturas]);

  const archivosOrdenados = useMemo(() => {
    const base = carpetaInicial
      ? archivos.filter((a) => a.carpeta === carpetaInicial)
      : archivos;
    const copy = [...base];
    copy.sort((a, b) => {
      const cmp = a.titulo.localeCompare(b.titulo, "es", { sensitivity: "base" });
      return ordenArchivos === "az" ? cmp : -cmp;
    });
    return copy;
  }, [archivos, ordenArchivos, carpetaInicial]);

  const opinion = opinionUi(opinionEstado ?? undefined);
  const badgeOpinion =
    opinion.tono === "ok"
      ? { label: "Al día", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" }
      : opinion.tono === "bad"
        ? { label: "Negativa", className: "bg-rose-50 text-rose-700 ring-rose-200" }
        : opinion.tono === "warn"
          ? { label: "Pendiente", className: "bg-amber-50 text-amber-800 ring-amber-200" }
          : { label: opinion.etiqueta, className: "bg-slate-100 text-slate-600 ring-slate-200" };

  const NOTA_OPINION = "opinion-publica-solicitud";
  const marcada = cliente?.satPortal?.opinionMarcada;
  const pdfOpinion = cliente?.satPortal?.documentos?.opinionPdf;
  const solicitudAbierta =
    opinionEnviada ||
    encargos.some(
      (e) =>
        cliente != null &&
        e.clienteId === cliente.id &&
        e.estado !== "listo" &&
        (e.nota ?? "").includes(NOTA_OPINION)
    );
  const faseOpinion =
    marcada === "positiva"
      ? "positiva"
      : marcada === "negativa"
        ? "negativa"
        : opinion.tono === "ok"
          ? "aldia"
          : opinion.tono === "bad"
            ? "negativa"
            : solicitudAbierta
              ? "tramite"
              : "pendiente";

  function abrirOpinion() {
    if (faseOpinion === "tramite") setOpinionVentana("enviada");
    else if (faseOpinion === "pendiente") {
      setOpinionCheck(false);
      setOpinionVentana("form");
    } else if (faseOpinion === "aldia") {
      if (pdfOpinion) setOpinionVentana("visor");
    } else setOpinionVentana("visor");
  }

  async function enviarOpinionPublica() {
    if (!cliente || !opinionCheck || opinionEnviando) return;
    setOpinionEnviando(true);
    const hoy = isoHoy();
    try {
      const enc = crearEncargo({
        clienteId: cliente.id,
        titulo: "Opinión de cumplimiento pública",
        tipo: "documento",
        nota: `${NOTA_OPINION}\nEstado: Solicitada\n${new Date().toISOString()}`,
        creadoPor: "cliente",
      });
      crearPendiente({
        titulo: "Opinión de cumplimiento pública",
        clienteId: cliente.id,
        inicio: hoy,
        fin: hoy,
        encargoId: enc.id,
      });
      void fetch("/api/portal/opinion-publica", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rfc: rfcCliente, cliente: nombre }),
      });
      setOpinionEnviada(true);
      setOpinionVentana("enviada");
    } finally {
      setOpinionEnviando(false);
    }
  }

  useEffect(() => {
    if (!open) {
      setNivel(0);
      setDetalle("datos");
      setOrigenDetalle(1);
      setZoom(null);
      setZoomVisible(false);
      setOpinionVentana(null);
      setOpinionCheck(false);
      return;
    }
    if (destinoInicial === "archivos") {
      setNivel(0);
      setZoom("archivos");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setZoomVisible(true));
      });
    } else if (destinoInicial === "datos") {
      setDetalle("datos");
      setOrigenDetalle(0);
      setNivel(2);
    } else if (destinoInicial === "ajustes") {
      setNivel(1);
    }
    void fetch("/api/portal/opinion-cumplimiento")
      .then((r) => r.json())
      .then((d) => {
        if (d?.opinion?.estado) setOpinionEstado(d.opinion.estado);
      })
      .catch(() => {});
  }, [open, destinoInicial]);

  const cerrarTodo = useCallback(() => {
    setNivel(0);
    setZoom(null);
    setZoomVisible(false);
    onClose();
  }, [onClose]);

  const irAjustes = () => setNivel(1);
  const irDetalle = (id: Detalle, desde: 0 | 1 = 1) => {
    setOrigenDetalle(desde);
    setDetalle(id);
    setNivel(2);
  };
  const volver = () => {
    if (nivel === 2) setNivel(origenDetalle);
    else if (nivel === 1) setNivel(0);
  };

  async function copiarRfc() {
    if (!rfcCliente) return;
    try {
      await navigator.clipboard.writeText(rfcCliente);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* ignore */
    }
  }

  function elegirFotoPerfil(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return;
    setArchivoCrop(file);
  }

  async function subirFotoPerfil(blob: Blob) {
    setSubiendoFoto(true);
    try {
      const fd = new FormData();
      fd.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      const r = await fetch("/api/portal/perfil/foto", { method: "POST", body: fd });
      if (r.ok) {
        setArchivoCrop(null);
        await refrescar();
      }
    } finally {
      setSubiendoFoto(false);
    }
  }

  const waContador = (() => {
    if (!contador?.telefono) return "";
    const digits = contador.telefono.replace(/[^\d]/g, "");
    if (digits.length < 10) return "";
    return waLinkPortal(
      contador.telefono,
      mensajeWhatsAppAlContador({
        nombreCliente: nombre.split(/\s+/)[0],
        nombreContador: contador.nombre,
      })
    );
  })();

  const titulo =
    nivel === 0
      ? "Perfil"
      : nivel === 1
        ? "Ajustes"
        : TITULO_DETALLE[detalle];

  return (
    <PortalBottomSheet
      open={open}
      onClose={cerrarTodo}
      title={titulo}
      onBack={nivel > 0 && !(nivel === 2 && detalle === "datos") ? volver : undefined}
      headerRight={null}
      ocultarBarra={nivel === 0 || (nivel === 2 && detalle === "datos")}
      bindCerrar={cerrarSheetRef}
      zIndex={120}
      footer={null}
    >
      <CropAvatarModal
        open={Boolean(archivoCrop)}
        file={archivoCrop}
        onConfirmar={subirFotoPerfil}
        onCancelar={() => setArchivoCrop(null)}
      />
      <input
        ref={fotoInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={elegirFotoPerfil}
      />

      <div className="h-full overflow-hidden">
        <div
          className="flex h-full w-[300%] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]"
          style={{ transform: `translateX(-${(nivel * 100) / 3}%)` }}
        >
          {/* —— PERFIL —— */}
          <div className="relative h-full w-1/3 overflow-hidden">
            <div className="h-full overflow-y-auto overscroll-none bg-[#f5f5f9] dark:bg-[#0f0e1a]" style={{ overscrollBehavior: "none" }} data-rdc-scroll-allow>
            <div className="relative min-h-full pb-6">
            <PortadaCapa
              tipo={tipoPortada}
              color={perfil?.perfil.portadaColor}
              propiaUrl={perfil?.perfil.portadaPropiaUrl}
              mesUrl={mesUrl}
            />
            <div className="relative space-y-4 px-4 pb-2 pt-5">
              <div className={`flex items-center justify-between ${iconoSobrePortada ? "text-white" : "text-[#1a164d] dark:text-white"}`}>
                <button
                  type="button"
                  onClick={() => cerrarSheetRef.current?.()}
                  className="flex h-10 w-10 items-center justify-center"
                  aria-label="Cerrar"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
                <div className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      void refrescar();
                      irDetalle("datos", 0);
                    }}
                    className="flex h-10 w-10 items-center justify-center"
                    aria-label="Editar perfil"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={irAjustes}
                    className="flex h-10 w-10 items-center justify-center md:hidden"
                    aria-label="Ajustes"
                  >
                    <IconGear />
                  </button>
                </div>
              </div>

              <div className="flex justify-center pt-2">
                <span
                  className="flex h-[130px] w-[130px] items-center justify-center overflow-hidden rounded-full border-4 border-white text-4xl font-bold text-white dark:border-[#0f0e1a]"
                  style={{ backgroundColor: AVATAR_FILL }}
                >
                  {foto ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={foto} alt="" className="h-full w-full object-cover" />
                  ) : (
                    inicial
                  )}
                </span>
              </div>

              <div className="space-y-1 text-center">
                <p className="text-[24px] font-bold leading-tight text-[#1a164d] dark:text-white">{nombre}</p>
                {email ? (
                  <p className="truncate text-[13px] font-medium text-[#8a8aa6]">{email}</p>
                ) : null}
                {rfcCliente ? (
                  <button
                    type="button"
                    onClick={() => void copiarRfc()}
                    className={`mx-auto mt-1 inline-flex items-center gap-1.5 text-[14px] font-semibold tracking-wide ${
                      copiado ? "text-[#2f9e6b]" : "text-[#1a164d] dark:text-white"
                    }`}
                  >
                    {rfcCliente}
                    {copiado ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    ) : (
                      <IconCopy />
                    )}
                  </button>
                ) : null}
                {regimen ? <LineaRegimen texto={regimen} /> : null}
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={abrirOpinion}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-2xl px-3 py-1.5 text-[12px] font-semibold ring-1 ${
                      faseOpinion === "tramite"
                        ? "bg-[#FFF4E8] text-[#F28C28] ring-[#F28C28]/30"
                        : faseOpinion === "positiva"
                          ? "bg-[#e9f7ef] text-[#2f9e6b] ring-[#2f9e6b]/25"
                          : faseOpinion === "negativa"
                            ? "bg-[#fff1f0] text-[#c0392b] ring-[#c0392b]/20"
                            : badgeOpinion.className
                    }`}
                  >
                    Opinión ·{" "}
                    {faseOpinion === "tramite"
                      ? "En trámite"
                      : faseOpinion === "positiva"
                        ? "Positiva"
                        : faseOpinion === "negativa"
                          ? "Negativa"
                          : faseOpinion === "pendiente"
                            ? "Pendiente"
                            : badgeOpinion.label}
                  </button>
                  <button
                    type="button"
                    disabled={!tieneConstancia && (constanciaEnCurso || solicitandoDoc === "constancia")}
                    onClick={() => {
                      if (tieneConstancia) {
                        const a = document.createElement("a");
                        a.href = "/api/portal/sat/documento?tipo=constancia";
                        a.download = "constancia-fiscal.pdf";
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        return;
                      }
                      solicitarDocumento("constancia");
                      setConstanciaPedida(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-2xl border border-[#eef0f4] bg-[#f5f5f9] px-3 py-1.5 text-[12px] font-semibold text-[#1a164d] disabled:opacity-60 dark:border-[#2a2944] dark:bg-[#1a1930] dark:text-white"
                  >
                    <IconDownload />
                    {tieneConstancia
                      ? "Constancia fiscal"
                      : constanciaEnCurso
                        ? "Solicitada"
                        : "Solicitar constancia"}
                  </button>
                </div>
              </div>

              {/* Cuadrícula 3 tarjetas → zoom (no slide) */}
              <div className="grid grid-cols-3 gap-2.5">
                <button
                  type="button"
                  onClick={() => abrirZoom("archivos")}
                  className="rounded-2xl border border-[#eef0f4] bg-white p-3 text-left shadow-[0_1px_3px_rgba(26,22,77,0.06)] active:scale-[0.97] transition-transform"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl mb-2" style={{ backgroundColor: "var(--portal-icon-well, #ebe9f5)", color: "var(--portal-icon-ink, #1a164d)" }}>
                    <IconFolder />
                  </span>
                  <p className="text-[12px] font-bold text-slate-900 dark:text-white leading-tight">
                    Mis archivos
                  </p>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                    {archivos.length || "—"}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => abrirZoom("declaraciones")}
                  className="rounded-2xl border border-[#eef0f4] bg-white p-3 text-left shadow-[0_1px_3px_rgba(26,22,77,0.06)] active:scale-[0.97] transition-transform"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl mb-2" style={{ backgroundColor: "var(--portal-icon-well, #ebe9f5)", color: "var(--portal-icon-ink, #1a164d)" }}>
                    <IconDoc />
                  </span>
                  <p className="text-[12px] font-bold text-slate-900 dark:text-white leading-tight">
                    Declaraciones
                  </p>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                    Ver
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => abrirZoom("honorarios")}
                  className="relative rounded-2xl border border-[#eef0f4] bg-white p-3 text-left shadow-[0_1px_3px_rgba(26,22,77,0.06)] active:scale-[0.97] transition-transform"
                >
                  {saldoHonorarios > 0 ? (
                    <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-[#FF3B30]" />
                  ) : null}
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl mb-2" style={{ backgroundColor: "var(--portal-icon-well, #ebe9f5)", color: "var(--portal-icon-ink, #1a164d)" }}>
                    <IconMoney />
                  </span>
                  <p className="text-[12px] font-bold text-slate-900 dark:text-white leading-tight">
                    Honorarios
                  </p>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                    {saldoHonorarios > 0 ? "Con saldo" : "Al día"}
                  </p>
                </button>
              </div>

              {/* Resumen del año · Despacho / Hacienda */}
              <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">
                    Resumen {barra?.anio ?? hoy.anio}
                  </p>
                  <div className="flex rounded-full bg-slate-100 dark:bg-white/10 p-0.5">
                    <button
                      type="button"
                      onClick={() => setResumenTab("despacho")}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        resumenTab === "despacho"
                          ? "bg-white dark:bg-[#2c2c2e] text-slate-900 dark:text-white shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      Despacho
                    </button>
                    <button
                      type="button"
                      onClick={() => setResumenTab("hacienda")}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors ${
                        resumenTab === "hacienda"
                          ? "bg-white dark:bg-[#2c2c2e] text-slate-900 dark:text-white shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      Hacienda
                    </button>
                  </div>
                </div>
                {barra ? (
                  <PortalResumenAnioBarras
                    meses={barra.meses}
                    pendientes={barra.pendientes}
                    pagarHref={
                      resumenTab === "despacho" ? "/portal/honorarios" : "/portal/cumplimiento"
                    }
                    pagarLabel={resumenTab === "despacho" ? "Pagar ahora" : "Ver impuestos"}
                    alDia={
                      resumenTab === "despacho"
                        ? "Sin meses pendientes de honorarios."
                        : "Sin meses pendientes de impuestos."
                    }
                    onPagar={cerrarTodo}
                  />
                ) : (
                  <p className="text-[13px] font-medium text-slate-500">
                    Aún no hay datos para este año.
                  </p>
                )}
              </div>

              {/* Tu contador */}
              {contador ? (
                <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-4 flex items-center gap-3">
                  {contador.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={contador.avatarUrl}
                      alt=""
                      className="h-12 w-12 rounded-full object-cover ring-1 ring-[var(--portal-navy-border)]"
                    />
                  ) : (
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-full text-white text-sm font-bold"
                      style={{ backgroundColor: AVATAR_FILL }}
                    >
                      {contador.nombre.charAt(0)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                      Tu contador
                    </p>
                    <p className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {contador.nombre}
                    </p>
                  </div>
                  {waContador ? (
                    <a
                      href={waContador}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 text-[12px] font-bold"
                    >
                      <IconWhatsApp />
                      WhatsApp
                    </a>
                  ) : null}
                </div>
              ) : null}

            </div>
            </div>
            </div>

            {/* Zoom overlay de las cards (scale, no slide) */}
            {zoom ? (
              <div
                className="absolute inset-0 z-20 flex flex-col bg-[#f2f2f7] dark:bg-[#1c1c1e] transition-[opacity,transform] duration-200 ease-out"
                style={{
                  transformOrigin: "center 28%",
                  opacity: zoomVisible ? 1 : 0,
                  transform: zoomVisible ? "scale(1)" : "scale(0.92)",
                }}
              >
                <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-200/70 dark:border-white/10 shrink-0">
                  <button
                    type="button"
                    onClick={cerrarZoom}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-600 hover:bg-slate-200/70 dark:text-white dark:hover:bg-white/10"
                    aria-label="Cerrar"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                  </button>
                  <p className="text-[16px] font-semibold text-slate-900 dark:text-white">
                    {zoom === "archivos"
                      ? carpetaInicial === "declaraciones"
                        ? "Declaraciones"
                        : carpetaInicial === "lineas"
                          ? "Líneas de captura"
                          : carpetaInicial === "fiscales"
                            ? "Documentos Fiscales"
                            : carpetaInicial === "honorarios"
                              ? "Honorarios"
                              : "Mis archivos"
                      : zoom === "declaraciones"
                        ? "Declaraciones"
                        : "Honorarios"}
                  </p>
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4" data-rdc-scroll-allow>
                  {zoom === "archivos" ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-3 flex flex-col gap-2.5">
                          <p className="text-[12px] font-bold text-slate-900 dark:text-white leading-snug">
                            Opinión de Cumplimiento
                          </p>
                          <p className="text-[11px] font-medium text-slate-400 leading-snug flex-1">
                            SAT · positiva o negativa
                          </p>
                          <button
                            type="button"
                            disabled={!cliente || solicitandoDoc !== null}
                            onClick={() => solicitarDocumento("opinion")}
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[12px] font-semibold text-white disabled:opacity-50"
                            style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                          >
                            <IconRequest />
                            {solicitandoDoc === "opinion" ? "Enviando…" : "Solicitar"}
                          </button>
                        </div>
                        <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-3 flex flex-col gap-2.5">
                          <p className="text-[12px] font-bold text-slate-900 dark:text-white leading-snug">
                            Constancia de Situación Fiscal
                          </p>
                          <p className="text-[11px] font-medium text-slate-400 leading-snug flex-1">
                            CSF · datos fiscales
                          </p>
                          <button
                            type="button"
                            disabled={!cliente || solicitandoDoc !== null}
                            onClick={() => solicitarDocumento("constancia")}
                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[12px] font-semibold text-white disabled:opacity-50"
                            style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                          >
                            <IconRequest />
                            {solicitandoDoc === "constancia" ? "Enviando…" : "Solicitar"}
                          </button>
                        </div>
                      </div>
                      {docMsg ? (
                        <p className="text-[12px] font-semibold text-emerald-700 px-0.5">
                          {docMsg}
                        </p>
                      ) : null}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <p className="text-[13px] font-medium text-slate-500">
                          {archivosOrdenados.length} archivo
                          {archivosOrdenados.length === 1 ? "" : "s"}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setOrdenArchivos((o) => (o === "az" ? "za" : "az"))
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#2c2c2e] text-[12px] font-semibold text-slate-600 dark:text-slate-300 ring-1 ring-slate-200/80 dark:ring-white/10"
                        >
                          <IconSort />
                          {ordenArchivos === "az" ? "A → Z" : "Z → A"}
                        </button>
                      </div>
                      {archivosOrdenados.length === 0 ? (
                        <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-5 text-[13px] font-medium text-slate-500">
                          Aún no hay PDFs en tu expediente.
                        </div>
                      ) : (
                        <ul className="rounded-2xl bg-white dark:bg-[#2c2c2e] overflow-hidden divide-y divide-slate-100 dark:divide-white/10">
                          {archivosOrdenados.map((a) => {
                            const href =
                              a.descargaHref || a.href || a.dataUrl || null;
                            const esPdf =
                              /\.pdf($|\?)/i.test(a.nombreArchivo || "") ||
                              /\.pdf($|\?)/i.test(a.titulo) ||
                              Boolean(href);
                            return (
                              <li
                                key={a.id}
                                className="flex items-center gap-3 px-3.5 py-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-[14px] font-semibold text-slate-900 dark:text-white truncate">
                                    {a.titulo}
                                  </p>
                                  <p className="text-[11px] font-medium text-slate-400 truncate mt-0.5">
                                    {a.nombreArchivo || a.subtitulo || a.carpeta}
                                  </p>
                                </div>
                                {esPdf && href ? (
                                  <a
                                    href={href}
                                    download={a.nombreArchivo || undefined}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="shrink-0 flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-50 dark:hover:bg-white/10"
                                    aria-label={`Descargar ${a.titulo}`}
                                  >
                                    <IconDownload />
                                  </a>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  ) : null}

                  {zoom === "declaraciones" ? (
                    <div className="space-y-3">
                      <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-4">
                        <p className="text-[13px] font-medium text-slate-500 leading-relaxed">
                          Revisa acuses, líneas de captura y el estatus de tus
                          declaraciones.
                        </p>
                        <Link
                          href="/portal/cumplimiento"
                          onClick={cerrarTodo}
                          className="mt-4 inline-flex w-full items-center justify-center py-3 rounded-xl text-white text-[15px] font-semibold"
                          style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                        >
                          Abrir Declaraciones
                        </Link>
                      </div>
                    </div>
                  ) : null}

                  {zoom === "honorarios" ? (
                    <div className="space-y-3">
                      <div className="rounded-2xl bg-white dark:bg-[#2c2c2e] p-4 space-y-3">
                        <p className="text-[13px] font-medium text-slate-500 leading-relaxed">
                          {saldoHonorarios > 0
                            ? "Tienes saldo pendiente de honorarios con el despacho."
                            : "Tus honorarios van al corriente."}
                        </p>
                        <Link
                          href="/portal/honorarios"
                          onClick={cerrarTodo}
                          className="inline-flex w-full items-center justify-center py-3 rounded-xl text-white text-[15px] font-semibold"
                          style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                        >
                          {saldoHonorarios > 0 ? "Pagar / ver honorarios" : "Ver honorarios"}
                        </Link>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {/* —— AJUSTES —— */}
          <div className="h-full w-1/3 overflow-y-auto bg-[#f5f5f9] dark:bg-[#0f0e1a]" data-rdc-scroll-allow>
            <div className="space-y-5 px-0 pb-6 pt-3">
              <div className="px-4">
                <div className="flex items-center gap-3 rounded-[16px] bg-white px-3.5 py-3.5 dark:bg-[#1a1930]">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white text-base font-bold overflow-hidden"
                    style={{ backgroundColor: AVATAR_FILL }}
                  >
                    {foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={foto} alt="" className="h-full w-full object-cover" />
                    ) : (
                      inicial
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                      {nombre}
                    </p>
                    {email ? (
                      <p className="text-[12px] font-medium text-slate-400 truncate">
                        {email}
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>

              <Seccion titulo="Cuenta">
                {CUENTA.map((item) => (
                  <FilaBoton key={item.id} item={item} onAbrir={irDetalle} />
                ))}
                <FilaAdministrarPagoAutomatico />
              </Seccion>
              <Seccion titulo="Preferencias">
                {PREFERENCIAS.map((item) => (
                  <FilaBoton
                    key={item.id}
                    item={item}
                    onAbrir={irDetalle}
                    extra={item.id === "apariencia" ? temaGuardado : undefined}
                  />
                ))}
              </Seccion>
              <Seccion titulo="Más">
                <div className="px-2 py-2">
                  <PortalEnlacesUtilidad />
                </div>
              </Seccion>
              <div className="px-4">
                <button
                  type="button"
                  disabled={saliendo}
                  onClick={() => {
                    setSaliendo(true);
                    void Promise.resolve(onLogout()).finally(() => {
                      setSaliendo(false);
                      cerrarTodo();
                    });
                  }}
                  className="flex w-full items-center justify-center rounded-[16px] bg-white py-3.5 text-[15px] font-semibold text-[#FF3B30] disabled:opacity-50 dark:bg-[#1a1930]"
                >
                  {saliendo ? "Saliendo…" : "Salir"}
                </button>
              </div>
            </div>
          </div>

          {/* —— DETALLE —— */}
          <div
            className={`h-full w-1/3 overflow-y-auto overscroll-none pb-6 ${detalle === "datos" ? "pt-0" : "pt-2"}`}
            style={{ overscrollBehavior: "none" }}
            data-rdc-scroll-allow
          >
            {detalle === "datos" ? (
              <VistaDatosConFoto
                avatarUrl={foto}
                inicial={inicial}
                enfocarEstado={enfocarEstado}
                mesUrl={mesUrl}
                onVolver={volver}
              />
            ) : null}
            {detalle === "seguridad" ? <VistaSeguridad email={email} /> : null}
            {detalle === "contador" ? (
              <div className="space-y-4">
                <PanelCard>
                  <PortalContadorAsignadoCard variant="full" />
                </PanelCard>
                <PanelCard>
                  <p className="text-[13px] font-semibold text-slate-500 mb-2">
                    Agendar asesoría
                  </p>
                  <a
                    href={CONTACTO_PUBLICO.calendly.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 px-5 py-3.5 rounded-xl text-white text-[14px] font-bold shadow-sm hover:opacity-95 active:scale-[0.98] transition"
                    style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                  >
                    Agendar en Calendly
                    <IconArrowOut />
                  </a>
                </PanelCard>
              </div>
            ) : null}
            {detalle === "apariencia" ? (
              <PanelCard>
                <ThemeToggle />
                <p className="text-[12px] font-medium text-slate-400">
                  Solo afecta este portal.
                </p>
              </PanelCard>
            ) : null}
            {detalle === "notificaciones" ? (
              <PanelCard>
                <PushToggle />
              </PanelCard>
            ) : null}
            {detalle === "guia" ? (
              <PanelCard>
                <p className="text-[13px] font-medium text-slate-500 leading-relaxed">
                  Tutorial breve para instalar el portal y activar avisos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    cerrarTodo();
                    window.setTimeout(() => {
                      window.dispatchEvent(
                        new CustomEvent(EVENTO_ABRIR_ONBOARDING)
                      );
                    }, 240);
                  }}
                  className="w-full py-3.5 rounded-xl text-white text-[15px] font-semibold"
                  style={{ backgroundColor: "var(--portal-btn, #1a164d)" }}
                >
                  Iniciar recorrido
                </button>
              </PanelCard>
            ) : null}
            {detalle === "archivos" ? (
              <PanelCard>
                <p className="text-[13px] font-medium text-slate-500 leading-relaxed">
                  Accesos rápidos a lo que más usas.
                </p>
                <Link
                  href="/portal/cumplimiento"
                  onClick={cerrarTodo}
                  className="flex items-center justify-between px-3 py-3 rounded-xl bg-slate-50 dark:bg-white/5 text-[15px] font-semibold text-slate-800 dark:text-white"
                >
                  Declaraciones y líneas
                  <IconChevron />
                </Link>
                <Link
                  href="/portal/honorarios"
                  onClick={cerrarTodo}
                  className="flex items-center justify-between px-3 py-3 rounded-xl bg-slate-50 dark:bg-white/5 text-[15px] font-semibold text-slate-800 dark:text-white"
                >
                  Honorarios y comprobantes
                  <IconChevron />
                </Link>
                <Link
                  href="/portal/hacienda/visor"
                  onClick={cerrarTodo}
                  className="flex items-center justify-between px-3 py-3 rounded-xl bg-slate-50 dark:bg-white/5 text-[15px] font-semibold text-slate-800 dark:text-white"
                >
                  CFDI Hacienda
                  <IconChevron />
                </Link>
              </PanelCard>
            ) : null}
          </div>
        </div>
      </div>
      {opinionVentana
        ? createPortal(
            <div
              className="fixed inset-0 z-[140] flex items-end justify-center bg-black/40 md:items-center md:p-6"
              onClick={() => setOpinionVentana(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="opinion-titulo"
                className="max-h-[88dvh] w-full overflow-y-auto rounded-t-[20px] bg-white p-5 md:max-w-md md:rounded-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h2
                  id="opinion-titulo"
                  className="text-[18px] font-bold text-[#1a164d]"
                >
                  Opinión de cumplimiento
                </h2>
                {opinionVentana === "enviada" ? (
                  <p className="mt-3 text-[14px] font-medium leading-relaxed text-[#6b6b80]">
                    Solicitud enviada. Tu contador te avisará cuando esté lista.
                  </p>
                ) : null}
                {opinionVentana === "form" ? (
                  <>
                    <p className="mt-3 text-[14px] font-medium leading-relaxed text-[#6b6b80]">
                      Haz pública tu opinión de cumplimiento para consultarla en
                      tiempo real en cualquier momento, y compartirla con
                      clientes o proveedores.
                    </p>
                    <label className="mt-4 flex items-start gap-2.5 text-[13px] font-medium leading-snug text-[#1a164d]">
                      <input
                        type="checkbox"
                        checked={opinionCheck}
                        onChange={(e) => setOpinionCheck(e.target.checked)}
                        className="mt-0.5"
                      />
                      Autorizo a RDC Contadores a solicitar ante el SAT que mi
                      opinión de cumplimiento sea pública.
                    </label>
                    <button
                      type="button"
                      disabled={!opinionCheck || opinionEnviando}
                      onClick={() => void enviarOpinionPublica()}
                      className="mt-4 flex h-12 w-full items-center justify-center rounded-[14px] bg-[#1a164d] text-[15px] font-semibold text-white disabled:opacity-40"
                    >
                      Solicitar opinión pública
                    </button>
                  </>
                ) : null}
                {opinionVentana === "visor" ? (
                  <div className="mt-3">
                    {pdfOpinion ? (
                      <>
                        <iframe
                          title="Opinión de cumplimiento"
                          src="/api/portal/sat/documento?tipo=opinion"
                          className="h-[60vh] w-full rounded-2xl border border-[#eef0f4] bg-white"
                        />
                        <a
                          href="/api/portal/sat/documento?tipo=opinion"
                          download={pdfOpinion.nombreArchivo}
                          className="mt-3 flex h-12 w-full items-center justify-center rounded-[14px] bg-[#1a164d] text-[15px] font-semibold text-white"
                        >
                          Descargar
                        </a>
                      </>
                    ) : (
                      <p className="text-[14px] font-medium leading-relaxed text-[#6b6b80]">
                        Tu contador ya marcó el resultado. El PDF aparece aquí
                        en cuanto lo cargue.
                      </p>
                    )}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={() => setOpinionVentana(null)}
                  className="mt-3 block w-full text-center text-[14px] font-semibold text-[#1a164d]"
                >
                  Cancelar
                </button>
              </div>
            </div>,
            document.body
          )
        : null}
    </PortalBottomSheet>
  );
}
