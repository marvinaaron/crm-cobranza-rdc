"use client";

type Props = {
  label: string;
  color: string;
  className?: string;
};

/**
 * Punto de color + texto, sin pastilla de fondo.
 */
export default function PortalStatusText({
  label,
  color,
  className = "",
}: Props) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${className}`}
      style={{ color }}
    >
      <i
        className="h-1.5 w-1.5 rounded-full shrink-0"
        style={{ backgroundColor: color }}
        aria-hidden
      />
      {label}
    </span>
  );
}
