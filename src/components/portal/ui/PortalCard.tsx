"use client";

import type { HTMLAttributes, ReactNode } from "react";

type Props = HTMLAttributes<HTMLElement> & {
  children: ReactNode;
  as?: "div" | "article" | "section";
  padding?: boolean;
};

/**
 * Card base del portal: radio 20, sombra suave, padding 16.
 */
export default function PortalCard({
  children,
  as: Tag = "div",
  padding = true,
  className = "",
  ...rest
}: Props) {
  return (
    <Tag
      className={`bg-[var(--portal-card)] rounded-[var(--portal-radius-lg)] shadow-[var(--portal-shadow-card)] ${
        padding ? "p-4" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
