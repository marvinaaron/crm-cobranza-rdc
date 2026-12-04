"use client";

import type { ReactNode } from "react";

type Props = {
  children: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

/**
 * Título de sección: 15px semibold + ícono navy 16px + acción opcional.
 */
export default function PortalSectionTitle({
  children,
  icon,
  action,
  className = "",
}: Props) {
  return (
    <div
      className={`mb-3 flex items-center justify-between gap-2 px-0.5 md:mb-[10px] ${className}`}
    >
      <h2 className="flex items-center gap-2 text-[clamp(15px,4.2vw,18px)] font-semibold text-[var(--portal-ink)] dark:text-slate-200">
        {icon ? (
          <span
            className="shrink-0 text-[var(--portal-navy)] opacity-70 dark:text-[#7c3aed] dark:opacity-100"
            aria-hidden
          >
            {icon}
          </span>
        ) : null}
        {children}
      </h2>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
