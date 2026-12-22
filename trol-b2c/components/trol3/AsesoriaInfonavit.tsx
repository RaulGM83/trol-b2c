'use client';
// Pestaña de asesoría Infonavit: convertir el saldo de la Subcuenta de Vivienda en una
// inversión inmobiliaria antes del retiro, en vez de dejarlo al ~4% anual en Infonavit.
//
// Es la hoja `Asesoria` del Excel v4_2 hecha pantalla: selección de inmueble, palancas,
// la operación con sus señales, de dónde sale la ventaja (bloques I–IV), el valor de la
// liquidez, el veredicto, la sensibilidad y el PnL interno del aliado.
//
// Las señales NUNCA bloquean: son material de conversación, no un semáforo.
import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useCompartiendo } from '@/lib/trol3/compartir';
import { calcularAsesoriaInfonavit, sobreprecioMinimo } from '@trol/pension-core';
import { buscarCotitular, cargarCotitular, guardarAsesoriaInfonavit, archivarAsesoria, declararAsesor } from '@/app/trabajo/actions';
import { ETIQUETA_FALTANTE, type FaltanteInfonavit, DIAS_MES } from '@/lib/infonavit/prefill';
import { rankearInmuebles, FACTORES_DEFAULT, type FactoresPersonales } from '@/lib/infonavit/sugerencia';
import { SugerenciaInmueble } from '@/components/trol3/SugerenciaInmueble';
import { NumFmt } from '@/components/trol3/NumFmt';
import type {
  ClienteInfonavit, InmuebleInfonavit, PalancasInfonavit, ResultadoInfonavit,
  SupuestosInfonavit, TitularInfonavit,
} from '@trol/pension-core';

export interface Proyecto {
  id: string; clave: number | null; desarrollo: string; zona: string | null; m2: number | null;
  avaluo: number; escrituracion: number; costo_aliado: number | null; renta: number;
  pct_excedente_constructora?: number | null;
  renta_estimada: boolean; plusvalia: number; plusvalia_validada: boolean;
  notariales_credito: number; notariales_adicionales: number; comision_desarrollador: number;
  aliado_cubre_notariales: boolean; disponible: boolean; notas: string | null;
  /** Ficha PDF pública del inmueble (bucket fichas-inmuebles); va a la cotización y a la propuesta. */
  ficha_url?: string | null;
  /** 279 · Nombre comercial: lo ve el cliente en la cotización inicial. */
  nombre_comercial?: string | null;
  /** 279 · Ubicación comercial, en renglón aparte (ej. Zumpango · cerca del AIFA). */
  ubicacion_comercial?: string | null;
}

export interface SupuestosGlobales {
  r_ssv: number; inflacion: number; aport_patronal: number; mantenimiento: number;
  gestion: number; aplica_gestion: boolean; comision_venta: number; alterno: number;
  base_plusvalia: string; uma_mensual: number; monto_max_credito: number;
  horizontes: number[]; meses_cotizando_default: number; saldo_min_asesoria: number;
  /** Mínimo para entrar como cotitular. Más bajo que el de asesoría a
   *  propósito: en conyugal Infonavit suma el monto máximo de cada titular. */
  saldo_min_cotitular: number;
  /** Términos comerciales del Rescate Infonavit (112). */
  rescate_sin_costo_desde: number;
  rescate_costo_pct: number;
  credito_minimo: number;
  /** 231 · Reglas de la sugerencia de inmueble (columnas nuevas; opcionales por si la fila vieja no las trae). */
  apalancamiento_max?: number | null;
  empate_min?: number | null;
  empate_pct?: number | null;
}

const mxn0 = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const money = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? '—' : mxn0.format(n));
const pct = (n: number | null | undefined, d = 1) => (n == null || !Number.isFinite(n) ? '—' : `${(n * 100).toFixed(d)}%`);

const card = 'rounded-2xl border border-line bg-white p-5';
const h2 = 'text-xs font-bold uppercase tracking-wide text-muted';
const inp = 'w-full rounded-lg border border-line px-2 py-1 text-sm';
const btn = 'rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold hover:bg-cream disabled:opacity-50';

