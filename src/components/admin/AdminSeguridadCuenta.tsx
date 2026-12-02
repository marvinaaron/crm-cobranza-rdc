"use client";

import { useCallback, useEffect, useState } from "react";
import PasswordInput from "@/components/PasswordInput";

type Mensaje = { tipo: "ok" | "err"; texto: string };

/**
 * Correo + contraseña del admin.
 * Vive en Ajustes → Seguridad (sacado de Mi perfil).
 */
export default function AdminSeguridadCuenta() {
  const [emailActual, setEmailActual] = useState("");
  const [loading, setLoading] = useState(true);

  const [nuevoEmail, setNuevoEmail] = useState("");
  const [guardandoEmail, setGuardandoEmail] = useState(false);
  const [msgEmail, setMsgEmail] = useState<Mensaje | null>(null);

  const [actual, setActual] = useState("");
  const [nueva, setNueva] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [guardandoPwd, setGuardandoPwd] = useState(false);
  const [msgPwd, setMsgPwd] = useState<Mensaje | null>(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/admin/perfil", { cache: "no-store" });
      if (r.ok) {
        const data = (await r.json()) as { email?: string };
        setEmailActual(data.email ?? "");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function guardarEmail() {
    if (!nuevoEmail.trim()) return;
    setGuardandoEmail(true);
    setMsgEmail(null);
    try {
      const r = await fetch("/api/admin/perfil/correo", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEmail: nuevoEmail.trim() }),
      });
      const data = (await r.json()) as { error?: string; mensaje?: string };
      if (!r.ok) {
        setMsgEmail({
          tipo: "err",
          texto: data.error ?? "No se pudo cambiar el correo.",
        });
        return;
      }
      setMsgEmail({
        tipo: "ok",
        texto: data.mensaje ?? "Correo de confirmación enviado.",
      });
      setNuevoEmail("");
    } finally {
      setGuardandoEmail(false);
    }
  }

  async function guardarPassword() {
    setMsgPwd(null);
    if (nueva !== confirmar) {
      setMsgPwd({ tipo: "err", texto: "Las contraseñas no coinciden." });
      return;
    }
    setGuardandoPwd(true);
    try {
      const r = await fetch("/api/admin/perfil/contrasena", {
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

  if (loading) {
    return (
      <p className="text-sm font-bold text-slate-400">Cargando seguridad…</p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-7">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Seguridad · correo
          </p>
          <h2 className="text-lg font-black text-slate-800 mb-2">
            Cambiar correo
          </h2>
          <p className="text-[11px] text-slate-500 font-medium mb-4 leading-relaxed">
            Actual:{" "}
            <span className="font-bold text-slate-700">
              {emailActual || "—"}
            </span>
            <br />
            Recibirás un correo de confirmación en el nuevo. El cambio aplica al
            hacer click ahí.
          </p>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
            Nuevo correo
          </label>
          <input
            type="email"
            value={nuevoEmail}
            onChange={(e) => setNuevoEmail(e.target.value)}
            placeholder="nuevo@correo.com"
            className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3 font-medium text-sm text-slate-700 outline-none focus:ring-2 focus:ring-indigo-100"
          />
          {msgEmail ? (
            <p
              className={`text-xs font-bold mt-3 ${
                msgEmail.tipo === "ok" ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {msgEmail.texto}
            </p>
          ) : null}
          <div className="flex justify-end mt-4">
            <button
              type="button"
              onClick={() => void guardarEmail()}
              disabled={guardandoEmail || !nuevoEmail.trim()}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 disabled:opacity-50"
            >
              {guardandoEmail ? "Enviando…" : "Enviar confirmación"}
            </button>
          </div>
        </section>

        <section className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-7">
          <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
            Seguridad · contraseña
          </p>
          <h2 className="text-lg font-black text-slate-800 mb-4">
            Cambiar contraseña
          </h2>
          <div className="space-y-3">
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
                placeholder="Mínimo 8 caracteres"
              />
            </div>
            <div>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-2 block">
                Confirmar nueva
              </label>
              <PasswordInput
                value={confirmar}
                onChange={setConfirmar}
                placeholder="Repite la nueva contraseña"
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
              disabled={guardandoPwd || !actual || !nueva || !confirmar}
              className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest hover:bg-slate-800 disabled:opacity-50"
            >
              {guardandoPwd ? "Cambiando…" : "Actualizar contraseña"}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
