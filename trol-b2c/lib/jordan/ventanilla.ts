// Lanza el trámite de ventanilla. Lo usan el botón del asesor y, desde 321, el cierre de la
// búsqueda de NSS cuando se pidió ventanilla sin tenerlo. Sólo servidor.
import { createAdminClient } from '@/lib/supabase/admin';
import { crearNss, crearVentanilla, JordanError } from './client';

export type Lanzada = { ok: true; consulta_id: string; sid: string; eta_min: number } | { ok: false; error: string };

export const mensajeJordan = (e: unknown) =>
  e instanceof JordanError ? `${e.message}${e.code ? ` (${e.code})` : ''}` : e instanceof Error ? e.message : String(e);

/** Jordan rechazó el envío: la consulta queda en error con su mensaje y sin costo. */
export async function cerrarRechazada(consultaId: string, e: unknown): Promise<string> {
  const msg = mensajeJordan(e);
  const t3 = createAdminClient().schema('trol3');
  await t3.rpc('resultado_consulta', { p_consulta: consultaId, p_estado: 'error', p_datos: {}, p_documentos: [], p_resultado: null, p_error: msg, p_fecha_dato: null });
  await t3.from('consultas').update({ costo: 0 }).eq('id', consultaId);
  return msg;
}

export async function lanzarVentanilla(args: { personaId: string; miembroId: string | null; curp: string; nss: string; motivo: string }): Promise<Lanzada> {
  const t3 = createAdminClient().schema('trol3');
  const { data, error } = await t3.rpc('pedir_consulta', { p_persona: args.personaId, p_tipo: 'imss_ventanilla', p_actor: 'asesor', p_actor_id: args.miembroId, p_pagador: 'trol', p_notificar: false, p_motivo: args.motivo || 'ventanilla: la consulta automática no pudo', p_forzar: false, p_proveedor: 'jordan_ventanilla' });
  if (error) return { ok: false, error: error.message };
  const res = data as { ok?: boolean; consulta_id?: string; motivo?: string };
  if (!res?.ok || !res.consulta_id) return { ok: false, error: res?.motivo === 'ventanilla_en_curso' ? 'Ya hay un trámite de ventanilla en curso para esta persona.' : `No enviada: ${res?.motivo ?? 'sin motivo'}` };
  try {
    const v = await crearVentanilla({ curp: args.curp, nss: args.nss, idempotencyKey: res.consulta_id });
    await t3.from('consultas').update({ estado: 'en_proceso', payload_in: { sid: v.sid, estado_jordan: v.estado, eta_min: v.eta_min ?? null, creditos_apartados: v.creditos_apartados ?? null, enviado_en: new Date().toISOString() } }).eq('id', res.consulta_id);
    return { ok: true, consulta_id: res.consulta_id, sid: v.sid, eta_min: v.eta_min ?? 30 };
  } catch (e) {
    return { ok: false, error: await cerrarRechazada(res.consulta_id, e) };
  }
}

/** 326 · Busca el NSS y deja encadenada la ventanilla. Lo usa el cierre de un alterno fallido cuando no hay NSS
 *  (el botón del asesor tiene su propio camino en `pedirVentanilla`, que además revisa la autorización). */
export async function lanzarNssEncadenado(args: { personaId: string; miembroId: string | null; curp: string; motivo: string }): Promise<{ ok: true; consulta_id: string } | { ok: false; error: string }> {
  const t3 = createAdminClient().schema('trol3');
  const { data, error } = await t3.rpc('pedir_consulta', { p_persona: args.personaId, p_tipo: 'nss_imss', p_actor: 'asesor', p_actor_id: args.miembroId, p_pagador: 'trol', p_notificar: false, p_motivo: 'buscar NSS para pedir ventanilla', p_forzar: false, p_proveedor: 'jordan_nss' });
  if (error) return { ok: false, error: error.message };
  const res = data as { ok?: boolean; consulta_id?: string; motivo?: string; detalle?: string };
  if (!res?.ok || !res.consulta_id) return { ok: false, error: res?.detalle ?? `Búsqueda de NSS no enviada: ${res?.motivo ?? 'sin motivo'}` };
  try {
    const b = await crearNss({ curp: args.curp });
    await t3.from('consultas').update({ estado: 'en_proceso' }).eq('id', res.consulta_id);
    await t3.rpc('anotar_consulta', { p_consulta: res.consulta_id, p_extra: { jordan_id: b.id, estado_jordan: b.estado, encadenar_ventanilla: true, motivo_ventanilla: args.motivo, enviado_en: new Date().toISOString() } });
    return { ok: true, consulta_id: res.consulta_id };
  } catch (e) {
    return { ok: false, error: await cerrarRechazada(res.consulta_id, e) };
  }
}
