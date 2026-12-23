'use client';
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { declararAsesor, pedirActa, pedirAlterno, pedirVentanilla, pedirVigencia, revisarConsultaJordan } from '@/app/trabajo/actions';
import type { TipoActa } from '@/lib/jordan/client';

// Los dos servicios on demand de Jordan (132). Individuales, con el costo a la
// vista y bloqueados fuera de horario: cada clic cuesta créditos.
//   · Ventanilla: sólo aparece cuando la consulta automática no pudo.
//   · Actas: las pide Trol para un trámite (Infonavit sobre todo); el cliente
//     ve el PDF en /mi cuando ya existe.
//   · Vigencia de derechos (219): constancia de salud del IMSS, para ver cómo
//     tiene el IMSS a la persona (activo, último patrón, UMF). Sólo asesor.

export type ConsultaJordan = { id: string; tipo: string; estado: string; error: string | null; created_at: string; completed_at: string | null; payload_in: Record<string, unknown> | null };
export type ServicioInfo = { abierto: boolean; horario: string; costo: number | null };

type R = { ok: boolean; error?: string; mensaje?: string; estado?: string; cambio?: boolean; eta_min?: number; buscando_nss?: boolean };
const mxn = (n: number | null) => (n == null ? 'costo por confirmar' : new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(n));
const fecha = (s: string | null | undefined) => (s ? new Date(s).toLocaleString('es-MX', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' }) : '—');
const btnDark = 'rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50';
const btn = 'rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold hover:bg-cream disabled:opacity-50';
const ESTADO_JORDAN: Record<string, string> = { recibida: 'en cola en Jordan', en_ventanilla: 'en ventanilla del IMSS', QUEUED: 'en cola en Jordan', PROCESSING: 'en trámite con el Registro Civil', processing: 'Jordan la pide al IMSS', en_proceso: 'Jordan lo busca en el IMSS' };

function FilaAbierta({ c, personaId, etiqueta }: { c: ConsultaJordan; personaId: string; etiqueta: string }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ej = (c.payload_in?.estado_jordan as string | undefined) ?? c.estado;
  return (
    <div className="rounded-lg bg-cream p-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><b>{etiqueta}</b> · {ESTADO_JORDAN[ej] ?? ej} · desde {fecha(c.created_at)}</span>
        <button disabled={pending} className={btn} onClick={() => start(async () => { const r = (await revisarConsultaJordan(c.id, personaId)) as R; setMsg(r.ok ? r.mensaje ?? r.estado ?? 'ok' : r.error ?? 'error'); })}>{pending ? '…' : 'Revisar'}</button>
      </div>
      {msg && <p className="mt-1 text-muted">{msg}</p>}
    </div>
  );
}

/** 321 · Mientras Jordan busca el NSS, la pantalla pregunta sola cada 20 s: al llegar, la ventanilla sale sin otro clic. */
function BuscandoNss({ c, personaId }: { c: ConsultaJordan; personaId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    const t = setInterval(async () => {
      const r = (await revisarConsultaJordan(c.id, personaId)) as R;
      if (!vivo) return;
      setMsg(r.ok ? r.mensaje ?? null : r.error ?? null);
      if (r.ok && r.cambio) router.refresh();
    }, 20000);
    return () => { vivo = false; clearInterval(t); };
  }, [c.id, personaId, router]);
  return (
    <div>
      <FilaAbierta c={c} personaId={personaId} etiqueta="Buscando NSS" />
      <p className="mt-1 text-muted">{msg ?? (c.payload_in?.encadenar_ventanilla ? 'En cuanto llegue el NSS, la ventanilla sale sola. Puedes cerrar esta pantalla.' : 'Suele tardar menos de un minuto.')}</p>
    </div>
  );
}

/** Captura manual del NSS, para cuando la búsqueda no está disponible o ya lo tienes a la mano. */
function NssManual({ personaId }: { personaId: string }) {
  const router = useRouter();
  const [valor, setValor] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const limpio = valor.replace(/\D/g, '');
  return (
    <div>
      <div className="flex gap-2">
        <input value={valor} onChange={(e) => setValor(e.target.value)} inputMode="numeric" placeholder="NSS (11 dígitos), si ya lo tienes" className="w-full rounded-lg border border-line px-2 py-1.5" />
        <button disabled={pending || limpio.length !== 11} className={btn} onClick={() => start(async () => {
          const r = (await declararAsesor(personaId, 'nss', limpio)) as R;
          if (r.ok) { setValor(''); router.refresh(); } else setMsg(r.error ?? 'error');
        })}>{pending ? '…' : 'Guardar'}</button>
      </div>
      {msg && <p className="mt-1 text-red-700">{msg}</p>}
    </div>
  );
}

/** 326 · Semanas Alterno: reporte de semanas sólo con la CURP. Va antes de ventanilla (trae ~40% de los casos y
 *  sólo se cobra si entrega). Con la casilla marcada, si falla la ventanilla sale sola. */
export function AlternoBloque({ personaId, costo, costoNss, costoVentanilla, tieneCurp, tieneNss, tieneAviso, abierta, ultima, enCadena, mostrar }: {
  personaId: string; costo: number | null; costoNss: number | null; costoVentanilla: number | null; tieneCurp: boolean; tieneNss: boolean; tieneAviso: boolean;
  abierta: ConsultaJordan | null; ultima: ConsultaJordan | null; enCadena: boolean; mostrar: boolean;
}) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState(false);
  const [encadenar, setEncadenar] = useState(true);
  const [autorizo, setAutorizo] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const abiertaId = abierta?.id ?? null;
  // Suele tardar segundos: la pantalla pregunta sola cada 15 s mientras está abierta.
  useEffect(() => {
    if (!abiertaId) return;
    let vivo = true;
    const t = setInterval(async () => {
      const r = (await revisarConsultaJordan(abiertaId, personaId)) as R;
      if (!vivo) return;
      if (r.ok && r.cambio) { setMsg(r.mensaje ?? null); router.refresh(); }
    }, 15000);
    return () => { vivo = false; clearInterval(t); };
  }, [abiertaId, personaId, router]);
  if (!mostrar && !abierta && !ultima) return null;
  const faltaAutorizar = encadenar && !tieneNss && !tieneAviso;
  const puede = tieneCurp && !abierta && !enCadena;
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3 text-xs">
      <div className="font-bold">Semanas por servicio alterno (primero esto)</div>
      <p className="text-muted">Jordan saca el reporte oficial de semanas sólo con la CURP, sin NSS. Sale en cerca de 4 de cada 10 casos y <b>sólo se cobra si lo entrega</b>.</p>
      {abierta ? <FilaAbierta c={abierta} personaId={personaId} etiqueta="Alterno" /> : null}
      {!abierta && ultima ? (
        <div className={`rounded-lg p-2 ${ultima.estado === 'completada' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          Último alterno: <b>{ultima.estado === 'completada' ? 'reporte en Documentos' : ultima.estado}</b> · {fecha(ultima.completed_at ?? ultima.created_at)}{ultima.error ? ` · ${ultima.error} (sin cobro)` : ''}
        </div>
      ) : null}
      {!tieneCurp ? <p className="text-amber-700">Jordan lo pide por CURP: captúrala en Identidad antes.</p> : null}
      {!abierta && (confirmando ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
          <p className="text-amber-900">Se pide el reporte por <b>{mxn(costo)}</b>, que sólo se cobran si llega. ¿Confirmas?</p>
          <label className="mt-2 flex items-start gap-2 text-amber-900"><input type="checkbox" className="mt-0.5" checked={encadenar} onChange={(e) => setEncadenar(e.target.checked)} /> <span>Si falla, mandar sola a ventanilla ({tieneNss ? mxn(costoVentanilla) : `${mxn(costoNss)} de buscar el NSS + ${mxn(costoVentanilla)}`}).</span></label>
          {faltaAutorizar ? <label className="mt-2 flex items-start gap-2 text-amber-900"><input type="checkbox" className="mt-0.5" checked={autorizo} onChange={(e) => setAutorizo(e.target.checked)} /> <span>El titular autorizó que consultemos sus datos en el IMSS (no tiene el aviso aceptado en su cuenta).</span></label> : null}
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)" className="mt-2 w-full rounded-lg border border-line px-2 py-1.5" />
          <div className="mt-2 flex gap-2">
            <button disabled={pending || (faltaAutorizar && !autorizo)} className={btnDark} onClick={() => start(async () => {
              const r = (await pedirAlterno(personaId, motivo, encadenar, autorizo)) as R;
              setConfirmando(false);
              setMsg(r.ok ? 'Pedida. Suele tardar menos de un minuto; esta pantalla se actualiza sola.' : r.error ?? 'error');
            })}>{pending ? 'Pidiendo…' : 'Sí, pedir el reporte'}</button>
            <button disabled={pending} className={btn} onClick={() => setConfirmando(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button disabled={!puede || pending} className={btnDark + ' w-full py-2'} title={!tieneCurp ? 'Falta la CURP' : enCadena ? 'Ya hay una ventanilla o búsqueda de NSS en curso' : ''} onClick={() => { setMsg(null); setConfirmando(true); }}>
          Pedir semanas por servicio alterno · {mxn(costo)}
        </button>
      ))}
      {msg && <p className="text-muted">{msg}</p>}
    </div>
  );
}

export function VentanillaBloque({ personaId, servicio, tieneNss, tieneCurp, tieneAviso, costoNss, abierta, ultima, nssAbierta, nssUltima, mostrar }: {
  personaId: string; servicio: ServicioInfo | null; tieneNss: boolean; tieneCurp: boolean; tieneAviso: boolean; costoNss: number | null;
  abierta: ConsultaJordan | null; ultima: ConsultaJordan | null; nssAbierta: ConsultaJordan | null; nssUltima: ConsultaJordan | null; mostrar: boolean;
}) {
  const [autorizo, setAutorizo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!mostrar && !abierta && !ultima && !nssAbierta) return null;
  const buscaNss = !tieneNss;
  const puede = !!servicio?.abierto && (tieneNss || tieneCurp) && !abierta && !nssAbierta;
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3 text-xs">
      <div className="font-bold">Semanas por ventanilla del IMSS</div>
      <p className="text-muted">Cuando la consulta automática no puede, Jordan hace el trámite presencial (~30 min hábiles, L–V). {servicio ? <span className={servicio.abierto ? 'text-green-700' : 'text-amber-700'}>{servicio.horario}</span> : <span className="text-amber-700">no se pudo leer el horario de Jordan</span>}.</p>
      {nssAbierta ? <BuscandoNss c={nssAbierta} personaId={personaId} /> : null}
      {abierta ? <FilaAbierta c={abierta} personaId={personaId} etiqueta="Ventanilla" /> : null}
      {!abierta && ultima ? (
        <div className={`rounded-lg p-2 ${ultima.estado === 'completada' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          Última ventanilla: <b>{ultima.estado}</b> · {fecha(ultima.completed_at ?? ultima.created_at)}{ultima.error ? ` · ${ultima.error}` : ''}
        </div>
      ) : null}
      {buscaNss && !nssAbierta && nssUltima?.estado === 'error' ? <div className="rounded-lg bg-red-50 p-2 text-red-700">Búsqueda de NSS · {fecha(nssUltima.completed_at ?? nssUltima.created_at)} · {nssUltima.error ?? 'no se pudo'}</div> : null}
      {buscaNss && !nssAbierta && !abierta ? (
        <>
          <p className="text-amber-700">{tieneCurp ? <>No tenemos su NSS. Al pedir la ventanilla lo buscamos primero con Jordan por su CURP ({mxn(costoNss)}); si ya lo tienes, captúralo y te ahorras ese paso.</> : 'Falta la CURP y el NSS: captura al menos la CURP en Identidad.'}</p>
          <NssManual personaId={personaId} />
        </>
      ) : null}
      {!abierta && !nssAbierta && (confirmando ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
          {buscaNss
            ? <p className="text-amber-900">Primero se busca el NSS (<b>{mxn(costoNss)}</b>) y, en cuanto llegue, se manda sola a ventanilla (<b>{mxn(servicio?.costo ?? null)}</b>). Si algo no sale, Jordan devuelve los créditos de ese paso. ¿Confirmas?</p>
            : <p className="text-amber-900">Se manda a ventanilla y se apartan <b>{mxn(servicio?.costo ?? null)}</b>. Si no sale, Jordan devuelve los créditos. ¿Confirmas?</p>}
          {buscaNss && !tieneAviso ? <label className="mt-2 flex items-start gap-2 text-amber-900"><input type="checkbox" className="mt-0.5" checked={autorizo} onChange={(e) => setAutorizo(e.target.checked)} /> <span>El titular autorizó que consultemos sus datos en el IMSS (no tiene el aviso aceptado en su cuenta).</span></label> : null}
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)" className="mt-2 w-full rounded-lg border border-line px-2 py-1.5" />
          <div className="mt-2 flex gap-2">
            <button disabled={pending || (buscaNss && !tieneAviso && !autorizo)} className={btnDark} onClick={() => start(async () => {
              const r = (await pedirVentanilla(personaId, motivo, autorizo)) as R;
              setConfirmando(false);
              setMsg(!r.ok ? r.error ?? 'error' : r.buscando_nss ? 'Buscando el NSS con Jordan; la ventanilla sale sola cuando llegue.' : `Enviada a ventanilla; Jordan estima ${r.eta_min ?? 30} min hábiles. El expediente se actualiza solo cuando llegue el PDF.`);
            })}>{pending ? 'Enviando…' : buscaNss ? 'Sí, buscar NSS y pedir ventanilla' : 'Sí, pedir en ventanilla'}</button>
            <button disabled={pending} className={btn} onClick={() => setConfirmando(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button disabled={!puede || pending} className={btnDark + ' w-full py-2'} title={!servicio?.abierto ? 'Fuera de horario' : !tieneNss && !tieneCurp ? 'Falta la CURP' : ''} onClick={() => { setMsg(null); setConfirmando(true); }}>
          {buscaNss ? `Buscar NSS y pedir en ventanilla · ${mxn(costoNss)} + ${mxn(servicio?.costo ?? null)}` : `Pedir en ventanilla · ${mxn(servicio?.costo ?? null)}`}
        </button>
      ))}
      {msg && <p className="text-muted">{msg}</p>}
    </div>
  );
}

const ACTA_LABEL: Record<TipoActa, string> = { nacimiento: 'Nacimiento', matrimonio: 'Matrimonio', defuncion: 'Defunción', divorcio: 'Divorcio' };

export function ActasBloque({ personaId, servicio, tieneCurp, abiertas, ultimas }: {
  personaId: string; servicio: ServicioInfo | null; tieneCurp: boolean; abiertas: ConsultaJordan[]; ultimas: ConsultaJordan[];
}) {
  const [tipo, setTipo] = useState<TipoActa>('nacimiento');
  const [folio, setFolio] = useState(false);
  const [cadena, setCadena] = useState('');
  const [confirmando, setConfirmando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const porCadena = cadena.trim().length >= 4;
  const puede = !!servicio?.abierto && (tieneCurp || porCadena);
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <h2 className="mb-1 text-sm font-bold">Pedir acta al Registro Civil</h2>
      <p className="mb-3 text-xs text-muted">Jordan la tramita por CURP y la deja en Documentos (30–90 s, a veces hasta 10 min). Sólo se cobra si la entrega. {servicio ? <span className={servicio.abierto ? 'text-green-700' : 'text-amber-700'}>{servicio.horario}</span> : <span className="text-amber-700">no se pudo leer el horario de Jordan</span>}.</p>
      <div className="space-y-2 text-xs">
        {abiertas.map((c) => <FilaAbierta key={c.id} c={c} personaId={personaId} etiqueta={`Acta de ${ACTA_LABEL[(c.payload_in?.tipo_acta as TipoActa) ?? 'nacimiento'] ?? ''}`} />)}
        {ultimas.filter((c) => c.estado === 'error').slice(0, 2).map((c) => (
          <div key={c.id} className="rounded-lg bg-red-50 p-2 text-red-700">Acta de {ACTA_LABEL[(c.payload_in?.tipo_acta as TipoActa) ?? 'nacimiento']} · {fecha(c.completed_at ?? c.created_at)} · {c.error ?? 'no se pudo'}</div>
        ))}
        {!tieneCurp && !porCadena ? <p className="text-amber-700">Falta la CURP (o captura la cadena/folio electrónico del acta).</p> : null}
        <div className="flex flex-wrap items-center gap-2">
          <select value={tipo} onChange={(e) => { setTipo(e.target.value as TipoActa); setConfirmando(false); }} className="rounded-lg border border-line px-2 py-1.5">
            {(Object.keys(ACTA_LABEL) as TipoActa[]).map((t) => <option key={t} value={t}>{ACTA_LABEL[t]}</option>)}
          </select>
          <label className="flex items-center gap-1" title="Que el acta salga foliada (con folio de validación impreso). No es para capturar un folio."><input type="checkbox" checked={folio} disabled={tipo === 'divorcio' || porCadena} onChange={(e) => setFolio(e.target.checked)} /> que salga con folio de validación</label>
        </div>
        <input value={cadena} onChange={(e) => { setCadena(e.target.value); setConfirmando(false); }} placeholder="Cadena o folio electrónico del acta (opcional: si lo tienes, Jordan busca por ahí en vez de por CURP)" className="w-full rounded-lg border border-line px-2 py-1.5" />
        {confirmando ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
            <p className="text-amber-900">Se pide el acta de <b>{ACTA_LABEL[tipo].toLowerCase()}</b>{porCadena ? ' por su cadena/folio electrónico' : folio && tipo !== 'divorcio' ? ' con folio' : ' por CURP'} por <b>{mxn(servicio?.costo ?? null)}</b> (sólo si la entrega). ¿Confirmas?</p>
            <div className="mt-2 flex gap-2">
              <button disabled={pending} className={btnDark} onClick={() => start(async () => {
                const r = (await pedirActa(personaId, tipo, folio && tipo !== 'divorcio', '', porCadena ? cadena : null)) as R;
                setConfirmando(false);
                setMsg(r.ok ? 'Pedida. Suele llegar en uno o dos minutos; usa "Revisar" si no aparece.' : r.error ?? 'error');
              })}>{pending ? 'Pidiendo…' : 'Sí, pedir el acta'}</button>
              <button disabled={pending} className={btn} onClick={() => setConfirmando(false)}>Cancelar</button>
            </div>
          </div>
        ) : (
          <button disabled={!puede || pending} className={btnDark} title={!servicio?.abierto ? 'Fuera de horario' : ''} onClick={() => { setMsg(null); setConfirmando(true); }}>Pedir acta · {mxn(servicio?.costo ?? null)}</button>
        )}
        {msg && <p className="text-muted">{msg}</p>}
      </div>
    </section>
  );
}

