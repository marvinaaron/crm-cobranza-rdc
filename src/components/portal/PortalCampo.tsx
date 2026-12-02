import type {
  ChangeEvent,
  InputHTMLAttributes,
  ReactNode,
  Ref,
  TextareaHTMLAttributes,
} from "react";
import { MessageSquare, Paperclip, Type, User } from "lucide-react";
import { formatCurrencyInput } from "@/lib/monto-input";

/** Iconos estándar para campos del portal — usar en todos los formularios nuevos. */
export type PortalIconoCampo =
  | "dinero"
  | "persona"
  | "texto"
  | "nota"
  | "archivo"
  | "numero";

export function iconoPortalCampo(tipo: PortalIconoCampo): ReactNode {
  switch (tipo) {
    case "dinero":
      return (
        <span className="text-sm font-black leading-none" aria-hidden>
          $
        </span>
      );
    case "persona":
      return <User size={16} strokeWidth={2.5} aria-hidden />;
    case "texto":
      return <Type size={16} strokeWidth={2.5} aria-hidden />;
    case "nota":
      return <MessageSquare size={16} strokeWidth={2.5} aria-hidden />;
    case "archivo":
      return <Paperclip size={16} strokeWidth={2.5} aria-hidden />;
    case "numero":
      return (
        <span className="text-xs font-black leading-none" aria-hidden>
          #
        </span>
      );
  }
}

/** Formatea dígitos con comas de miles; opcionalmente conserva decimales. */
export function formatNumeroConComas(
  value: string,
  decimales = false
): string {
  return formatCurrencyInput(value, decimales ? 2 : 0);
}

type TonoCampo = "default" | "violet" | "navy";

const TONO: Record<
  TonoCampo,
  { wrap: string; icon: string; input: string; label: string }
> = {
  default: {
    wrap: "border-slate-200 focus-within:border-[var(--portal-navy)] focus-within:ring-[var(--portal-navy)]/15",
    icon: "text-slate-500",
    input: "text-slate-900 placeholder:text-slate-400",
    label: "text-slate-400",
  },
  violet: {
    wrap: "border-slate-200 focus-within:border-[var(--portal-navy)] focus-within:ring-[var(--portal-navy)]/15",
    icon: "text-[var(--portal-navy)]",
    input: "text-slate-900 placeholder:text-slate-400",
    label: "text-slate-500",
  },
  navy: {
    wrap: "border-[var(--portal-navy-border)] focus-within:border-[var(--portal-navy)] focus-within:ring-[var(--portal-navy)]/15",
    icon: "text-[var(--portal-navy)]",
    input: "text-slate-900 placeholder:text-slate-400",
    label: "text-[var(--portal-navy)]",
  },
};

type BaseProps = {
  label?: string;
  icono: PortalIconoCampo | ReactNode;
  tono?: TonoCampo;
  hint?: string;
  size?: "sm" | "md";
  className?: string;
  id?: string;
  /** Auto en icono dinero (# decimal) o numero (# entero). */
  numerico?: "entero" | "decimal" | false;
};

type PortalCampoInputProps = BaseProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "size">;

type PortalCampoTextareaProps = BaseProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className" | "size">;

function resolverIcono(icono: PortalIconoCampo | ReactNode): ReactNode {
  if (typeof icono === "string") {
    return iconoPortalCampo(icono as PortalIconoCampo);
  }
  return icono;
}

function resolverNumerico(
  icono: PortalIconoCampo | ReactNode,
  numerico?: "entero" | "decimal" | false
): "entero" | "decimal" | undefined {
  if (numerico === false) return undefined;
  if (numerico === "entero" || numerico === "decimal") return numerico;
  if (icono === "dinero") return "decimal";
  if (icono === "numero") return "entero";
  return undefined;
}

