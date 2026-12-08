// ============================================================================
// Cierre de una consulta Jordan (ventanilla, acta o vigencia 219). Lo usan tres caminos que
// tienen que hacer EXACTAMENTE lo mismo: el webhook de Jordan, el cron de
// reconciliación y el botón "Revisar" del asesor. Por eso vive aquí y no en
// la ruta: si cada uno cerrara a su manera, un día uno de los tres mentiría.
//
// Regla: NUNCA se confía en el payload del webhook (hoy no trae firma). Se
// pregunta a Jordan con la llave y se actúa sobre lo que Jordan responde.
// Idempotente: una consulta ya cerrada no se vuelve a tocar.
// ============================================================================
import { createAdminClient } from '@/lib/supabase/admin';
import { guardarPdfGenerado, notificarSisecPdf } from '@/lib/trol3/documentos';
import { JordanError, MXN_POR_CREDITO, pdfActa, pdfNss, pdfVentanilla, pdfVigencia, verActa, verNss, verVentanilla, verVigencia, type TipoActa } from './client';
import { extraerNssDePdf, soloNss } from './nss-pdf';
import { lanzarVentanilla, mensajeJordan } from './ventanilla';

/** Tipos de consulta que cierra este módulo (y que reconcilia el cron). */
export const TIPOS_JORDAN = ['imss_ventanilla', 'acta', 'vigencia_imss', 'nss_imss'] as const;

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Sincronizacion = { ok: boolean; estado: string; cambio: boolean; mensaje: string };

const fechaCdmx = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Mexico_City' });

