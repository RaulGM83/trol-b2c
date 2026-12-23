import Link from 'next/link';
import { notFound } from 'next/navigation';
import { parseSemillaV2 } from '@trol/pension-core/semilla';
import { createAdminClient } from '@/lib/supabase/admin';
import { leerSerieINPC } from '@/lib/trol3/inpc';
import { requireMiembro, t3, fmtMXN, fmtNum, fmtFecha, fmtHora, fmtFechaHora, CHECK_LABEL, ESTADO_OP_LABEL, type Any } from '@/lib/trol3/server';
import { OportunidadEtapa, EtapaChip, type Motivo, type ProveedorOp, type ProductoGestoria } from '@/components/trol3/OportunidadEtapa';
import { MarcaReferido, DecisionReferido } from '@/components/trol3/MarcaReferido';
import { ExpedienteAcciones, ConsultaForm, NotaForm, CitaForm, SaldoInfonavitAccion, ReprocesarConsulta, type UltimaConsulta, type Proveedor } from '@/components/trol3/ExpedienteAcciones';
import { DatosTabla, type DatoRow } from '@/components/trol3/DatosTabla';
import { CredencialInfonavit } from '@/components/trol3/CredencialInfonavit';
import { ContactoEditable } from '@/components/trol3/ContactoEditable';
import { AlternoBloque, VentanillaBloque, ActasBloque, VigenciaBloque, type ConsultaJordan, type ServicioInfo } from '@/components/trol3/JordanOnDemand';
import { AgendarBoton, type LinkCitas } from '@/components/trol3/Citas';
import { ReunionesPanel, type ReunionRow } from '@/components/trol3/Reuniones';
import { ventanillaEstado, actasEstado, horarioLegible, MXN_POR_CREDITO, type EstadoServicio } from '@/lib/jordan/client';
import { ChecklistOportunidad, type ItemChecklist } from '@/components/trol3/ChecklistOportunidad';
import { DocumentosPanel } from '@/components/trol3/DocumentosPanel';
import { CompartirLinks } from '@/components/trol3/CompartirLinks';
import { DiagnosticoBasico } from '@/components/trol3/DiagnosticoBasico';
import { HistorialLaboral } from '@/components/trol3/HistorialLaboral';
import { MesaViraal } from '@/components/trol3/MesaViraal';
import { BeneficiosPanel } from '@/components/trol3/BeneficiosPanel';
import { CobroPanel } from '@/components/trol3/CobroPanel';
import { RegistroRapido, ActivarCard, PropuestaForm, type Puede } from '@/components/trol3/RelacionPanel';
import { AsesoriaSesion } from '@/components/trol3/AsesoriaSesion';
import { CarrilCard, DatosClaveCard, SesionCard, AgregarOportunidad, type CitaMini, type OpinionAfore } from '@/components/trol3/RelacionExtras';
import type { FilaCarril } from '@/components/trol3/CarrilAcciones';
import type { OrigenPersona } from '@/app/trabajo/actions';
import type { VistaAsesoria } from '@/lib/trol3/asesoria';
import { CalculadoraClient, type SaldosCorregidos } from '@/components/portal/calculadora-client';
import { AsesoriaInfonavit, type Proyecto, type SupuestosGlobales, type AsesoriaGuardada } from '@/components/trol3/AsesoriaInfonavit';
import { titularDesdeExpediente, extrasInfonavit, cotizaParaInfonavit } from '@/lib/infonavit/prefill';
import { cargarCotizacionInicial } from '@/lib/infonavit/cotizacion-inicial-server';
import { CotizacionInicialCard } from '@/components/trol3/CotizacionInicialCard';
import { FichaPrevia } from '@/components/trol3/FichaPrevia';
import type { FichaPreviaData } from '@/lib/trol3/ficha';
import { EtapaInfonavit } from '@/components/trol3/EtapaInfonavit';
import { TareasPanel, type Tarea } from '@/components/trol3/TareasPanel';
import { DiagnosticoPanel, type AsesoriaOpcion, type DiagnosticoRow, type EscenarioCerradoOpcion } from '@/components/trol3/DiagnosticoPanel';
import type { Feedback, InstruccionesVigentes } from '@/components/trol3/AfinarRedactor';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }) {
  try {
    const { data } = await t3().from('personas').select('nombre,apellidos').eq('id', params.id).maybeSingle();
    const n = [data?.nombre, data?.apellidos].filter(Boolean).join(' ');
    return { title: n ? `${n} · Trol` : 'Expediente · Trol' };
  } catch { return { title: 'Expediente · Trol' }; }
}

// 189 · Tres pestañas de trabajo y un "Más" (claude/85, 86): Relación (la portada) · Asesoría (con
// su paso 0) · Trámite (oportunidades, documentos). Lo demás —los datos completos, las herramientas
// sueltas, la bitácora— sigue ahí pero fuera de la experiencia. Viraal ya no es pestaña: la mesa
// de financiamiento es trabajo de back (sigue respondiendo a ?tab=viraal para los links viejos).
const GRUPO_TAB: Record<string, string> = { oportunidades: 'Trámite' };
const TABS_PRINCIPALES: [string, string][] = [['relacion', 'Relación'], ['asesoria', 'Asesoría'], ['oportunidades', 'Oportunidades'], ['documentos', 'Documentos y beneficios']];
const TABS_MAS: [string, string][] = [['resumen', 'Datos completos'], ['calculadoras', 'Calculadoras'], ['infonavit', 'Infonavit'], ['diagnostico', 'Diagnóstico'], ['bitacora', 'Bitácora']];

