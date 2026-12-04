import Image from "next/image";

/**
 * Fiscalino — mascota del portal.
 * Búho morado con sombrero bombín (estilo Chaplin) y orejas emplumadas.
 * Ilustraciones planas en PNG transparente (public/fiscalino/).
 */

export type FiscalinoMood =
  | "sleeping"
  | "happy"
  | "confident"
  | "celebrating"
  | "worried"
  | "desperate"
  | "elegant";

export type FiscalinoProps = {
  mood: FiscalinoMood;
  size?: number;
  className?: string;
};

const SRC: Record<FiscalinoMood, string> = {
  sleeping: "/fiscalino/fiscalino-sleeping-2.png",
  happy: "/fiscalino/fiscalino-happy-2.png",
  confident: "/fiscalino/fiscalino-confident-2.png",
  celebrating: "/fiscalino/fiscalino-celebrating-2.png",
  worried: "/fiscalino/fiscalino-worried-2.png",
  desperate: "/fiscalino/fiscalino-desperate-2.png",
  elegant: "/fiscalino/fiscalino-elegant-2.png",
};

const ALT: Record<FiscalinoMood, string> = {
  sleeping: "Fiscalino dormido",
  happy: "Fiscalino saludando",
  confident: "Fiscalino tranquilo y seguro",
  celebrating: "Fiscalino celebrando",
  worried: "Fiscalino en alerta",
  desperate: "Fiscalino abrumado",
  elegant: "Fiscalino elegante con monóculo",
};

export default function Fiscalino({
  mood,
  size = 120,
  className = "",
}: FiscalinoProps) {
  return (
    <div
      className={`relative inline-block fiscalino-enter ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      <Image
        src={SRC[mood]}
        alt={ALT[mood]}
        fill
        sizes={`${size}px`}
        className="object-contain"
        priority={false}
      />
    </div>
  );
}
