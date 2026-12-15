// ---------------------------------------------------------------------------
// Lo que ve el aliado que refiere (126).
//
// Todo sale de vistas que corren con los permisos del dueño y traen su propio
// filtro por `current_aliado_id()`. Aquí NO se consulta ninguna tabla directa:
// si algún día alguien agrega un `db.from('personas')` en esta página, se cae
// la única frontera que hay.
//
// Lo que se enseña es avance y resultado. Nunca CURP, NSS, expediente ni archivos:
// esa gente es cliente de Trol, no de él.
//
// 281 · Excepción Infonavit: el broker (aliados.programa_infonavit) ve saldo, monto y la
// cotización inicial de las personas que ÉL pidió precalificar (v_infonavit_aliado).
// 291 · Excepción pensión (claude/116): de sus referidos atribuidos ve lo que dice el IMSS
// (edad, ley, semanas, derechos), la pensión estimada y las oportunidades por nombre, sin
// montos (v_resultado_aliado). Y con sus créditos compra cálculos o asesoría completa.
// 291b · Una sola lista "Tus clientes": pensión e Infonavit se juntan por persona aquí, en el
// servidor, y la pantalla sólo decide cómo enseñarlos (ClientesAliado).
// 322 · Captura por asesores (claude/134): si el aliado la tiene, cada cliente trae quién de su
// equipo lo registró y lo que declaró en la primera sesión (v_captura_aliado), y la liga que se
// comparte es la del formulario /a/<codigo>, no la del bot.
// ---------------------------------------------------------------------------
import QRCode from 'qrcode';
import { requireAliado, t3, t3admin, fmtMXN, fmtFecha, type Any } from '@/lib/trol3/server';
import type { FilaInfonavitAliado } from '@/components/trol3/InfonavitAliado';
import type { FilaResultadoAliado, ProductoAliado } from '@/components/trol3/ResultadoAliado';
import { ClientesAliado, type ClienteAliado, type CapturaAsesor } from '@/components/trol3/ClientesAliado';
import { cargarCotizacionInicial } from '@/lib/infonavit/cotizacion-inicial-server';
import { textoWhatsApp } from '@/lib/infonavit/cotizacion-inicial';
import { LinkAliado } from '@/components/trol3/LinkAliado';
import { LigaAsesores } from '@/components/trol3/LigaAsesores';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Tus clientes · Trol' };

/** 291 · Lo que el aliado puede comprar con créditos. El equivalente en pesos NO se enseña en el portal (302e, Raúl 10-nov): el aliado fija su precio. */
const PRODUCTOS_ALIADO: ProductoAliado['codigo'][] = ['diagnostico_avanzado', 'diagnostico_avanzado_sesion'];

