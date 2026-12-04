"use client";

import { useEffect, useRef, useState, Suspense, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Banknote,
  Briefcase,
  Building2,
  Calculator,
  Coins,
  CreditCard,
  FileText,
  Globe,
  Landmark,
  Laptop,
  LineChart,
  PieChart,
  Receipt,
  Moon,
  Smartphone,
  Sun,
  Sunset,
  User,
  Wallet,
} from "lucide-react";
import { usePortalAuth } from "@/context/PortalAuthContext";
import PasswordInput from "@/components/PasswordInput";
import Logo from "@/components/publico/Logo";
import Fiscalino, { type FiscalinoMood } from "@/components/Fiscalino";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import { isValidEmail } from "@/lib/email";

const CORREO_GUARDADO = "rdc-portal-correo";
const SITE_TURNSTILE = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const ICONOS = [
  Briefcase, Calculator, User, Globe, Laptop, Smartphone, Landmark, Banknote,
  Wallet, Receipt, LineChart, PieChart, Coins, FileText, CreditCard, Building2,
];

const PUNTOS: { t: string; l: string; r: number; s: number; i: number }[] = [
  { t: "6%", l: "8%", r: -8, s: 28, i: 0 },
  { t: "7%", l: "28%", r: 10, s: 26, i: 1 },
  { t: "5%", l: "48%", r: -14, s: 30, i: 2 },
  { t: "8%", l: "70%", r: 6, s: 27, i: 3 },
  { t: "6%", l: "88%", r: -6, s: 32, i: 4 },
  { t: "20%", l: "4%", r: 12, s: 26, i: 5 },
  { t: "18%", l: "22%", r: -10, s: 31, i: 6 },
  { t: "22%", l: "42%", r: 8, s: 28, i: 7 },
  { t: "19%", l: "62%", r: -12, s: 26, i: 8 },
  { t: "21%", l: "82%", r: 14, s: 30, i: 9 },
  { t: "34%", l: "12%", r: -6, s: 32, i: 10 },
  { t: "36%", l: "34%", r: 9, s: 27, i: 11 },
  { t: "33%", l: "56%", r: -11, s: 29, i: 12 },
  { t: "35%", l: "76%", r: 7, s: 26, i: 13 },
  { t: "48%", l: "6%", r: 11, s: 28, i: 14 },
  { t: "50%", l: "26%", r: -8, s: 31, i: 15 },
  { t: "47%", l: "48%", r: 13, s: 26, i: 0 },
  { t: "51%", l: "68%", r: -9, s: 30, i: 1 },
  { t: "49%", l: "88%", r: 5, s: 27, i: 2 },
  { t: "64%", l: "14%", r: -13, s: 29, i: 3 },
  { t: "66%", l: "36%", r: 8, s: 26, i: 4 },
  { t: "63%", l: "58%", r: -7, s: 32, i: 5 },
  { t: "67%", l: "80%", r: 12, s: 28, i: 6 },
  { t: "78%", l: "8%", r: 6, s: 27, i: 7 },
  { t: "80%", l: "30%", r: -10, s: 30, i: 8 },
  { t: "77%", l: "52%", r: 9, s: 26, i: 9 },
  { t: "81%", l: "74%", r: -8, s: 31, i: 10 },
];

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  execute: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

function saludoDeHora(hora: number) {
  if (hora < 12) return "Buenos días";
  if (hora < 19) return "Buenas tardes";
  return "Buenas noches";
}

function recordatorio(hoy: Date) {
  const dia = hoy.getDate();
  let mesDeclara = hoy.getMonth() - 1;
  let mesVence = hoy.getMonth();
  if (dia > 17) {
    mesDeclara = hoy.getMonth();
    mesVence = hoy.getMonth() + 1;
  }
  if (mesDeclara < 0) mesDeclara = 11;
  if (mesVence > 11) mesVence = 0;
  return `¡Hola! Recuerda que tu declaración de ${MESES[mesDeclara]} vence el 17 de ${MESES[mesVence]}.`;
}

