import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { waInvitacionBot } from '@/lib/whatsapp';
import { FipForm, type TextosAlta } from '../fip/fip-form';

export const dynamic = 'force-dynamic';

// 318 · Landing del piloto Millas para el Retiro × Trol (claude/132). Millas escribe a su base
// con el botón «Solicita tu reporte con Trol» y cae aquí. Misma alta que el FIP (190): celular
// por SMS, CURP y consentimiento; la consulta al IMSS arranca en ese momento y la cuenta queda
// con su experto (Raúl · Andrea · Vero) y la sesión de 20 min. El reporte es gratis y sin tope.
// POR VALIDAR CON MILLAS: el cashback. Si no se aprueba, poner CASHBACK = false y desaparece.
const CODIGO = 'millas2026';
const CASHBACK = true;
const TITULO = 'Ya ahorras para tu retiro. Ahora ve cuánto te va a dar.';
const DESC = 'Tu reporte de retiro con Trol, sin costo por venir de Millas para el Retiro: tu pensión estimada, lo que te falta y qué puedes mover desde hoy.';

export const metadata: Metadata = {
  title: 'Millas para el Retiro × Trol · Tu reporte de retiro',
  description: DESC,
  openGraph: { title: TITULO, description: DESC, images: [{ url: '/og.png', width: 1200, height: 630 }] },
  twitter: { card: 'summary_large_image', title: TITULO, description: DESC },
};

/** El clic vale como denominador del embudo (igual que /i/<codigo>); nunca rompe la página. */
async function registrarVisita(db: ReturnType<typeof createClient>) {
  try {
    const h = headers();
    const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip')?.trim() || null;
    const llamada = Promise.resolve(db.schema('trol3').rpc('registrar_clic', {
      p_codigo: CODIGO, p_user_agent: h.get('user-agent')?.slice(0, 500) ?? null, p_referer: h.get('referer')?.slice(0, 500) ?? null, p_ip: ip,
    })).then(() => undefined, () => undefined);
    await Promise.race([llamada, new Promise<void>((r) => setTimeout(r, 500))]);
  } catch {}
}

const QUE_RECIBES = [
  { t: 'Tu reporte personalizado', d: 'Tu pensión estimada, tus semanas cotizadas y cuánto pesa tu ahorro voluntario en el resultado. Lo calculamos con tu historial real del IMSS.' },
  { t: '20 minutos con un experto', d: 'Por WhatsApp o en videollamada, para resolver dudas y revisar tus opciones.' },
  ...(CASHBACK ? [{ t: '10% de regreso a tu AFORE', d: 'Si después contratas algo con Trol, 10% de lo que pagues regresa a tu ahorro para el retiro vía Millas.' }] : []),
];

const PASOS = [
  ['Regístrate aquí', 'Tu nombre, tu celular y tu CURP. Dos minutos.'],
  ['Preparamos tu reporte', 'Suele tardar unos minutos y a veces hasta un día; te avisamos por WhatsApp.'],
  ['Revísalo con tu experto', 'Entra a tu cuenta, ve tus números y pregúntanos lo que quieras.'],
];

const TEXTOS: Partial<TextosAlta> = {
  titulo: 'Pide tu reporte',
  boton: 'Quiero mi reporte',
  curpAjena: 'Está registrada con otro celular. Para no mezclar cuentas, lo resolvemos contigo por chat en un minuto y tu reporte queda igual.',
  cuentaLista: 'Tu cuenta quedó creada. Entra y ve tu reporte en cuanto esté.',
  beneficios: ['20 minutos con tu experto de Trol', ...(CASHBACK ? ['10% de regreso a tu AFORE con Millas para el Retiro'] : [])],
};

