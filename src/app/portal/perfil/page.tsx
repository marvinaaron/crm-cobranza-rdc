"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/PasswordInput";
import { useConfirm } from "@/components/ConfirmProvider";
import CropAvatarModal from "@/components/admin/CropAvatarModal";
import PortalPageHeader from "@/components/portal/PortalPageHeader";
import PortalSection from "@/components/portal/PortalSection";
import PushToggle from "@/components/portal/PushToggle";
import { EVENTO_ABRIR_ONBOARDING } from "@/components/portal/PortalOnboarding";
import ThemeToggle from "@/components/portal/ThemeToggle";
import PortalEstadoAtencion from "@/components/portal/PortalEstadoAtencion";
import PortalContadorAsignadoCard from "@/components/portal/PortalContadorAsignadoCard";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import { portalPage } from "@/components/portal/portal-ui";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { ESTADOS_MX, esClaveEstadoMx } from "@/lib/estados-mx";

type PerfilDatos = {
  nombre?: string;
  estado?: string;
  telefono?: string;
  notas?: string;
  avatarPath?: string;
  avatarUrl?: string;
};

type RespPerfil = {
  id: string;
  email: string;
  razonSocial: string;
  rfc: string;
  perfil: PerfilDatos;
};

type Mensaje = { tipo: "ok" | "err"; texto: string };