/** 219 · Constancia de vigencia de derechos (salud) del IMSS. No es la conservación de derechos pensionarios:
 *  dice si hoy tiene servicio médico, con qué patrón y en qué UMF. Útil cuando el reporte de semanas falla
 *  o hay duda de si sigue activo. 1.5 créditos; el PDF queda en Documentos sólo para el asesor. */
export function VigenciaBloque({ personaId, costo, tieneCurp, abierta, ultima }: {
  personaId: string; costo: number | null; tieneCurp: boolean; abierta: ConsultaJordan | null; ultima: ConsultaJordan | null;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const puede = tieneCurp && !abierta;
  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3 text-xs">
      <div className="font-bold">Vigencia de derechos (salud) en el IMSS</div>
      <p className="text-muted">Constancia oficial: si hoy tiene servicio médico, su último patrón y su UMF. Sirve para ver cómo lo tiene el IMSS cuando el reporte de semanas falla o dudas si sigue activo. Suele tardar unos minutos; sólo la ve el asesor.</p>
      {abierta ? <FilaAbierta c={abierta} personaId={personaId} etiqueta="Vigencia" /> : null}
      {!abierta && ultima ? (
        <div className={`rounded-lg p-2 ${ultima.estado === 'completada' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          Última constancia: <b>{ultima.estado === 'completada' ? 'en Documentos' : ultima.estado}</b> · {fecha(ultima.completed_at ?? ultima.created_at)}{ultima.error ? ` · ${ultima.error}` : ''}
        </div>
      ) : null}
      {!tieneCurp ? <p className="text-amber-700">Jordan la pide por CURP: captúrala en Identidad antes.</p> : null}
      {!abierta && (confirmando ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-2">
          <p className="text-amber-900">Se pide la constancia por <b>{mxn(costo)}</b>. Si el IMSS no la entrega, Jordan devuelve el crédito. ¿Confirmas?</p>
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (opcional)" className="mt-2 w-full rounded-lg border border-line px-2 py-1.5" />
          <div className="mt-2 flex gap-2">
            <button disabled={pending} className={btnDark} onClick={() => start(async () => {
              const r = (await pedirVigencia(personaId, motivo)) as R & { nombre?: string | null };
              setConfirmando(false);
              setMsg(r.ok ? `Pedida${r.nombre ? ` (el IMSS lo tiene como ${r.nombre})` : ''}. Suele llegar en unos minutos; usa "Revisar" si no aparece.` : r.error ?? 'error');
            })}>{pending ? 'Pidiendo…' : 'Sí, pedir la constancia'}</button>
            <button disabled={pending} className={btn} onClick={() => setConfirmando(false)}>Cancelar</button>
          </div>
        </div>
      ) : (
        <button disabled={!puede || pending} className={btn + ' w-full py-2'} title={!tieneCurp ? 'Falta la CURP' : ''} onClick={() => { setMsg(null); setConfirmando(true); }}>
          Pedir constancia de vigencia · {mxn(costo)}
        </button>
      ))}
      {msg && <p className="text-muted">{msg}</p>}
    </div>
  );
}
