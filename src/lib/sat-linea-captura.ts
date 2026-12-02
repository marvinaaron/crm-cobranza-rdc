/**
 * SAT DPA: 20 caracteres alfanuméricos (0-9 y A-Z, no solo hex)
 * en grupos de 4. El importe a pagar no forma parte de la línea.
 */

/** Sin espacios, en mayúsculas. */
export function normalizarLineaCapturaSat(valor: string): string {
  return valor.replace(/[^0-9A-Za-z]/g, "").toUpperCase();
}

/** Los 20 caracteres de la línea. Si venía el importe pegado, se descarta. */
export function cuerpoLineaCapturaSat(valor: string): string {
  const n = normalizarLineaCapturaSat(valor);
  const cuerpo = n.slice(0, 20);
  return esCuerpoSat(cuerpo) ? cuerpo : "";
}

function esCuerpoSat(cuerpo: string): boolean {
  if (!/^[0-9A-Z]{20}$/.test(cuerpo)) return false;
  return (cuerpo.match(/\d/g) ?? []).length >= 8;
}

/** 20 caracteres en grupos de 4, como el acuse SAT: `0426 10TC 8900 4889 1299`. */
export function formatearLineaCapturaSat(valor: string): string {
  const n = normalizarLineaCapturaSat(valor);
  if (!n) return "";
  const cuerpo = n.slice(0, 20);
  return (cuerpo.match(/.{1,4}/g) ?? []).join(" ");
}

export function esLineaCapturaSatValida(valor: string): boolean {
  return cuerpoLineaCapturaSat(valor).length === 20;
}

/** Código de barras: 20 alfanuméricos, a veces seguidos del importe. */
function cuerpoDesdeCodigoBarras(texto: string): string | null {
  const patrones = [
    /\b([0-9A-Za-z]{20})[ \t]*\$?[ \t]*\d{1,10}(?:\.\d{2})?\b(?!\s*\/)/g,
    /\b([0-9A-Za-z]{20})\d{1,10}\b/g,
  ];
  for (const re of patrones) {
    for (const m of texto.matchAll(re)) {
      const cuerpo = normalizarLineaCapturaSat(m[1] ?? "").slice(0, 20);
      if (esCuerpoSat(cuerpo)) return cuerpo;
    }
  }
  return null;
}

function cuerpoTrasEtiqueta(texto: string): string | null {
  const re = /(?:l[ií]nea\s+de\s+captura|clave\s+de\s+referencia)\s*:?\s*/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(texto))) {
    const after = texto.slice(m.index + m[0].length, m.index + m[0].length + 160);
    let cuerpo = "";
    for (const raw of after.split(/\s+/)) {
      if (/importe|vigente|pagar|total|hasta|fecha/i.test(raw)) break;
      if (/^\$/.test(raw)) break;
      const tok = raw.toUpperCase();
      if (/^[0-9A-Z]{20}$/.test(tok) && cuerpo.length === 0) {
        return esCuerpoSat(tok) ? tok : null;
      }
      if (/^[0-9A-Z]{4}$/.test(tok)) {
        cuerpo += tok;
        if (cuerpo.length >= 20) {
          return esCuerpoSat(cuerpo.slice(0, 20)) ? cuerpo.slice(0, 20) : null;
        }
        continue;
      }
      if ((cuerpo.length > 0 || /^[0-9]$/.test(tok)) && /^[0-9A-Z]{1,3}$/.test(tok)) {
        cuerpo += tok;
        if (cuerpo.length >= 20) {
          return esCuerpoSat(cuerpo.slice(0, 20)) ? cuerpo.slice(0, 20) : null;
        }
        continue;
      }
      if (cuerpo.length > 0) break;
    }
    if (esCuerpoSat(cuerpo)) return cuerpo;
  }
  return null;
}

function candidatosCuerpo(texto: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const add = (crudo: string) => {
    const cuerpo = normalizarLineaCapturaSat(crudo).slice(0, 20);
    if (esCuerpoSat(cuerpo) && !seen.has(cuerpo)) {
      seen.add(cuerpo);
      out.push(cuerpo);
    }
  };

  const etiquetado = cuerpoTrasEtiqueta(texto);
  if (etiquetado) add(etiquetado);

  for (const m of texto.matchAll(
    /(?:l[ií]nea\s+de\s+captura|clave\s+de\s+referencia)[:\s]*([0-9A-Z][0-9A-Z\s-]{14,48})/gi
  )) {
    add(m[1] ?? "");
  }

  for (const m of texto.matchAll(/\b([0-9A-Z]{4}(?:[\s-]+[0-9A-Z]{4}){4})\b/gi)) {
    add(m[1] ?? "");
  }

  for (const m of texto.matchAll(/\b([0-9A-Z]{20})\b/gi)) {
    add(m[1] ?? "");
  }

  return out;
}

/** Cuerpo de 20 (hoja 2, “Línea de captura”). El importe no se incluye. */
export function extraerLineaCapturaSatDeTexto(texto: string): string | null {
  const candidatos = candidatosCuerpo(texto);
  const cuerpo = candidatos[0] ?? cuerpoDesdeCodigoBarras(texto) ?? "";
  return cuerpo || null;
}

/** Prefiere la hoja 2 del acuse SAT, donde viene la línea de captura. */
export function extraerLineaCapturaSatDePaginas(paginas: string[]): string | null {
  if (paginas.length === 0) return null;
  const orden =
    paginas.length >= 2
      ? [paginas[1], ...paginas.filter((_, i) => i !== 1)]
      : paginas;

  for (const pagina of orden) {
    const got = extraerLineaCapturaSatDeTexto(pagina);
    if (got) return got;
  }
  return extraerLineaCapturaSatDeTexto(paginas.join("\n"));
}
