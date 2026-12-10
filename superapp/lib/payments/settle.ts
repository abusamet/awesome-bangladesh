import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Method } from './index';

/** Marks a donation succeeded/failed after the gateway confirmed it (service role; idempotent). Returns the campaign slug. */
export async function settleDonation(donationId: string, method: Method | 'test', ok: boolean, gatewayRef: string | null, amountBdt?: number) {
  const admin = createAdminClient();
  const { data: d } = await admin.from('donations').select('id, status, method, amount_bdt, campaign:charity_campaigns(slug)').eq('id', donationId).maybeSingle();
  if (!d) return null;
  const slug = (d.campaign as unknown as { slug: string } | null)?.slug ?? null;
  if (d.status !== 'initiated') return { slug, status: d.status as string };
  if (method !== 'test' && d.method !== method) return { slug, status: 'failed' };
  const amountOk = amountBdt === undefined || Math.abs(Number(d.amount_bdt) - amountBdt) < 0.01;
  const status = ok && amountOk ? 'succeeded' : 'failed';
  await admin.from('donations').update({ status, gateway_ref: gatewayRef ? `${d.method}:${gatewayRef}` : null }).eq('id', donationId).eq('status', 'initiated');
  return { slug, status };
}