const FRASES_SALUDO = [
  "¡Hola! Pásale, aquí no cobramos por entrar… eso viene después 😉",
  "¡Bienvenido! Yo cuido tus números, tú cuida tu contraseña.",
  "¡Hola! El SAT no descansa, pero aquí te echamos la mano.",
];
const FRASES_CLAVE = [
  "No estoy viendo… bueno, poquito. ¿Es tu fecha de nacimiento otra vez? 🙈",
  "Tranquilo, no veo nada. Pero si es '123456', el SAT sí se va a reír.",
  "Ojos cerrados. Prometo no decirle a nadie que es el nombre de tu perro.",
  "No veo, no veo… pero ojalá no sea 'contraseña1'.",
];
const FRASES_ERROR = [
  "¡Uy! Esa no era… ¿seguro no la anotaste en un post-it?",
  "Casi casi. Respira hondo e inténtalo otra vez.",
  "Esa contraseña no la conozco. ¿La cambiaste y no me avisaste?",
];
const FRASES_OK = [
  "¡Eso! Adentro. Ahora sí, a ver esos números 🎉",
  "¡Bienvenido! Tus finanzas te estaban esperando.",
];
const FRASES_SUENO = [
  "Zzz… aquí te espero, sin prisa… como el SAT con las devoluciones.",
  "Zzz… avísame cuando quieras entrar…",
  "Zzz… soñando con que ya todos declaran a tiempo…",
];

type ModoFrase = "saludo" | "clave" | "error" | "ok" | "sueno";

function elegir(lista: readonly string[]) {
  return lista[Math.floor(Math.random() * lista.length)] ?? lista[0];
}

function fraseDeSaludo(hoy = new Date()) {
  return recordatorio(hoy) || elegir(FRASES_SALUDO);
}

function IconoSaludo({ saludo }: { saludo: string }) {
  if (saludo === "Buenas noches") {
    return <Moon className="h-[26px] w-[26px] shrink-0 text-[#1c1a4a] dark:text-[#b9b0f0]" strokeWidth={1.75} aria-hidden />;
  }
  if (saludo === "Buenas tardes") {
    return <Sunset className="h-[26px] w-[26px] shrink-0 text-[#FF9F0A]" strokeWidth={1.75} aria-hidden />;
  }
  if (saludo === "Buenos días") {
    return <Sun className="h-[26px] w-[26px] shrink-0 text-[#FFC107]" strokeWidth={1.75} aria-hidden />;
  }
  return null;
}

function IconoSobre({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 7 9-7" />
    </svg>
  );
}

function IconoCandado({ className }: { className?: string }) {
  return (
    <svg className={className} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function FiscalinoFade({ mood, size }: { mood: FiscalinoMood; size: number }) {
  const [visto, setVisto] = useState(mood);
  const [opaco, setOpaco] = useState(1);
  useEffect(() => {
    if (mood === visto) return;
    setOpaco(0);
    const id = window.setTimeout(() => {
      setVisto(mood);
      setOpaco(1);
    }, 160);
    return () => window.clearTimeout(id);
  }, [mood, visto]);
  return (
    <div style={{ opacity: opaco, transition: "opacity 180ms ease" }}>
      <Fiscalino mood={visto} size={size} />
    </div>
  );
}

function FraseTipeo({ texto }: { texto: string }) {
  const [escrito, setEscrito] = useState("");
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    const escribir = () => {
      window.clearInterval(timer);
      if (mq.matches) {
        setEscrito(texto);
        return;
      }
      const letras = Array.from(texto);
      setEscrito("");
      let i = 0;
      timer = window.setInterval(() => {
        i += 1;
        setEscrito(letras.slice(0, i).join(""));
        if (i >= letras.length) window.clearInterval(timer);
      }, 25);
    };
    escribir();
    mq.addEventListener("change", escribir);
    return () => {
      window.clearInterval(timer);
      mq.removeEventListener("change", escribir);
    };
  }, [texto]);
  return (
    <p className="relative mt-1 line-clamp-3 text-[13px] leading-snug font-semibold text-[#1c1a4a] dark:text-white">
      <span className="invisible block" aria-hidden>
        {texto}
      </span>
      <span className="absolute inset-0" aria-hidden>
        {escrito}
      </span>
      <span className="sr-only">{texto}</span>
    </p>
  );
}

