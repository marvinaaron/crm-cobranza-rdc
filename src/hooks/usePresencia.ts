"use client";

import { useEffect, useState } from "react";

function msSalida(): number {
  if (typeof window === "undefined") return 350;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 150 : 350;
}

/**
 * Mantiene el nodo montado mientras sale, para poder animar el cierre.
 * `visible` pasa a true en el siguiente frame, así la entrada también anima.
 */
export function usePresencia(abierto: boolean) {
  const [presente, setPresente] = useState(abierto);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (abierto) {
      setPresente(true);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const t = window.setTimeout(() => setPresente(false), msSalida());
    return () => window.clearTimeout(t);
  }, [abierto]);

  return {
    presente,
    visible,
    saliendo: presente && !visible && !abierto,
  };
}