function CampoShell({
  label,
  icono,
  tono = "default",
  hint,
  size = "md",
  className = "",
  id,
  name,
  multiline = false,
  requerido = false,
  alerta = false,
  children,
}: {
  label?: string;
  icono: PortalIconoCampo | ReactNode;
  tono?: TonoCampo;
  hint?: string;
  size?: "sm" | "md";
  className?: string;
  id?: string;
  name?: string;
  multiline?: boolean;
  requerido?: boolean;
  alerta?: boolean;
  children: ReactNode;
}) {
  const t = TONO[tono];
  const inputId = id ?? name;
  const borde = alerta
    ? "border-[#F28C28] focus-within:border-[#F28C28] focus-within:ring-[#F28C28]/25"
    : t.wrap;
  const iconPos = multiline
    ? "absolute left-3 top-3"
    : "absolute left-3 top-1/2 -translate-y-1/2";

  return (
    <div className={className}>
      {label ? (
        <label
          htmlFor={inputId}
          className={`block text-[13px] font-semibold mb-1.5 ${t.label}`}
        >
          {label}
          {requerido ? (
            <span className="text-[#c0392b]" aria-hidden>
              {" "}
              *
            </span>
          ) : null}
        </label>
      ) : null}
      <div
        className={`relative rounded-xl border bg-white focus-within:ring-2 ${borde}`}
      >
        <span
          className={`pointer-events-none ${iconPos} ${t.icon}`}
          aria-hidden
        >
          {resolverIcono(icono)}
        </span>
        {children}
      </div>
      {hint ? (
        <p className="mt-1.5 text-[10px] font-medium text-slate-400 leading-relaxed">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Selector nativo con el mismo cascarón que el resto de los campos. */
export function PortalCampoSelect({
  label,
  icono,
  tono = "default",
  hint,
  size = "md",
  className = "",
  id,
  name,
  value,
  onChange,
  requerido = false,
  alerta = false,
  selectRef,
  children,
}: BaseProps & {
  name?: string;
  value: string;
  onChange: (value: string) => void;
  requerido?: boolean;
  alerta?: boolean;
  selectRef?: Ref<HTMLSelectElement>;
  children: ReactNode;
}) {
  const inputPy = size === "sm" ? "py-2" : "py-3";
  const inputText = size === "sm" ? "text-xs font-medium" : "text-sm font-semibold";
  const t = TONO[tono];
  const vacio = value === "";

  return (
    <CampoShell
      label={label}
      icono={icono}
      tono={tono}
      hint={hint}
      size={size}
      className={className}
      id={id}
      name={name}
      requerido={requerido}
      alerta={alerta}
    >
      <select
        ref={selectRef}
        id={id ?? name}
        name={name}
        required={requerido}
        aria-invalid={alerta || undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full appearance-none border-0 bg-transparent pl-10 pr-9 ${inputPy} ${inputText} outline-none ${
          vacio ? "text-slate-400" : t.input
        }`}
      >
        {children}
      </select>
      <span
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
        aria-hidden
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </span>
    </CampoShell>
  );
}

/** Campo de texto con icono a la izquierda (patrón estándar del portal). */
export function PortalCampo({
  label,
  icono,
  tono = "default",
  hint,
  size = "md",
  className = "",
  id,
  name,
  numerico,
  onChange,
  ...props
}: PortalCampoInputProps) {
  const inputPy = size === "sm" ? "py-2" : "py-3";
  const inputText = size === "sm" ? "text-xs font-medium" : "text-sm font-semibold";
  const t = TONO[tono];
  const modoNumerico = resolverNumerico(icono, numerico);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (!onChange) return;
    if (!modoNumerico) {
      onChange(e);
      return;
    }
    e.target.value = formatNumeroConComas(
      e.target.value,
      modoNumerico === "decimal"
    );
    onChange(e);
  };

  return (
    <CampoShell
      label={label}
      icono={icono}
      tono={tono}
      hint={hint}
      size={size}
      className={className}
      id={id}
      name={name}
    >
      <input
        id={id ?? name}
        name={name}
        inputMode={modoNumerico ? "decimal" : props.inputMode}
        className={`w-full min-w-0 border-0 bg-transparent pl-10 pr-3 ${inputPy} ${inputText} outline-none ${t.input}`}
        onChange={handleChange}
        {...props}
      />
    </CampoShell>
  );
}

/** Área de texto con icono a la izquierda (patrón estándar del portal). */
export function PortalCampoArea({
  label,
  icono,
  tono = "default",
  hint,
  size = "md",
  className = "",
  id,
  name,
  rows = 3,
  ...props
}: PortalCampoTextareaProps) {
  const inputPy = size === "sm" ? "py-2" : "py-3";
  const inputText = size === "sm" ? "text-xs font-medium" : "text-sm font-semibold";
  const t = TONO[tono];

  return (
    <CampoShell
      label={label}
      icono={icono}
      tono={tono}
      hint={hint}
      size={size}
      className={className}
      id={id}
      name={name}
      multiline
    >
      <textarea
        id={id ?? name}
        name={name}
        rows={rows}
        className={`w-full min-w-0 border-0 bg-transparent pl-10 pr-3 ${inputPy} ${inputText} resize-none outline-none ${t.input}`}
        {...props}
      />
    </CampoShell>
  );
}