function PanelMarca({ mood, frase }: { mood: FiscalinoMood; frase: string }) {
  return (
    <aside className="hidden p-4 lg:block lg:w-[54%]">
      <div className="relative h-full overflow-hidden rounded-[28px] bg-gradient-to-br from-[#ece9f7] to-[#dcd6f0] dark:from-[#1a1930] dark:to-[#1a1930]">
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {PUNTOS.map((p, n) => {
            const Icono = ICONOS[p.i];
            return (
              <Icono
                key={n}
                strokeWidth={1.6}
                className="absolute text-[#8b7fd6] opacity-55 dark:opacity-25"
                style={{ top: p.t, left: p.l, width: p.s, height: p.s, transform: `rotate(${p.r}deg)` }}
              />
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_0%_0%,rgba(255,255,255,0.92),transparent_55%)] dark:bg-[radial-gradient(circle_at_0%_0%,rgba(26,25,48,0.92),transparent_58%)]" />
        <div className="absolute top-7 left-7 z-[1]">
          <Logo mark="rdc" variante="auto" alto={44} />
        </div>
        <div className="absolute right-8 bottom-8 left-8 z-[1] flex items-end gap-4">
          <FiscalinoFade mood={mood} size={290} />
          <div className="relative mb-16 max-w-[240px] rounded-[18px] border border-[#eef0f4] bg-white px-4 py-3 shadow-[0_8px_24px_rgba(26,22,77,0.08)] dark:border-[#2a2944] dark:bg-[#141326]">
            <span className="absolute top-8 -left-1.5 h-3 w-3 rotate-45 border-b border-l border-[#eef0f4] bg-white dark:border-[#2a2944] dark:bg-[#141326]" />
            <p className="text-[11px] text-[#8a8aa0]">Fiscalino</p>
            <FraseTipeo texto={frase} />
          </div>
        </div>
      </div>
    </aside>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const { login, session, requiereCambioClave } = usePortalAuth();
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [exitoClave, setExitoClave] = useState(false);
  const [recordar, setRecordar] = useState(false);
  const [saludo, setSaludo] = useState("Hola");
  const [frase, setFrase] = useState("¡Hola! En un momento te recuerdo lo que sigue.");
  const [mood, setMood] = useState<FiscalinoMood>("happy");
  const claveEnFoco = useRef(false);
  const esperaFraseClave = useRef(0);
  const modoFrase = useRef<ModoFrase>("saludo");
  const alDormir = useRef(() => {});
  const alDespertar = useRef(() => {});
  const turno = useRef<HTMLDivElement>(null);
  const turnoId = useRef<string | null>(null);
  const esperaToken = useRef<((token: string) => void) | null>(null);

  const destino = (() => {
    const next = searchParams.get("next");
    if (!next || !next.startsWith("/")) return "/portal/inicio";
    if (next.startsWith("/portal/") || next.startsWith("/herramientas")) return next;
    return "/portal/inicio";
  })();

  const correoInvalido = email.length > 0 && !isValidEmail(email);
  const puedeEntrar = isValidEmail(email) && clave.length > 0 && !enviando;

  useEffect(() => {
    const ahora = new Date();
    setSaludo(saludoDeHora(ahora.getHours()));
    modoFrase.current = "saludo";
    setFrase(fraseDeSaludo(ahora));
    const guardado = window.localStorage.getItem(CORREO_GUARDADO);
    if (guardado) {
      setEmail(guardado);
      setRecordar(true);
    }
  }, []);

  useEffect(() => {
    if (searchParams.get("claveActualizada") === "1") setExitoClave(true);
  }, [searchParams]);

  useEffect(() => {
    if (session && !requiereCambioClave && searchParams.get("next")) {
      window.location.replace(destino);
    }
  }, [session, requiereCambioClave, searchParams, destino]);

  function aplicarFrase(modo: ModoFrase, forzar = false) {
    if (!forzar && modoFrase.current === modo) return;
    modoFrase.current = modo;
    if (modo === "saludo") setFrase(fraseDeSaludo());
    else if (modo === "clave") setFrase(elegir(FRASES_CLAVE));
    else if (modo === "error") setFrase(elegir(FRASES_ERROR));
    else if (modo === "ok") setFrase(elegir(FRASES_OK));
    else setFrase(elegir(FRASES_SUENO));
  }

  function soltarFraseClave() {
    window.clearTimeout(esperaFraseClave.current);
    esperaFraseClave.current = 0;
  }

  function pedirFraseClave() {
    if (modoFrase.current === "clave" || esperaFraseClave.current) return;
    esperaFraseClave.current = window.setTimeout(() => {
      esperaFraseClave.current = 0;
      if (!claveEnFoco.current) return;
      aplicarFrase("clave");
    }, 200);
  }

  alDormir.current = () => {
    if (modoFrase.current === "ok") return;
    soltarFraseClave();
    setMood("sleeping");
    aplicarFrase("sueno");
  };
  alDespertar.current = () => {
    setMood((actual) => {
      if (actual === "celebrating") return actual;
      return claveEnFoco.current ? "confident" : "happy";
    });
    if (modoFrase.current === "ok") return;
    if (claveEnFoco.current) pedirFraseClave();
    else aplicarFrase("saludo", true);
  };

  useEffect(() => {
    let timer = window.setTimeout(() => alDormir.current(), 60_000);
    const despertar = (evento: Event) => {
      const nodo = evento.target instanceof Node ? evento.target : null;
      const campo = document.getElementById("campo-clave");
      if (nodo && campo?.contains(nodo)) claveEnFoco.current = true;
      window.clearTimeout(timer);
      alDespertar.current();
      timer = window.setTimeout(() => alDormir.current(), 60_000);
    };
    window.addEventListener("pointerdown", despertar);
    window.addEventListener("keydown", despertar);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", despertar);
      window.removeEventListener("keydown", despertar);
    };
  }, []);

  useEffect(() => {
    if (!SITE_TURNSTILE || !turno.current) return;
    let cancelado = false;
    const pintar = () => {
      if (cancelado || !turno.current || !window.turnstile || turnoId.current) return;
      turnoId.current = window.turnstile.render(turno.current, {
        sitekey: SITE_TURNSTILE,
        size: "invisible",
        callback: (token: string) => esperaToken.current?.(token),
        "error-callback": () => esperaToken.current?.(""),
      });
    };
    if (window.turnstile) pintar();
    else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.onload = pintar;
      document.head.appendChild(script);
    }
    return () => {
      cancelado = true;
    };
  }, []);

  function pedirToken(): Promise<string | undefined> {
    if (!SITE_TURNSTILE || !window.turnstile || !turnoId.current) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const limite = window.setTimeout(() => resolve(undefined), 8000);
      esperaToken.current = (token) => {
        window.clearTimeout(limite);
        resolve(token || undefined);
      };
      window.turnstile?.execute(turnoId.current as string);
    });
  }

  function cambiarRecordar(marcado: boolean) {
    setRecordar(marcado);
    if (!marcado) window.localStorage.removeItem(CORREO_GUARDADO);
    else if (email.trim()) window.localStorage.setItem(CORREO_GUARDADO, email.trim().toLowerCase());
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!puedeEntrar) return;
    setError(null);
    setExitoClave(false);
    setEnviando(true);
    try {
      const token = await pedirToken();
      const resultado = await login(email, clave, token);
      if (!resultado.ok) {
        soltarFraseClave();
        setMood("desperate");
        aplicarFrase("error", true);
        setError(resultado.mensaje);
        return;
      }
      if (recordar) window.localStorage.setItem(CORREO_GUARDADO, email.trim().toLowerCase());
      else window.localStorage.removeItem(CORREO_GUARDADO);
      soltarFraseClave();
      setMood("celebrating");
      aplicarFrase("ok", true);
      await new Promise((resolver) => window.setTimeout(resolver, 800));
      window.location.assign(resultado.requiereCambioClave ? "/portal/cambiar-clave" : destino);
    } finally {
      setEnviando(false);
    }
  }

  const claseCampo = (invalido: boolean) =>
    `group flex h-[50px] items-center gap-2 rounded-full border bg-white px-4 transition-shadow dark:bg-[#1a1930] ${
      invalido
        ? "border-[#ffb3ae] shadow-[0_0_0_4px_#fff0ef]"
        : "border-[#eef0f4] focus-within:border-[#1c1a4a] focus-within:shadow-[0_0_0_4px_#e6e8f5] dark:border-[#2a2944]"
    }`;

  return (
    <div className="flex min-h-screen bg-[#f5f5f9] dark:bg-[#0f0e1a]">
      <PanelMarca mood={mood} frase={frase} />
      <main className="flex flex-1 flex-col items-center px-4 pt-[calc(env(safe-area-inset-top)+70px)] pb-10 lg:justify-center lg:py-10">
        <div className="mb-[22px] flex flex-col items-center lg:hidden">
          <Logo mark="rdc" variante="auto" alto={32} />
          <div className="mt-[14px]">
            <FiscalinoFade mood={mood} size={120} />
          </div>
        </div>
        <form onSubmit={onSubmit} className="w-full max-w-[380px]">
          <h1 className="flex items-center justify-center gap-2 text-center text-[26px] font-bold text-[#1c1a4a] lg:justify-start lg:text-left dark:text-white">
            {saludo}
            <IconoSaludo saludo={saludo} />
          </h1>
          <p className="mt-1.5 text-center text-[14px] leading-snug text-[#8a8aa0] lg:text-left">
            Entra con el correo y la contraseña que te dio tu contador.
          </p>

          {exitoClave && (
            <p className="mt-4 rounded-2xl bg-[#e8f7ef] px-3 py-2 text-[13px] font-semibold text-[#1f7a4d] dark:bg-[rgba(47,158,107,0.15)] dark:text-[#7dcea0]">
              Contraseña actualizada. Inicia sesión con tu nueva contraseña.
            </p>
          )}

          <div className="mt-6 space-y-3">
            <label className={claseCampo(correoInvalido)}>
              <IconoSobre className={`campo-icono shrink-0 ${correoInvalido ? "text-[#FF3B30]" : "text-[#8a8aa0] group-focus-within:!text-[#1c1a4a] dark:group-focus-within:!text-white"}`} />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  const valor = e.target.value.toLowerCase();
                  setEmail(valor);
                  if (recordar) window.localStorage.setItem(CORREO_GUARDADO, valor.trim());
                }}
                placeholder="Correo"
                aria-label="Correo"
                aria-invalid={correoInvalido || undefined}
                className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-[#1c1a4a] outline-none placeholder:text-[#8a8aa0] dark:text-white"
              />
            </label>
            {correoInvalido ? (
              <p className="-mt-1 px-2 text-[13px] font-semibold text-[#FF3B30]">
                Escribe un correo válido, por ejemplo nombre@correo.com
              </p>
            ) : null}
            <div>
              <div
                id="campo-clave"
                className={`${claseCampo(false)} [&>div]:min-w-0 [&>div]:flex-1`}
                onFocus={() => {
                  claveEnFoco.current = true;
                  setMood((actual) => (actual === "celebrating" ? actual : "confident"));
                  pedirFraseClave();
                }}
                onBlur={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
                  claveEnFoco.current = false;
                  soltarFraseClave();
                  if (modoFrase.current === "ok") return;
                  setMood("happy");
                  aplicarFrase("saludo", true);
                }}
              >
                <IconoCandado className="campo-icono shrink-0 text-[#8a8aa0] group-focus-within:!text-[#1c1a4a] dark:group-focus-within:!text-white" />
                <PasswordInput
                  value={clave}
                  onChange={setClave}
                  required
                  autoComplete="current-password"
                  placeholder="Contraseña"
                  className="h-full w-full border-0 bg-transparent px-0 py-0 pr-8 text-[15px] font-medium text-[#1c1a4a] outline-none placeholder:text-[#8a8aa0] focus:ring-0 dark:text-white"
                />
              </div>
              {error ? <p className="mt-1.5 px-2 text-[13px] font-semibold text-[#FF3B30]">{error}</p> : null}
            </div>

            <div className="flex items-center justify-between gap-3 px-1 pt-1">
              <label className="flex items-center gap-2 text-[13px] text-[#4a4a63] dark:text-[#c8c8d8]">
                <span className="relative h-4 w-4 shrink-0">
                  <input
                    type="checkbox"
                    checked={recordar}
                    onChange={(e) => cambiarRecordar(e.target.checked)}
                    className="h-4 w-4 appearance-none rounded-[4px] border border-[#6b6b85] bg-white checked:border-[#1c1a4a] checked:bg-[#1c1a4a] dark:bg-transparent"
                  />
                  {recordar ? (
                    <svg
                      viewBox="0 0 12 12"
                      aria-hidden
                      className="pointer-events-none absolute inset-0 m-auto h-2.5 w-2.5 text-white"
                    >
                      <path d="M2.2 6.2 4.7 8.7 9.8 3.4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : null}
                </span>
                Recordarme
              </label>
              <Link href="/portal/recuperar" className="text-[13px] font-semibold text-[#1c1a4a] dark:text-[#d9d7ef]">
                Olvidé mi contraseña
              </Link>
            </div>

            <button
              type="submit"
              disabled={!puedeEntrar}
              className="mt-2 flex h-[52px] w-full items-center justify-center rounded-full bg-[#1c1a4a] text-[15px] font-semibold text-white disabled:opacity-40"
            >
              {enviando ? (
                <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24" aria-hidden>
                  <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.35" />
                  <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              ) : (
                "Iniciar sesión →"
              )}
            </button>
          </div>

          <p className="mt-6 text-[13px] text-[#8a8aa0]">
            ¿Aún no eres cliente?{" "}
            <a
              href="https://www.rdcontadores.com/empezar"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#1c1a4a] dark:text-[#d9d7ef]"
            >
              Cuéntanos qué necesitas ›
            </a>
          </p>

          <div className="mt-6 flex flex-nowrap items-center justify-between gap-2 border-t border-[#eef0f4] pt-4 text-[11px] min-[440px]:text-[13px] dark:border-[#2a2944]">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[#8a8aa0]">
              <IconoCandado className="h-3.5 w-3.5 shrink-0" />
              Tus datos están protegidos
            </span>
            <a
              href={CONTACTO_PUBLICO.whatsapp.buildUrl("Hola, no puedo entrar al portal del cliente.")}
              className="inline-flex shrink-0 items-center gap-1 font-semibold whitespace-nowrap text-[#1f9d55]"
            >
              <img src="/whatsapp-logo.webp" alt="" width={18} height={18} className="h-[18px] w-[18px] shrink-0" />
              Escríbele a tu contador
            </a>
          </div>
        </form>
        <div ref={turno} className="hidden" />
      </main>
    </div>
  );
}

export default function PortalLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f5f5f9] dark:bg-[#0f0e1a]">
          <p className="text-sm font-semibold text-[#8a8aa0]">Cargando…</p>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
