'use server';

// ---------------------------------------------------------------------------
// 322 · Captura por asesores de un aliado (claude/134).
//
// Formulario PÚBLICO: quien lo llena es un asesor del aliado, sin sesión. La
// liga (el código del aliado) hace de llave, así que todo corre con la llave de
// servicio y la base decide: el código tiene que ser de un aliado activo con
// `captura_asesores`, y hay tope de altas por hora para que una liga filtrada
// no vacíe sus créditos (trol3.alta_por_asesor).
//
// Lo que el asesor declara (teléfono, si cotiza, saldo, si ya usó su crédito,
// necesidad) se guarda como dicho suyo en referidos.captura. No entra al
// expediente ni al motor: lo verificado llega con las consultas.
// ---------------------------------------------------------------------------

import { revalidatePath } from 'next/cache';
import { t3admin, type Any } from '@/lib/trol3/server';
import { dispararConsultasAliado } from '@/lib/aliado/consultas';

const CURP_RE = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[0-9A-Z]{2}$/;

const EXPLICACION: Record<string, string> = {
  codigo_invalido: 'Esta liga ya no está activa. Pide la liga vigente a tu coordinación.',
  falta_asesor: 'Escribe tu nombre completo: así sabemos de quién es el prospecto.',
  falta_nombre: 'Escribe el nombre completo del prospecto.',
  curp_invalida: 'Esa CURP no tiene la forma correcta (18 caracteres, como viene en su INE).',
  nss_invalido: 'El NSS debe traer 11 dígitos.',
  telefono_invalido: 'El teléfono debe traer 10 dígitos.',
  falta_consentimiento: 'Falta confirmar que el prospecto te autorizó.',
  curp_de_otra_persona: 'Esa CURP y ese NSS no corresponden a la misma persona. Verifícalos con tu prospecto.',
  nss_de_otra_persona: 'Ese NSS ya está registrado con otra CURP. Verifícalo con tu prospecto.',
  telefono_de_otra_persona: 'Esos datos no corresponden a la misma persona. Verifícalos con tu prospecto.',
  sin_creditos: 'Por ahora no hay consultas disponibles para tu empresa. Avisa a tu coordinación para que las recarguen.',
  demasiadas_altas: 'Se registraron muchos prospectos en la última hora. Intenta de nuevo en unos minutos.',
  no_autorizado: 'Esta liga ya no está activa. Pide la liga vigente a tu coordinación.',
};
const explicar = (e: Any) => {
  const raw = String(e?.message ?? e ?? '');
  const clave = Object.keys(EXPLICACION).find((k) => raw.includes(k));
  return clave ? EXPLICACION[clave] : 'No pudimos registrarlo. Intenta de nuevo en un momento.';
};

export type CapturaProspecto = {
  codigo: string;
  asesor: string;
  nombre: string;
  telefono: string;
  curp: string;
  nss?: string | null;
  necesidad?: string | null;
  /** null = no sabe / no se preguntó. */
  cotiza?: boolean | null;
  saldoInfonavit?: number | null;
  usoInfonavit?: boolean | null;
  autoriza: boolean;
  /** Trampa para robots: un humano nunca lo llena. */
  sitio?: string;
};

export async function registrarProspectoPorAsesor(x: CapturaProspecto): Promise<{ ok: boolean; error?: string; aviso?: string }> {
  try {
    if ((x.sitio ?? '').trim()) return { ok: true, aviso: 'Listo.' };

    const codigo = (x.codigo ?? '').trim().toLowerCase().slice(0, 64);
    const asesor = (x.asesor ?? '').replace(/\s+/g, ' ').trim();
    const nombre = (x.nombre ?? '').replace(/\s+/g, ' ').trim();
    const curp = (x.curp ?? '').trim().toUpperCase();
    const nss = (x.nss ?? '').replace(/\D/g, '');
    const tel = (x.telefono ?? '').replace(/\D/g, '').slice(-10);
    if (asesor.length < 3) return { ok: false, error: EXPLICACION.falta_asesor };
    if (nombre.length < 3) return { ok: false, error: EXPLICACION.falta_nombre };
    if (tel.length !== 10) return { ok: false, error: EXPLICACION.telefono_invalido };
    if (!CURP_RE.test(curp)) return { ok: false, error: EXPLICACION.curp_invalida };
    if (nss && nss.length !== 11) return { ok: false, error: EXPLICACION.nss_invalido };
    if (!x.autoriza) return { ok: false, error: EXPLICACION.falta_consentimiento };

    const admin = t3admin();
    const { data: ci } = await admin.from('codigos_invitacion').select('aliado_id,activo').eq('codigo', codigo).maybeSingle();
    const aliadoId = (ci as Any)?.activo ? ((ci as Any).aliado_id as string | null) : null;
    const { data: al } = aliadoId
      ? await admin.from('aliados').select('nombre,empresa,activo,captura_asesores,solo_pension').eq('id', aliadoId).maybeSingle()
      : { data: null };
    const a = al as Any;
    if (!a?.activo || !a?.captura_asesores) return { ok: false, error: EXPLICACION.codigo_invalido };
    const empresa = (a.empresa || a.nombre) as string;
    const soloPension = !!a.solo_pension;

    // La frase completa, no una palomita: es el respaldo de por qué tenemos sus datos.
    const consentimiento =
      `${asesor}, asesor de ${empresa}, declara que ${nombre} lo autorizó a compartir su nombre, teléfono, CURP` +
      `${nss ? ' y NSS' : ''} con El Trol Financiero para consultar su historial ante el IMSS` +
      `${soloPension ? '' : ' y su precalificación de crédito Infonavit'}, y para preparar una propuesta que le presentará ${empresa}.`;

    const saldo = x.saldoInfonavit != null && Number.isFinite(Number(x.saldoInfonavit)) && Number(x.saldoInfonavit) >= 0 ? Math.round(Number(x.saldoInfonavit)) : null;
    const captura: Record<string, unknown> = {};
    const necesidad = (x.necesidad ?? '').trim();
    if (necesidad) captura.necesidad = necesidad.slice(0, 600);
    if (typeof x.cotiza === 'boolean') captura.cotiza = x.cotiza;
    if (saldo != null) captura.saldo_infonavit = saldo;
    if (typeof x.usoInfonavit === 'boolean') captura.uso_infonavit = x.usoInfonavit;

    const { data, error } = await admin.rpc('alta_por_asesor', {
      p_codigo: codigo, p_asesor: asesor, p_nombre: nombre, p_curp: curp, p_nss: soloPension ? null : nss || null,
      p_tel: tel, p_consentimiento: consentimiento, p_captura: captura,
    });
    if (error) return { ok: false, error: explicar(error) };
    const r = data as Any;
    const yaCliente = r?.estado === 'por_revisar';
    await dispararConsultasAliado(r.persona_id as string, (r?.curp as string | null) ?? null, (r?.nss as string | null) ?? null, yaCliente, !soloPension);

    revalidatePath('/aliado');
    revalidatePath('/trabajo/aliados/referidores');
    revalidatePath('/trabajo');
    return {
      ok: true,
      aviso: yaCliente
        ? `Registrado. ${nombre.split(' ')[0]} ya tenía relación con Trol; lo revisamos y le confirmamos a ${empresa}.`
        : `Registrado. Ya estamos consultando su información; ${empresa} recibe su propuesta en un máximo de 24 horas.`,
    };
  } catch (e) {
    return { ok: false, error: explicar(e) };
  }
}