export default async function Millas() {
  const db = createClient();
  const [{ data: millasLink }, { data: { user } }] = await Promise.all([
    db.schema('trol3').from('config').select('valor').eq('clave', 'millas_link').maybeSingle(),
    db.auth.getUser(),
  ]);
  await registrarVisita(db);
  const millasUrl = (millasLink as { valor?: string } | null)?.valor || 'https://bit.ly/4hD6GkG';
  const waUrl = waInvitacionBot(CODIGO);
  const telVerificado = (user?.phone ?? '').replace(/\D/g, '').slice(-10);

  return (
    <main className="min-h-screen bg-cream text-ink">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo-trol-blanco.svg" alt="El Trol Financiero" className="h-9 w-auto" />
          <a href={millasUrl} target="_blank" rel="noopener noreferrer" aria-label="Millas para el Retiro">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/millas-blanco.png" alt="Millas para el Retiro" className="h-8 w-auto" />
          </a>
        </div>
      </header>

      <section className="bg-ink text-white">
        <div className="mx-auto grid max-w-5xl gap-10 px-5 pb-14 pt-10 sm:pt-14 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-lime">Planea con Trol, aporta con Millas</p>
            <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-5xl">Ya ahorras para tu retiro. Ahora ve cuánto te va a dar.</h1>
            <p className="mt-4 max-w-xl text-lg text-white/80">
              Trol revisa tu historial del IMSS y te entrega un reporte con tu pensión estimada, lo que te falta para el retiro que quieres y qué puedes mover desde hoy. Sin costo por venir de Millas para el Retiro.
            </p>
            <ul className="mt-8 space-y-5">
              {QUE_RECIBES.map((x) => (
                <li key={x.t} className="flex gap-3">
                  <span className="mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-lime text-xs font-black text-ink">✓</span>
                  <div>
                    <div className="font-bold">{x.t}</div>
                    <div className="text-sm text-white/70">{x.d}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div id="registro" className="lg:pt-2">
            <FipForm codigo={CODIGO} telVerificado={telVerificado} waUrl={waUrl} textos={TEXTOS} />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-14">
        <h2 className="text-2xl font-extrabold">Así de simple</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-3">
          {PASOS.map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-line bg-white p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-lime text-sm font-black">{i + 1}</span>
              <div className="mt-3 font-bold">{t}</div>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 rounded-2xl border border-line bg-white p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div>
            <div className="font-bold">¿Prefieres empezar por WhatsApp?</div>
            <p className="mt-1 text-sm text-muted">Lukas, nuestro asistente, te da de alta por chat y recibes el mismo reporte.</p>
          </div>
          <a href={waUrl} className="mt-4 inline-block shrink-0 rounded-full border-2 border-ink px-5 py-2.5 text-sm font-bold hover:bg-ink hover:text-white sm:mt-0">
            Abrir el chat con Lukas
          </a>
        </div>
      </section>

      <section className="border-t border-line bg-white">
        <div className="mx-auto max-w-5xl px-5 py-14 lg:grid lg:grid-cols-[auto_1fr] lg:items-center lg:gap-12">
          <a href={millasUrl} target="_blank" rel="noopener noreferrer" aria-label="Millas para el Retiro" className="inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/millas-color.png" alt="Millas para el Retiro" className="h-14 w-auto" />
          </a>
          <div className="mt-6 lg:mt-0">
            <h2 className="text-2xl font-extrabold">Tu retiro, del plan a la acción</h2>
            <p className="mt-2 max-w-2xl text-muted">
              Con tu reporte sabrás cuánto te conviene aportar. Y cuando lo tengas claro, sigues aportando a tu AFORE con Millas para el Retiro desde $50, cuando quieras.
            </p>
          </div>
        </div>
      </section>

      <footer className="bg-ink px-5 py-8 text-center text-xs text-white/60">
        El Trol Financiero y Millas para el Retiro son empresas independientes. Trol no administra tu ahorro: te ayuda a planear. Los resultados son estimaciones con base en tu historial y no garantizan un monto de pensión.{' '}
        <a href="https://trol.mx/privacidad" className="underline hover:text-lime" target="_blank" rel="noopener noreferrer">Aviso de privacidad</a>
      </footer>
    </main>
  );
}
