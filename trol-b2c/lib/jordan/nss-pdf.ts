// 321 · Cuando Jordan termina la búsqueda sin NSS en la respuesta pero con PDF, el número
// viene dentro de la constancia. Se lee best-effort: sólo se acepta si hay UN candidato
// de 11 dígitos con dígito verificador correcto (el NSS usa Luhn), para no guardar un folio.

export const soloNss = (v: unknown): string | null => {
  const d = String(v ?? '').replace(/\D/g, '');
  return d.length === 11 ? d : null;
};

export function nssVerificadorOk(nss: string): boolean {
  if (!/^\d{11}$/.test(nss)) return false;
  let suma = 0;
  for (let i = 0; i < 11; i++) {
    let n = Number(nss[10 - i]);
    if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
    suma += n;
  }
  return suma % 10 === 0;
}

export async function extraerNssDePdf(buf: Buffer): Promise<string | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const pdfParse = require('pdf-parse/lib/pdf-parse.js') as (b: Buffer, o?: unknown) => Promise<{ text: string }>;
    const { text } = await pdfParse(buf, { max: 2 });
    const t = text || '';
    // Primero lo que viene pegado a la etiqueta; después cualquier número de 11 dígitos.
    const conEtiqueta = Array.from(t.matchAll(/(?:seguridad\s+social|NSS)[^\d]{0,80}((?:\d[\s-]?){11})(?!\d)/gi)).map((m) => m[1].replace(/\D/g, ''));
    const sueltos = Array.from(t.matchAll(/(?<!\d)\d{11}(?!\d)/g)).map((m) => m[0]);
    for (const grupo of [conEtiqueta, sueltos]) {
      const validos = Array.from(new Set(grupo.filter(nssVerificadorOk)));
      if (validos.length === 1) return validos[0];
    }
    return null;
  } catch { return null; }
}
