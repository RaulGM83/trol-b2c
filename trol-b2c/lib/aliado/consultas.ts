// Las consultas que Trol dispara, con su propia llave, cuando un aliado (o uno de sus asesores)
// da de alta a alguien: IMSS con CURP, Infonavit con NSS. Vive aparte de app/aliado/actions.ts
// porque también la usa el formulario público de captura por asesores (322), que no tiene sesión.
import { t3admin } from '@/lib/trol3/server';

export async function dispararConsultasAliado(personaId: string, curp: string | null, nss: string | null, yaCliente: boolean, conInfonavit = true) {
  const admin = t3admin();
  if (curp) {
    const d = await admin.rpc('declarar', { p_persona: personaId, p_campo: 'curp', p_valor: curp, p_actor: 'aliado', p_actor_id: null, p_capa: 'declarado' });
    if (!d.error) {
      await admin.rpc('pedir_consulta', { p_persona: personaId, p_tipo: 'imss_historial', p_actor: 'aliado', p_actor_id: null, p_pagador: 'trol', p_notificar: false, p_motivo: 'alta_aliado', p_forzar: false, p_proveedor: 'jordan' });
    }
  }
  if (conInfonavit && !yaCliente && nss) {
    await admin.rpc('pedir_consulta', { p_persona: personaId, p_tipo: 'infonavit', p_actor: 'sistema', p_actor_id: null, p_pagador: 'trol', p_notificar: false, p_motivo: 'aliado_infonavit', p_forzar: false, p_proveedor: null });
  }
}
