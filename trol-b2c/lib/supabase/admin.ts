import { createClient } from '@supabase/supabase-js';

// Cliente con service role para escrituras de servidor (webhooks, fulfillment)
// que deben saltar RLS de forma controlada. SOLO servidor — nunca en el cliente.
// Requiere SUPABASE_SERVICE_ROLE_KEY en .env.local (secreto).
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      // Sin caché de Next: en rutas GET (los cron) las lecturas se quedaban guardadas y el cron
      // veía consultas ya cerradas como abiertas, volviendo a procesarlas en cada vuelta (10-dic-2026).
      global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, cache: 'no-store' }) },
    },
  );
}