export default function PortalPerfilPage() {
  const router = useRouter();
  const confirm = useConfirm();
  const { refrescar: refrescarSidebar } = usePortalPerfil();
  const { logout } = usePortalAuth();

  const onLogout = async () => {
    await logout();
    router.replace("/portal/login");
    router.refresh();
  };
  const [datos, setDatos] = useState<RespPerfil | null>(null);
  const [loading, setLoading] = useState(true);
  const inputFotoRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<PerfilDatos>({});
  const [guardandoDatos, setGuardandoDatos] = useState(false);
  const [msgDatos, setMsgDatos] = useState<Mensaje | null>(null);

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [guardandoPwd, setGuardandoPwd] = useState(false);
  const [msgPwd, setMsgPwd] = useState<Mensaje | null>(null);

  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [msgFoto, setMsgFoto] = useState<Mensaje | null>(null);
  const [archivoCrop, setArchivoCrop] = useState<File | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/portal/perfil", { cache: "no-store" });
      if (r.ok) {
        const data = (await r.json()) as RespPerfil;
        setDatos(data);
        setForm(data.perfil);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  // Anclas desde el menú Ajustes (#datos, #seguridad, …).
  useEffect(() => {
    if (loading || !datos) return;

    const irAHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (!hash) return;
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 80);
    };

    irAHash();
    window.addEventListener("hashchange", irAHash);
    return () => window.removeEventListener("hashchange", irAHash);
  }, [loading, datos]);

  const inicial =
    (form.nombre ?? datos?.razonSocial ?? datos?.email ?? "?")
      .trim()
      .charAt(0)
      .toUpperCase() || "?";

  async function guardarDatos() {
    if (!esClaveEstadoMx(form.estado ?? "")) {
      setMsgDatos({ tipo: "err", texto: "Elige tu estado" });
      return;
    }
    setGuardandoDatos(true);
    setMsgDatos(null);
    try {
      const r = await fetch("/api/portal/perfil", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setMsgDatos({
          tipo: "err",
          texto: data.error ?? "No se pudieron guardar los datos.",
        });
        return;
      }
      setMsgDatos({ tipo: "ok", texto: "Datos guardados." });
      await refrescarSidebar();
      router.refresh();
    } finally {
      setGuardandoDatos(false);
    }
  }

  async function guardarPassword() {
    setMsgPwd(null);
    if (nueva !== confirmar) {
      setMsgPwd({ tipo: "err", texto: "Las contraseñas no coinciden." });
      return;
    }
    if (nueva.length < 6) {
      setMsgPwd({
        tipo: "err",
        texto: "La nueva contraseña debe tener al menos 6 caracteres.",
      });
      return;
    }
    setGuardandoPwd(true);
    try {
      const r = await fetch("/api/portal/perfil/contrasena", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actual, nueva }),
      });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setMsgPwd({
          tipo: "err",
          texto: data.error ?? "No se pudo cambiar la contraseña.",
        });
        return;
      }
      setMsgPwd({ tipo: "ok", texto: "Contraseña actualizada." });
      setActual("");
      setNueva("");
      setConfirmar("");
    } finally {
      setGuardandoPwd(false);
    }
  }

  function elegirArchivoFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    e.target.value = "";
    setMsgFoto(null);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setMsgFoto({
        tipo: "err",
        texto: "La imagen original no debe pesar más de 10 MB.",
      });
      return;
    }
    setArchivoCrop(file);
  }

  async function subirRecorte(blob: Blob) {
    setSubiendoFoto(true);
    setMsgFoto(null);
    try {
      const fd = new FormData();
      fd.append("file", new File([blob], "avatar.jpg", { type: "image/jpeg" }));
      const r = await fetch("/api/portal/perfil/foto", {
        method: "POST",
        body: fd,
      });
      const data = (await r.json()) as { error?: string; avatarUrl?: string };
      if (!r.ok) {
        setMsgFoto({ tipo: "err", texto: data.error ?? "No se pudo subir." });
        return;
      }
      setMsgFoto({ tipo: "ok", texto: "Foto actualizada." });
      setArchivoCrop(null);
      await cargar();
      await refrescarSidebar();
      router.refresh();
    } finally {
      setSubiendoFoto(false);
    }
  }

  async function quitarFoto() {
    const ok = await confirm({
      titulo: "Quitar foto de perfil",
      mensaje: "Se eliminará tu foto actual. Puedes subir otra cuando quieras.",
      textoConfirmar: "Quitar",
      tono: "danger",
    });
    if (!ok) return;
    setSubiendoFoto(true);
    setMsgFoto(null);
    try {
      const r = await fetch("/api/portal/perfil/foto", { method: "DELETE" });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setMsgFoto({ tipo: "err", texto: data.error ?? "Error al quitar." });
        return;
      }
      setMsgFoto({ tipo: "ok", texto: "Foto eliminada." });
      await cargar();
      await refrescarSidebar();
      router.refresh();
    } finally {
      setSubiendoFoto(false);
    }
  }

  if (loading) {
    return (
      <div className={portalPage}>
        <PortalPageHeader eyebrow="Ajustes" title="Cargando…" />
      </div>
    );
  }

  if (!datos) return null;

  return (
    <div className={portalPage}>
      <PortalPageHeader
        eyebrow="Ajustes"
        title={form.nombre || datos.razonSocial || "Tu cuenta"}
        subtitle={
          <span>
            {datos.email}
            {datos.rfc ? (
              <span className="ml-3 inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black uppercase tracking-widest">
                {datos.rfc}
              </span>
            ) : null}
          </span>
        }
      />

      {/* Foto + datos personales */}
      <div id="datos" className="scroll-mt-24 grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="md:col-span-1 bg-white dark:bg-slate-900 rounded-2xl p-6 sm:p-7 flex flex-col items-center">
          <p className="text-[13px] font-semibold text-slate-500 mb-4 self-start">
            Foto de perfil
          </p>
          <div className="relative">
            {form.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={form.avatarUrl}
                alt="Avatar"
                className="w-32 h-32 rounded-full object-cover ring-4 ring-slate-100"
              />
            ) : (
              <div className="w-32 h-32 rounded-full bg-gradient-to-br from-[var(--portal-navy)] to-[var(--portal-navy-hover)] ring-4 ring-slate-100 flex items-center justify-center text-white text-4xl font-black">
                {inicial}
              </div>
            )}
          </div>
          <div className="mt-5 w-full space-y-2">
            <button
              type="button"
              onClick={() => inputFotoRef.current?.click()}
              disabled={subiendoFoto}
              className="w-full py-2.5 rounded-xl bg-[var(--portal-navy)] text-white text-[15px] font-semibold hover:bg-[var(--portal-navy-hover)] disabled:opacity-50"
            >
              {subiendoFoto
                ? "Procesando…"
                : form.avatarUrl
                  ? "Cambiar foto"
                  : "Subir foto"}
            </button>
            {form.avatarUrl ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void abrirEditorDeFotoActual(
                      form.avatarUrl!,
                      setArchivoCrop,
                      setMsgFoto
                    );
                  }}
                  disabled={subiendoFoto}
                  className="w-full py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 disabled:opacity-50"
                >
                  Editar / recortar
                </button>
                <button
                  type="button"
                  onClick={() => void quitarFoto()}
                  disabled={subiendoFoto}
                  className="w-full py-2.5 rounded-xl border border-rose-200 bg-white text-rose-700 text-[10px] font-black uppercase tracking-widest hover:bg-rose-50 disabled:opacity-50"
                >
                  Quitar foto
                </button>
              </>
            ) : null}
            <input
              ref={inputFotoRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={elegirArchivoFoto}
              className="hidden"
            />
            {msgFoto ? (
              <p
                className={`text-xs font-bold mt-2 ${
                  msgFoto.tipo === "ok" ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                {msgFoto.texto}
              </p>
            ) : null}
          </div>
          <p className="text-[10px] font-bold text-slate-400 text-center mt-4 leading-relaxed">
            PNG, JPG o WebP · máx. 10 MB
          </p>
        </section>

        <CropAvatarModal
          open={Boolean(archivoCrop)}
          file={archivoCrop}
          onConfirmar={subirRecorte}
          onCancelar={() => setArchivoCrop(null)}
        />

        <PortalSection
          title="Tus datos"
          className="md:col-span-2"
          headerExtra={
            <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal">
              Visibles solo para ti y el despacho
            </span>
          }
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Campo
              label="Tu nombre"
              value={form.nombre ?? ""}
              onChange={(v) => setForm({ ...form, nombre: v })}
              placeholder="Ej. Juan Pérez"
            />
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Estado donde vives <span className="text-[#c0392b]">*</span>
              </label>
              <select
                value={form.estado ?? ""}
                onChange={(e) => setForm({ ...form, estado: e.target.value })}
                className={`w-full rounded-2xl bg-slate-50 px-5 py-3 text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-100 ${
                  form.estado ? "text-slate-700" : "border border-[#F28C28] text-slate-400"
                }`}
              >
                <option value="">Selecciona tu estado</option>
                {ESTADOS_MX.map((e) => (
                  <option key={e.clave} value={e.clave}>
                    {e.nombre}
                  </option>
                ))}
              </select>
              {!form.estado ? (
                <p className="mt-1.5 ml-1 text-[11px] font-semibold text-[#F28C28]">
                  Falta este dato
                </p>
              ) : null}
            </div>
            <Campo
              label="Teléfono"
              value={form.telefono ?? ""}
              onChange={(v) => setForm({ ...form, telefono: v })}
              placeholder="Ej. +52 55 1234 5678"
              type="tel"
            />
            <div className="sm:col-span-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Notas
              </label>
              <textarea
                value={form.notas ?? ""}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
                rows={3}
                placeholder="Cualquier nota que quieras dejar para tu contador"
                className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3 font-medium text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-100 resize-none"
              />
            </div>
          </div>
          {msgDatos ? (
            <p
              className={`text-xs font-bold mt-4 ${
                msgDatos.texto === "Elige tu estado"
                  ? "text-[#c0392b]"
                  : msgDatos.tipo === "ok"
                    ? "text-emerald-700"
                    : "text-rose-700"
              }`}
            >
              {msgDatos.texto}
            </p>
          ) : null}
          <div className="flex justify-end mt-5">
            <button
              type="button"
              onClick={() => void guardarDatos()}
              disabled={guardandoDatos}
              className="px-6 py-2.5 rounded-xl bg-[var(--portal-navy)] text-white text-[15px] font-semibold hover:bg-[var(--portal-navy-hover)] disabled:opacity-50"
            >
              {guardandoDatos ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </PortalSection>
      </div>

      <div id="apariencia" className="scroll-mt-24">
        <PortalSection
          title="Apariencia"
          headerExtra={
            <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal">
              Tema del portal
            </span>
          }
        >
          <ThemeToggle />
          <p className="text-[11px] font-bold text-slate-400 mt-3 leading-relaxed">
            &quot;Automático&quot; sigue el modo claro u oscuro de tu teléfono. Tu
            elección solo afecta este portal.
          </p>
        </PortalSection>
      </div>

      <div id="notificaciones" className="scroll-mt-24">
        <PortalSection title="Notificaciones push">
          <PushToggle />
        </PortalSection>
      </div>

      <div id="contador" className="scroll-mt-24 space-y-4">
        <PortalSection
          title="Tu contador"
          headerExtra={
            <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal">
              Contacto directo y asesoría
            </span>
          }
        >
          <PortalContadorAsignadoCard variant="full" />
        </PortalSection>

        <PortalSection
          title="Agendar asesoría"
          headerExtra={
            <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal">
              Incluida en tu servicio
            </span>
          }
        >
          <p className="text-xs font-bold text-slate-500 mb-4 leading-relaxed">
            Si prefieres una videollamada, elige el horario que te convenga. Tu
            contador te atenderá en la cita.
          </p>
          <a
            href={CONTACTO_PUBLICO.calendly.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-[10px] font-black uppercase tracking-widest transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            Agendar en Calendly
          </a>
        </PortalSection>
      </div>

      <div id="guia" className="scroll-mt-24">
        <PortalSection
          title="Guía del portal"
          headerExtra={
            <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal">
              Cómo instalarlo y activar avisos
            </span>
          }
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <p className="text-xs font-bold text-slate-500 leading-relaxed">
              ¿Primera vez por aquí o quieres recordar cómo funciona? Vuelve a ver
              el recorrido de bienvenida con los pasos para instalar el portal como
              app y activar tus notificaciones.
            </p>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent(EVENTO_ABRIR_ONBOARDING))
              }
              className="shrink-0 px-5 py-2.5 rounded-xl bg-[var(--portal-navy)] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[var(--portal-navy-hover)] transition-colors"
            >
              Ver guía de bienvenida
            </button>
          </div>
        </PortalSection>
      </div>

      <div id="seguridad" className="scroll-mt-24">
        <PortalSection title="Seguridad · cambiar contraseña">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Contraseña actual
              </label>
              <PasswordInput
                value={actual}
                onChange={setActual}
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Nueva contraseña
              </label>
              <PasswordInput
                value={nueva}
                onChange={setNueva}
                placeholder="Mínimo 6 caracteres"
                invalid={nueva.length > 0 && nueva.length < 6}
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Confirmar nueva
              </label>
              <PasswordInput
                value={confirmar}
                onChange={setConfirmar}
                placeholder="Repite la nueva"
                invalid={confirmar.length > 0 && confirmar !== nueva}
              />
            </div>
          </div>
          {msgPwd ? (
            <p
              className={`text-xs font-bold mt-3 ${
                msgPwd.tipo === "ok" ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {msgPwd.texto}
            </p>
          ) : null}
          <div className="flex justify-end mt-4">
            <button
              type="button"
              onClick={() => void guardarPassword()}
              disabled={
                guardandoPwd ||
                !actual ||
                !nueva ||
                !confirmar ||
                nueva.length < 6 ||
                nueva !== confirmar
              }
              className="px-5 py-2.5 rounded-xl bg-[var(--portal-navy)] text-white text-[10px] font-black uppercase tracking-widest hover:bg-[var(--portal-navy-hover)] disabled:opacity-50"
            >
              {guardandoPwd ? "Cambiando…" : "Actualizar contraseña"}
            </button>
          </div>
        </PortalSection>
      </div>

      <div className="space-y-4">
        <PortalEstadoAtencion />
        <button
          type="button"
          onClick={() => void onLogout()}
          className="w-full py-3 rounded-2xl border border-rose-200 bg-white text-rose-700 text-[10px] font-black uppercase tracking-widest hover:bg-rose-50 transition-colors"
        >
          Salir
        </button>
      </div>
    </div>
  );
}

async function abrirEditorDeFotoActual(
  url: string,
  setArchivo: (f: File) => void,
  setMsg: (m: Mensaje) => void
) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const file = new File([blob], "avatar-actual.jpg", {
      type: blob.type || "image/jpeg",
    });
    setArchivo(file);
  } catch {
    setMsg({
      tipo: "err",
      texto: "No se pudo cargar la foto actual para editarla.",
    });
  }
}

function Campo({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3 font-medium text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-100"
      />
    </div>
  );
}