/** Las notas de lectura del Excel: lo que el asesor necesita para defender el número. */
function Nota({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 rounded-lg bg-cream px-3 py-2 text-[11px] leading-relaxed text-muted">{children}</p>;
}

function Campo({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-[11px] font-semibold text-muted">{label}</span>
      {children}
      {sub ? <span className="mt-0.5 block text-[10px] leading-tight text-muted">{sub}</span> : null}
    </label>
  );
}


function Fila({ label, vals, fmt = money, negativo, indent, fuerte }: {
  label: string; vals: (number | null)[]; fmt?: (n: number | null | undefined) => string;
  negativo?: boolean; indent?: boolean; fuerte?: boolean;
}) {
  return (
    <tr className={fuerte ? 'font-bold' : ''}>
      <td className={`py-1 pr-3 ${indent ? 'pl-4 text-muted' : ''}`}>{label}</td>
      {vals.map((v, i) => (
        <td key={i} className={`py-1 text-right tabular-nums ${negativo && v != null && v < 0 ? 'text-red-700' : ''}`}>{fmt(v)}</td>
      ))}
    </tr>
  );
}

const ETIQUETA_SENAL: Record<string, string> = {
  credito_excede_monto_maximo: 'El crédito rebasa el monto máximo que autoriza Infonavit',
  retencion_arriba_30pct: 'La retención pasa del 30% del salario: Infonavit rara vez la autoriza',
};
function textoSenal(s: string): string {
  if (ETIQUETA_SENAL[s]) return ETIQUETA_SENAL[s];
  const [k, v] = s.split(':');
  const n = Number(v);
  if (k === 'desembolso_mensual') return `El cliente desembolsa ${money(n)} al mes (la renta no cubre la retención)`;
  if (k === 'notariales_cliente') return `${money(n)} de notariales adicionales que paga de contado al inicio`;
  if (k === 'edad_al_termino') return `Termina de pagar a los ${v} años — informativo, no bloquea`;
  return s;
}

export interface AsesoriaGuardada {
  id: string; created_at: string; mejor_horizonte: number | null; ventaja_corte: number | null;
  credito: number | null; desarrollo: string | null; miembro: string | null;
  cotitular_nombre: string | null; es_cotitular: boolean; nota: string | null;
  nombre: string | null; horizonte: number | null; efectivo: number | null;
  /** 232 · Ficha PDF del inmueble de esa propuesta (congelada o del catálogo). */
  ficha_url?: string | null;
}

type Origen = { salario: string; ssv: string; meses_cotizando: string; conserva_valor: string; ingreso_real: string };
type CotitularCliente = { personaId: string; nombre: string; origen: Origen; saldoCapa: string | null; creditoVigente: boolean | null };
type ModoCotitular = 'no' | 'cliente' | 'manual';
type Hallazgo = {
  id: string; nombre: string | null; apellidos: string | null; curp: string | null;
  edad: number | null; ley: string | null;
  // 110b: la búsqueda ya dice si califica, para no tener que cargar a la
  // persona antes de saber que no puede entrar.
  status_empleo: string | null; saldo_infonavit: number | null; saldo_capa: string | null;
  credito_vigente: boolean | null; califica: boolean | null; motivo: string | null;
};
type R = { ok: boolean; error?: string; personas?: Hallazgo[]; id?: string } & Partial<CotitularCliente> & { titular?: TitularInfonavit };

export function AsesoriaInfonavit({ personaId, cliente, base, origen, saldo, proyectos, supuestos, historial, faltantes, desdeSemilla }: {
  personaId: string;
  /** Lo que hay que capturar antes de poder calcular. Vacío = listo. */
  faltantes: FaltanteInfonavit[];
  desdeSemilla: boolean;
  cliente: { nombre: string; ley: string; edad: number | null; cotiza: boolean; creditoVigente: boolean | null };
  base: TitularInfonavit;
  origen: Origen;
  saldo: { capa: string | null; estimado: number | null; vigente: boolean | null };
  proyectos: Proyecto[];
  supuestos: SupuestosGlobales;
  historial: AsesoriaGuardada[];
}) {
  const creditoMin = Number(supuestos.credito_minimo ?? 100000);
  const minCotitular = Number(supuestos.saldo_min_cotitular ?? 100000);
  const enCatalogo = proyectos.filter((p) => p.disponible);
  // Default: el inmueble que le genera el crédito más chico por encima del mínimo.
  // Crédito con sobreprecio 0 = escrituración + notariales del crédito − saldo; si no
  // llega al mínimo, el sobreprecio requerido lo deja exactamente en el mínimo.
  const [proyectoId, setProyectoId] = useState(() => {
    const ssv0 = base.ssv || 0;
    const porCredito = enCatalogo
      .filter((p) => sobreprecioMinimo(p, ssv0, creditoMin).viable)
      .map((p) => ({ id: p.id, credito: Math.max(p.escrituracion + p.notariales_credito - ssv0, creditoMin) }))
      .sort((a, b) => a.credito - b.credito);
    return porCredito[0]?.id ?? enCatalogo[0]?.id ?? '';
  });
  const [t1, setT1] = useState<TitularInfonavit>(base);
  const [modoCotitular, setModoCotitular] = useState<ModoCotitular>('no');
  // 323 · Quién presta: Infonavit (default) o un banco con el programa Cuenta Infonavit + Crédito
  // Bancario, abierto a cualquier cliente. La tasa del banco arranca en la de Infonavit (null) y el
  // asesor la mueve cuando tiene la propuesta de la institución financiera.
  const [esquema, setEsquema] = useState<'infonavit' | 'banco'>(cliente.cotiza ? 'infonavit' : 'banco');
  const [tasaBanco, setTasaBanco] = useState<number | null>(null);
  // 324 · Plazo del banco en años; null = el de referencia del motor (hasta 20 años, sin pasar de 75 de edad).
  const [plazoBanco, setPlazoBanco] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [hallazgos, setHallazgos] = useState<Hallazgo[]>([]);
  // Una búsqueda que falla tiene que verse. Antes el error se convertía en
  // lista vacía y era indistinguible de "no existe esa persona".
  const [msgBusqueda, setMsgBusqueda] = useState<string | null>(null);
  const [cotitular, setCotitular] = useState<CotitularCliente | null>(null);
  const [buscando, buscar] = useTransition();
  const [guardando, guardar] = useTransition();
  const [nota, setNota] = useState('');
  // null = seguir la recomendación del motor. En cuanto el asesor elige, manda su elección:
  // el óptimo no siempre es lo que el cliente quiere, y el plazo se conversa.
  const [horizonteElegido, setHorizonteElegido] = useState<number | null>(null);
  const [nombre, setNombre] = useState('');
  const [nombreTocado, setNombreTocado] = useState(false);
  const [archivando, archivar] = useTransition();
  const [msgGuardar, setMsgGuardar] = useState<string | null>(null);
  const conCotitular = modoCotitular !== 'no';
  const [t2, setT2] = useState<TitularInfonavit>({
    regimen: 73, edad: 0, salario_imss: 0, ssv: 0,
    meses_cotizando: supuestos.meses_cotizando_default, ingreso_real: 0, deducciones_usadas: 0, conserva_valor: 1,
  });
  const [pal, setPal] = useState<PalancasInfonavit>({
    plusvalia: (enCatalogo.find((p) => p.id === proyectoId) ?? enCatalogo[0])?.plusvalia ?? 0.06,
    alterno: supuestos.alterno,
    pct_deuda: 0, tasa_deuda: 0.2, corte_anios: 5,
  });
  // false = el corte sigue el default venta + 3 años con piso de 5; el asesor puede fijarlo.
  const [corteTocado, setCorteTocado] = useState(false);
  const [verInterno, setVerInterno] = useState(false);
  // Escriturar por arriba del precio de venta, topado al avalúo. El diferencial se
  // le entrega al cliente en efectivo a la firma.
  const [sobreprecio, setSobreprecio] = useState(0);
  // Faltantes que el asesor resuelve aquí mismo, sin salir de la pestaña.
  const [sbcNuevo, setSbcNuevo] = useState('');
  const [fnacNueva, setFnacNueva] = useState('');
  const [pmgDecidida, setPmgDecidida] = useState(false);
  const [msgFalta, setMsgFalta] = useState<string | null>(null);
  const [resolviendo, resolver] = useTransition();
  const pendientes = faltantes.filter((f) => !(f === 'conserva_valor' && pmgDecidida));
  const compartiendo = useCompartiendo(); // asesoría compartiendo pantalla: el PnL del aliado no se pinta
  const [aliadoVende, setAliadoVende] = useState(true);
  const [aliadoRenta, setAliadoRenta] = useState(true);
  // 228 · Factores personales de la sugerencia de inmueble (sólo asesor; se guardan con la asesoría).
  const [factores, setFactores] = useState<FactoresPersonales>(() => FACTORES_DEFAULT(base.ingreso_real || base.salario_imss || 0));

  const setP = <K extends keyof PalancasInfonavit>(k: K, v: PalancasInfonavit[K]) => setPal((o) => ({ ...o, [k]: v }));
  const set1 = <K extends keyof TitularInfonavit>(k: K, v: TitularInfonavit[K]) => setT1((o) => ({ ...o, [k]: v }));
  const set2 = <K extends keyof TitularInfonavit>(k: K, v: TitularInfonavit[K]) => setT2((o) => ({ ...o, [k]: v }));

  const supMotor: Partial<SupuestosInfonavit> = useMemo(() => ({
    r_ssv: supuestos.r_ssv, inflacion: supuestos.inflacion, aport_patronal: supuestos.aport_patronal,
    mantenimiento: supuestos.mantenimiento, gestion: supuestos.gestion, aplica_gestion: supuestos.aplica_gestion,
    comision_venta: supuestos.comision_venta, uma_mensual: supuestos.uma_mensual,
    monto_max_credito: supuestos.monto_max_credito, horizontes: supuestos.horizontes,
    credito_minimo: Number(supuestos.credito_minimo ?? 100000),
    base_plusvalia: supuestos.base_plusvalia === 'avaluo' ? 'avaluo' : 'escrituracion',
  }), [supuestos]);

  const banco = esquema === 'banco';
  const clienteMotor: ClienteInfonavit = {
    titulares: conCotitular ? [t1, t2] : [t1],
    ...(banco ? { esquema: 'banco' as const, ...(tasaBanco ? { tasa_manual: tasaBanco } : {}), ...(plazoBanco ? { plazo_manual: plazoBanco } : {}) } : {}),
  };

  // No se puede comprar con la pura subcuenta: Infonavit siempre presta algo. Si ni
  // escriturando al avalúo queda el crédito mínimo, ese inmueble no le sirve a esta
  // persona y no se ofrece.
  const ssvTotal = clienteMotor.titulares.reduce((acc, x) => acc + (x.ssv || 0), 0);
  const disponibles = enCatalogo.filter((p) => sobreprecioMinimo(p, ssvTotal, creditoMin).viable);
  const proyecto = disponibles.find((p) => p.id === proyectoId) ?? disponibles[0] ?? null;
  // Cuánto hay que escriturar por arriba para que la operación exista.
  const minimo = proyecto ? sobreprecioMinimo(proyecto, ssvTotal, creditoMin) : null;
  const faltaSobreprecio = Boolean(minimo && sobreprecio < minimo.requerido);

  const inmueble: InmuebleInfonavit | null = proyecto && {
    avaluo: proyecto.avaluo, escrituracion: proyecto.escrituracion, costo_aliado: proyecto.costo_aliado ?? proyecto.escrituracion,
    renta: proyecto.renta, plusvalia: proyecto.plusvalia, notariales_credito: proyecto.notariales_credito,
    notariales_adicionales: proyecto.notariales_adicionales, comision_desarrollador: proyecto.comision_desarrollador,
    aliado_cubre_notariales: proyecto.aliado_cubre_notariales,
    sobreprecio,
    // 217 · la constructora retiene su % de todo el sobreprecio; el cliente recibe el resto.
    pct_sobreprecio_constructora: proyecto.pct_excedente_constructora ?? 0,
  };
  const pctConstructora = Math.max(0, Math.min(1, proyecto?.pct_excedente_constructora ?? 0));

  // Horizonte de medición default: venta + 3 años, con piso de 5. La venta de referencia
  // sale de una corrida con corte fijo de 5 para que la recomendación no se retroalimente.
  const corteEfectivo = useMemo(() => {
    if (corteTocado) return pal.corte_anios;
    let venta = horizonteElegido;
    if (venta == null && inmueble) {
      try { venta = calcularAsesoriaInfonavit(clienteMotor, inmueble, supMotor, { ...pal, corte_anios: 5 }).veredicto.mejor_horizonte; }
      catch { venta = null; }
    }
    return venta == null ? 5 : Math.max(5, venta / 12 + 3);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corteTocado, horizonteElegido, proyectoId, t1, t2, conCotitular, esquema, tasaBanco, plazoBanco, pal, supMotor, sobreprecio]);
  const palEff: PalancasInfonavit = { ...pal, corte_anios: corteEfectivo };

  const { r, error } = useMemo(() => {
    if (!inmueble) return { r: null, error: null as string | null };
    try { return { r: calcularAsesoriaInfonavit(clienteMotor, inmueble, supMotor, palEff), error: null }; }
    catch (e) { return { r: null as ResultadoInfonavit | null, error: e instanceof Error ? e.message : 'Error de cálculo' }; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectoId, t1, t2, conCotitular, esquema, tasaBanco, plazoBanco, pal, corteEfectivo, supMotor, sobreprecio]);

  // Sensibilidad: la plusvalía es el supuesto que más mueve la conclusión y casi nunca
  // tiene respaldo de mercado. Ver la ventaja a varias plusvalías evita venderla como certeza.
  const sensibilidad = useMemo(() => {
    if (!inmueble) return null;
    const gs = [0, 0.02, 0.04, 0.06, 0.08, 0.10];
    return gs.map((g) => {
      try {
        const rr = calcularAsesoriaInfonavit(clienteMotor, inmueble, supMotor, { ...palEff, plusvalia: g });
        return { g, filas: rr.tabla.map((f) => ({ h: f.horizonte, ventaja: f.ventaja_corte, efectivo: f.efectivo })) };
      } catch { return { g, filas: [] }; }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proyectoId, t1, t2, conCotitular, esquema, tasaBanco, plazoBanco, pal, corteEfectivo, supMotor, sobreprecio]);

  // 228 · El motor corrido para todos los inmuebles disponibles, al mismo horizonte, con el
  // semáforo de riesgo. Orden por ventaja (decisión Raúl 10-oct-2026); el semáforo no reordena.
  const sugerencia = useMemo(() => {
    if (!disponibles.length) return null;
    try {
      return rankearInmuebles({
        proyectos: disponibles, cliente: clienteMotor, supuestos: supMotor, palancas: palEff, factores,
        creditoMin, horizonteElegido, horizonteFallback: r?.veredicto.mejor_horizonte ?? null,
        reglas: {
          ...(supuestos.apalancamiento_max != null ? { apalancamiento_max: Number(supuestos.apalancamiento_max) } : {}),
          ...(supuestos.empate_min != null ? { empate_min: Number(supuestos.empate_min) } : {}),
          ...(supuestos.empate_pct != null ? { empate_pct: Number(supuestos.empate_pct) } : {}),
        },
      });
    } catch { return null; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [disponibles.length, t1, t2, conCotitular, esquema, tasaBanco, plazoBanco, pal, corteEfectivo, supMotor, factores, horizonteElegido, r?.veredicto.mejor_horizonte]);

  if (!disponibles.length) {
    return (
      <section className={card}>
        <p className="text-sm">
          {enCatalogo.length === 0
            ? <>No hay inmuebles disponibles en el catálogo. Cárgalos en <b>Inmuebles</b> antes de armar una asesoría.</>
            : <>Con un saldo de <b>{money(ssvTotal)}</b> ninguno de los inmuebles del catálogo deja el crédito mínimo de {money(creditoMin)}, ni escriturando al avalúo. <b>No se puede comprar sólo con la subcuenta</b>: hace falta un inmueble más caro.</>}
        </p>
      </section>
    );
  }

  const hs = r?.tabla.map((f) => f.horizonte) ?? supuestos.horizontes;
  const sugerida = r ? r.tabla.find((f) => f.horizonte === r.veredicto.mejor_horizonte) ?? null : null;
  const elegida = r ? r.tabla.find((f) => f.horizonte === (horizonteElegido ?? r.veredicto.mejor_horizonte)) ?? sugerida : null;
  const horizonte = elegida?.horizonte ?? r?.veredicto.mejor_horizonte ?? null;
  const sigueSugerencia = horizonte === r?.veredicto.mejor_horizonte;
  // Default del nombre: a quien, donde y a cuanto tiempo. Con eso el historial se lee solo.
  const nombreSugerido = [
    cotitular ? `${cliente.nombre} y ${cotitular.nombre}` : cliente.nombre,
    proyecto?.desarrollo,
    horizonte ? `${horizonte} meses` : null,
  ].filter(Boolean).join(' · ');
  const saldoSinConfirmar = saldo.capa === 'calculado' || saldo.vigente === false;

  // PnL interno del aliado (hoja `Interno`). Nunca se comparte con el cliente.
  // Reglas 29/30-ago-2026: la comisión del desarrollador se paga sobre el COSTO ALIADO (no
  // sobre la escrituración). El sobrante repartible = escrituración − costo aliado − los
  // notariales adicionales que regalamos; sobre ESE neto la constructora retiene su % por
  // inmueble (Laureles: 25%).
  const pnl = (() => {
    if (!r || !proyecto || !elegida) return null;
    const costoAliado = proyecto.costo_aliado ?? proyecto.escrituracion;
    const bruto = proyecto.escrituracion - costoAliado;
    const notarialesRegalados = proyecto.aliado_cubre_notariales ? proyecto.notariales_adicionales : 0;
    const excedente = bruto - notarialesRegalados;
    const aConstructora = excedente * (proyecto.pct_excedente_constructora ?? 0);
    const margen = excedente - aConstructora;
    const comisionDesarrollador = costoAliado * proyecto.comision_desarrollador;
    const inicio = margen + comisionDesarrollador;
    const gestion = aliadoRenta ? proyecto.renta * supuestos.gestion * elegida.horizonte : 0;
    const reventa = aliadoVende ? -elegida.bloques.detalle.comision_venta : 0;
    // 217 · lo que la constructora retiene del sobreprecio: sale del bolsillo del cliente, no del margen de Trol.
    const constructoraSobreprecio = r.operacion.sobreprecio_constructora ?? 0;
    return { bruto, excedente, aConstructora, margen, comisionDesarrollador, notarialesRegalados, inicio, gestion, reventa, constructoraSobreprecio,
      total: inicio + gestion + reventa, sobreEscrituracion: (inicio + gestion + reventa) / proyecto.escrituracion };
  })();

  return (
    <div className="space-y-4">
      {/* ---------------- Cabecera ---------------- */}
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-extrabold">Asesoría Infonavit · {cliente.nombre}</h1>
            <p className="text-xs text-muted">
              {cliente.ley} · {cliente.edad ? `${cliente.edad} años` : 'edad desconocida'} ·{' '}
              {cliente.cotiza ? 'cotizando' : 'sin cotizar'} · saldo de vivienda {money(t1.ssv)}
              {cliente.creditoVigente ? ' · con crédito Infonavit vigente' : ''}
            </p>
          </div>
        </div>
        {saldoSinConfirmar && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            El saldo de {money(t1.ssv)} es <b>nuestro estimado</b>, no un dato de su cuenta. Sirve para ver si vale
            la pena la conversación; para <b>formalizar la propuesta</b> hay que pedirle el saldo real de mi cuenta Infonavit.
          </p>
        )}
        {cliente.creditoVigente && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Aparece con un <b>crédito Infonavit vigente</b>: confirma que su subcuenta esté libre antes de avanzar.
          </p>
        )}
      </section>

      {pendientes.length > 0 ? (
        <section className={card}>
          <h2 className={h2}>Faltan datos para armar el escenario</h2>
          <p className="mt-1 text-xs text-muted">
            Este expediente no tiene consulta del IMSS, pero sí lo suficiente para el proyecto Infonavit.
            Captura lo que falta y la pestaña calcula igual.
          </p>
          <ul className="mt-3 space-y-3">
            {pendientes.map((f) => (
              <li key={f} className="rounded-xl border border-line p-3">
                <div className="text-sm font-semibold">{ETIQUETA_FALTANTE[f].titulo}</div>
                <p className="mt-0.5 text-[11px] text-muted">{ETIQUETA_FALTANTE[f].por_que}</p>

                {f === 'salario_diario' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input value={sbcNuevo} onChange={(ev) => setSbcNuevo(ev.target.value)} inputMode="decimal"
                      placeholder="Salario diario ante el IMSS" className="w-56 rounded-lg border border-line px-2 py-1 text-sm" />
                    {Number(sbcNuevo) > 0 && (
                      <span className="text-xs text-muted">= {money(Number(sbcNuevo) * DIAS_MES)} al mes</span>
                    )}
                    <button disabled={resolviendo || !(Number(sbcNuevo) > 0)} className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      onClick={() => resolver(async () => {
                        const res = (await declararAsesor(personaId, 'salario_diario', Number(sbcNuevo), 'declarado')) as R;
                        setMsgFalta(res.ok ? null : res.error ?? 'error');
                      })}>Guardar en el expediente</button>
                  </div>
                )}

                {f === 'ley' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(['Ley73', 'Ley97'] as const).map((l) => (
                      <button key={l} disabled={resolviendo} className={btn}
                        onClick={() => resolver(async () => {
                          const res = (await declararAsesor(personaId, 'ley', l, 'declarado')) as R;
                          setMsgFalta(res.ok ? null : res.error ?? 'error');
                        })}>{l === 'Ley73' ? 'Ley 73' : 'Ley 97'}</button>
                    ))}
                  </div>
                )}

                {f === 'fecha_nacimiento' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input type="date" value={fnacNueva} onChange={(ev) => setFnacNueva(ev.target.value)} max={new Date().toISOString().slice(0, 10)}
                      className="w-44 rounded-lg border border-line px-2 py-1 text-sm" />
                    {fnacNueva && (
                      <span className="text-xs text-muted">= {Math.floor((Date.now() - new Date(fnacNueva).getTime()) / 86_400_000 / 365.25)} años</span>
                    )}
                    <button disabled={resolviendo || !fnacNueva} className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      onClick={() => resolver(async () => {
                        const res = (await declararAsesor(personaId, 'fecha_nacimiento', fnacNueva, 'declarado')) as R;
                        setMsgFalta(res.ok ? null : res.error ?? 'error');
                      })}>Guardar en el expediente</button>
                    <span className="basis-full text-[11px] text-muted">Sin CURP se guarda como dato declarado; cuando llegue la CURP, la fecha validada lo sustituye.</span>
                  </div>
                )}

                {f === 'conserva_valor' && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button disabled={resolviendo} className={btn}
                      onClick={() => { set1('conserva_valor', 1); setPmgDecidida(true); }}>
                      Sí, la supera: conserva todo su saldo
                    </button>
                    <button disabled={resolviendo} className={btn}
                      onClick={() => { set1('conserva_valor', 0); setPmgDecidida(true); }}>
                      No, quedaría en PMG: el saldo se consumiría
                    </button>
                    <button disabled={resolviendo} className={btn}
                      onClick={() => { set1('conserva_valor', 0.5); setPmgDecidida(true); }}>
                      A caballo: ajusto el % a mano
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {msgFalta && <p className="mt-2 text-xs text-red-600">{msgFalta}</p>}
        </section>
      ) : (
      <>
      {/* ---------------- 323 · Quién presta ---------------- */}
      <section className={card}>
        <h2 className={h2}>Tipo de crédito</h2>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div role="radiogroup" aria-label="Tipo de crédito" className="flex gap-2">
            {([['infonavit', 'Crédito Infonavit'], ['banco', 'Infonavit + crédito bancario']] as const).map(([k, t]) => (
              <button key={k} type="button" role="radio" aria-checked={esquema === k} onClick={() => setEsquema(k)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${esquema === k ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink hover:bg-cream'}`}>
                {t}
              </button>
            ))}
          </div>
          {banco ? (
            <label className="text-xs font-semibold">
              Tasa anual del banco (%)
              <input type="number" step="0.01" min="0" max="40" inputMode="decimal"
                value={tasaBanco != null ? Number((tasaBanco * 100).toFixed(2)) : ''}
                placeholder={r ? (r.cliente_derivado.tasa * 100).toFixed(2) : ''}
                onChange={(e) => { const n = Number(e.target.value); setTasaBanco(e.target.value !== '' && Number.isFinite(n) && n > 0 ? n / 100 : null); }}
                className="mt-1 block w-28 rounded-lg border border-line px-2 py-1.5 text-sm font-normal" />
            </label>
          ) : null}
          {banco ? (
            <label className="text-xs font-semibold">
              Plazo (años)
              <input type="number" step="1" min="1" max="30" inputMode="numeric"
                value={plazoBanco != null ? plazoBanco : ''}
                placeholder={r ? r.cliente_derivado.plazo.toFixed(0) : ''}
                onChange={(e) => { const n = Math.round(Number(e.target.value)); setPlazoBanco(e.target.value !== '' && Number.isFinite(n) && n >= 1 ? Math.min(30, n) : null); }}
                className="mt-1 block w-24 rounded-lg border border-line px-2 py-1.5 text-sm font-normal" />
            </label>
          ) : null}
        </div>
        {banco ? (
          <p className="mt-2 text-xs text-muted">
            Programa Cuenta Infonavit + Crédito Bancario: el saldo de vivienda entra completo y el resto lo presta un banco, cotice o no el cliente.{' '}
            <b>La tasa depende de la institución financiera</b>; {tasaBanco != null ? 'estás usando la que capturaste' : `mientras no captures una se usa la de Infonavit como referencia${r ? ` (${(r.cliente_derivado.tasa * 100).toFixed(2)}%)` : ''}`}.
            El monto y el plazo también los autoriza el banco según los <b>ingresos comprobables</b> del cliente; {plazoBanco != null ? 'estás usando el plazo que capturaste' : `sin plazo capturado se usa uno de referencia${r ? ` (${r.cliente_derivado.plazo.toFixed(0)} años: hasta 20, sin pasar de 75 de edad)` : ''}`}.
          </p>
        ) : null}
      </section>

      {/* ---------------- Datos del titular ---------------- */}
      <section className={card}>
        <h2 className={h2}>Datos del titular</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Edad" sub="Define el plazo: MIN(30, 70 − edad)"><NumFmt tipo="dec1" value={t1.edad} onChange={(v) => set1('edad', v)} /></Campo>
          <Campo label="Salario mensual IMSS" sub={origen.salario}><NumFmt tipo="dinero" value={t1.salario_imss} onChange={(v) => set1('salario_imss', v)} /></Campo>
          <Campo label="Saldo de vivienda" sub={origen.ssv}><NumFmt tipo="dinero" value={t1.ssv} onChange={(v) => set1('ssv', v)} /></Campo>
          <Campo label="Meses que seguirá cotizando" sub={origen.meses_cotizando}><NumFmt tipo="entero" value={t1.meses_cotizando} onChange={(v) => set1('meses_cotizando', v)} /></Campo>
          <Campo label="Ingreso real mensual" sub={origen.ingreso_real}><NumFmt tipo="dinero" value={t1.ingreso_real} onChange={(v) => set1('ingreso_real', v)} /></Campo>
          <Campo label="Otras deducciones personales (anuales)" sub="Compiten por el mismo tope del 151-IV y bajan la devolución de ISR">
            <NumFmt tipo="dinero" value={t1.deducciones_usadas} onChange={(v) => set1('deducciones_usadas', v)} />
          </Campo>
          {t1.regimen === 97 && (
            <Campo label="% del saldo que conserva valor (Ley 97)" sub={origen.conserva_valor}>
              <NumFmt tipo="pct" value={t1.conserva_valor} onChange={(v) => set1('conserva_valor', v)} />
            </Campo>
          )}
        </div>
        <div className="mt-4 border-t border-line pt-3">
          <span className="text-[11px] font-semibold text-muted">¿Habrá cotitular? · Crédito conyugal: Infonavit suma el monto máximo de cada titular</span>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
            {([['no', 'Sin cotitular'], ['cliente', 'Buscar entre clientes de Trol'], ['manual', 'Capturar a mano']] as [ModoCotitular, string][]).map(([k, l]) => (
              <button key={k} onClick={() => { setModoCotitular(k); if (k !== 'cliente') setCotitular(null); }}
                className={`rounded-lg px-2.5 py-1 font-semibold ${modoCotitular === k ? 'bg-ink text-white' : 'border border-line bg-white hover:bg-cream'}`}>{l}</button>
            ))}
          </div>
          {modoCotitular === 'cliente' && (
            <div className="mt-3">
              {cotitular ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg bg-cream px-3 py-2 text-xs">
                  <b>{cotitular.nombre}</b>
                  <span className="text-muted">
                    saldo {cotitular.saldoCapa === 'declarado' || cotitular.saldoCapa === 'validado' ? 'reportado' : 'estimado'}
                    {cotitular.creditoVigente ? ' · con crédito vigente' : ''}
                  </span>
                  <button className="ml-auto rounded-lg border border-line bg-white px-2 py-0.5 font-semibold" onClick={() => { setCotitular(null); setHallazgos([]); setMsgBusqueda(null); }}>Quitar</button>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <input value={q} onChange={(ev) => setQ(ev.target.value)} placeholder="Nombre o CURP del cónyuge" className="w-64 rounded-lg border border-line px-2 py-1 text-sm" />
                    <button disabled={buscando} className="rounded-lg bg-ink px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50"
                      onClick={() => buscar(async () => {
                        const r = (await buscarCotitular(q)) as R;
                        if (!r.ok) { setHallazgos([]); return setMsgBusqueda(r.error ?? 'No se pudo buscar.'); }
                        const hs = r.personas ?? [];
                        setHallazgos(hs);
                        setMsgBusqueda(hs.length ? null : 'Nadie con ese nombre o CURP en los expedientes de Trol.');
                      })}>Buscar</button>
                  </div>
                  <p className="mt-1 text-[11px] text-muted">
                    Basta con nombre y apellido, en cualquier orden. Para entrar al
                    crédito conyugal el cónyuge debe estar cotizando y tener más de{' '}
                    {money(minCotitular)} en su Infonavit.
                  </p>
                  {msgBusqueda && <p className="mt-1 text-xs text-brick">{msgBusqueda}</p>}
                  {hallazgos.length > 0 && (
                    <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                      {hallazgos.filter((h) => h.id !== personaId).map((h) => {
                        // `califica` viene de la base (110b). Si no califica se dice
                        // por qué y no se deja usar: mejor un no explicado que un
                        // botón que no hace nada.
                        const puede = h.califica !== false;
                        return (
                          <li key={h.id} className={`flex items-center justify-between gap-2 px-3 py-1.5 text-xs ${puede ? '' : 'bg-cream/60'}`}>
                            <span>
                              {[h.nombre, h.apellidos].filter(Boolean).join(' ')}{' '}
                              <span className="text-muted">
                                {h.curp ?? 'sin CURP'} · {h.edad ?? '—'} años · {h.ley ?? '—'}
                                {h.saldo_infonavit != null && ` · ${money(Number(h.saldo_infonavit))} en Infonavit`}
                                {h.saldo_capa && h.saldo_capa !== 'validado' && h.saldo_capa !== 'declarado' ? ' (estimado)' : ''}
                              </span>
                              {!puede && h.motivo && <span className="ml-1 font-semibold text-brick">· {h.motivo}</span>}
                              {puede && h.credito_vigente && <span className="ml-1 text-muted">· con crédito vigente</span>}
                            </span>
                            <button
                              disabled={!puede}
                              title={puede ? undefined : (h.motivo ?? undefined)}
                              className="rounded-lg border border-line px-2 py-0.5 font-semibold hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
                              onClick={() => buscar(async () => {
                                const r = (await cargarCotitular(h.id)) as R;
                                if (!r.ok) return setMsgGuardar(r.error ?? 'error');
                                setCotitular({ personaId: h.id, nombre: r.nombre as string, origen: r.origen as Origen, saldoCapa: r.saldoCapa ?? null, creditoVigente: r.creditoVigente ?? null });
                                if (r.titular) setT2(r.titular);
                                setMsgGuardar(null);
                              })}>Usar</button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {conCotitular && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Campo label="Régimen del cotitular">
              <select value={t2.regimen} onChange={(e) => set2('regimen', Number(e.target.value))} className={inp}>
                <option value={73}>Ley 73</option><option value={97}>Ley 97</option>
              </select>
            </Campo>
            <Campo label="Edad" sub="En conyugal el plazo lo manda el de MAYOR edad"><NumFmt tipo="dec1" value={t2.edad} onChange={(v) => set2('edad', v)} /></Campo>
            <Campo label="Salario mensual IMSS"><NumFmt tipo="dinero" value={t2.salario_imss} onChange={(v) => set2('salario_imss', v)} /></Campo>
            <Campo label="Saldo de vivienda"><NumFmt tipo="dinero" value={t2.ssv} onChange={(v) => set2('ssv', v)} /></Campo>
            <Campo label="Meses que seguirá cotizando"><NumFmt tipo="entero" value={t2.meses_cotizando} onChange={(v) => set2('meses_cotizando', v)} /></Campo>
            <Campo label="Ingreso real mensual"><NumFmt tipo="dinero" value={t2.ingreso_real} onChange={(v) => set2('ingreso_real', v)} /></Campo>
            {t2.regimen === 97 && (
              <Campo label="% que conserva valor (Ley 97)"><NumFmt tipo="pct" value={t2.conserva_valor} onChange={(v) => set2('conserva_valor', v)} /></Campo>
            )}
          </div>
        )}
      </section>


      {/* ---------------- 230 · Palancas del cliente ---------------- */}
      <section className={card}>
        <h2 className={h2}>Palancas del cliente</h2>
        <p className="mt-1 text-[11px] text-muted">Lo que depende de la persona, no del inmueble. Se guardan con la asesoría y no salen en el material del cliente.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Rendimiento alterno del cliente" sub="Su mejor uso realista del dinero: ésa es la vara honesta, no el 4% de Infonavit">
            <NumFmt tipo="pct" value={pal.alterno} onChange={(v) => setP('alterno', v)} />
          </Campo>
          <Campo label="% del efectivo que va a bajar deuda">
            <NumFmt tipo="pct" value={pal.pct_deuda} onChange={(v) => setP('pct_deuda', v)} />
          </Campo>
          <Campo label="Tasa promedio de esas deudas">
            <NumFmt tipo="pct" value={pal.tasa_deuda} onChange={(v) => setP('tasa_deuda', v)} />
          </Campo>
          <Campo label="Meses sin renta que puede absorber" sub="Lo que aguantaría de su bolsa entre un inquilino y otro">
            <NumFmt tipo="entero" value={factores.meses_sin_renta} onChange={(v) => setFactores({ ...factores, meses_sin_renta: Math.max(0, v) })} sufijo="meses" />
          </Campo>
          <Campo label="Lo que puede destinar al pago, al mes" sub="Además de la renta. Default: 15% de su ingreso real">
            <NumFmt tipo="dinero" value={factores.ingreso_disponible} onChange={(v) => setFactores({ ...factores, ingreso_disponible: Math.max(0, v) })} />
          </Campo>
          <Campo label="En cuántos meses necesita el dinero" sub="0 = sin urgencia. Con urgencia, el horizonte comparado es el más largo que quepa">
            <NumFmt tipo="entero" value={factores.urgencia_meses ?? 0} onChange={(v) => setFactores({ ...factores, urgencia_meses: v > 0 ? Math.round(v) : null })} sufijo="meses" />
          </Campo>
        </div>
        <div className="mt-4 border-t border-line pt-3">
          <span className="text-[11px] font-semibold text-muted">Horizonte de preferencia para mantener el inmueble</span>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
            {supuestos.horizontes.map((h) => {
              const activo = horizonteElegido === h;
              return (
                <button key={h} onClick={() => { setHorizonteElegido(h); setNombreTocado(false); }}
                  className={`rounded-lg px-2.5 py-1 font-semibold ${activo ? 'bg-ink text-white' : 'border border-line bg-white hover:bg-cream'}`}>
                  {h} meses
                </button>
              );
            })}
            <button onClick={() => { setHorizonteElegido(null); setNombreTocado(false); }}
              className={`rounded-lg px-2.5 py-1 font-semibold ${horizonteElegido == null ? 'bg-ink text-white' : 'border border-line bg-white hover:bg-cream'}`}>
              Sin preferencia: lo sugiere el motor
            </button>
          </div>
          <p className="mt-1 text-[10px] text-muted">
            Es el plazo con el que se comparan todos los inmuebles y el que se presenta en la propuesta{compartiendo ? '' : ' y en el PnL interno'}.
            Si el cliente tiene una fecha en mente, ésa pesa más que el sugerido del motor.
          </p>
        </div>
      </section>

      {/* ---------------- 228 · Qué inmueble le conviene ---------------- */}
      {!compartiendo && (
        <SugerenciaInmueble sugerencia={sugerencia} proyectoId={proyectoId}
          onElegir={(id) => { setProyectoId(id); setSobreprecio(0); const p = disponibles.find((x) => x.id === id); if (p) setP('plusvalia', p.plusvalia); setNombreTocado(false); }} />
      )}
      {/* ---------------- Inmueble seleccionado ---------------- */}
      <section className={card}>
        <h2 className={h2}>Inmueble seleccionado</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Campo label="Inmueble" sub={proyecto?.zona ?? undefined}>
            <select value={proyectoId} onChange={(e) => { setProyectoId(e.target.value); setSobreprecio(0); const p = disponibles.find((x) => x.id === e.target.value); if (p) setP('plusvalia', p.plusvalia); }} className={inp}>
              {disponibles.map((p) => <option key={p.id} value={p.id}>{p.desarrollo}</option>)}
            </select>
          </Campo>
          <Campo label="Plusvalía anual del mercado (este inmueble)" sub={proyecto && !proyecto.plusvalia_validada ? 'Sin respaldo de mercado: preséntalo como supuesto' : undefined}>
            <NumFmt tipo="pct" value={pal.plusvalia} onChange={(v) => setP('plusvalia', v)} />
          </Campo>
        </div>
        {proyecto && (
          <p className="mt-3 text-[11px] text-muted">
            Avalúo {money(proyecto.avaluo)} · escrituración {money(proyecto.escrituracion)} · renta {money(proyecto.renta)}
            {proyecto.renta_estimada ? <span className="text-amber-700"> (estimada, no observada)</span> : ' (observada en la zona)'} ·
            notariales del crédito {money(proyecto.notariales_credito)} · adicionales {money(proyecto.notariales_adicionales)}{' '}
            {proyecto.aliado_cubre_notariales ? '(los cubre el aliado)' : <span className="text-amber-700">(los paga el cliente de contado)</span>}
            {proyecto.notas ? <> · {proyecto.notas}</> : null}
            {proyecto.ficha_url ? <> · <a href={proyecto.ficha_url} target="_blank" rel="noreferrer" className="font-semibold underline">Ficha del inmueble ↗</a></> : null}
          </p>
        )}
        {r && (
          <p className="mt-3 border-t border-line pt-3 text-[11px] text-muted">
            Plazo de venta que se presenta: <b className="text-ink">{horizonte} meses</b>
            {horizonteElegido == null ? ' (sugerido por el motor para este inmueble)' : r.veredicto.mejor_horizonte !== horizonteElegido ? ` · el motor sugiere ${r.veredicto.mejor_horizonte} meses para este inmueble` : ' · coincide con el sugerido del motor'}.
          </p>
        )}
        {proyecto && proyecto.avaluo > proyecto.escrituracion && (
          <div className="mt-3 rounded-xl border border-line bg-cream/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-muted">
                Escriturar por arriba del precio de venta · tope {money(proyecto.avaluo - proyecto.escrituracion)} (el avalúo)
              </span>
              <span className="text-xs">
                Se le entregan <b>{money(sobreprecio * (1 - pctConstructora))}</b> en efectivo a la firma
                {pctConstructora > 0 && sobreprecio > 0 ? <span className="text-muted"> · la constructora se queda {money(sobreprecio * pctConstructora)} ({pct(pctConstructora, 0)})</span> : null}
              </span>
            </div>
            <input type="range" min={0} max={proyecto.avaluo - proyecto.escrituracion} step={5000}
              value={sobreprecio} onChange={(ev) => setSobreprecio(Number(ev.target.value))}
              className="mt-2 w-full" />
            <p className="mt-1 text-[11px] text-muted">
              Entra más saldo de vivienda a la operación en vez de quedarse al {pct(supuestos.r_ssv, 0)} en Infonavit.
              Sube lo que se escritura y por tanto el crédito, la retención y los intereses;{' '}
              <b>no sube lo que el inmueble vale</b>: la plusvalía sigue corriendo sobre {money(proyecto.escrituracion)}.
              {pctConstructora > 0 ? <> De cada $100,000 de más, el cliente recibe {money(100000 * (1 - pctConstructora))}; el resto es de la constructora y Trol no lo absorbe.</> : null}
            </p>
          </div>
        )}
        <Nota>
          El apalancamiento no es lineal: la plusvalía corre sobre el <b>100% del inmueble</b> todo el tiempo, mientras
          los intereses corren sólo sobre la deuda viva, que baja cada mes. Regla rápida: conviene más crédito cuando la
          plusvalía supera la tasa Infonavit neta del escudo fiscal (con 10.45% y marginal de 34%, ~6.9%).
        </Nota>
      </section>

      {faltaSobreprecio && minimo && (
        <section className="rounded-2xl border-2 border-amber-300 bg-amber-50/50 p-5">
          <h2 className="text-xs font-bold uppercase tracking-wide text-amber-800">No se puede comprar sólo con la subcuenta</h2>
          <p className="mt-2 text-sm">
            Su saldo de <b>{money(ssvTotal)}</b> alcanza para el inmueble completo, así que no quedaría crédito
            Infonavit y la operación no existe. Para que haya al menos {money(creditoMin)} de crédito hay que
            escriturar en <b>{money(minimo.escrituraMinima)}</b>: {money(minimo.requerido)} por arriba del precio de
            venta, que se le entregan en efectivo el día de la firma.
          </p>
          <button className="mt-3 rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white"
            onClick={() => setSobreprecio(minimo.requerido)}>
            Escriturar en {money(minimo.escrituraMinima)}
          </button>
        </section>
      )}

      {error && (
        <section className={card}>
          <p className="text-sm text-red-700"><b>El cálculo no cuadra:</b> {error}</p>
          <p className="mt-1 text-xs text-muted">La verificación interna del motor debe dar cero siempre. Revisa los datos capturados; si persiste, es un error de cableado y hay que reportarlo.</p>
        </section>
      )}

      {!faltaSobreprecio && r && (
        <>
          {/* ---------------- La operación ---------------- */}
          <section className={card}>
            <h2 className={h2}>La operación</h2>
            <div className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Kpi label={banco ? 'Crédito bancario' : 'Crédito Infonavit'} v={money(r.operacion.credito)} sub={banco ? 'el monto lo autoriza el banco' : `de ${money(r.cliente_derivado.monto_max)} máximo`} />
              <Kpi label={banco ? 'Pago mensual' : 'Retención mensual'} v={money(r.operacion.pmt)} sub={`${pct(r.operacion.pct_salario)} del salario`} />
              <Kpi label="Flujo mensual" v={money(r.operacion.flujo_mensual)} sub={r.operacion.flujo_mensual < 0 ? 'lo pone el cliente' : 'le sobra'} alerta={r.operacion.flujo_mensual < 0} />
              <Kpi label="Tasa y plazo" v={pct(r.cliente_derivado.tasa, 2)} sub={`${r.cliente_derivado.plazo.toFixed(1)} años${banco ? (tasaBanco != null ? ' · tasa del banco' : ' · tasa de referencia') : ''}`} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
              <Mini label="Saldo aplicado" v={money(r.operacion.saldo_apl)} />
              <Mini label="Remanente en Infonavit" v={money(r.operacion.remanente)} />
              <Mini label="Renta neta" v={money(r.operacion.renta_neta)} />
              <Mini label="Se liquida el crédito" v={r.mes_liquida_credito ? `mes ${r.mes_liquida_credito}` : `> ${supuestos.horizontes[supuestos.horizontes.length - 1]} meses`} />
              {r.operacion.sobreprecio > 0 && <Mini label="Efectivo a la firma" v={money(r.operacion.efectivo_firma)} />}
              {r.operacion.sobreprecio_constructora > 0 && <Mini label="Del sobreprecio, a la constructora" v={money(r.operacion.sobreprecio_constructora)} />}
              {r.operacion.sobreprecio > 0 && <Mini label="Escriturado" v={money(r.operacion.esc)} />}
            </div>
            {r.senales.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2">
                {r.senales.map((s) => (
                  <li key={s} className="rounded-lg bg-cream px-2.5 py-1 text-[11px]">{textoSenal(s)}</li>
                ))}
              </ul>
            )}
            <details className="mt-3 rounded-xl border border-line bg-cream/40 px-3 py-2">
              <summary className="cursor-pointer text-[11px] font-semibold text-muted">Avanzado</summary>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Campo label="Horizonte de medición (años)">
            <NumFmt tipo="dec1" value={corteEfectivo} onChange={(v) => { setCorteTocado(true); setP('corte_anios', v); }} sufijo="años" />
          </Campo>
              </div>
            </details>
            <Nota>
              El capital que la retención amortiza <b>no es un costo</b>: regresa peso por peso en el cheque de venta.
              La renta cuenta íntegra como ingreso y el único costo real del crédito son los intereses netos. Quién pone
              el efectivo cada mes es <b>liquidez, no valor</b>: eso lo responden las señales de arriba.
            </Nota>
          </section>

          {/* ---------------- Bloques I–IV ---------------- */}
          <section className={card}>
            <h2 className={h2}>De dónde sale la ventaja {horizonte ? <span className="normal-case text-muted">· plazo elegido: {horizonte} meses</span> : null}</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase text-muted">
                    <th className="py-1 text-left">Horizonte de venta (meses)</th>
                    {hs.map((h) => <th key={h} className="py-1 text-right">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <Fila fuerte label="I. Lo que produce el inmueble completo" vals={r.tabla.map((f) => f.bloques.I_inmueble)} negativo />
                  <Fila indent label="plusvalía sobre el 100% de la base" vals={r.tabla.map((f) => f.bloques.detalle.plusvalia_100)} />
                  <Fila indent label="descuento de compra" vals={r.tabla.map((f) => f.bloques.detalle.descuento)} />
                  <Fila indent label="renta neta acumulada" vals={r.tabla.map((f) => f.bloques.detalle.renta_acum)} />
                  <Fila indent label="comisión de venta" vals={r.tabla.map((f) => f.bloques.detalle.comision_venta)} negativo />
                  <Fila indent label="notariales del crédito (financiados)" vals={r.tabla.map((f) => f.bloques.detalle.notariales_credito)} negativo />
                  <Fila indent label="notariales a cargo del cliente" vals={r.tabla.map((f) => f.bloques.detalle.notariales_cliente)} negativo />
                  <Fila fuerte label="II. Costo neto de financiamiento" vals={r.tabla.map((f) => f.bloques.II_financiamiento)} negativo />
                  <Fila indent label="intereses sobre la deuda viva" vals={r.tabla.map((f) => f.bloques.detalle.intereses)} negativo />
                  <Fila indent label="devolución de ISR por intereses reales" vals={r.tabla.map((f) => f.bloques.detalle.isr_devuelto)} />
                  <Fila fuerte label="III. Lo que ese dinero ganaba en Infonavit" vals={r.tabla.map((f) => f.bloques.III_oportunidad)} negativo />
                  <Fila indent label="rendimiento del saldo aplicado" vals={r.tabla.map((f) => f.bloques.detalle.oportunidad_saldo)} negativo />
                  <Fila indent label="aportaciones netas" vals={r.tabla.map((f) => f.bloques.detalle.aportaciones_netas)} negativo />
                  <Fila fuerte label="IV. Saldo rescatado (Ley 97 bajo PMG)" vals={r.tabla.map((f) => f.bloques.IV_rescate)} />
                  {r.operacion.sobreprecio > 0 && (
                    <Fila fuerte label="V. Efectivo de la firma, a su rendimiento alterno" vals={r.tabla.map((f) => f.bloques.V_efectivo_firma)} />
                  )}
                  <tr className="border-t border-line"><td className="py-2 pr-3 font-bold">Ventaja del esquema a la venta</td>
                    {r.tabla.map((f) => <td key={f.horizonte} className={`py-2 text-right font-bold tabular-nums ${f.ventaja_venta < 0 ? 'text-red-700' : 'text-green-700'}`}>{money(f.ventaja_venta)}</td>)}
                  </tr>
                  <Fila label="Plusvalía de equilibrio (deja la ventaja en cero)" vals={r.tabla.map((f) => f.plusvalia_equilibrio)} fmt={(n) => pct(n, 2)} />
                  <Fila label="Rendimiento de conservar 12 meses más" vals={r.tabla.map((f) => f.rendimiento_conservar_12m)} fmt={(n) => pct(n, 1)} />
                </tbody>
              </table>
            </div>
            <Nota>
              Las aportaciones patronales <b>suman</b>: prepagan el crédito y evitan intereses a la tasa del cliente.
              Sólo se les resta el rendimiento SSV que dejan de devengar; como la tasa del crédito supera a la de la
              subcuenta, su efecto neto es positivo. El bloque IV es el caso en que, de no usarse, el sistema consumiría
              el saldo pagando la pensión que el cliente recibiría de todos modos (Ley 97 bajo PMG).
            </Nota>
          </section>

          {/* ---------------- Liquidez ---------------- */}
          <section className={card}>
            <h2 className={h2}>El valor de convertirlo en efectivo</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase text-muted">
                    <th className="py-1 text-left">Horizonte de venta (meses)</th>
                    {hs.map((h) => <th key={h} className="py-1 text-right">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  <Fila label="Recibe el día de la venta" vals={r.tabla.map((f) => f.recibe_dia)} fuerte />
                  <Fila indent label="venta estimada, neta de comisión" vals={r.tabla.map((f) => f.venta_estimada - f.comision_venta_total)} />
                  <Fila indent label="menos saldo del crédito ese día" vals={r.tabla.map((f) => -f.saldo_credito)} />
                  <Fila label="Neto de todo el periodo (día + rentas + ISR)" vals={r.tabla.map((f) => f.efectivo)} />
                  <Fila indent label="a bajar deuda" vals={r.tabla.map((f) => Math.max(0, f.efectivo) * pal.pct_deuda)} />
                  <Fila indent label="al rendimiento alterno" vals={r.tabla.map((f) => Math.max(0, f.efectivo) * (1 - pal.pct_deuda))} />
                  <Fila label="Valor adicional de la liquidez" vals={r.tabla.map((f) => f.valor_liquidez)} />
                  <tr className="border-t border-line">
                    <td className="py-2 pr-3 font-bold">Ventaja total al corte de {corteEfectivo} años</td>
                    {r.tabla.map((f) => <td key={f.horizonte} className={`py-2 text-right font-bold tabular-nums ${f.ventaja_corte < 0 ? 'text-red-700' : 'text-green-700'}`}>{money(f.ventaja_corte)}</td>)}
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted">
              Si nunca hace nada, su saldo y aportaciones en Infonavit valdrían <b>{money(r.contrafactual_corte)}</b> al
              corte de {corteEfectivo} años. Tasa de reinversión combinada: <b>{pct(r.tasa_combinada, 1)}</b>.
            </p>
            <Nota>
              <b>"Recibe el día de la venta"</b> es el número que ven los documentos del cliente: venta menos comisión y
              saldo del crédito, sin rentas ni ISR (esos ya se recibieron en el camino y se mencionan aparte). El
              <b> neto del periodo</b> los incluye y es la base de la reinversión y las comparaciones.
              Bajar deuda es un rendimiento <b>garantizado</b> a la tasa de esa deuda: cuando esa tasa supera al alterno,
              cada peso a deuda vale más que invertido. El supuesto es que la deuda seguiría viva todo el corte; si el
              cliente la pagaría pronto de todos modos, el beneficio real es menor. La venta se modela libre de ISR por
              la exención de casa habitación (LISR 93-XIX): déjalo como supuesto documentado y que lo confirme su contador.
            </Nota>
          </section>

          {/* ---------------- Veredicto ---------------- */}
          <section className="rounded-2xl border border-line bg-ink p-5 text-white">
            <h2 className="text-xs font-bold uppercase tracking-wide text-white/60">Veredicto con las palancas actuales</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div><div className="text-[11px] text-white/60">Mejor horizonte</div><div className="text-2xl font-extrabold text-lime">{r.veredicto.mejor_horizonte} meses</div></div>
              <div><div className="text-[11px] text-white/60">Plusvalía de equilibrio</div><div className="text-2xl font-extrabold">{pct(r.veredicto.plusvalia_equilibrio, 2)}</div></div>
              <div><div className="text-[11px] text-white/60">Fuente que más aporta</div><div className="text-2xl font-extrabold capitalize">{r.veredicto.fuente_dominante}</div></div>
            </div>
            <p className="mt-3 text-sm text-white/80">
              {r.veredicto.lectura_salida}. Ventaja total al corte con el plazo que vas a presentar
              ({horizonte} meses): <b className="text-lime">{money(elegida?.ventaja_corte)}</b> contra no hacer nada.
              {!sigueSugerencia && sugerida ? <span className="text-white/50"> Con los {sugerida.horizonte} meses que sugiere el motor serían {money(sugerida.ventaja_corte)}.</span> : null}
            </p>
            <p className="mt-2 text-[11px] text-white/50">
              El veredicto responde a las palancas actuales: es el punto de partida de la conversación, no la sustituye.
              Marca los supuestos como supuestos y presenta el contrafactual honesto.
            </p>
          </section>

          {/* ---------------- Sensibilidad ---------------- */}
          {sensibilidad && (
            <section className={card}>
              <h2 className={h2}>Sensibilidad: ventaja al corte según la plusvalía</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-line text-[11px] uppercase text-muted">
                      <th className="py-1 text-left">Plusvalía anual</th>
                      {hs.map((h) => <th key={h} className="py-1 text-right">{h} meses</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {sensibilidad.map((s) => (
                      <tr key={s.g} className={Math.abs(s.g - pal.plusvalia) < 1e-9 ? 'bg-cream font-semibold' : ''}>
                        <td className="py-1 pr-3">{pct(s.g, 0)}</td>
                        {s.filas.map((f) => (
                          <td key={f.h} className={`py-1 text-right tabular-nums ${f.ventaja < 0 ? 'text-red-700' : 'text-green-700'}`}>{money(f.ventaja)}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Nota>
                Si la ventaja sólo aparece con plusvalías altas, la tesis <b>depende de un supuesto sin respaldo</b>.
                Enséñale la fila donde deja de convenir: esa conversación construye confianza y evita una venta que se
                cae después.
              </Nota>
            </section>
          )}

          {/* ---------------- Interno ---------------- */}
          {pnl && !compartiendo && (
            <section className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/40 p-5">
              <button onClick={() => setVerInterno(!verInterno)} className="flex w-full items-center justify-between text-left">
                <span className="text-xs font-bold uppercase tracking-wide text-amber-800">Vista interna · PnL del aliado — no compartir con el cliente</span>
                <span className="text-xs text-amber-800">{verInterno ? 'Ocultar' : 'Ver'}</span>
              </button>
              {verInterno && (
                <div className="mt-3 text-sm">
                  <div className="mb-3 flex flex-wrap gap-4 text-xs">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={aliadoVende} onChange={(e) => setAliadoVende(e.target.checked)} /> El aliado gestiona la venta</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={aliadoRenta} onChange={(e) => setAliadoRenta(e.target.checked)} /> El aliado gestiona la renta</label>
                    <span className="text-muted">Horizonte: {horizonte} meses</span>
                  </div>
                  <table className="w-full">
                    <tbody>
                      <tr className="border-b border-amber-200"><td colSpan={2} className="pt-2 text-[11px] font-bold uppercase text-amber-800">Al inicio · seguro, con liquidez al firmar</td></tr>
                      <Fila indent label="Escrituración menos costo aliado" vals={[pnl.bruto]} />
                      {pnl.notarialesRegalados > 0 ? <Fila indent label="Notariales que regalamos al cliente" vals={[-pnl.notarialesRegalados]} negativo /> : null}
                      <Fila indent label="Sobrante repartible" vals={[pnl.excedente]} />
                      {pnl.aConstructora > 0 ? <Fila indent label={`Parte de la constructora (${pct(proyecto?.pct_excedente_constructora ?? 0, 0)} del sobrante)`} vals={[-pnl.aConstructora]} negativo /> : null}
                      {pnl.constructoraSobreprecio > 0 ? <Fila indent label="Además, del sobreprecio escriturado (lo paga el cliente, no Trol)" vals={[pnl.constructoraSobreprecio]} /> : null}
                      <Fila indent label="Margen para Trol" vals={[pnl.margen]} />
                      <Fila indent label="Comisión del desarrollador (sobre costo aliado)" vals={[pnl.comisionDesarrollador]} />
                      <Fila fuerte label="Total al inicio" vals={[pnl.inicio]} />
                      <tr className="border-b border-amber-200"><td colSpan={2} className="pt-3 text-[11px] font-bold uppercase text-amber-800">Durante y al final · no garantizado</td></tr>
                      <Fila indent label="Gestión de rentas en el horizonte" vals={[pnl.gestion]} />
                      <Fila indent label="Comisión de reventa" vals={[pnl.reventa]} />
                      <Fila fuerte label="Total potencial del horizonte" vals={[pnl.total]} />
                      <Fila label="Margen sobre el valor de escrituración" vals={[pnl.sobreEscrituracion]} fmt={(n) => pct(n, 1)} />
                    </tbody>
                  </table>
                  <p className="mt-2 text-[11px] text-amber-800">
                    Dos comisiones distintas: la del desarrollador entra al firmar; la de reventa la paga el cliente al
                    vender y sólo es ingreso si el aliado gestiona esa venta. <b>Durante</b> y <b>al final</b> no dan
                    liquidez al inicio ni están garantizados: no financiar la operación contra ellos.
                  </p>
                </div>
              )}
            </section>
          )}
        </>
      )}

      </>
      )}

      {/* ---------------- Guardar e historial ---------------- */}
      <section className={card}>
        <h2 className={h2}>Guardar la asesoría</h2>
        <p className="mt-1 text-xs text-muted">
          Se congelan el inmueble y los supuestos de este momento: el catálogo cambia y una propuesta
          entregada tiene que poder reproducirse tal como se presentó. La oportunidad pasa a
          <b> presentada</b> y queda la nota en la bitácora.
          {cotitular ? <> El escenario aparecerá también en el expediente de <b>{cotitular.nombre}</b>; el valor se cuenta sólo aquí para no duplicar el embudo.</> : null}
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <input value={nombreTocado ? nombre : nombreSugerido} onChange={(ev) => { setNombre(ev.target.value); setNombreTocado(true); }}
            placeholder="Nombre del escenario" className="rounded-lg border border-line px-2 py-1 text-sm" />
          <input value={nota} onChange={(ev) => setNota(ev.target.value)} placeholder="Nota de la sesión (opcional)" className="rounded-lg border border-line px-2 py-1 text-sm" />
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button disabled={!r || guardando} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            onClick={() => guardar(async () => {
              if (!r || !proyecto || !inmueble || !horizonte) return;
              const res = (await guardarAsesoriaInfonavit({
                personaId,
                entrada: { titulares: clienteMotor.titulares, ...(banco ? { credito: { esquema: 'banco', tasa_manual: tasaBanco ?? null, tasa_usada: r.cliente_derivado.tasa, plazo_manual: plazoBanco ?? null, plazo_usado: r.cliente_derivado.plazo } } : {}), inmueble, supuestos: supMotor, palancas: palEff, saldo_sin_confirmar: saldoSinConfirmar, proyecto: { id: proyecto.id, desarrollo: proyecto.desarrollo, zona: proyecto.zona, renta_estimada: proyecto.renta_estimada, plusvalia_validada: proyecto.plusvalia_validada, ficha_url: proyecto.ficha_url ?? null }, sugerencia: sugerencia ? { horizonte_ref: sugerencia.horizonte_ref, factores: sugerencia.factores, reglas: sugerencia.reglas, umbral_empate: Math.round(sugerencia.umbral_empate), sigue_sugerencia: sugerencia.filas[0]?.id === proyecto.id, ranking: sugerencia.filas.map((f) => ({ id: f.id, desarrollo: f.desarrollo, ventaja: Math.round(f.ventaja), credito: Math.round(f.credito), pmt: Math.round(f.pmt), cobertura: Number(f.cobertura.toFixed(2)), pct_salario: Number(f.pct_salario.toFixed(3)), apalancamiento: Number(f.apalancamiento.toFixed(2)), para_saldos_mayores: f.para_saldos_mayores, empate: f.empate, semaforo: f.semaforo, motivos: f.motivos })) } : null },
                resultado: r,
                proyectoId: proyecto.id,
                cotitularPersonaId: cotitular?.personaId ?? null,
                cotitularDatos: modoCotitular === 'manual' ? t2 : null,
                nota: nota || null,
                nombre: (nombreTocado ? nombre : nombreSugerido) || null,
                horizonte,
              })) as R;
              setMsgGuardar(res.ok ? 'Guardada.' : res.error ?? 'error');
            })}>Guardar asesoría</button>
          {msgGuardar && <span className="text-xs text-muted">{msgGuardar}</span>}
        </div>

        {historial.length > 0 && (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {historial.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <span>
                  <b>{a.nombre ?? a.desarrollo ?? 'Escenario'}</b>
                  <span className="text-muted">
                    {' · '}{new Date(a.created_at).toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })}
                    {a.horizonte ? ` · ${a.horizonte} meses` : ''}
                    {a.efectivo != null ? ` · neto ${money(Number(a.efectivo))}` : ''}
                    {a.ventaja_corte != null ? ` · ventaja ${money(Number(a.ventaja_corte))}` : ''}
                    {a.miembro ? ` · ${a.miembro}` : ''}
                    {a.nota ? ` · ${a.nota}` : ''}
                  </span>
                  {a.es_cotitular ? <span className="ml-1 rounded bg-cream px-1.5 py-0.5">como cotitular</span> : null}
                  {a.cotitular_nombre ? <span className="ml-1 text-muted">con {a.cotitular_nombre}</span> : null}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  <Link href={`/trabajo/infonavit/resumen/${a.id}`} target="_blank" className="rounded-lg border border-line px-2 py-0.5 font-semibold hover:bg-cream">Resumen WhatsApp</Link>
                  <Link href={`/trabajo/infonavit/pdf/${a.id}`} target="_blank" className="rounded-lg border border-line px-2 py-0.5 font-semibold hover:bg-cream">Resumen PDF</Link>
                  <Link href={`/trabajo/infonavit/pdf/${a.id}?doc=extendido`} target="_blank" className="rounded-lg border border-line px-2 py-0.5 font-semibold hover:bg-cream">Extendido PDF</Link>
                  {a.ficha_url ? <a href={a.ficha_url} target="_blank" rel="noreferrer" className="rounded-lg border border-line px-2 py-0.5 font-semibold hover:bg-cream">Ficha del inmueble</a> : null}
                  <button disabled={archivando} className="rounded-lg border border-line px-2 py-0.5 text-muted hover:bg-cream disabled:opacity-50"
                    onClick={() => archivar(async () => { await archivarAsesoria(a.id, personaId, true); })}>Archivar</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Kpi({ label, v, sub, alerta }: { label: string; v: string; sub?: string; alerta?: boolean }) {
  return <div><div className="text-[11px] uppercase tracking-wide text-muted">{label}</div><div className={`text-xl font-extrabold ${alerta ? 'text-amber-700' : ''}`}>{v}</div>{sub ? <div className="text-[11px] text-muted">{sub}</div> : null}</div>;
}
function Mini({ label, v }: { label: string; v: string }) {
  return <div><div className="text-[11px] text-muted">{label}</div><div className="font-semibold">{v}</div></div>;
}
