"use client";

import { useCallback, useEffect, useState } from "react";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

type Mes = { clave: string; url: string };

export default function AdminPortadasMes() {
  const hoy = new Date();
  const [anio, setAnio] = useState(hoy.getFullYear());
  const [mes, setMes] = useState(hoy.getMonth() + 1);
  const [lista, setLista] = useState<Mes[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/admin/portadas-mes", { cache: "no-store" });
    const data = (await r.json()) as { meses?: Mes[]; error?: string };
    if (!r.ok) {
      setError(data.error ?? "No se pudo cargar.");
      return;
    }
    setLista(data.meses ?? []);
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function subir(file: File) {
    setSubiendo(true);
    setMsg(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("anio", String(anio));
      fd.append("mes", String(mes));
      const r = await fetch("/api/admin/portadas-mes", { method: "POST", body: fd });
      const data = (await r.json()) as { error?: string };
      if (!r.ok) {
        setError(data.error ?? "No se pudo subir.");
        return;
      }
      setMsg(`Lista la foto de ${MESES[mes - 1]} ${anio}.`);
      await cargar();
    } finally {
      setSubiendo(false);
    }
  }

  const anios = [hoy.getFullYear() - 1, hoy.getFullYear(), hoy.getFullYear() + 1];

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#1a1930]">
      <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">Foto del mes</h2>
      <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-300">
        Quien eligió “Del mes” ve la foto del mes en curso. Si ese mes no tiene foto, ve la imagen Default.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
          Mes
          <select
            value={mes}
            onChange={(e) => setMes(Number(e.target.value))}
            className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-[14px] dark:border-white/10 dark:bg-[#0f0e1a] dark:text-white"
          >
            {MESES.map((nombre, i) => (
              <option key={nombre} value={i + 1}>
                {nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-slate-600 dark:text-slate-300">
          Año
          <select
            value={anio}
            onChange={(e) => setAnio(Number(e.target.value))}
            className="mt-1 block rounded-xl border border-slate-200 bg-white px-3 py-2 text-[14px] dark:border-white/10 dark:bg-[#0f0e1a] dark:text-white"
          >
            {anios.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-flex cursor-pointer items-center rounded-xl bg-[#1a164d] px-4 py-2.5 text-[13px] font-semibold text-white">
          {subiendo ? "Subiendo…" : "Subir imagen"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={subiendo}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void subir(file);
            }}
          />
        </label>
      </div>

      {msg ? <p className="mt-3 text-[13px] font-semibold text-[#2f9e6b]">{msg}</p> : null}
      {error ? <p className="mt-3 text-[13px] font-semibold text-[#c0392b]">{error}</p> : null}

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {lista.length === 0 ? (
          <p className="text-[13px] text-slate-400">Todavía no hay meses cargados.</p>
        ) : (
          lista.map((m) => {
            const [y, mm] = m.clave.split("-");
            const nombre = MESES[Number(mm) - 1] ?? m.clave;
            return (
              <figure key={m.clave} className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt="" className="h-20 w-full object-cover" />
                <figcaption className="px-2 py-1.5 text-[12px] font-semibold text-slate-700 dark:text-slate-200">
                  {nombre} {y}
                </figcaption>
              </figure>
            );
          })
        )}
      </div>
    </section>
  );
}
