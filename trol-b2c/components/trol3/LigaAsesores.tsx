'use client';
// 322 · La liga del formulario de captura, para que el dueño de la cuenta la reparta a sus asesores.
// El QR llega hecho del servidor (igual que LinkAliado).
import { useState } from 'react';

export function LigaAsesores({ link, qr, asesores }: { link: string; qr: string | null; asesores: number }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start gap-5">
        <div className="min-w-[240px] flex-1">
          <h2 className="mb-1 text-sm font-bold">Liga para tus asesores</h2>
          <p className="mb-3 text-xs text-muted">
            Compártela con tu equipo. Cada asesor registra ahí a su prospecto en la primera sesión, con su propio nombre, y aquí aparece a quién le toca.
            {asesores > 0 ? ` Ya la ${asesores === 1 ? 'usó 1 asesor' : `usaron ${asesores} asesores`}.` : ''}
          </p>
          <div className="flex items-center gap-2">
            <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-lg border border-line bg-cream px-2 py-1.5 text-xs text-ink" aria-label="Liga para tus asesores" />
            <button
              type="button"
              onClick={async () => {
                try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 1500); } catch { /* noop */ }
              }}
              className="shrink-0 rounded-lg border border-ink px-2.5 py-1.5 text-xs font-bold text-ink hover:bg-cream"
            >
              {copiado ? '¡Copiada!' : 'Copiar'}
            </button>
          </div>
          {qr ? <a href={qr} download="qr-registro-prospectos.png" className="mt-2 inline-block text-xs text-muted underline">Descargar el QR</a> : null}
          <p className="mt-3 text-xs text-muted">Cada prospecto registrado usa 1 crédito cuando llega su primer resultado. Quien tenga la liga puede registrar: compártela sólo con tu equipo.</p>
        </div>
        {qr ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={qr} alt="Código QR de la liga para tus asesores" className="h-36 w-36 rounded-xl border border-line" />
        ) : null}
      </div>
    </section>
  );
}
