"use client";

import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";

type Common = {
  children: ReactNode;
  "aria-label": string;
  className?: string;
};

type AsButton = Common &
  ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type AsLink = Common &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * Botón circular 36px, fondo #f2f2f6, ícono navy.
 */
export default function PortalIconButton(props: AsButton | AsLink) {
  const base =
    "portal-press inline-flex h-9 w-9 items-center justify-center rounded-full bg-[var(--portal-icon-btn)] text-[var(--portal-navy)] shrink-0";

  if (props.href) {
    const { children, className = "", href, ...rest } = props;
    return (
      <a href={href} className={`${base} ${className}`} {...rest}>
        {children}
      </a>
    );
  }

  const { children, className = "", ...rest } = props as AsButton;
  return (
    <button type="button" className={`${base} ${className}`} {...rest}>
      {children}
    </button>
  );
}