export default async function Expediente({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string; paso?: string } }) {
  const m = await requireMiembro();
  const db = t3();
  const [{ data: e }, { data: campos }, { data: datos }, { data: ck }, { data: ops }, { data: cat }, { data: consultas }, { data: docs }, { data: inter }, { data: contactos }, { data: citas }, { data: miembros }, { data: puntos }] = await Promise.all([
    db.from('v_expediente').select('*').eq('persona_id', params.id).maybeSingle(),
    db.from('catalogo_campos').select('*').order('orden'),
    db.from('v_mejor_dato').select('*').eq('persona_id', params.id),
    db.from('checklist_items').select('*').eq('persona_id', params.id),
    db.from('oportunidades').select('*').eq('persona_id', params.id).order('valor_estimado', { ascending: false, nullsFirst: false }),
    db.from('catalogo_oportunidades').select('*'),
    db.from('consultas').select('*').eq('persona_id', params.id).order('created_at', { ascending: false }).limit(15),
    db.from('documentos').select('*').eq('persona_id', params.id).order('created_at', { ascending: false }),
    db.from('interacciones').select('*').eq('persona_id', params.id).order('created_at', { ascending: false }).limit(40),
    db.from('contactos').select('*').eq('persona_id', params.id),
    db.from('citas').select('*').eq('persona_id', params.id).order('inicio', { ascending: false }).limit(5),
    db.from('miembros').select('id,nombre,email,roles').eq('activo', true),
    db.from('puntos').select('tipo,puntos,expira_at').eq('persona_id', params.id),
  ]);
  // Jordan on demand (132): horario y precio se leen de Jordan al pintar; si no
  // responde, el botón queda apagado con aviso en vez de fingir que está abierto.
  const infoServicio = async (f: () => Promise<EstadoServicio>, fallbackCosto: number | null): Promise<ServicioInfo | null> => {
    try { const e = await f(); return { abierto: !!e.abierto, horario: horarioLegible(e), costo: e.costo_creditos != null ? e.costo_creditos * MXN_POR_CREDITO : fallbackCosto }; } catch { return null; }
  };
  const [{ data: ultimaImss }, { data: proveedores }, { data: consultasJordan }] = await Promise.all([
    db.from('v_ultima_consulta_imss').select('*').eq('persona_id', params.id).maybeSingle(),
    db.from('proveedores').select('codigo,nombre,costo_unitario').eq('activo', true),
    db.from('consultas').select('id,tipo,estado,error,created_at,completed_at,payload_in').eq('persona_id', params.id).in('tipo', ['imss_ventanilla', 'acta', 'vigencia_imss', 'nss_imss', 'imss_alterno']).order('created_at', { ascending: false }).limit(20),
  ]);
  const costoProv = (codigo: string) => { const x = (proveedores ?? []).find((p: Any) => p.codigo === codigo); return x?.costo_unitario == null ? null : Number(x.costo_unitario); };
  const [svcVentanilla, svcActas, { data: linkCitas }, { data: reuniones }] = await Promise.all([infoServicio(ventanillaEstado, costoProv('jordan_ventanilla')), infoServicio(actasEstado, costoProv('jordan_actas')), db.rpc('link_citas_para', { p_persona: params.id }), db.from('v_reuniones').select('*').eq('persona_id', params.id).order('inicio', { ascending: false }).limit(6)]);
  const cj = (consultasJordan ?? []) as ConsultaJordan[];
  const ventanillaAbierta = cj.find((c) => c.tipo === 'imss_ventanilla' && ['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  const ventanillaUltima = cj.find((c) => c.tipo === 'imss_ventanilla' && !['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  // 321 · búsqueda de NSS (para poder pedir ventanilla sin tenerlo) y si el titular ya aceptó el aviso.
  const nssAbierta = cj.find((c) => c.tipo === 'nss_imss' && ['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  const nssUltima = cj.find((c) => c.tipo === 'nss_imss' && !['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  // 326 · servicio alterno de semanas (sólo CURP): va antes de ventanilla.
  const alternoAbierta = cj.find((c) => c.tipo === 'imss_alterno' && ['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  const alternoUltima = cj.find((c) => c.tipo === 'imss_alterno' && !['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  const { count: avisosAceptados } = await db.from('aceptaciones_aviso').select('id', { count: 'exact', head: true }).eq('persona_id', params.id);
  const actasAbiertas = cj.filter((c) => c.tipo === 'acta' && ['solicitada', 'en_proceso'].includes(c.estado));
  const actasUltimas = cj.filter((c) => c.tipo === 'acta' && !['solicitada', 'en_proceso'].includes(c.estado));
  // 219 · constancia de vigencia de derechos (salud): sólo asesor.
  const vigenciaAbierta = cj.find((c) => c.tipo === 'vigencia_imss' && ['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  const vigenciaUltima = cj.find((c) => c.tipo === 'vigencia_imss' && !['solicitada', 'en_proceso'].includes(c.estado)) ?? null;
  // ¿Quién lo trajo? El % de la venta sólo importa si es de un aliado (124), y
  // la marca de quién lo refirió va en la cabecera (125). El primero manda: si
  // alguien más comparte su link después, no le quita el cliente a quien lo
  // presentó.
  const { data: refAliado } = await db
    .from('referidos')
    .select('id,estado,aliado_id,creado_en')
    .eq('persona_id', params.id)
    .order('creado_en', { ascending: true })
    .limit(1);
  const referido = ((refAliado ?? []) as Any[])[0] ?? null;
  const conAliado = referido?.estado === 'atribuido';
  const { data: aliadoRef } = referido
    ? await db.from('aliados').select('nombre').eq('id', referido.aliado_id).maybeSingle()
    : { data: null };
  const [{ data: legacyDocs }, { data: credenciales }, { data: ckOp }, { data: ckCat }] = await Promise.all([
    db.rpc('estado_docs_legacy', { p_persona: params.id }),
    db.rpc('credencial_estado', { p_persona: params.id }),
    db.from('oportunidad_checklist').select('id,oportunidad_id,item_id,estado').eq('persona_id', params.id),
    db.from('checklist_catalogo').select('id,item,detalle,quien,orden'),
  ]);
  // Checklist por oportunidad (090): items del avance + su definición del catálogo, por oportunidad.
  const ckCatMap = new Map(((ckCat ?? []) as Any[]).map((c) => [c.id, c]));
  const ckPorOp = new Map<string, ItemChecklist[]>();
  for (const row of (ckOp ?? []) as Any[]) {
    const c = ckCatMap.get(row.item_id); if (!c) continue;
    const arr = ckPorOp.get(row.oportunidad_id) ?? [];
    arr.push({ id: row.id, item: c.item, detalle: c.detalle ?? null, quien: c.quien, estado: row.estado, orden: c.orden } as Any);
    ckPorOp.set(row.oportunidad_id, arr);
  }
  for (const arr of ckPorOp.values()) arr.sort((a: Any, b: Any) => a.orden - b.orden);
  const { data: productosGestoria } = await db.from('catalogo_productos_gestoria').select('codigo,nombre,honorario_default,costo_default').eq('activo', true).order('orden');
  const productos = ((productosGestoria ?? []) as Any[]).map((x) => ({ codigo: x.codigo, nombre: x.nombre, honorario_default: Number(x.honorario_default), costo_default: Number(x.costo_default) })) as ProductoGestoria[];
  const productoSugerido = (codigo: string) => { const c = catMap.get(codigo) as Any; return c?.producto && productos.some((x) => x.codigo === c.producto) ? (c.producto as string) : null; };
  const [{ data: motivosPerdida }, { data: provsOp }, { data: opHist }] = await Promise.all([
    db.from('catalogo_motivos_perdida').select('codigo,nombre').eq('activo', true).order('orden'),
    db.from('catalogo_proveedores').select('codigo,nombre,lineas').eq('activo', true).order('orden'),
    db.from('oportunidad_historial').select('oportunidad_id,estado_anterior,estado_nuevo,motivo_perdida,proveedor,nota,origen,created_at,actor_id').eq('persona_id', params.id).order('created_at', { ascending: false }).limit(60),
  ]);
  const motivoNombre = new Map(((motivosPerdida ?? []) as Motivo[]).map((x) => [x.codigo, x.nombre]));
  const provOpNombre = new Map(((provsOp ?? []) as ProveedorOp[]).map((x) => [x.codigo, x.nombre]));
  const histPorOp = new Map<string, Any[]>();
  for (const h of (opHist ?? []) as Any[]) { const a = histPorOp.get(h.oportunidad_id) ?? []; a.push(h); histPorOp.set(h.oportunidad_id, a); }
  const miembroNombre = (id: string | null) => (miembros ?? []).find((x: Any) => x.id === id)?.nombre ?? null;
  const [{ data: prodsCobro }, { data: bens }, { data: catBen }, { data: catDocs }] = await Promise.all([db.from('productos').select('codigo,nombre,precio_mxn,tipo').eq('activo', true).gt('precio_mxn', 0).order('precio_mxn'), db.from('beneficios').select('*').eq('persona_id', params.id).order('created_at', { ascending: false }), db.from('catalogo_beneficios').select('codigo,nombre').order('orden'), db.from('catalogo_documentos').select('tipo,nombre,formatos,parseable').eq('sube_asesor', true).order('orden')]);
  if (!e) notFound();
  const catMap = new Map((cat ?? []).map((c: Any) => [c.codigo, c]));
  const { data: personaMeta } = await db.from('personas').select('created_at').eq('id', params.id).maybeSingle();
  // 210 · Relación completa (claude/95): carril, quién lo trajo, aliados para corregirlo, costo de actualizar el IMSS.
  const [{ data: carrilRaw }, { data: origenRaw }, { data: aliadosRaw }, { data: opinionRaw }] = await Promise.all([
    db.rpc('carril_de', { p: params.id }),
    searchParams.tab == null || searchParams.tab === 'relacion' ? db.rpc('origen_de', { p_persona: params.id }) : Promise.resolve({ data: null }),
    searchParams.tab == null || searchParams.tab === 'relacion' ? db.from('aliados').select('id,nombre').eq('activo', true).order('nombre') : Promise.resolve({ data: [] }),
    // 216 · lo que opina de su AFORE.
    db.from('opiniones_afore').select('afore,atencion,asesoria,recomendaria,comentario,actualizado_en').eq('persona_id', params.id).maybeSingle(),
  ]);
  const opinionAfore = (opinionRaw ?? null) as OpinionAfore | null;
  const origenPersona = (origenRaw ?? null) as OrigenPersona | null;
  const aliadosLista = ((aliadosRaw ?? []) as { id: string; nombre: string }[]);
  const datosMap = new Map((datos ?? []).map((d: Any) => [d.campo, d]));
  const rows: DatoRow[] = (campos ?? []).filter((c: Any) => c.campo !== 'semilla').map((c: Any) => { const d = datosMap.get(c.campo); return { campo: c.campo, nombre: c.nombre, tipo: c.tipo, grupo: c.grupo, opciones: c.opciones ?? null, valor: d?.valor ?? null, capa: d?.capa, proveedor: d?.proveedor, origen_tipo: d?.origen_tipo, obtenido_en: d?.obtenido_en, vigente: d?.vigente }; });
  // Edad actual: derivada de la fecha de nacimiento, SIEMPRE a hoy y con un
  // decimal. `v_expediente.edad` la trunca a años enteros con EXTRACT, y a los
  // 60+ ese decimal es justo el que decide una ventana de Mod 40 o un mes de
  // retroactivo. No confundir con `edad_base`/`edad_maxima`, que son la edad
  // DEL ESCENARIO y sí se quedan congeladas.
  const edadDecimal = e.fecha_nacimiento
    ? Math.trunc(((Date.now() - new Date(e.fecha_nacimiento as string).getTime()) / 86_400_000 / 365.25) * 10) / 10
    : (e.edad ?? null);
  {
    const i = rows.findIndex((r) => r.campo === 'fecha_nacimiento');
    rows.splice(i < 0 ? rows.length : i + 1, 0, { campo: 'edad_actual', nombre: 'Edad actual', tipo: 'number', grupo: 'identidad', opciones: null, valor: edadDecimal, soloLectura: true } as DatoRow);
    if (personaMeta?.created_at) {
      rows.splice(i < 0 ? rows.length : i + 2, 0, { campo: 'fecha_registro', nombre: 'Registrado el', tipo: 'date', grupo: 'identidad', opciones: null, valor: String(personaMeta.created_at).slice(0, 10), soloLectura: true } as DatoRow);
    }
  }
  const cabecera = (miembros ?? []).find((x: Any) => x.id === e.cabecera_id);
  const saldoPuntos = (puntos ?? []).reduce((s: number, p: Any) => s + (p.tipo === 'abono' ? p.puntos : -p.puntos), 0);
  const tel = (contactos ?? []).find((c: Any) => c.tipo === 'telefono' && c.principal) ?? (contactos ?? []).find((c: Any) => c.tipo === 'telefono');
  const email = (contactos ?? []).find((c: Any) => c.tipo === 'email');
  const alertas = (ck ?? []).filter((c: Any) => c.estado === 'alerta');
  const opsAbiertas = (ops ?? []).filter((o: Any) => !['no_aplica', 'perdida', 'ganada'].includes(o.estado));
  const opsCerradas = (ops ?? []).filter((o: Any) => ['no_aplica', 'perdida', 'ganada'].includes(o.estado));
  const semilla = parseSemillaV2(datosMap.get('semilla')?.valor);
  // Límite de inscripción a Mod 40: el MEJOR dato del expediente. trol3 ya
  // corrigió ahí la ventana de 12 meses del art. 220 (la semilla trae los 5
  // años del 219), así que la calculadora tiene que leerlo de aquí y no
  // recalcularlo distinto — una sola verdad.
  const limiteMod40 = (() => {
    const v = datosMap.get('limite_inscripcion_mod40')?.valor;
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
  })();
  // claude/106 · Régimen de Mod 40 (acuerdo DOF 21-oct-2026): lo escribe el
  // motor n8n v5.8 en `datos` (mod40_regimen, mod40_sbc_tope, mod40_permitida).
  const regMod40 = (datosMap.get('mod40_regimen')?.valor as string | undefined) ?? null;
  const topeMod40 = Number(datosMap.get('mod40_sbc_tope')?.valor);
  const mod40Permitida = datosMap.get('mod40_permitida')?.valor as boolean | undefined;
  const mod40Mini = regMod40 == null
    ? (e.mod40_retro_aplica == null ? '—' : 'pendiente de recalcular')
    : regMod40 === 'anterior'
      ? `Inscrito desde antes del 22-oct · ${Number.isFinite(topeMod40) ? fmtMXN(topeMod40) + '/día' : ''}`
      : mod40Permitida === false
        ? 'No puede (Mod 10 previa, derechos perdidos o ventana vencida)'
        : `Hacia adelante · tope ${Number.isFinite(topeMod40) ? fmtMXN(topeMod40) + '/día' : '—'}`;
  // Saldos corregidos por el asesor (portal) viven en public.clientes.saldos_corregidos
  let saldosCorregidos: SaldosCorregidos | null = null;
  let mod40AplicaLegacy: boolean | null = null;
  let historialLaboral: Any[] = [];
  let codigoReferido: string | null = null;
  if (e.legacy_cliente_id) {
    const admin = createAdminClient();
    const { data: cl } = await admin.from('clientes').select('saldos_corregidos, mod40_retro_hoy, mod40_retro_futuro, calculo_pensional, codigo_referido').eq('id', e.legacy_cliente_id).maybeSingle();
    saldosCorregidos = (cl?.saldos_corregidos as SaldosCorregidos | null) ?? null;
    mod40AplicaLegacy = cl ? cl.mod40_retro_hoy === 'true' || cl.mod40_retro_futuro === 'true' : null;
    historialLaboral = ((cl?.calculo_pensional as { historial?: Any[] } | null)?.historial as Any[]) ?? [];
    codigoReferido = (cl?.codigo_referido as string | null) ?? null;
    if (!codigoReferido) {
      const { data: cod } = await admin.schema('trol3').rpc('codigo_referido', { p_cliente: e.legacy_cliente_id });
      codigoReferido = (cod as string) ?? null;
    }
  }
  // Sin espejo legacy la historia laboral vive en la propia semilla de trol3.
  // Sin ella no se puede clasificar la última baja y la Mod 40 avisa que no
  // pudo confirmar la modalidad, en vez de inventar una ventana.
  if (historialLaboral.length === 0) {
    const h = (datosMap.get('semilla')?.valor as { historial?: Any[] } | undefined)?.historial;
    if (Array.isArray(h)) historialLaboral = h;
  }
  // ---- Asesoría Infonavit: la pestaña abre con saldo arriba del umbral y cotizando.
  // El crédito vigente NO bloquea: aparece como señal dentro de la pestaña.
  const { data: supRow } = await db.from('infonavit_supuestos').select('*').eq('id', 'default').maybeSingle();
  const supInfonavit = (supRow ?? null) as SupuestosGlobales | null;
  const umbralInfonavit = Number(supInfonavit?.saldo_min_asesoria ?? 100000);
  // Los términos comerciales del Rescate Infonavit (112) viajan a la
  // calculadora Ley 97: el precio lo fija el negocio en /trabajo/proyectos, no
  // una constante del motor.
  const rescateSupuestos = supRow
    ? {
        sinCostoDesde: Number((supRow as Any).rescate_sin_costo_desde),
        costoPct: Number((supRow as Any).rescate_costo_pct),
      }
    : null;
  // 298 · Cotiza según Infonavit (Precalix) y, sin ese dato, según el IMSS. Carlos Almazán (4-nov): SISEC
  // 'desempleado' del 22-oct, Precalix 'relación vigente' del 30-oct → la pestaña no abría y no había propuesta.
  const relInf = datosMap.get('relacion_laboral_vigente');
  const relacionInfonavit: boolean | null = relInf?.capa === 'validado' && typeof relInf?.valor === 'boolean' ? relInf.valor : null;
  const cotizaInf = cotizaParaInfonavit(relacionInfonavit, e.status_empleo ?? null);
  // 324 · Ya no hace falta cotizar: quien no cotiza se asesora con Infonavit + crédito bancario. Basta el saldo.
  const aplicaInfonavit = Number(e.saldo_infonavit ?? 0) > umbralInfonavit;
  let proyectosInf: Proyecto[] = [];
  let historialInf: AsesoriaGuardada[] = [];
  let baseInfonavit: ReturnType<typeof titularDesdeExpediente> | null = null;
  // El historial se muestra aunque la pestaña ya no aplique: si en su momento se le
  // presentó una propuesta, tiene que seguir siendo consultable.
  {
    const { data: ases } = await db.from('infonavit_asesorias')
      .select('id,created_at,persona_id,cotitular_persona_id,proyecto_id,miembro_id,mejor_horizonte,horizonte,ventaja_corte,efectivo,credito,nota,nombre,entrada->proyecto->>ficha_url')
      .or(`persona_id.eq.${params.id},cotitular_persona_id.eq.${params.id}`)
      .is('archivada_at', null)
      .order('created_at', { ascending: false }).limit(20);
    const filas = (ases ?? []) as Any[];
    if (filas.length) {
      const proyIds = [...new Set(filas.map((a) => a.proyecto_id).filter(Boolean))];
      const persIds = [...new Set(filas.flatMap((a) => [a.persona_id, a.cotitular_persona_id]).filter((x) => x && x !== params.id))];
      const [{ data: proyNom }, { data: persNom }] = await Promise.all([
        proyIds.length ? db.from('proyectos_inmobiliarios').select('id,desarrollo,ficha_url').in('id', proyIds) : Promise.resolve({ data: [] as Any[] }),
        persIds.length ? db.from('personas').select('id,nombre,apellidos').in('id', persIds) : Promise.resolve({ data: [] as Any[] }),
      ]);
      const pmap = new Map(((proyNom ?? []) as Any[]).map((x) => [x.id, x.desarrollo]));
      const fmap = new Map(((proyNom ?? []) as Any[]).map((x) => [x.id, x.ficha_url ?? null]));
      const nmap = new Map(((persNom ?? []) as Any[]).map((x) => [x.id, [x.nombre, x.apellidos].filter(Boolean).join(' ')]));
      historialInf = filas.map((a) => {
        const esCotitular = a.cotitular_persona_id === params.id;
        const otro = esCotitular ? a.persona_id : a.cotitular_persona_id;
        return {
          id: a.id, created_at: a.created_at, mejor_horizonte: a.mejor_horizonte,
          ventaja_corte: a.ventaja_corte, credito: a.credito,
          desarrollo: pmap.get(a.proyecto_id) ?? null,
          miembro: (miembros ?? []).find((x: Any) => x.id === a.miembro_id)?.nombre ?? null,
          cotitular_nombre: otro ? nmap.get(otro) ?? null : null,
          es_cotitular: esCotitular, nota: a.nota ?? null,
          nombre: a.nombre ?? null, horizonte: a.horizonte ?? a.mejor_horizonte ?? null,
          efectivo: a.efectivo ?? null,
          // 232 · la ficha que vio el cliente (congelada al guardar); si no la hay, la del catálogo.
          ficha_url: (a.ficha_url as string | null) ?? fmap.get(a.proyecto_id) ?? null,
        };
      });
    }
  }
  // Sin semilla también se arma: el adaptador dice qué falta y la pestaña lo pide.
  if (aplicaInfonavit && supInfonavit) {
    const { data: proys } = await db.from('proyectos_inmobiliarios').select('*').eq('disponible', true).order('clave');
    proyectosInf = (proys ?? []) as Proyecto[];
    baseInfonavit = titularDesdeExpediente({
      semilla,
      ley: e.ley ?? null,
      fechaNacimiento: e.fecha_nacimiento ?? null,
      statusEmpleo: e.status_empleo ?? null,
      salarioDiario: datosMap.get('salario_diario')?.valor == null ? null : Number(datosMap.get('salario_diario')?.valor),
      saldoInfonavit: e.saldo_infonavit == null ? null : Number(e.saldo_infonavit),
      saldoEsReportado: e.saldo_infonavit_capa === 'declarado' || e.saldo_infonavit_capa === 'validado',
      creditoVigente: e.credito_infonavit ?? null,
      relacionLaboralVigente: relacionInfonavit,
      mesesCotizandoDefault: Number(supInfonavit.meses_cotizando_default ?? 60),
      ingresoRealMensual: datosMap.get('ingreso_mensual')?.valor == null ? null : Number(datosMap.get('ingreso_mensual')?.valor),
      deduccionesUsadas: datosMap.get('deducciones_personales_anuales')?.valor == null ? null : Number(datosMap.get('deducciones_personales_anuales')?.valor),
      ...extrasInfonavit(datosMap as Map<string, { valor?: unknown; capa?: string | null }>, e.curp),
    });
  }
  const verTabInfonavit = aplicaInfonavit || historialInf.length > 0;
  // 276 · Cotización inicial (18 y 60 meses) para compartir sin abrir la calculadora.
  const cotInicial = searchParams.tab === 'infonavit' ? await cargarCotizacionInicial(params.id) : null;
  // 282 · Etapa de la operación Infonavit y, si lo trajo un broker, su nombre.
  const opInf = ((ops ?? []) as Any[]).find((o) => ['compra_inmueble', 'inversion_inmueble'].includes(o.codigo) && !['no_aplica', 'perdida'].includes(o.estado)) ?? null;
  const brokerInf = searchParams.tab === 'infonavit' && opInf
    ? ((await db.from('referidos').select('aliados(nombre,programa_infonavit)').eq('persona_id', params.id).eq('estado', 'atribuido').limit(1).maybeSingle()).data as Any)?.aliados
    : null;
  // 285 · Inmuebles para asignar al trámite (incluye los ya no disponibles: hay casas colocadas).
  const proyTramite = searchParams.tab === 'infonavit' && opInf
    ? (((await db.from('proyectos_inmobiliarios').select('id,desarrollo,nombre_comercial,zona').order('desarrollo')).data ?? []) as Any[])
        .map((p) => ({ id: p.id as string, nombre: `${p.desarrollo}${p.zona ? ` · ${String(p.zona).split(',')[0]}` : ''}` }))
    : [];
  const MAS: [string, string][] = TABS_MAS.filter(([t]) => t !== 'infonavit' || verTabInfonavit);
  const TABS: [string, string][] = [...TABS_PRINCIPALES, ...MAS, ['viraal', 'Viraal']];
  const tab = TABS.some(([t]) => t === searchParams.tab) ? (searchParams.tab as string) : 'relacion';
  const enMas = MAS.find(([t]) => t === tab) ?? null;
  // 167 · La misma parada que el cliente ve en su cuenta, y si hoy se le puede mandar plantilla.
  const [{ data: paradaCli }, { data: puedePl }, { data: perRel }] = await Promise.all([
    db.rpc('parada_cliente', { p_persona: params.id }),
    db.rpc('puede_plantilla', { p_persona: params.id }),
    db.from('personas').select('tako_visto_en, app_visto_en').eq('id', params.id).maybeSingle(),
  ]);
  const pa = (paradaCli ?? null) as Any | null;
  // 168 · La asesoría en cinco pasos: una sola lectura, la misma que usa /presentar.
  const vistaAsesoria = tab === 'asesoria' ? (((await db.rpc('asesoria_vista', { p_persona: params.id })).data ?? null) as VistaAsesoria | null) : null;
  // 189 · Relación enseña si está listo para asesorar (los cinco del paso 0).
  // 307 · Ficha previa: una sola llamada trae todo lo de la portada de Relación (incluye el n/5 del paso 0).
  const fichaRel = tab === 'relacion' ? (((await db.rpc('ficha_previa', { p_persona: params.id })).data ?? null) as FichaPreviaData | null) : null;
  const baseRel = fichaRel ? { listos: fichaRel.afore.listos, total: fichaRel.afore.total } : null;
  // La propuesta inicial Infonavit solo se arma si ya hay precalificación.
  const cotRel = fichaRel?.infonavit?.al ? await cargarCotizacionInicial(params.id) : null;
  const pasoInicial = searchParams.paso != null && /^[0-5]$/.test(searchParams.paso) ? Number(searchParams.paso) : null;
  const chatAbierto = !!(perRel as Any)?.tako_visto_en && Date.now() - new Date((perRel as Any).tako_visto_en).getTime() < 24 * 3600e3;

  const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://app.trol.mx';
  // Link legible del expediente (nombre-últimos4tel), como el de referidos; /e/ acepta slug o uuid.
  const { data: slugExp } = await db.rpc('slug_expediente', { p_persona: e.persona_id });
  const urlExpediente = `${SITE}/e/${(slugExp as string | null) ?? e.persona_id}?c=bot`;
  // Link mágico directo a /mi (081): entra sin OTP, 7 días / 25 usos. Sólo
  // debe mandarse al WhatsApp del propio cliente (poseerlo = teléfono validado).
  const { data: miLink } = await db.rpc('mi_link_asesor', { p_persona: e.persona_id });
  const urlReferido = codigoReferido ? `${SITE}/i/${codigoReferido}` : null;
  // Los compromisos con este cliente (114). Van en el Resumen, no escondidos
  // en una pestaña: si alguien le prometió algo, es lo primero que hay que ver
  // al abrir su expediente.
  const { data: tareasCliente } = await db
    .from('v_tareas')
    .select('id,persona_id,persona_nombre,titulo,detalle,responsable_id,responsable_nombre,vence_el,estado,origen,origen_id,vencida,dias_para_vencer,hecha_en,nota_cierre')
    .eq('persona_id', params.id)
    .order('vence_el', { ascending: true, nullsFirst: false })
    .limit(50);

  // El diagnóstico avanzado (115): el último de esta persona y los escenarios
  // cerrados sobre los que puede escribirse. Se trae el contenido completo
  // porque la pestaña lo edita; la vista sólo sirve para listar.
  const [{ data: diagRow }, { data: escsCerrados }] = await Promise.all([
    db.from('diagnosticos')
      .select('id,estado,escenario_ids,asesoria_ids,redactor,motor_version,prompt_version,instrucciones_version,ensayo,creado_en,actualizado_en,entregado_en,contenido,creado_por,autor_tipo,autor_aliado_id,elaborado_por,revision_pedida_en,revisado_en')
      .eq('persona_id', params.id)
      .order('creado_en', { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from('v_escenarios_cerrados')
      .select('id,tipo,creado_en,creado_por_nombre,motor_actual,resumen,autor_tipo,autor_aliado_nombre')
      .eq('persona_id', params.id)
      .order('creado_en', { ascending: false })
      .limit(20),
  ]);

  // 302d · Si el diagnóstico lo hizo un aliado, se dice quién (etiqueta "Hecho por …").
  const aliadosNombre = new Map<string, string>();
  if ((diagRow as Any)?.autor_aliado_id) {
    const { data: al } = await db.from('aliados').select('id,nombre').eq('id', (diagRow as Any).autor_aliado_id).maybeSingle();
    if (al) aliadosNombre.set((al as Any).id, (al as Any).nombre);
  }

  // Afinar el redactor (117) es de quien responde por el producto. El RLS ya lo
  // impide de todos modos: esto sólo evita enseñar una puerta que no abre.
  const esAdmin = (m.roles ?? []).includes('admin');
  let feedbackDiag: Feedback[] = [];
  let instruccionesVigentes: InstruccionesVigentes = null;
  if (esAdmin && diagRow) {
    const [{ data: fb }, { data: vig }] = await Promise.all([
      db.from('diagnostico_feedback')
        .select('id,seccion,comentario,instruccion,estado,promovida_version,creado_en')
        .eq('diagnostico_id', (diagRow as Any).id)
        .order('creado_en', { ascending: false }),
      db.from('redactor_instrucciones').select('version,texto,nota').eq('activa', true).maybeSingle(),
    ]);
    feedbackDiag = (fb ?? []) as Feedback[];
    instruccionesVigentes = vig
      ? { version: Number((vig as Any).version), texto: String((vig as Any).texto), nota: (vig as Any).nota ?? null }
      : null;
  }

  const { data: viraalAut } = await db.from('viraal_autorizaciones').select('*').eq('persona_id', params.id).order('created_at', { ascending: false }).limit(50);
  const viraalHist = (viraalAut ?? []).map((a: Any) => ({ ...a, miembro: (miembros ?? []).find((x: Any) => x.id === a.miembro_id)?.nombre ?? null }));
  // Los datos a utilizar viven en dos lados: el jsonb que escribe la
  // calculadora y la capa declarada de trol3.datos, que es donde caen las
  // ediciones hechas en la tabla del expediente. Manda el jsonb, porque es lo
  // último que el asesor tecleó en la calculadora; lo que falte se rellena con
  // el dato declarado para que ninguna captura se pierda de vista.
  const num = (c: string): number | undefined => {
    const v = datosMap.get(c)?.valor;
    const n = v == null ? NaN : Number(v);
    return Number.isFinite(n) ? n : undefined;
  };
  saldosCorregidos = {
    rcv97: num('saldo_rcv97'),
    infonavit: num('saldo_infonavit'),
    disponible_afore: num('disponible_afore'),
    ahorro_voluntario: num('ahorro_voluntario'),
    ahorro_voluntario_mensual: num('ahorro_voluntario_mensual'),
    plan_corporativo: num('plan_corporativo'),
    plan_corporativo_mensual: num('plan_corporativo_mensual'),
    otros_planes: num('otros_planes'),
    otros_planes_mensual: num('otros_planes_mensual'),
    ...Object.fromEntries(
      Object.entries(saldosCorregidos ?? {}).filter(([, v]) => v != null),
    ),
  } as SaldosCorregidos;

  const afLiq = (saldosCorregidos?.disponible_afore ?? e.saldo_rcv97) ?? null;
  const infLiq = (saldosCorregidos?.infonavit ?? e.saldo_infonavit) ?? null;
  const saldosLiq = (afLiq != null || infLiq != null) ? (Number(afLiq ?? 0) + Number(infLiq ?? 0)) : null;
  // Mesa Viraal: proyecto Mod40 retroactivo A HOY calculado con la semilla (línea IMSS, gestorías, pensión, saldos)
  // y variante con recuperación de semanas descontadas. Fallback: valores del expediente.
  // El proyecto ya no se calcula aquí: la mesa lo recalcula en vivo con la
  // fecha de trámite que elija el asesor. `hoyIso` fija el default en el
  // servidor para que no dependa del reloj del navegador.
  const hoyIso = new Date().toISOString().slice(0, 10);
  // La serie INPC viaja al navegador: la mesa recalcula la línea de captura en
  // vivo cada vez que el asesor mueve la fecha de trámite.
  const serieINPC = await leerSerieINPC(db);
  const viraalPrefill: Record<string, number | null> = {
    imss: e.costo_retro ?? null,
    pension: (e.pension_mod40_retro ?? e.pension_maxima) ?? null,
    saldos: saldosLiq,
  };
  const rawFechaSisec = (datosMap.get('semilla')?.valor as { meta?: { fecha_sisec?: string } } | undefined)?.meta?.fecha_sisec;
  const fechaSisecTxt = rawFechaSisec && /^\d{4}-\d{2}-\d{2}/.test(rawFechaSisec) ? fmtFecha(rawFechaSisec) : e.ley_en ? fmtFecha(e.ley_en) : null;
  const semillaAt = datosMap.get('semilla')?.obtenido_en ? fmtFecha(datosMap.get('semilla')?.obtenido_en) : null;
  const ultimaConsulta = (consultas ?? [])[0];
  // El texto legible lo escribe `aplicar_regla_identidad` (071); el crudo del proveedor
  // se queda en consultas.error y sólo se enseña dentro del colapsable.
  const inconsistencia = (datosMap.get('inconsistencia_imss')?.valor ?? null) as string | null;
  // Resumen en tres bandas: lo que ya tenemos / lo que nos falta / detalle.
  // CLAVE es la lista de campos sin los cuales la asesoría cojea; lo demás se
  // captura desde el detalle. Los que ya salen en los KPI no se repiten abajo.
  const CLAVE = ['curp', 'nss', 'fecha_nacimiento', 'ley', 'semanas_cotizadas', 'status_empleo', 'ultima_cotizacion', 'afore_actual', 'saldo_rcv97', 'saldo_infonavit', 'credito_infonavit_vigente', 'ahorro_voluntario', 'plan_corporativo', 'otros_planes', 'dolor_principal', 'expectativa_pension_mxn', 'edad_retiro_deseada', 'ingreso_mensual', 'dependientes'];
  const EN_KPI = ['ley', 'semanas_cotizadas', 'status_empleo', 'conserva_derechos', 'saldo_infonavit', 'dolor_principal'];
  const faltantes = rows.filter((r) => CLAVE.includes(r.campo) && r.valor == null);
  const tenemos = rows.filter((r) => ['imss', 'afore', 'infonavit', 'ahorro_privado', 'contexto'].includes(r.grupo) && r.valor != null && !EN_KPI.includes(r.campo) && (r.grupo !== 'contexto' || CLAVE.includes(r.campo)));
  const ordenConDato = (ck ?? []).filter((c: Any) => c.estado !== 'sin_dato');
  const sinDato = (ck ?? []).filter((c: Any) => c.estado === 'sin_dato');
  const href = (t: string) => `/trabajo/p/${e.persona_id}?tab=${t}`;
  const faltaAlgo = faltantes.length > 0 || !email || sinDato.length > 0 || (ultimaConsulta && ['solicitada', 'en_proceso', 'error'].includes(ultimaConsulta.estado));
  // El saldo Infonavit sin confirmar (o vencido) mueve liquidez y crédito: avisarlo donde se usa.
  const avisoSaldoEstimado = e.saldo_infonavit != null && (e.saldo_infonavit_capa === 'calculado' || e.saldo_infonavit_vigente === false);

  // 3b · Calculadora e Infonavit viven en su pestaña Y dentro del paso 3 de la asesoría: una sola pieza, dos puertas.
  // La mesa de financiamiento NO es asesoría: es trabajo de back para Viraal (Raul, 21-sep). Vive en Trámite.
  const calcPanel = (
        <section className="rounded-2xl border border-line bg-white p-2 sm:p-5">
          {semilla ? (
            <>
              <CalculadoraClient
                consultaId={e.legacy_cliente_id ?? e.persona_id}
                clienteNombre={[e.nombre, e.apellidos].filter(Boolean).join(' ') || semilla.perfil.nombre}
                semilla={semilla}
                branding={{ colorPrimario: '#26282b', colorAcento: '#d1f069', logoUrl: null }}
                backHref={href('resumen')}
                backLabel="← Volver al resumen"
                fechaSisec={fechaSisecTxt}
                calculoGeneradoAt={semillaAt}
                mod40Aplica={!!(mod40AplicaLegacy || e.mod40_retro_aplica || semilla.perfil.aplica_mod40)}
                calculoPensional={datosMap.get('semilla')?.valor}
                historialLaboral={historialLaboral}
                limiteInscripcionMod40={limiteMod40}
                serieINPC={serieINPC}
                saldosCorregidos={saldosCorregidos}
                guardarScope={e.legacy_cliente_id ? 'cliente' : null}
                rescate={rescateSupuestos}
                cerrarEscenario={{ personaId: e.persona_id }}
              />
              <p className="mt-2 px-3 text-xs text-muted">Los ajustes de la calculadora (semanas ±, saldos reales) son escenarios; el dato oficial del expediente no cambia. Los saldos guardados se reflejan como “Declarado por asesor” en <Link href={`${href('resumen')}#detalle`} className="underline">Resumen → Detalle</Link>{avisoSaldoEstimado ? <> · <span className="text-amber-700">el saldo Infonavit que ves aquí es nuestro estimado, no un dato de su cuenta</span></> : null}.</p>
            </>
          ) : (
            <div className="p-5 text-sm text-muted">Sin semilla de cálculo todavía. Pide la información del IMSS desde <Link href={href('resumen')} className="underline">Resumen → Pedir información</Link>{e.curp ? '' : ' (primero captura la CURP)'}.</div>
          )}
        </section>
  );
  const infPanel = (
        baseInfonavit && supInfonavit ? (
          <AsesoriaInfonavit
            personaId={e.persona_id}
            historial={historialInf}
            faltantes={baseInfonavit.faltantes}
            desdeSemilla={baseInfonavit.desdeSemilla}
            cliente={{
              nombre: [e.nombre, e.apellidos].filter(Boolean).join(' ') || '(sin nombre)',
              ley: e.ley ?? '—',
              edad: e.edad ?? null,
              cotiza: cotizaInf,
              creditoVigente: e.credito_infonavit ?? null,
            }}
            base={baseInfonavit.titular}
            origen={baseInfonavit.origen}
            saldo={{ capa: e.saldo_infonavit_capa ?? null, estimado: e.saldo_infonavit_estimado == null ? null : Number(e.saldo_infonavit_estimado), vigente: e.saldo_infonavit_vigente ?? null }}
            proyectos={proyectosInf}
            supuestos={supInfonavit}
          />
        ) : (
          <section className="rounded-2xl border border-line bg-white p-5 text-sm text-muted">
            Faltan los supuestos globales de la asesoría Infonavit. Cárgalos en <Link href="/trabajo/proyectos" className="underline">Inmuebles</Link>.
          </section>
        )
  );
  const mesaPanel = (
        <div className="space-y-2">
          {avisoSaldoEstimado && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">La liquidez de la mesa incluye {e.saldo_infonavit ? fmtMXN(e.saldo_infonavit) : '—'} de Infonavit que <b>nadie ha confirmado</b>: es nuestro estimado. Confírmalo en <Link href={href('resumen')} className="underline">Resumen</Link> antes de comprometer un plan de pagos.</p>}
          <MesaViraal
            personaId={e.persona_id}
            prefill={viraalPrefill}
            historial={viraalHist}
            semilla={semilla}
            saldosLiquidos={saldosLiq}
            historialLaboral={historialLaboral}
            limiteInscripcionMod40={limiteMod40}
            serieINPC={serieINPC}
            hoyIso={hoyIso}
          />
        </div>
  );

  // 169 · El mismo panel vive en la pestaña Diagnóstico y en el paso 5 de la asesoría.
  const diagPanel = (
        <DiagnosticoPanel
          personaId={e.persona_id}
          diagnostico={diagRow ? ({ ...(diagRow as Any), creado_por_nombre: miembroNombre((diagRow as Any).creado_por), autor_aliado_nombre: (diagRow as Any).autor_aliado_id ? ((aliadosNombre.get((diagRow as Any).autor_aliado_id) as string | undefined) ?? 'aliado') : null } as DiagnosticoRow) : null}
          escenarios={(escsCerrados ?? []) as EscenarioCerradoOpcion[]}
          asesorias={historialInf.map((a) => ({
            id: a.id, nombre: a.nombre ?? null, desarrollo: a.desarrollo ?? null,
            horizonte: a.horizonte ?? null,
            efectivo: a.efectivo == null ? null : Number(a.efectivo),
            ventaja_corte: a.ventaja_corte == null ? null : Number(a.ventaja_corte),
            cotitular_nombre: a.cotitular_nombre ?? null, created_at: a.created_at,
          })) as AsesoriaOpcion[]}
          tareas={((tareasCliente ?? []) as Any[]).filter((t) => t.origen === 'diagnostico' && (!diagRow || t.origen_id === (diagRow as Any).id)) as Tarea[]}
          miembros={((miembros ?? []) as Any[]).map((x) => ({ id: x.id, nombre: x.nombre, email: x.email }))}
          yoId={m.id}
          esAdmin={esAdmin}
          feedback={feedbackDiag}
          vigentes={instruccionesVigentes}
        />
  );

  const nssHeader = String((datosMap.get('nss')?.valor as unknown) ?? '').trim() || null;
  const filaCarril: FilaCarril | null = carrilRaw ? {
    ...(carrilRaw as Any), persona_id: e.persona_id, nombre: [e.nombre, e.apellidos].filter(Boolean).join(' ') || null,
    chat_abierto: chatAbierto, telefono: tel?.normalizado ?? null, no_contactar: !!tel?.no_contactar, cabecera_id: e.cabecera_id ?? null,
    oportunidad: pa?.oportunidad?.nombre ?? null, oportunidad_id: pa?.oportunidad?.id ?? null, oportunidad_estado: pa?.oportunidad?.estado ?? null,
  } : null;
  const CARRIL_NOMBRE: Record<string, string> = { favoritos: 'Favorito', calientes: 'Caliente', tibios: 'Tibio', frios: 'Frío', descartado: 'Descartado' };
  const CARRIL_PILL: Record<string, string> = { calientes: 'bg-red-100 text-red-900', tibios: 'bg-amber-100 text-amber-900', favoritos: 'bg-sky-100 text-sky-900', frios: 'bg-slate-100 text-slate-700', descartado: 'bg-slate-100 text-slate-700' };
  return (
    <div className="space-y-4">
      {/* Header · se esconde al compartir pantalla (189): sólo queda el cliente y sus pasos */}
      <div className="chrome-trabajo rounded-2xl border border-line bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold">{e.nombre ?? '(sin nombre)'} {e.apellidos ?? ''}</h1>
            <div className="mt-1 text-sm text-muted">
              {edadDecimal ? `${edadDecimal} años` : 'edad desconocida'} · {e.curp ?? <span className="text-red-600">sin CURP</span>} · NSS {nssHeader ?? <span className="text-amber-700">falta</span>} · {tel?.valor ?? 'sin teléfono'}{tel?.no_contactar ? ' · NO CONTACTAR' : ''}{email ? ` · ${email.valor}` : ''}
            </div>
            <div className="mt-1 text-xs text-muted">{filaCarril ? <Link href={href('relacion')} className={`mr-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${CARRIL_PILL[filaCarril.carril] ?? ''}`} title="Carril en Mi cartera (210)">{CARRIL_NOMBRE[filaCarril.carril] ?? filaCarril.carril}</Link> : null}Etapa <b>{e.etapa}</b> · {referido && (aliadoRef as Any)?.nombre ? <MarcaReferido aliadoNombre={(aliadoRef as Any).nombre} estado={referido.estado} /> : <>canal {e.canal_origen ?? '—'}</>} · {saldoPuntos} pts · Experto asignado: <b>{cabecera ? cabecera.nombre ?? cabecera.email : 'sin asignar'}</b></div>
            {referido?.estado === 'por_revisar' && (aliadoRef as Any)?.nombre ? <DecisionReferido referidoId={referido.id} aliadoNombre={(aliadoRef as Any).nombre} personaId={params.id} /> : null}
          </div>
          <div className="text-right text-xs">
            <div className="flex flex-wrap justify-end gap-2">
              {tel && <a className="rounded-lg border border-line px-2.5 py-1 font-semibold hover:bg-cream" href={`https://portal.takohub.com/trol-financiero/pas/chats?line=m2MS9fYJb1EhjJQykLUz&number=521${tel.normalizado}`} target="_blank" rel="noreferrer">WhatsApp (Tako)</a>}
              <AgendarBoton info={(linkCitas ?? null) as LinkCitas | null} />
            </div>
            <ExpedienteAcciones personaId={e.persona_id} esMia={e.cabecera_id === m.id} sinCabecera={!e.cabecera_id} etapa={e.etapa} cabeceraId={e.cabecera_id} miembros={((miembros ?? []) as Any[]).map((x) => ({ id: x.id, nombre: x.nombre ?? x.email }))} pensionAbierta={opsAbiertas.some((o: Any) => o.codigo === 'credito_pension')} />
          </div>
        </div>
        <nav className="mt-4 flex flex-wrap items-center gap-1 border-t border-line pt-3 text-sm">
          {TABS_PRINCIPALES.map(([t, l]) => (
            <span key={t} className="flex items-center gap-1">
            {GRUPO_TAB[t] ? <span className="ml-3 mr-1 text-[10px] font-bold uppercase tracking-wide text-muted">{GRUPO_TAB[t]}</span> : null}
            <Link href={href(t)} className={`rounded-lg px-3 py-1.5 ${tab === t ? 'bg-ink font-semibold text-white' : 'hover:bg-cream'}`}>
              {l}{t === 'oportunidades' && opsAbiertas.length ? <span className="ml-1 rounded-full bg-lime px-1.5 text-[10px] text-ink">{opsAbiertas.length}</span> : null}
            </Link>
            </span>
          ))}
          <details className="relative ml-3" open={!!enMas}>
            <summary className={`cursor-pointer list-none rounded-lg px-3 py-1.5 ${enMas ? 'bg-ink font-semibold text-white' : 'text-muted hover:bg-cream'}`}>{enMas ? `Más · ${enMas[1]}` : 'Más'} ▾</summary>
            <div className="absolute left-0 z-10 mt-1 flex min-w-[200px] flex-col rounded-xl border border-line bg-white p-1 shadow-lg">
              {MAS.map(([t, l]) => <Link key={t} href={href(t)} className={`rounded-lg px-3 py-1.5 ${tab === t ? 'bg-cream font-semibold' : 'hover:bg-cream'}`}>{l}{t === 'resumen' && alertas.length ? <span className="ml-1 rounded-full bg-amber-200 px-1.5 text-[10px] text-ink">{alertas.length}</span> : null}</Link>)}
            </div>
          </details>
        </nav>
      </div>

      {tab === 'relacion' && (() => {
        // 167 · Dónde va la relación, con la MISMA parada que él ve en su cuenta; qué sigue y
        // de quién es la pelota; la historia en un solo hilo; y las dos formas de moverlo:
        // activarlo y mandarle una propuesta.
        const PAR = ['Tu información', 'Tu diagnóstico', 'Tu plan', 'En trámite', 'Tu pensión'];
        const cur = Math.min(Math.max(Number(pa?.parada ?? 1), 1), 5) - 1;
        const tocaCliente = pa?.toca === 'cliente';
        const opsProp = opsAbiertas.filter((o: Any) => ['detectada', 'presentada', 'interesada'].includes(o.estado) && !['entender_situacion', 'asesoria_avanzada', 'referidos'].includes(o.codigo))
          .map((o: Any) => ({ id: o.id as string, nombre: ((catMap.get(o.codigo) as Any)?.nombre_cliente ?? (catMap.get(o.codigo) as Any)?.nombre ?? o.codigo) as string, estado: o.estado as string, propuesta: (o.propuesta ?? null) as Any }));
        const opTop = pa?.oportunidad?.id ? { id: pa.oportunidad.id as string, nombre: pa.oportunidad.nombre as string, plantilla: ((catMap.get(pa.oportunidad.codigo) as Any)?.plantilla ?? null) as string | null } : null;
        const takoChat = tel ? `https://portal.takohub.com/trol-financiero/pas/chats?line=m2MS9fYJb1EhjJQykLUz&number=521${tel.normalizado}` : null;
        const QUIEN: Record<string, string> = { cliente: 'Él/ella', bot: 'Lukas', asesor: 'Equipo', sistema: 'Trol', aliado: 'Aliado' };
        return (
          <div className="space-y-4">
          {fichaRel ? (
            <FichaPrevia f={fichaRel} personaId={e.persona_id} hrefDocs={href('documentos')} hrefCapturar={`${href('asesoria')}&paso=0`} hrefOps={href('oportunidades')}
              enviar={<>
                <DiagnosticoBasico personaId={e.persona_id} nombre={e.nombre ?? null} />
                {cotRel ? <CotizacionInicialCard personaId={e.persona_id} cot={cotRel.ok ? cotRel.cot : null} texto={cotRel.ok ? cotRel.texto : null} motivo={cotRel.ok ? null : cotRel.motivo} /> : <section className="rounded-2xl border border-line bg-white p-4 text-xs text-muted"><b className="text-ink">Propuesta inicial Infonavit:</b> no aplica todavía; hace falta su precalificación.</section>}
              </>} />
          ) : null}
          <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
            <div className="space-y-4">
              <section className="rounded-2xl border border-line bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Dónde va la relación</div>
                <div className="mt-3 flex items-center px-[calc(10%-11px)]">
                  {PAR.map((_, i) => (
                    <span key={i} className={i < 4 ? 'flex flex-1 items-center' : 'flex items-center'}>
                      <span className={i < cur ? 'flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white' : i === cur ? 'h-[22px] w-[22px] shrink-0 rounded-full border-[3px] border-ink bg-lime' : 'h-[22px] w-[22px] shrink-0 rounded-full border-2 border-line bg-white'}>{i < cur ? '✓' : ''}</span>
                      {i < 4 ? <span className={i < cur ? 'h-[3px] flex-1 bg-ink' : 'h-[3px] flex-1 bg-line'} /> : null}
                    </span>
                  ))}
                </div>
                <div className="mt-2 grid grid-cols-5 text-center text-xs">{PAR.map((p, i) => <span key={p} className={i === cur ? 'font-bold' : i < cur ? '' : 'text-muted'}>{p}</span>)}</div>
                {pa?.frase ? <p className="mt-3 text-sm text-muted">Lo que él lee: “{pa.frase}”</p> : null}
              </section>

              <section className="rounded-2xl border-2 border-ink bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-muted">Lo que sigue</span>
                  <span className={tocaCliente ? 'rounded-full border border-line bg-cream px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide' : 'rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white'}>{tocaCliente ? 'Le toca al cliente' : 'Nos toca a nosotros'}</span>
                </div>
                <h2 className="mt-2 text-lg font-extrabold">{pa?.titulo ?? 'Sin parada calculada'}</h2>
                {pa?.texto ? <p className="mt-1 text-sm">{pa.texto}</p> : null}
                {tocaCliente ? <p className="mt-2 text-xs text-muted">La pelota está de su lado. Si lleva días sin moverse, actívalo desde la derecha.</p> : null}
                {(pa?.hallazgos ?? []).length ? <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm">{(pa.hallazgos as Any[]).map((h) => <li key={h.item} className="flex items-start gap-2"><span className={h.severidad === 'alta' ? 'mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500' : 'mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-400'} /><span>{h.titulo}</span></li>)}</ul> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link href={href('asesoria')} className="rounded-lg bg-lime px-3 py-2 text-xs font-bold text-ink">{baseRel && baseRel.listos < baseRel.total ? 'Empezar asesoría (paso 0)' : 'Empezar asesoría'}</Link>
                  <Link href={href('oportunidades')} className="rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold">Ver trámite y oportunidades</Link>
                </div>
              </section>

              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="mb-3 text-sm font-bold">Historia con {e.nombre ?? 'el cliente'}</h2>
                <RegistroRapido personaId={e.persona_id} />
                <ul className="mt-3">
                  {(inter ?? []).slice(0, 25).map((i: Any) => (
                    <li key={i.id} className="grid grid-cols-[92px_minmax(0,1fr)] gap-3 border-t border-line py-2.5">
                      <div className="text-[11px] text-muted">{fmtFecha(i.created_at)}<br />{fmtHora(i.created_at)}</div>
                      <div className={i.actor_tipo === 'cliente' ? 'rounded-lg bg-lime/25 px-2.5 py-1.5' : i.visible_cliente ? 'rounded-lg bg-cream px-2.5 py-1.5' : ''}>
                        <div className="text-[10px] font-bold uppercase tracking-wide text-muted">{QUIEN[i.actor_tipo] ?? i.actor_tipo} · {i.canal === 'wa' || i.canal === 'bot' ? 'WhatsApp' : i.canal}{i.visible_cliente ? ' · lo ve en su cuenta' : ''}</div>
                        <div className="whitespace-pre-wrap text-sm">{i.contenido}</div>
                      </div>
                    </li>
                  ))}
                  {!inter?.length ? <li className="border-t border-line py-3 text-sm text-muted">Sin historia todavía.</li> : null}
                </ul>
                {(inter ?? []).length > 25 ? <Link href={href('bitacora')} className="mt-2 inline-block text-xs underline">Ver toda la bitácora</Link> : null}
              </section>
            </div>

            <aside className="space-y-4">
              <section className="rounded-2xl border border-line bg-white p-5">
                <div className="text-[11px] font-bold uppercase tracking-wide text-muted">Lo que ve en su cuenta</div>
                <div className="mt-3 space-y-2 rounded-xl bg-cream p-3">
                  <div className="rounded-xl bg-ink p-3 text-white">
                    <div className="text-[10px] text-white/60">Hoy te tocaría → Podrías lograr</div>
                    <div className="text-lg font-extrabold">{e.pension_base ? fmtMXN(e.pension_base) : '—'} <span className="text-white/40">→</span> <span className="text-lime">{e.pension_maxima ? fmtMXN(e.pension_maxima) : '—'}</span></div>
                  </div>
                  <div className="rounded-xl border-2 border-ink bg-white p-3">
                    <div className="text-[10px] font-bold uppercase text-muted">Lo que sigue · {tocaCliente ? 'te toca a ti' : 'nos toca a nosotros'}</div>
                    <div className="text-sm font-extrabold">{pa?.titulo ?? '—'}</div>
                  </div>
                  {pa?.aviso?.texto ? <div className="rounded-xl bg-lime px-3 py-2 text-xs"><b>Último aviso:</b> {pa.aviso.texto}</div> : null}
                </div>
                <p className="mt-2 text-[11px] text-muted">{(perRel as Any)?.app_visto_en ? `Abrió su cuenta por última vez el ${fmtFecha((perRel as Any).app_visto_en)}.` : 'Todavía no ha abierto su cuenta.'}</p>
              </section>
              {filaCarril ? <CarrilCard fila={filaCarril} takoUrl={takoChat} esAdmin={esAdmin || (m.roles ?? []).includes('coach')} miembros={(miembros ?? []) as { id: string; nombre: string | null }[]} /> : null}
              <DatosClaveCard personaId={e.persona_id} curp={e.curp ?? null} nss={nssHeader} fechaSisec={rawFechaSisec ?? null} registradoEn={personaMeta?.created_at ? String(personaMeta.created_at) : null}
                soloOrigen={!!fichaRel} costoConsulta={costoProv('jordan')} origen={origenPersona} aliados={aliadosLista} opinion={opinionAfore} miembros={(miembros ?? []) as { id: string; nombre: string | null }[]} personaNombre={e.nombre ?? 'el cliente'} />
              <SesionCard personaId={e.persona_id} citas={((citas ?? []) as Any[]).map((c) => ({ id: c.id, inicio: c.inicio, estado: c.estado, origen: c.origen, notas: c.notas ?? null, miembro_id: c.miembro_id ?? null, fuente: c.fuente ?? null })) as CitaMini[]}
                miembros={(miembros ?? []) as { id: string; nombre: string | null }[]} yo={m.id} agendarSlot={<AgendarBoton info={(linkCitas ?? null) as LinkCitas | null} />} />
              <ActivarCard personaId={e.persona_id} chatAbierto={chatAbierto} takoUrl={takoChat} op={opTop} puede={(puedePl ?? null) as Puede | null} />
              <PropuestaForm personaId={e.persona_id} ops={opsProp} pensionBase={e.pension_base == null ? null : Number(e.pension_base)} />
              <AgregarOportunidad personaId={e.persona_id} catalogo={((cat ?? []) as Any[]).filter((c) => c.activo !== false).sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99)).map((c) => ({ codigo: c.codigo as string, nombre: c.nombre as string, nombre_cliente: c.nombre_cliente ?? null }))} abiertas={opsAbiertas.map((o: Any) => o.codigo as string)} />
              <CompartirLinks directo={(miLink as string | null) ?? null} expediente={urlExpediente} referido={urlReferido} personaId={e.persona_id} />
            </aside>
          </div>
          </div>
        );
      })()}

      {tab === 'asesoria' && vistaAsesoria ? (
        <AsesoriaSesion personaId={e.persona_id} vista={vistaAsesoria} pasoInicial={pasoInicial} hrefTab={{ relacion: href('relacion'), resumen: href('resumen'), calculadoras: href('calculadoras'), infonavit: verTabInfonavit ? href('infonavit') : '', diagnostico: href('diagnostico'), documentos: href('documentos') }} diagSlot={diagPanel} herramientas={{ calculadora: calcPanel, infonavit: verTabInfonavit ? infPanel : null }} />
      ) : null}

      {tab === 'resumen' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            {/* ── 1 · Lo que ya tenemos ─────────────────────────────────── */}
            <section className="rounded-2xl border border-line bg-white p-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <Kpi label="Régimen" v={e.ley ?? '—'} sub={e.ley_capa === 'validado' ? `SISEC al ${fmtFecha(e.ley_en)}${e.ley_vigente === false ? ' · conviene actualizar' : ''}` : e.ley_capa ?? ''} />
                <Kpi label="Semanas" v={e.semanas ? fmtNum(e.semanas) : '—'} sub={e.semanas_capa === 'validado' ? 'oficial' : e.semanas_capa === 'declarado' ? 'declaradas' : ''} />
                <Kpi label="Pensión base" v={e.pension_base ? fmtMXN(e.pension_base) : '—'} sub={e.edad_base ? `a los ${e.edad_base}` : ''} />
                <Kpi label="Pensión máxima" v={e.pension_maxima ? fmtMXN(e.pension_maxima) : '—'} sub={e.edad_maxima ? `a los ${e.edad_maxima}` : ''} green />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4 text-sm">
                <Mini label="Cotiza" v={e.status_empleo ?? '—'} />
                <Mini label="Derechos Ley 73" v={e.ley === 'Ley97' ? 'n/a' : e.conserva_derechos == null ? '—' : e.conserva_derechos ? 'Vigentes' : 'No vigentes'} />
                <Mini label="Mod 40 (sin retro desde 22-oct-2026)" v={mod40Mini} sub={regMod40 == null ? undefined : 'régimen ' + regMod40} />
                <Mini label="Saldo Infonavit" v={e.saldo_infonavit_origen === 'credito_vigente' ? 'Crédito vigente' : e.saldo_infonavit ? fmtMXN(e.saldo_infonavit) : '—'} sub={e.saldo_infonavit_origen === 'credito_vigente' ? 'saldo aplicado al crédito' : e.saldo_infonavit == null ? undefined : e.saldo_infonavit_vigente === false ? 'reportado, vencido' : e.saldo_infonavit_capa === 'validado' ? 'validado' : e.saldo_infonavit_capa === 'declarado' ? 'reportado' : 'estimado'} />
              </div>
              <SaldoInfonavitAccion personaId={e.persona_id} saldo={e.saldo_infonavit == null ? null : Number(e.saldo_infonavit)} estimado={e.saldo_infonavit_estimado == null ? null : Number(e.saldo_infonavit_estimado)} capa={e.saldo_infonavit_capa ?? null} origen={e.saldo_infonavit_origen ?? null} en={e.saldo_infonavit_en ?? null} vigente={e.saldo_infonavit_vigente ?? null} credito={e.credito_infonavit ?? null} />
              {e.dolor_principal && <p className="mt-4 rounded-xl bg-cream p-3 text-sm">“{e.dolor_principal}”</p>}
              <div className="mt-3 text-xs text-muted">
                <b className={e.ley_vigente === false ? 'text-amber-700' : 'text-ink'}>Datos del IMSS (SISEC) al {e.ley_en ? fmtFecha(e.ley_en) : '—'}</b>{e.ley_en ? ` · hace ${Math.floor((Date.now() - new Date(e.ley_en).getTime()) / 86400000)} días` : ''}
              </div>
            </section>

            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="mb-2 text-sm font-bold">Identidad y contacto</h2>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
                <div><dt className="text-[11px] text-muted">Nombre</dt><dd className="font-medium">{[e.nombre, e.apellidos].filter(Boolean).join(' ') || '—'}</dd></div>
                <div><dt className="text-[11px] text-muted">CURP</dt><dd className="font-medium">{e.curp ?? <span className="text-amber-700">falta</span>}</dd></div>
                <div><dt className="text-[11px] text-muted">NSS</dt><dd className="font-medium">{(datosMap.get('nss')?.valor as string | null) ?? <span className="text-amber-700">falta</span>}</dd></div>
                {/* 295 · RFC registrado en Infonavit: lo trae Precalix (datos.rfc, capa validada). Sirve para la constancia fiscal del trámite. */}
                <div><dt className="text-[11px] text-muted">RFC{datosMap.get('rfc')?.proveedor === 'precalix' ? ' (Infonavit)' : ''}</dt><dd className="font-medium">{(datosMap.get('rfc')?.valor as string | null) ?? <span className="text-muted">— sale con la precalificación Infonavit</span>}</dd></div>
                <div><dt className="text-[11px] text-muted">Nacimiento</dt><dd className="font-medium">{e.fecha_nacimiento ? `${fmtFecha(e.fecha_nacimiento)} · ${edadDecimal} años` : <span className="text-amber-700">falta</span>}</dd></div>
                <div><dt className="text-[11px] text-muted">Teléfono</dt><dd className="font-medium">{tel?.valor ?? <span className="text-amber-700">falta</span>}{tel?.no_contactar ? <span className="ml-1 text-red-600">NO CONTACTAR</span> : null}</dd></div>
                <div><dt className="text-[11px] text-muted">Correo</dt><dd className="font-medium"><ContactoEditable personaId={e.persona_id} tipo="email" valor={email?.valor ?? null} /></dd></div>
              </dl>
            </section>

            {ordenConDato.length ? (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="mb-3 text-sm font-bold">Orden de situación {alertas.length ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">{alertas.length} alertas</span> : null}</h2>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {ordenConDato.map((c: Any) => (
                    <li key={c.item} className="flex items-start gap-2 text-sm">
                      <span className={`mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full ${c.estado === 'ok' ? 'bg-green-500' : c.estado === 'alerta' ? (c.severidad === 'alta' ? 'bg-red-500' : 'bg-amber-400') : 'bg-gray-300'}`} />
                      <span>{CHECK_LABEL[c.item] ?? c.item}{c.detalle ? <span className="text-muted"> · {c.detalle}</span> : null}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {tenemos.length ? (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="mb-3 text-sm font-bold">Lo que ya tenemos <span className="ml-2 text-xs font-normal text-muted">(edita junto a cada dato · <a href="#detalle" className="underline">ver todo</a>)</span></h2>
                <DatosTabla personaId={e.persona_id} rows={tenemos} grupos={['imss', 'afore', 'infonavit', 'ahorro_privado', 'issste', 'ingresos', 'contexto']} fechas={{ imss: e.ley_en }} />
                <CredencialInfonavit personaId={e.persona_id} estado={((credenciales ?? []) as Any[]).find((c) => c.servicio === 'infonavit') ?? null} />
              </section>
            ) : null}

            {/* ── 2 · Lo que nos falta ──────────────────────────────────── */}
            <section id="falta" className={`rounded-2xl border p-5 ${faltaAlgo ? 'border-amber-300 bg-amber-50/40' : 'border-line bg-white'}`}>
              <h2 className="mb-2 text-sm font-bold">Lo que nos falta {faltaAlgo ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-800">{faltantes.length + (email ? 0 : 1) + sinDato.length}</span> : null}</h2>
              {!faltaAlgo ? (
                <p className="text-sm text-green-700">Expediente completo para la asesoría.</p>
              ) : (
                <div className="space-y-3">
                  {ultimaConsulta && ['solicitada', 'en_proceso'].includes(ultimaConsulta.estado) ? <p className="text-xs text-amber-700">Actualización del IMSS en proceso ({ultimaConsulta.proveedor}) desde {fmtFecha(ultimaConsulta.created_at)}.</p> : ultimaConsulta?.estado === 'error' ? <p className="text-xs text-red-600">La última consulta al IMSS falló: {ultimaConsulta.error}</p> : null}
                  {!email ? <p className="text-sm"><span className="text-xs text-muted">Correo</span> · <ContactoEditable personaId={e.persona_id} tipo="email" valor={null} /></p> : null}
                  {faltantes.length ? <DatosTabla personaId={e.persona_id} rows={faltantes} grupos={['identidad', 'imss', 'afore', 'infonavit', 'ahorro_privado', 'contexto']} fechas={{ imss: e.ley_en }} /> : null}
                  {sinDato.length ? (
                    <ul className="grid gap-1 sm:grid-cols-2">
                      {sinDato.map((c: Any) => (
                        <li key={c.item} className="flex items-start gap-2 text-sm"><span className="mt-1 inline-block h-2.5 w-2.5 shrink-0 rounded-full bg-gray-200" /><span>{CHECK_LABEL[c.item] ?? c.item}<span className="text-muted"> · sin dato</span></span></li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              )}
            </section>

            <ReunionesPanel reuniones={(reuniones ?? []) as ReunionRow[]} personaId={e.persona_id} />

            <TareasPanel
              tareas={(tareasCliente ?? []) as Tarea[]}
              miembros={((miembros ?? []) as Any[]).map((m) => ({ id: m.id, nombre: m.nombre, email: m.email }))}
              personaId={e.persona_id}
              yoId={m.id}
              compacto
            />

            {/* ── 3 · Detalle (lo que era la pestaña Información) ───────── */}
            <details id="detalle" className="rounded-2xl border border-line bg-white p-5">
              <summary className="cursor-pointer text-sm font-bold">Detalle completo <span className="ml-2 text-xs font-normal text-muted">historial laboral · todos los datos · consultas</span></summary>
              <div className="mt-4 space-y-5">
                <HistorialLaboral historial={historialLaboral} />
                <div>
                  <p className="mb-3 text-xs text-muted">Mejor dato por campo: <span className="rounded bg-green-50 px-1 text-green-700">Oficial</span> (instituto/proveedor) &gt; <span className="rounded bg-blue-50 px-1 text-blue-700">Trol</span> (calculado) &gt; <span className="rounded bg-amber-50 px-1 text-amber-700">Declarado</span>. Tachado = vencido. “editar” captura o corrige; el botón de cada grupo pide la actualización al proveedor.</p>
                  <DatosTabla personaId={e.persona_id} rows={rows} grupos={['identidad', 'imss', 'afore', 'infonavit', 'ahorro_privado', 'issste', 'ingresos', 'contexto', 'calculo']} fechas={{ imss: e.ley_en, calculo: datosMap.get('semilla')?.obtenido_en }} />
                </div>
                <div className="border-t border-line pt-4">
                  <h3 className="mb-1 text-xs font-bold uppercase text-muted">Consultas</h3>
                  <ul className="space-y-1 text-xs">
                    {(consultas ?? []).map((c: Any) => (
                      <li key={c.id} className="flex justify-between gap-2 border-t border-line/70 py-1">
                        <span>{c.tipo} · {c.proveedor ?? '—'} <span className="text-muted">· {c.solicitante_tipo}{c.motivo ? ` · ${c.motivo}` : ''}</span></span>
                        <span className={c.estado === 'completada' ? 'text-green-700' : c.estado === 'error' || c.estado === 'sin_resultado' ? 'text-red-600' : 'text-amber-700'}>{c.estado} · {fmtFecha(c.created_at)}{c.error ? ` · ${c.error}` : ''}</span>
                      </li>
                    ))}
                    {!consultas?.length && <li className="text-muted">Sin consultas.</li>}
                  </ul>
                </div>
              </div>
            </details>
          </div>
          <aside className="space-y-4">
            <CompartirLinks directo={(miLink as string | null) ?? null} expediente={urlExpediente} referido={urlReferido} personaId={e.persona_id} />
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="mb-2 text-sm font-bold">Pedir información</h2>
              <ConsultaForm personaId={e.persona_id} />
            </section>
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="mb-2 text-sm font-bold">Última consulta IMSS</h2>
              <ReprocesarConsulta
                personaId={e.persona_id}
                ultima={(ultimaImss ?? null) as UltimaConsulta | null}
                inconsistencia={inconsistencia}
                proveedores={((proveedores ?? []) as Any[]).map((p) => ({ codigo: p.codigo, nombre: p.nombre, costo_unitario: p.costo_unitario == null ? null : Number(p.costo_unitario) })) as Proveedor[]}
              />
              <AlternoBloque
                personaId={e.persona_id}
                costo={costoProv('jordan_alterno')}
                costoNss={costoProv('jordan_nss')}
                costoVentanilla={svcVentanilla?.costo ?? costoProv('jordan_ventanilla')}
                tieneCurp={!!e.curp}
                tieneNss={String((datosMap.get('nss')?.valor as unknown) ?? '').replace(/\D/g, '').length === 11}
                tieneAviso={!!avisosAceptados}
                abierta={alternoAbierta}
                ultima={alternoUltima}
                enCadena={!!ventanillaAbierta || !!nssAbierta}
                mostrar={['error', 'sin_resultado'].includes(String((ultimaImss as Any)?.estado ?? ''))}
              />
              <VentanillaBloque
                personaId={e.persona_id}
                servicio={svcVentanilla}
                tieneNss={String((datosMap.get('nss')?.valor as unknown) ?? '').replace(/\D/g, '').length === 11}
                tieneCurp={!!e.curp}
                tieneAviso={!!avisosAceptados}
                costoNss={costoProv('jordan_nss')}
                abierta={ventanillaAbierta}
                ultima={ventanillaUltima}
                nssAbierta={nssAbierta}
                nssUltima={nssUltima}
                mostrar={['error', 'sin_resultado'].includes(String((ultimaImss as Any)?.estado ?? ''))}
              />
              <VigenciaBloque personaId={e.persona_id} costo={costoProv('jordan_vigencia')} tieneCurp={!!e.curp} abierta={vigenciaAbierta} ultima={vigenciaUltima} />
            </section>
            {opsAbiertas.length ? (
              <section className="rounded-2xl border border-line bg-white p-5">
                <h2 className="mb-2 text-sm font-bold">Oportunidades <Link href={href('oportunidades')} className="ml-1 text-xs font-normal underline">ver</Link></h2>
                <ul className="space-y-1 text-xs">{opsAbiertas.slice(0, 5).map((o: Any) => <li key={o.id} className="flex justify-between gap-2"><span>{catMap.get(o.codigo)?.nombre ?? o.codigo}</span><span className="font-semibold">{o.valor_estimado ? fmtMXN(o.valor_estimado) : ESTADO_OP_LABEL[o.estado]}</span></li>)}</ul>
              </section>
            ) : null}
          </aside>
        </div>
      )}

      {tab === 'calculadoras' && calcPanel}

      {tab === 'diagnostico' && diagPanel}

      {tab === 'infonavit' && (
        <>
          {opInf ? <EtapaInfonavit personaId={e.persona_id} oportunidadId={opInf.id} etapa={opInf.etapa_infonavit ?? null} broker={brokerInf?.programa_infonavit ? brokerInf.nombre : null} proyectos={proyTramite} proyectoId={opInf.proyecto_id ?? null} fechas={(opInf.tramite_infonavit?.fechas ?? {}) as Record<string, string>} /> : null}
          {cotInicial ? <CotizacionInicialCard personaId={e.persona_id} cot={cotInicial.ok ? cotInicial.cot : null} texto={cotInicial.ok ? cotInicial.texto : null} motivo={cotInicial.ok ? null : cotInicial.motivo} /> : null}
          {infPanel}
        </>
      )}

      {tab === 'documentos' && (<div className="space-y-4"><ActasBloque personaId={e.persona_id} servicio={svcActas} tieneCurp={!!e.curp} abiertas={actasAbiertas} ultimas={actasUltimas} /><CobroPanel personaId={e.persona_id} productos={[...((prodsCobro ?? []) as Any[]).map((x) => ({ codigo: x.codigo, nombre: x.nombre, precio: Number(x.precio_mxn), tipo: x.tipo })), ...productos.map((x) => ({ codigo: x.codigo, nombre: `Gestoría: ${x.nombre}`, precio: x.honorario_default, tipo: 'gestoria' }))]} /><BeneficiosPanel personaId={e.persona_id} beneficios={bens ?? []} catalogo={(catBen ?? []) as { codigo: string; nombre: string }[]} /><DocumentosPanel personaId={e.persona_id} docs={docs ?? []} legacy={legacyDocs ?? null} tiposSubida={(catDocs ?? []) as { tipo: string; nombre: string; formatos: string[]; parseable: boolean }[]} tieneCurp={!!e.curp} /></div>)}

      {tab === 'oportunidades' && (
        <section className="rounded-2xl border border-line bg-white p-5">
          {!opsAbiertas.length && <p className="text-sm text-muted">Sin oportunidades abiertas.</p>}
          <ul className="space-y-3">
            {opsAbiertas.map((o: Any) => (
              <li key={o.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div><span className="rounded-full bg-cream px-2 py-0.5 text-[11px]">N{catMap.get(o.codigo)?.nivel}</span> <b>{catMap.get(o.codigo)?.nombre ?? o.codigo}</b> <EtapaChip estado={o.estado} label={ESTADO_OP_LABEL[o.estado]} />{o.proveedor ? <span className="ml-1 text-xs text-muted">vía {provOpNombre.get(o.proveedor) ?? o.proveedor}</span> : null}{o.contactar_despues ? <span className="ml-1 text-xs text-muted">· contactar {fmtFecha(o.contactar_despues)}</span> : null}{o.estado_desde ? <span className="ml-1 text-[11px] text-muted">· desde {fmtFecha(o.estado_desde)}</span> : null}</div>
                  <div className="text-sm font-bold">{o.valor_estimado ? fmtMXN(o.valor_estimado) : ''}{o.urgencia_fecha ? <span className="ml-2 text-xs font-normal text-amber-700">límite {fmtFecha(o.urgencia_fecha)}</span> : null}</div>
                </div>
                <p className="mt-1 text-xs text-muted">{o.motivo}{o.datos_faltantes?.length ? ` · falta: ${o.datos_faltantes.join(', ')}` : ''}{catMap.get(o.codigo)?.proveedor_externo ? ` · vía ${catMap.get(o.codigo)?.proveedor_externo}` : ''}</p>
                {catMap.get(o.codigo)?.siguiente_paso ? <p className="mt-1 text-xs"><b>Siguiente paso:</b> {catMap.get(o.codigo)?.siguiente_paso}</p> : null}
                {o.valor_detalle && Object.keys(o.valor_detalle).length ? <p className="mt-1 text-[11px] text-muted">{Object.entries(o.valor_detalle).map(([k, v]) => `${k}: ${typeof v === 'number' ? fmtNum(v) : String(v)}`).join(' · ')}</p> : null}
                {o.nota_estado ? <p className="mt-1 text-xs italic text-muted">{o.nota_estado}</p> : null}
                <OportunidadEtapa op={{ id: o.id, codigo: o.codigo, estado: o.estado, especialista_id: o.especialista_id, motivo_perdida: o.motivo_perdida, proveedor: o.proveedor, contactar_despues: o.contactar_despues, honorario_trol: o.honorario_trol, comision_pct_aliado: o.comision_pct_aliado, producto: o.producto, costo_gestoria: o.costo_gestoria, producto_sugerido: productoSugerido(o.codigo) }} productos={productos} conAliado={conAliado} personaId={e.persona_id} motivos={(motivosPerdida ?? []) as Motivo[]} proveedores={(provsOp ?? []) as ProveedorOp[]} miembros={(miembros ?? []).map((x: Any) => ({ id: x.id, nombre: x.nombre ?? x.email }))} />
                {o.estado === 'en_proceso' && ckPorOp.get(o.id)?.length ? <ChecklistOportunidad personaId={e.persona_id} items={ckPorOp.get(o.id)!} /> : null}
                {histPorOp.get(o.id)?.length ? <details className="mt-1 text-[11px] text-muted"><summary>Historial ({histPorOp.get(o.id)!.length})</summary><ul className="mt-1 space-y-0.5">{histPorOp.get(o.id)!.map((h: Any, i: number) => <li key={i}>{fmtFechaHora(h.created_at)} · {h.estado_anterior ? `${ESTADO_OP_LABEL[h.estado_anterior]} → ` : ''}{ESTADO_OP_LABEL[h.estado_nuevo]}{h.motivo_perdida ? ` · ${motivoNombre.get(h.motivo_perdida) ?? h.motivo_perdida}` : ''}{h.proveedor ? ` · ${provOpNombre.get(h.proveedor) ?? h.proveedor}` : ''}{h.origen === 'hubspot' ? ' · HubSpot' : miembroNombre(h.actor_id) ? ` · ${miembroNombre(h.actor_id)}` : ''}{h.nota ? ` · ${h.nota}` : ''}</li>)}</ul></details> : null}
              </li>
            ))}
          </ul>
          {opsCerradas.length ? <details className="mt-3 text-xs text-muted"><summary>Cerradas / no aplican ({opsCerradas.length})</summary><ul className="mt-1 list-disc pl-4">{opsCerradas.map((o: Any) => <li key={o.id} className="mb-2">{catMap.get(o.codigo)?.nombre ?? o.codigo} · <EtapaChip estado={o.estado} label={ESTADO_OP_LABEL[o.estado]} />{o.motivo_perdida ? ` · ${motivoNombre.get(o.motivo_perdida) ?? o.motivo_perdida}` : ''}{o.proveedor ? ` · vía ${provOpNombre.get(o.proveedor) ?? o.proveedor}` : ''}{o.cerrada_en ? ` · ${fmtFecha(o.cerrada_en)}` : ''}{o.nota_estado ? ` · ${o.nota_estado}` : ''}{o.estado !== 'no_aplica' || o.origen !== 'motor' ? <OportunidadEtapa compacto op={{ id: o.id, codigo: o.codigo, estado: o.estado, motivo_perdida: o.motivo_perdida, proveedor: o.proveedor, contactar_despues: o.contactar_despues, honorario_trol: o.honorario_trol, comision_pct_aliado: o.comision_pct_aliado, producto: o.producto, costo_gestoria: o.costo_gestoria, producto_sugerido: productoSugerido(o.codigo) }} productos={productos} conAliado={conAliado} personaId={e.persona_id} motivos={(motivosPerdida ?? []) as Motivo[]} proveedores={(provsOp ?? []) as ProveedorOp[]} /> : null}</li>)}</ul></details> : null}
        </section>
      )}

      {tab === 'viraal' && mesaPanel}

      {tab === 'bitacora' && (
        <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
          <section className="rounded-2xl border border-line bg-white p-5">
            <h2 className="mb-3 text-sm font-bold">Bitácora</h2>
            <NotaForm personaId={e.persona_id} />
            <ul className="mt-3 space-y-2 text-sm">
              {(inter ?? []).map((i: Any) => (
                <li key={i.id} className="rounded-lg bg-cream/70 p-2">
                  <div className="text-[11px] text-muted">{fmtFecha(i.created_at)} {fmtHora(i.created_at)} · {i.canal} · {i.actor_tipo}{i.visible_cliente ? ' · visible al cliente' : ''}</div>
                  <div className="whitespace-pre-wrap">{i.contenido}</div>
                </li>
              ))}
              {!inter?.length && <li className="text-muted">Sin interacciones.</li>}
            </ul>
          </section>
          <aside className="space-y-4">
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="mb-2 text-sm font-bold">Citas</h2>
              <CitaForm personaId={e.persona_id} />
              <ul className="mt-2 space-y-1 text-xs">{(citas ?? []).map((c: Any) => <li key={c.id}>{fmtFechaHora(c.inicio)} · {c.estado} · {c.origen}{c.notas ? ` · ${c.notas}` : ''}</li>)}</ul>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function Kpi({ label, v, sub, green }: { label: string; v: string; sub?: string; green?: boolean }) {
  return <div><div className="text-[11px] uppercase tracking-wide text-muted">{label}</div><div className={`text-xl font-extrabold ${green ? 'text-green-700' : ''}`}>{v}</div>{sub ? <div className="text-[11px] text-muted">{sub}</div> : null}</div>;
}
function Mini({ label, v, sub }: { label: string; v: string; sub?: string }) {
  return <div><div className="text-[11px] text-muted">{label}</div><div className="font-semibold">{v}</div>{sub ? <div className="text-[10px] text-muted">{sub}</div> : null}</div>;
}
