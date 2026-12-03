"use client";

import { useEffect, useState } from "react";
import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import {
  mensajeWhatsAppAlContador,
  waLinkPortal,
} from "@/lib/portal/whatsapp";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import { IconoMarcaRed } from "@/components/publico/redes-marca";

const INSTAGRAM_URL = "https://www.instagram.com/rdccontadores/";

const VERDE = "var(--portal-ok, #2f9e6b)";
const GRIS = "#9a9aae";
const NAVY = "#1a164d";

/** Lun–vie, 9:00 a 18:00, hora de Ciudad de México. */
function enHorarioLaboral(ahora: Date): boolean {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Mexico_City",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(ahora);
  const dia = partes.find((p) => p.type === "weekday")?.value ?? "";
  const hora = Number(partes.find((p) => p.type === "hour")?.value);
  if (!Number.isFinite(hora)) return false;
  if (dia === "Sat" || dia === "Sun") return false;
  return hora >= 9 && hora < 18;
}

export default function PortalInicioContadorCard({
  conTitulo = true,
}: {
  conTitulo?: boolean;
} = {}) {
  const { contador, cargando } = usePortalContadorAsignado();
  const { cliente } = usePortalAuth();
  const { perfil } = usePortalPerfil();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);

  if (cargando || !contador) return null;

  void tick;
  const disponible = enHorarioLaboral(new Date());

  const nombreCliente =
    perfil?.perfil.nombre?.trim() ||
    cliente?.razonSocial?.split(/[ ,]/)[0] ||
    "Cliente";
  const rfc = (cliente?.rfc ?? "").trim().toUpperCase();

  const iniciales =
    contador.nombre
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "RDC";

  const waUrl = waLinkPortal(
    contador.telefono,
    mensajeWhatsAppAlContador({
      nombreCliente,
      nombreContador: contador.nombre,
    })
  );

  const mailHref = `mailto:cp.aaronr@rdcontadores.com?subject=${encodeURIComponent(
    `Duda – ${nombreCliente} – ${rfc || "sin RFC"}`
  )}`;

  const tarjeta = (
      <div className="rounded-[20px] bg-white p-4 shadow-[var(--portal-shadow-card)] dark:bg-[#2c2c2e]">
        <div className="flex items-start gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0">
            {contador.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={contador.avatarUrl}
                alt=""
                className="h-[52px] w-[52px] rounded-full border-2 border-white object-cover"
              />
            ) : (
              <div
                className="flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 border-white text-[15px] font-semibold text-white"
                style={{ backgroundColor: NAVY }}
              >
                {iniciales}
              </div>
            )}
            <span
              className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full ring-2 ring-white"
              style={{ backgroundColor: disponible ? VERDE : GRIS }}
              aria-hidden
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-[16px] font-bold leading-tight text-[#1a164d] dark:text-white">
              {contador.nombre}
            </p>
            <p className="mt-0.5 truncate text-[13px] font-medium leading-tight text-[#6b6b80]">
              Tu Contador · RDC Contadores
            </p>
            <p
              className="mt-0.5 text-[12px] font-medium leading-tight"
              style={{ color: disponible ? VERDE : "var(--portal-soft-ink, #6b6b80)" }}
            >
              {disponible
                ? "Disponible · responde en menos de 2 h"
                : "Fuera de horario · te responde mañana"}
            </p>
          </div>

          <div className="flex shrink-0 items-center">
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram de RDC Contadores"
              className="portal-press inline-flex h-9 w-9 items-center justify-center rounded-full text-[#1a164d] transition-opacity hover:opacity-70 dark:text-white"
            >
              <IconoMarcaRed red="instagram" size={18} />
            </a>
          </div>
        </div>

        <div className="mt-3.5 grid grid-cols-3 gap-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="portal-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#e9f7ef] text-[13px] font-semibold text-[#2f9e6b]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
            </svg>
            WhatsApp
          </a>
          <a
            href={mailHref}
            className="portal-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#fff1f0] text-[13px] font-semibold text-[#c0392b]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            Correo
          </a>
          <a
            href={CONTACTO_PUBLICO.calendly.url}
            target="_blank"
            rel="noopener noreferrer"
            className="portal-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#e8e8f0] text-[13px] font-semibold text-[#1a164d]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
            Agendar
          </a>
        </div>
      </div>
  );

  if (!conTitulo) return tarjeta;

  return (
    <section className="px-1">
      <PortalSectionTitle
        icon={
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden
          >
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        }
      >
        Tu contador
      </PortalSectionTitle>
      {tarjeta}
    </section>
  );
}
