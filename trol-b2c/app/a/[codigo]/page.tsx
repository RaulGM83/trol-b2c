import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { t3admin, type Any } from '@/lib/trol3/server';
import { CapturaForm } from './form';

// 322 · Captura por asesores de un aliado (claude/134): app.trol.mx/a/<codigo>.
// Los asesores de venta del aliado registran aquí a sus prospectos en la primera sesión. No hay
// sesión ni portal para ellos: la liga hace de llave y el dueño de la cuenta ve todo en /aliado.
// Sólo existe para aliados con `captura_asesores`; cualquier otro código da 404.
export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Registro de prospectos · Trol', robots: { index: false, follow: false } };

export default async function CapturaAsesores({ params }: { params: { codigo: string } }) {
  const codigo = (params.codigo ?? '').trim().toLowerCase().slice(0, 64);
  const admin = t3admin();
  const { data: ci } = await admin.from('codigos_invitacion').select('aliado_id,activo').eq('codigo', codigo).maybeSingle();
  const aliadoId = (ci as Any)?.activo ? ((ci as Any).aliado_id as string | null) : null;
  if (!aliadoId) notFound();
  const { data: al } = await admin.from('aliados').select('nombre,empresa,activo,captura_asesores,programa_infonavit,solo_pension').eq('id', aliadoId).maybeSingle();
  const a = al as Any;
  if (!a?.activo || !a?.captura_asesores) notFound();
  const empresa = (a.empresa || a.nombre) as string;
  const conInfonavit = !!a.programa_infonavit && !a.solo_pension;

  return (
    <main className="min-h-screen bg-cream text-ink">
      <header className="bg-ink text-white">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4 px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo-trol-blanco.svg" alt="El Trol Financiero" className="h-8 w-auto" />
          <span className="text-right text-sm font-semibold leading-tight">{empresa}</span>
        </div>
      </header>
      <div className="mx-auto max-w-xl px-5 py-6">
        <h1 className="text-2xl font-extrabold leading-tight">Registra a tu prospecto</h1>
        <p className="mb-5 mt-2 text-sm text-muted">
          Llénalo con tu prospecto en la primera sesión. Trol consulta su información{conInfonavit ? ' de pensión e Infonavit' : ' de pensión'} y
          entrega la propuesta a {empresa} en un máximo de 24 horas, para que tú se la presentes.
        </p>
        <CapturaForm codigo={codigo} empresa={empresa} conInfonavit={conInfonavit} />
      </div>
    </main>
  );
}
