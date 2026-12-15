'use client';
// 322 · Formulario de captura para los asesores de un aliado. Pensado para llenarse en el celular,
// frente al prospecto, en la primera sesión: cuatro datos obligatorios y lo demás opcional.
// El nombre del asesor se recuerda en el navegador para que el siguiente registro sea más rápido.
import { useEffect, useState } from 'react';
import { LEGAL } from '@/lib/legal';
import { registrarProspectoPorAsesor } from './actions';

const CURP_RE = /^[A-Z]{4}\d{6}[HM][A-Z]{5}[0-9A-Z]{2}$/;
const soloDigitos = (s: string) => s.replace(/\D/g, '');
const campo = 'mt-1 block w-full rounded-xl border border-line bg-white px-4 py-3 text-base text-ink';
const LLAVE = 'trol_asesor_aliado';
type Tri = '' | 'si' | 'no';
const tri = (v: Tri) => (v === 'si' ? true : v === 'no' ? false : null);

function SiNo({ valor, onChange, etiqueta }: { valor: Tri; onChange: (v: Tri) => void; etiqueta: string }) {
  const op: [Tri, string][] = [['si', 'Sí'], ['no', 'No'], ['', 'No sé']];
  return (
    <div>
      <div className="text-sm font-semibold">{etiqueta}</div>
      <div className="mt-1 flex gap-2" role="radiogroup" aria-label={etiqueta}>
        {op.map(([k, t]) => (
          <button key={k || 'ns'} type="button" role="radio" aria-checked={valor === k} onClick={() => onChange(k)}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold ${valor === k ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink'}`}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CapturaForm({ codigo, empresa, conInfonavit }: { codigo: string; empresa: string; conInfonavit: boolean }) {
  const [asesor, setAsesor] = useState('');
  const [nombre, setNombre] = useState('');
  const [tel, setTel] = useState('');
  const [curp, setCurp] = useState('');
  const [nss, setNss] = useState('');
  const [necesidad, setNecesidad] = useState('');
  const [cotiza, setCotiza] = useState<Tri>('');
  const [saldo, setSaldo] = useState('');
  const [uso, setUso] = useState<Tri>('');
  const [autoriza, setAutoriza] = useState(false);
  const [sitio, setSitio] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<{ nombre: string; aviso: string } | null>(null);

  useEffect(() => {
    try { const a = window.localStorage.getItem(LLAVE); if (a) setAsesor(a); } catch { /* sin almacenamiento: se escribe cada vez */ }
  }, []);

  const curpOk = CURP_RE.test(curp);
  const puede = asesor.trim().length >= 3 && nombre.trim().length >= 3 && tel.length === 10 && curpOk && (!nss || nss.length === 11) && autoriza && !cargando;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!puede) return;
    setCargando(true); setError(null);
    try { window.localStorage.setItem(LLAVE, asesor.trim()); } catch { /* noop */ }
    const r = await registrarProspectoPorAsesor({
      codigo, asesor, nombre, telefono: tel, curp, nss: nss || null, necesidad: necesidad || null,
      cotiza: tri(cotiza), saldoInfonavit: saldo ? Number(saldo) : null, usoInfonavit: tri(uso), autoriza, sitio,
    });
    setCargando(false);
    if (!r.ok) { setError(r.error ?? 'No pudimos registrarlo. Intenta de nuevo.'); return; }
    setListo({ nombre: nombre.trim(), aviso: r.aviso ?? 'Registrado.' });
  }

  function otro() {
    setNombre(''); setTel(''); setCurp(''); setNss(''); setNecesidad(''); setCotiza(''); setSaldo(''); setUso(''); setAutoriza(false); setError(null); setListo(null);
    window.scrollTo({ top: 0 });
  }

  if (listo) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-lime text-2xl font-extrabold text-ink">✓</div>
        <h2 className="text-lg font-extrabold">{listo.nombre}</h2>
        <p className="mt-2 text-sm text-muted">{listo.aviso}</p>
        <button type="button" onClick={otro} className="mt-5 w-full rounded-xl bg-ink px-4 py-3 text-base font-bold text-white">Registrar otro prospecto</button>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="space-y-5 rounded-2xl border border-line bg-white p-5" noValidate>
      <label className="block text-sm font-semibold">
        Tu nombre (asesor de {empresa})
        <input value={asesor} onChange={(e) => setAsesor(e.target.value)} autoComplete="name" className={campo} placeholder="Nombre y apellido" maxLength={80} />
      </label>

      <fieldset className="space-y-4 border-t border-line pt-4">
        <legend className="sr-only">Datos del prospecto</legend>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Tu prospecto</div>
        <label className="block text-sm font-semibold">
          Nombre completo
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="off" className={campo} placeholder="Como aparece en su INE" maxLength={120} />
        </label>
        <label className="block text-sm font-semibold">
          Celular
          <input value={tel} onChange={(e) => setTel(soloDigitos(e.target.value).slice(0, 10))} inputMode="numeric" autoComplete="off" className={campo} placeholder="10 dígitos" />
        </label>
        <label className="block text-sm font-semibold">
          CURP
          <input value={curp} onChange={(e) => setCurp(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 18))} autoCapitalize="characters" autoComplete="off" spellCheck={false} className={`${campo} font-mono tracking-wide`} placeholder="18 caracteres" />
          {curp.length === 18 && !curpOk ? <span className="mt-1 block text-xs font-normal text-red-700">Revisa la CURP: no tiene la forma correcta.</span> : null}
        </label>
      </fieldset>

      <fieldset className="space-y-4 border-t border-line pt-4">
        <legend className="sr-only">Datos opcionales</legend>
        <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">Opcional: ayuda a una mejor propuesta</div>
        {conInfonavit ? (
          <label className="block text-sm font-semibold">
            NSS (número de seguridad social)
            <input value={nss} onChange={(e) => setNss(soloDigitos(e.target.value).slice(0, 11))} inputMode="numeric" autoComplete="off" className={`${campo} font-mono tracking-wide`} placeholder="11 dígitos" />
            <span className="mt-1 block text-xs font-normal text-muted">Con el NSS la precalificación Infonavit sale en minutos.</span>
          </label>
        ) : null}
        <SiNo etiqueta="¿Está trabajando y cotizando al IMSS hoy?" valor={cotiza} onChange={setCotiza} />
        {conInfonavit ? (
          <>
            <label className="block text-sm font-semibold">
              Saldo de Infonavit que conoce (pesos)
              <input value={saldo ? Number(saldo).toLocaleString('es-MX') : ''} onChange={(e) => setSaldo(soloDigitos(e.target.value).slice(0, 9))} inputMode="numeric" autoComplete="off" className={campo} placeholder="Ejemplo: 350,000" />
            </label>
            <SiNo etiqueta="¿Ya usó su crédito Infonavit?" valor={uso} onChange={setUso} />
          </>
        ) : null}
        <label className="block text-sm font-semibold">
          ¿Qué necesita o qué le interesa?
          <textarea value={necesidad} onChange={(e) => setNecesidad(e.target.value.slice(0, 600))} rows={3} className={campo} placeholder="Ejemplo: quiere saber cuánto tendrá de pensión y si puede usar su Infonavit para invertir." />
        </label>
      </fieldset>

      {/* Trampa para robots: fuera de pantalla y sin tabulación. */}
      <input value={sitio} onChange={(e) => setSitio(e.target.value)} name="sitio" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      <label className="flex items-start gap-3 border-t border-line pt-4 text-sm">
        <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-ink" />
        <span>
          Mi prospecto me autorizó a compartir estos datos con El Trol Financiero para consultar su información ante el IMSS{conInfonavit ? ' e Infonavit' : ''} y preparar su propuesta.{' '}
          <a href={LEGAL.privacidad} target="_blank" rel="noopener noreferrer" className="underline">Aviso de privacidad</a>
        </span>
      </label>

      {error ? <p role="alert" className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">{error}</p> : null}

      <button type="submit" disabled={!puede} className="w-full rounded-xl bg-ink px-4 py-3 text-base font-bold text-white disabled:opacity-40">
        {cargando ? 'Registrando…' : 'Registrar prospecto'}
      </button>
      <p className="text-center text-xs text-muted">Nunca pidas ni captures contraseñas de Mi Cuenta Infonavit o del IMSS.</p>
    </form>
  );
}
