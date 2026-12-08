import { atenderWebhook } from '../_comun';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** 321 · Aviso de Jordan cuando la búsqueda de NSS termina. No se confía en el cuerpo: el cierre lo hace el GET con la llave. */
export async function POST(req: Request) {
  return atenderWebhook(req, 'nss_imss');
}