export default async function EspacioAliado() {
  const a = await requireAliado();
  const db = t3();
  const sitio = process.env.NEXT_PUBLIC_SITE_URL || 'https://app.trol.mx';
  const capturaAsesores = !!a.captura_asesores;
  const link = a.codigo ? `${sitio}/${capturaAsesores ? 'a' : 'i'}/${a.codigo}` : null;

  const [{ data: resultado }, { data: comisiones }, { data: prods }, { data: inf }, { data: cap }] = await Promise.all([
    db
      .from('v_resultado_aliado')
      .select('referido_id,persona_id,nombre,apellidos,referido_en,estado,edad,ley,semanas,status_empleo,conserva_derechos,fin_conservacion,afore_actual,pension_base,pension_maxima,saldo_rcv97,saldo_infonavit,infonavit_monto_credito,credito_infonavit_vigente,inconsistencia_imss,oportunidades,compras,diagnostico_estado,diagnostico_doc_id,proxima_sesion,precliente,tiene_telefono,tiene_curp,consulta_en,cobrado_en,sugerir_sisec,calculadora_desbloqueada,diagnostico_id,diagnostico_autor,elaborado_por,revision_pedida_en,revisado_en')
      .order('referido_en', { ascending: false }),
    db.from('v_comisiones_aliado').select('id,cliente,monto,estado,creado_en,pagada_en').order('creado_en', { ascending: false }),
    // El catálogo es público para el aliado: nombre y precio en créditos, nada más.
    t3admin().from('productos').select('codigo,nombre,precio_creditos').in('codigo', PRODUCTOS_ALIADO).eq('activo', true),
    // 281 · Broker Infonavit: sus precalificaciones (la vista ya filtra por current_aliado_id()).
    a.programa_infonavit
      ? db.from('v_infonavit_aliado')
          .select('persona_id,nombre,apellidos,resultado,saldo,monto_credito,pide_infonavit_en,precalificado_en,etapa,etapa_en,docs,fechas,inmueble,inmueble_ubicacion,casa,conyugal,co_titular,comision_estado,saldo_capa,salario_mensual_declarado,relacion_declarada,manual_desde,manual_capturado_en,puede_capturar,precliente,tiene_telefono,tiene_nss,tiene_curp,cobrado_en')
          .order('pide_infonavit_en', { ascending: false }).limit(100)
      : Promise.resolve({ data: [] as Any[] }),
    // 322 · Lo que capturaron sus asesores (la vista ya filtra por current_aliado_id()).
    capturaAsesores
      ? db.from('v_captura_aliado').select('persona_id,asesor_aliado,captura').limit(2000)
      : Promise.resolve({ data: [] as Any[] }),
  ]);

  // 305 · solo pensión (Resolut): nada de Infonavit llega a la pantalla; cliente del aliado: sin avisos de teléfono.
  const soloPension = !!a.solo_pension;
  const trolContacta = a.trol_contacta !== false;
  const esInfonavit = (o: Any) => /infonavit|inmueble|mejoravit|vivienda/i.test(`${o?.codigo ?? ''} ${o?.nombre ?? ''}`);
  const refs = ((resultado ?? []) as FilaResultadoAliado[]).map((r) => ({
    ...r,
    ...(soloPension ? { saldo_infonavit: null, infonavit_monto_credito: null, credito_infonavit_vigente: null, oportunidades: (r.oportunidades ?? []).filter((o) => !esInfonavit(o)) } : {}),
    ...(trolContacta ? {} : { precliente: false }),
  })) as FilaResultadoAliado[];
  const coms = (comisiones ?? []) as Any[];
  const porPagar = coms.filter((c) => c.estado === 'devengada').reduce((s, c) => s + Number(c.monto), 0);
  const pagado = coms.filter((c) => c.estado === 'pagada').reduce((s, c) => s + Number(c.monto), 0);
  const productos: ProductoAliado[] = PRODUCTOS_ALIADO.flatMap((codigo) => {
    const p = ((prods ?? []) as Any[]).find((x) => x.codigo === codigo);
    return p && p.precio_creditos ? [{ codigo, nombre: p.nombre as string, creditos: Number(p.precio_creditos) }] : [];
  });

  const qr = link ? await QRCode.toDataURL(link, { margin: 1, width: 320 }) : null;

  // 302a · Semáforo: si el IMSS o Infonavit no responden (o los apagamos), se le dice al aliado qué hacer.
  const { data: sem } = await db.rpc('semaforo_proveedores');
  const rojos = ((sem ?? []) as Any[]).filter((f) => f.salud?.estado === 'rojo' && f.codigo !== 'bdi' && !(soloPension && f.codigo === 'precalix'));
  // 301 · Créditos disponibles = saldo del wallet − altas pendientes de cobrar (1 crédito por persona).
  const { data: disp } = (a.programa_infonavit || soloPension) && a.tiene_wallet ? await db.rpc('creditos_disponibles_aliado', { p_aliado: a.id }) : { data: null };
  const creditosDisponibles = disp == null ? null : Number(disp);

  // La cotización se arma con la llave de servicio SÓLO para filas que la vista le devolvió.
  const admin = t3admin();
  const infonavit: FilaInfonavitAliado[] = await Promise.all(((inf ?? []) as Any[]).map(async (r) => {
    const fila: FilaInfonavitAliado = { ...r, nombre: [r.nombre, r.apellidos].filter(Boolean).join(' ') || null };
    if (r.resultado === 'con_monto' || r.resultado === 'capturado') {
      const c = await cargarCotizacionInicial(r.persona_id, { db: admin, voz: 'aliado' });
      if (c.ok) fila.cotizacion = {
        texto: c.texto,
        preliminar: !!c.cot.preliminar,
        edad_por_nss: !!c.cot.edad_por_nss,
        capturado_por: c.cot.capturado_por ?? null,
        // 296 · mensaje de un solo inmueble por plazo
        textos_por_plazo: Object.fromEntries(c.cot.opciones.map((o) => [o.plazo, textoWhatsApp(c.cot, c.primerNombre, 'aliado', o.plazo)])),
        opciones: c.cot.opciones.map((o) => ({
          plazo: o.plazo, nombre: o.nombre, ubicacion: o.ubicacion, pone_al_mes: o.pone_al_mes, recibe_al_vender: o.recibe_al_vender, ficha_url: o.ficha_url,
          desglose: o.desglose ? { entra_saldo: o.desglose.entra_saldo, plusvalia: o.desglose.plusvalia, aportaciones: o.desglose.aportaciones, capital_pagado: o.desglose.capital_pagado, comision_venta: o.desglose.comision_venta } : null,
        })),
      };
      else fila.sin_cotizacion = c.motivo;
    }
    return fila;
  }));

  // Una entrada por persona: pensión (v_resultado_aliado) + Infonavit (v_infonavit_aliado).
  const porPersona = new Map<string, ClienteAliado>();
  for (const r of refs) {
    porPersona.set(r.persona_id, {
      persona_id: r.persona_id,
      nombre: [r.nombre, r.apellidos].filter(Boolean).join(' ').trim() || 'Sin nombre',
      fecha: r.referido_en,
      pension: r,
      infonavit: null,
    });
  }
  for (const i of infonavit) {
    const c = porPersona.get(i.persona_id);
    const fecha = [i.pide_infonavit_en, i.precalificado_en, i.etapa_en].filter(Boolean).sort().pop() as string | undefined;
    if (c) {
      c.infonavit = i;
      if (fecha && fecha > c.fecha) c.fecha = fecha;
    } else {
      porPersona.set(i.persona_id, { persona_id: i.persona_id, nombre: i.nombre || 'Sin nombre', fecha: fecha ?? i.pide_infonavit_en, pension: null, infonavit: i });
    }
  }
  // 322 · Sólo se pega a quien ya está en la lista: la captura no agrega personas por su cuenta.
  for (const c of (cap ?? []) as Any[]) {
    const cl = porPersona.get(c.persona_id);
    if (cl) { cl.asesor = (c.asesor_aliado as string | null) ?? null; cl.captura = (c.captura as CapturaAsesor | null) ?? null; }
  }
  const clientes = Array.from(porPersona.values());
  const nAsesores = new Set(clientes.map((c) => c.asesor).filter(Boolean)).size;
  // Trol no contacta, pero este aliado sí cobra comisión: los totales se le enseñan.
  const verComisiones = trolContacta || capturaAsesores;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">Tus clientes</h1>
        <p className="text-xs text-muted">
          {capturaAsesores
            ? 'Son tus clientes: Trol no los contacta. Tus asesores los registran con la liga de abajo; aquí ves quién registró a cada uno, su información y su propuesta para repartirla.'
            : trolContacta ? 'Son clientes de Trol: nosotros los contactamos y los atendemos. Aquí ves cómo van.' : 'Son tus clientes: Trol no los contacta. Aquí consultas su información del IMSS y haces su asesoría de pensión.'}
        </p>
      </div>

      <div className={`grid gap-3 ${verComisiones ? 'sm:grid-cols-4' : 'sm:grid-cols-2'}`}>
        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="text-[11px] uppercase tracking-wide text-muted">Clientes</div>
          <div className="text-2xl font-extrabold">{clientes.length}</div>
        </div>
        <div className="rounded-2xl border-2 border-ink bg-white p-4">
          <div className="text-[11px] uppercase tracking-wide text-muted">Tus créditos</div>
          <div className="text-2xl font-extrabold">{a.tiene_wallet ? (a.creditos ?? 0) : '—'}</div>
          <div className="text-[11px] text-muted">{a.tiene_wallet ? (creditosDisponibles != null && creditosDisponibles !== (a.creditos ?? 0) ? `${creditosDisponibles} disponibles (${(a.creditos ?? 0) - creditosDisponibles} apartados por consultas en curso)` : 'Escríbenos para recargar') : 'Escríbenos para activarlos'}</div>
        </div>
        {verComisiones ? (<>
        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="text-[11px] uppercase tracking-wide text-muted">Por pagarte</div>
          <div className="text-2xl font-extrabold">{fmtMXN(porPagar)}</div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-4">
          <div className="text-[11px] uppercase tracking-wide text-muted">Ya pagado</div>
          <div className="text-2xl font-extrabold">{fmtMXN(pagado)}</div>
        </div>
        </>) : null}
      </div>

      {rojos.length ? (
        <section className="rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <b>{rojos.map((f) => (f.codigo === 'jordan' ? 'El IMSS' : 'Infonavit')).join(' y ')} no {rojos.length > 1 ? 'están respondiendo' : 'está respondiendo'} hoy.</b>{' '}
          {rojos.some((f) => f.codigo === 'precalix') ? 'En la pestaña Infonavit puedes capturar saldo y salario a mano sin esperar. ' : ''}
          {rojos.some((f) => f.codigo === 'jordan') ? 'Si tienes la constancia de semanas (SISEC) de tu cliente, súbela en la pestaña Pensión y sacamos sus cálculos. ' : ''}
          Las consultas quedan en espera y salen solas cuando el servicio regrese.
        </section>
      ) : null}

      <ClientesAliado
        clientes={clientes}
        productos={productos}
        creditos={a.creditos ?? null}
        tieneWallet={!!a.tiene_wallet}
        aliado={a.nombre}
        comisionInfonavit={Number(a.comision_infonavit ?? 25000)}
        programaInfonavit={!!a.programa_infonavit}
        soloPension={soloPension}
        trolContacta={trolContacta}
        creditosDisponibles={creditosDisponibles}
      />

      {capturaAsesores ? (
        link ? <LigaAsesores link={link} qr={qr} asesores={nAsesores} /> : null
      ) : !trolContacta ? null : link ? (
        <LinkAliado link={link} qr={qr} infonavit={!!a.programa_infonavit} />
      ) : (
        <section className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
          Todavía no tienes tu liga para compartir. Escríbenos y te la generamos.
        </section>
      )}

      {coms.length ? (
        <section className="rounded-2xl border border-line bg-white p-5">
          <h2 className="mb-1 text-sm font-bold">Tus comisiones</h2>
          <p className="mb-3 text-xs text-muted">
            Infonavit: {fmtMXN(Number(a.comision_infonavit ?? 25000))} por inmueble al firmar escrituras. Lo demás, sobre lo que Trol cobre al cliente por esa operación, con lo que tenemos pactado. Las asesorías que compras con créditos no generan comisión.
          </p>
          <ul className="space-y-1 text-sm">
            {coms.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2">
                <span className="flex-1">
                  <b>{c.cliente || 'Cliente'}</b>
                  <span className="text-muted"> · {fmtFecha(c.creado_en)}</span>
                </span>
                <span className="font-semibold">{fmtMXN(Number(c.monto))}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${c.estado === 'pagada' ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}
                >
                  {c.estado === 'pagada' ? `pagada ${fmtFecha(c.pagada_en)}` : 'por pagar'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