export async function sincronizarConsultaJordan(consultaId: string): Promise<Sincronizacion> {
  const admin = createAdminClient();
  const t3 = admin.schema('trol3');
  const { data: c } = await t3.from('consultas').select('id,persona_id,tipo,estado,payload_in,proveedor,solicitante_id,created_at').eq('id', consultaId).maybeSingle();
  if (!c) return { ok: false, estado: 'desconocida', cambio: false, mensaje: 'La consulta no existe.' };
  if (!['solicitada', 'en_proceso'].includes(c.estado)) return { ok: true, estado: c.estado, cambio: false, mensaje: 'Ya estaba cerrada.' };
  const pin = (c.payload_in ?? {}) as Record<string, any>;
  const { data: p } = await t3.from('personas').select('curp').eq('id', c.persona_id).maybeSingle();
  const curp = (p?.curp as string | null) ?? 'SIN_CURP';

  const cerrar = async (estado: 'completada' | 'error', resultado: Record<string, unknown>, error: string | null, costoMxn: number | null) => {
    const { error: e } = await t3.rpc('resultado_consulta', { p_consulta: c.id, p_estado: estado, p_datos: {}, p_documentos: [], p_resultado: resultado, p_error: error, p_fecha_dato: null });
    if (e) throw new Error(e.message);
    if (costoMxn != null) await t3.from('consultas').update({ costo: costoMxn }).eq('id', c.id);
  };
  // Mezcla en la base (321): webhook, cron y botón pueden coincidir y ninguno debe pisar lo que anotó el otro.
  const anotar = async (extra: Record<string, unknown>) => {
    await t3.rpc('anotar_consulta', { p_consulta: c.id, p_extra: { ...extra, visto_en: new Date().toISOString() } });
  };

  try {
    if (c.tipo === 'imss_ventanilla') {
      const sid = pin.sid as string | undefined;
      if (!sid) return { ok: false, estado: c.estado, cambio: false, mensaje: 'La consulta no tiene sid de Jordan; no se llegó a enviar.' };
      const v = await verVentanilla(sid);
      if (v.estado === 'recibida' || v.estado === 'en_ventanilla') {
        await anotar({ estado_jordan: v.estado, espera_habil_min: v.espera_habil_min ?? null });
        return { ok: true, estado: 'en_proceso', cambio: false, mensaje: v.estado === 'recibida' ? 'En la cola de Jordan, todavía no entra a ventanilla.' : `En ventanilla (${v.espera_habil_min ?? 0} min hábiles).` };
      }
      if (v.estado === 'lista') {
        const buf = await pdfVentanilla(sid);
        const doc = await guardarPdfGenerado({ personaId: c.persona_id, tipo: 'constancia_semanas', buffer: buf, nombreArchivo: `${curp}_semanas_ventanilla_${fechaCdmx()}.pdf` });
        await t3.from('documentos').update({ consulta_id: c.id }).eq('id', doc.documentoId);
        await cerrar('completada', { sid, espera_habil_min: v.espera_habil_min ?? null, creditos: v.creditos_apartados ?? null, documento_id: doc.documentoId }, null, v.creditos_apartados != null ? v.creditos_apartados * MXN_POR_CREDITO : null);
        // El PDF de ventanilla es la misma constancia de semanas: entra al pipeline que ya lee las que sube el asesor.
        const n = await notificarSisecPdf(c.persona_id, doc.documentoId, doc.path);
        return { ok: true, estado: 'completada', cambio: true, mensaje: n.enviado ? 'PDF guardado y mandado a leer; el expediente se actualiza en unos minutos.' : `PDF guardado; no se pudo mandar a leer (${n.motivo}).` };
      }
      // error | cancelada
      await cerrar('error', { sid, creditos_devueltos: v.creditos_devueltos ?? null }, v.error_message ?? `Jordan: ${v.estado}`, 0);
      return { ok: true, estado: 'error', cambio: true, mensaje: v.error_message ?? `Jordan la marcó ${v.estado}; créditos devueltos.` };
    }

    if (c.tipo === 'acta') {
      const id = pin.jordan_id as string | undefined;
      const tipoActa = pin.tipo_acta as TipoActa | undefined;
      if (!id || !tipoActa) return { ok: false, estado: c.estado, cambio: false, mensaje: 'La consulta no tiene id de Jordan; no se llegó a enviar.' };
      const a = await verActa(id);
      if (a.status === 'QUEUED' || a.status === 'PROCESSING') {
        await anotar({ estado_jordan: a.status });
        return { ok: true, estado: 'en_proceso', cambio: false, mensaje: a.status === 'QUEUED' ? 'En cola en Jordan.' : 'En trámite con el Registro Civil.' };
      }
      if (a.status === 'DONE') {
        const buf = await pdfActa(id);
        const doc = await guardarPdfGenerado({ personaId: c.persona_id, tipo: `acta_${tipoActa}`, buffer: buf, nombreArchivo: `${curp}_acta_${tipoActa}_${fechaCdmx()}.pdf` });
        await t3.from('documentos').update({ consulta_id: c.id }).eq('id', doc.documentoId);
        await cerrar('completada', { jordan_id: id, act_type: a.act_type, charged_amount: a.charged_amount ?? null, documento_id: doc.documentoId }, null, a.charged_amount != null ? a.charged_amount * MXN_POR_CREDITO : null);
        return { ok: true, estado: 'completada', cambio: true, mensaje: 'Acta guardada en Documentos.' };
      }
      await cerrar('error', { jordan_id: id, error_code: a.error_code ?? null }, a.error_message ?? `Jordan: ${a.status}`, 0);
      return { ok: true, estado: 'error', cambio: true, mensaje: a.error_message ?? `Jordan la marcó ${a.status}; sin cobro.` };
    }

    if (c.tipo === 'vigencia_imss') {
      // 219 · Constancia de vigencia de derechos (salud). Sólo asesor: el documento no se le muestra al cliente.
      const id = pin.jordan_id as string | undefined;
      if (!id) return { ok: false, estado: c.estado, cambio: false, mensaje: 'La consulta no tiene id de Jordan; no se llegó a enviar.' };
      const v = await verVigencia(id);
      if (v.status === 'processing') {
        await anotar({ estado_jordan: v.status });
        return { ok: true, estado: 'en_proceso', cambio: false, mensaje: 'Jordan sigue trabajando con el IMSS.' };
      }
      if (v.status === 'completed') {
        const buf = await pdfVigencia(id);
        const doc = await guardarPdfGenerado({ personaId: c.persona_id, tipo: 'constancia_vigencia', buffer: buf, nombreArchivo: `${curp}_vigencia_imss_${fechaCdmx()}.pdf` });
        await t3.from('documentos').update({ consulta_id: c.id, visibilidad: ['trol'] }).eq('id', doc.documentoId);
        await cerrar('completada', { jordan_id: id, nombre_imss: v.nombre ?? null, nss_imss: v.nss ?? null, documento_id: doc.documentoId }, null, 1.5 * MXN_POR_CREDITO);
        return { ok: true, estado: 'completada', cambio: true, mensaje: 'Constancia de vigencia guardada en Documentos (sólo asesor).' };
      }
      // failed: Jordan ya devolvió el crédito.
      await cerrar('error', { jordan_id: id }, v.error ?? 'Jordan: failed', 0);
      return { ok: true, estado: 'error', cambio: true, mensaje: v.error ?? 'El IMSS no entregó la constancia; crédito devuelto.' };
    }

    if (c.tipo === 'nss_imss') {
      // 321 · Búsqueda de NSS por CURP. Si se pidió para una ventanilla, al llegar el NSS la ventanilla sale sola.
      const id = pin.jordan_id as string | undefined;
      if (!id) {
        if (Date.now() - new Date(c.created_at as string).getTime() > 15 * 60 * 1000) {
          await cerrar('error', {}, 'La búsqueda de NSS no llegó a enviarse a Jordan.', 0);
          return { ok: true, estado: 'error', cambio: true, mensaje: 'No llegó a enviarse a Jordan; se cerró sin costo.' };
        }
        return { ok: false, estado: c.estado, cambio: false, mensaje: 'La consulta no tiene id de Jordan; no se llegó a enviar.' };
      }
      const registrar = async (valor: string) => { const { error: e } = await t3.rpc('registrar_nss_consulta', { p_consulta: c.id, p_nss: valor }); if (e) throw new Error(e.message); };
      // Sólo un camino lanza la ventanilla: el primero que la reclama en la base.
      const encadenar = async (nss: string): Promise<string> => {
        if (pin.encadenar_ventanilla !== true) return '';
        const { data: gano } = await t3.rpc('reclamar_cadena_ventanilla', { p_consulta: c.id });
        if (!gano) return '';
        const r = await lanzarVentanilla({ personaId: c.persona_id, miembroId: (c.solicitante_id as string | null) ?? null, curp, nss, motivo: (pin.motivo_ventanilla as string) || 'ventanilla: la consulta automática no pudo' });
        await t3.rpc('anotar_consulta', { p_consulta: c.id, p_extra: r.ok ? { ventanilla_consulta_id: r.consulta_id } : { ventanilla_error: r.error } });
        return r.ok ? ` Ventanilla enviada: Jordan estima ${r.eta_min} min hábiles.` : ` La ventanilla no salió: ${r.error}`;
      };
      const v = await verNss(id);
      let nss = soloNss(v.nss);
      let origen: 'api' | 'pdf' | null = nss ? 'api' : null;
      if (nss) await registrar(nss);
      if (v.estado === 'en_proceso') {
        await anotar({ estado_jordan: v.estado });
        // El NSS puede llegar antes de que Jordan termine: no se espera al PDF para seguir.
        const cadena = nss ? await encadenar(nss) : '';
        return { ok: true, estado: 'en_proceso', cambio: !!cadena, mensaje: nss ? `NSS guardado; Jordan sigue armando la constancia.${cadena}` : 'Jordan sigue buscando el NSS en el IMSS.' };
      }
      if (v.estado === 'lista') {
        let documentoId: string | null = null;
        let notaPdf: string | null = null;
        if (v.pdf_disponible || (!nss && v.pdf_disponible !== false)) {
          try {
            const buf = await pdfNss(id);
            const doc = await guardarPdfGenerado({ personaId: c.persona_id, tipo: 'constancia_nss', buffer: buf, nombreArchivo: `${curp}_nss_imss_${fechaCdmx()}.pdf` });
            await t3.from('documentos').update({ consulta_id: c.id, visibilidad: ['trol'] }).eq('id', doc.documentoId);
            documentoId = doc.documentoId;
            if (!nss) { nss = await extraerNssDePdf(buf); if (nss) { origen = 'pdf'; await registrar(nss); } }
          } catch (e) { notaPdf = mensajeJordan(e); }
        }
        if (nss) {
          const cadena = await encadenar(nss);
          await cerrar('completada', { jordan_id: id, nss_origen: origen, documento_id: documentoId, pdf_nota: notaPdf }, null, (v.creditos_cobrados ?? 1) * MXN_POR_CREDITO);
          return { ok: true, estado: 'completada', cambio: true, mensaje: `NSS encontrado y guardado en Identidad.${cadena}` };
        }
        await cerrar('error', { jordan_id: id, documento_id: documentoId, pdf_nota: notaPdf }, documentoId ? 'Jordan terminó pero no pudimos leer el NSS: está en la constancia (Documentos); captúralo a mano.' : 'Jordan terminó sin entregar el NSS; captúralo a mano.', 0);
        return { ok: true, estado: 'error', cambio: true, mensaje: documentoId ? 'No pudimos leer el NSS de la constancia: ábrela en Documentos y captúralo a mano.' : 'Jordan terminó sin NSS; captúralo a mano.' };
      }
      // error | cancelada: Jordan devuelve el crédito.
      const motivo = v.error_message ?? v.error ?? `Jordan: ${v.estado}`;
      await cerrar('error', { jordan_id: id, error_code: v.error_code ?? null }, motivo, 0);
      return { ok: true, estado: 'error', cambio: true, mensaje: `${motivo} · sin cobro. Captura el NSS a mano para pedir la ventanilla.` };
    }

    return { ok: false, estado: c.estado, cambio: false, mensaje: `Tipo ${c.tipo} no es de Jordan.` };
  } catch (e) {
    // Un fallo aquí NO cierra la consulta: el cron o el asesor vuelven a intentar.
    const msg = e instanceof JordanError ? `${e.message}${e.code ? ` (${e.code})` : ''}` : e instanceof Error ? e.message : String(e);
    await anotar({ ultimo_error_sync: msg });
    return { ok: false, estado: c.estado, cambio: false, mensaje: msg };
  }
}

/** Consultas Jordan abiertas, para el cron. */
export async function consultasJordanAbiertas(limite = 50) {
  const t3 = createAdminClient().schema('trol3');
  const { data } = await t3.from('consultas').select('id,tipo,created_at').in('tipo', [...TIPOS_JORDAN]).in('estado', ['solicitada', 'en_proceso']).order('created_at', { ascending: true }).limit(limite);
  return (data ?? []) as { id: string; tipo: string; created_at: string }[];
}
