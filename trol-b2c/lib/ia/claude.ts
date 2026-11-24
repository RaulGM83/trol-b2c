// ============================================================================
// Una sola puerta para hablar con Claude (API de Anthropic).
//
// 24-nov-2026: la llave de OpenAI dejó de servir («Incorrect API key provided»)
// y el redactor del diagnóstico, el copiloto y la lectura de Granola pasaron a
// Claude. Los tres llaman aquí, así que la próxima vez que cambie el proveedor o
// el modelo se toca un archivo y no tres.
//
// La llave se lee de ANTHROPIC_API_KEY (Vercel → Environment Variables). Se crea
// en la consola de Anthropic; no es la suscripción de claude.ai.
// ============================================================================

/** Para lo que el cliente va a leer: el diagnóstico. */
export const MODELO_CLAUDE_REDACTOR = process.env.ANTHROPIC_MODEL_REDACTOR || 'claude-opus-5-5';
/** Para lo que el asesor espera con el cliente enfrente: copiloto y Granola. */
export const MODELO_CLAUDE_RAPIDO = process.env.ANTHROPIC_MODEL_RAPIDO || 'claude-sonnet-5-5';

export type RespuestaClaude = { ok: true; texto: string; modelo: string } | { ok: false; error: string };

/**
 * Claude no tiene el «response_format: json_object» de OpenAI: se le pide en el
 * system y, por si envuelve la respuesta en ```json o le pone una frase antes, se
 * recorta del primer «{» al último «}».
 */
const SOLO_JSON =
  '\n\nFORMATO DE SALIDA: responde ÚNICAMENTE con un objeto JSON válido. Sin texto antes ni después, sin ``` y sin comentarios.';

export function soloJson(texto: string): string {
  const limpio = texto.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
  const a = limpio.indexOf('{');
  const b = limpio.lastIndexOf('}');
  return a >= 0 && b > a ? limpio.slice(a, b + 1) : limpio;
}

export async function llamarClaude(opts: {
  system: string;
  user: string;
  json?: boolean;
  modelo?: string;
  maxTokens?: number;
  signal?: AbortSignal;
}): Promise<RespuestaClaude> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    return { ok: false, error: 'Falta ANTHROPIC_API_KEY en el entorno (Vercel → Environment Variables).' };
  }
  const modelo = opts.modelo ?? MODELO_CLAUDE_REDACTOR;

  let resp: Response;
  try {
    resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: opts.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: modelo,
        // Incluye lo que el modelo piensa antes de escribir: por eso va holgado.
        max_tokens: opts.maxTokens ?? 16000,
        system: opts.json ? opts.system + SOLO_JSON : opts.system,
        messages: [{ role: 'user', content: opts.user }],
      }),
    });
  } catch (e) {
    return { ok: false, error: `No se pudo hablar con Claude: ${(e as Error).message}` };
  }

  if (!resp.ok) {
    const detalle = await resp.text().catch(() => '');
    return { ok: false, error: `Claude respondió ${resp.status}: ${detalle.slice(0, 300)}` };
  }

  const data = (await resp.json()) as any;
  // La respuesta es una lista de bloques; sólo los de texto son la respuesta.
  const texto: string = (Array.isArray(data?.content) ? data.content : [])
    .filter((b: any) => b?.type === 'text' && typeof b.text === 'string')
    .map((b: any) => b.text)
    .join('')
    .trim();
  if (!texto) return { ok: false, error: 'Claude devolvió una respuesta vacía.' };
  if (data?.stop_reason === 'max_tokens') {
    return { ok: false, error: 'La respuesta de Claude quedó cortada (se acabó el espacio). Intenta de nuevo.' };
  }
  return { ok: true, texto: opts.json ? soloJson(texto) : texto, modelo };
}
