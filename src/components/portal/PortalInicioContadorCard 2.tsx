"use client";

import { usePortalAuth } from "@/context/PortalAuthContext";
import { usePortalPerfil } from "@/components/portal/PortalPerfilContext";
import { usePortalContadorAsignado } from "@/components/portal/usePortalContadorAsignado";
import { CONTACTO_PUBLICO } from "@/lib/contacto-publico";
import {
  mensajeWhatsAppAlContador,
  waLinkPortal,
} from "@/lib/portal/whatsapp";
import PortalCard from "@/components/portal/ui/PortalCard";
import PortalSectionTitle from "@/components/portal/ui/PortalSectionTitle";
import PortalIconButton from "@/components/portal/ui/PortalIconButton";

export default function PortalInicioContadorCard() {
  const { contador, cargando } = usePortalContadorAsignado();
  const { cliente } = usePortalAuth();
  const { perfil } = usePortalPerfil();

  if (cargando || !contador) return null;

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

  return (
    <section className="px-1">
      <PortalSectionTitle
        icon={
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        }
      >
        Tu contador
      </PortalSectionTitle>
      <PortalCard className="!py-0 h-16 flex items-center gap-3 !px-3.5">
        {contador.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={contador.avatarUrl}
            alt={contador.nombre}
            className="h-10 w-10 rounded-full object-cover shrink-0"
          />
        ) : (
          <div
            className="h-10 w-10 rounded-full text-white font-semibold text-sm flex items-center justify-center shrink-0"
            style={{ backgroundColor: "#1a164d" }}
          >
            {iniciales}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-[var(--portal-ink)] dark:text-white truncate leading-tight">
            {contador.nombre}
          </p>
          <p className="text-[var(--portal-fs-xs)] font-medium text-[var(--portal-text-secondary)] truncate">
            {contador.cargo || "Tu contador"}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <PortalIconButton href={waUrl} aria-label="WhatsApp" target="_blank" rel="noopener noreferrer">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.3-.1-.5-.1-.7.2-.2.3-.7.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6.1-.1.3-.4.5-.6.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5 0-.1-.6-1.5-.9-2.1-.2-.5-.5-.5-.6-.5h-.6c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2 0 1.3.9 2.5 1 2.7.1.2 1.7 2.7 4.3 3.8.6.3 1.1.4 1.4.5.6.2 1.2.2 1.6.1.5-.1 1.6-.6 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" />
            </svg>
          </PortalIconButton>
          <PortalIconButton href={mailHref} aria-label="Correo">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <rect width="20" height="16" x="2" y="4" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
          </PortalIconButton>
          <PortalIconButton
            href={CONTACTO_PUBLICO.calendly.url}
            aria-label="Agendar"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          </PortalIconButton>
        </div>
      </PortalCard>
    </section>
  );
}
