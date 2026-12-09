'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { testMode } from '@/lib/payments';
import { settleDonation } from '@/lib/payments/settle';

/** Local test gateway: only reachable when PAYMENTS_TEST_MODE=true outside production. */
export async function settleTest(form: FormData) {
  if (!testMode()) throw new Error('Test payments are disabled');
  const p = z.object({ id: z.uuid(), locale: z.enum(['bn', 'en']), outcome: z.enum(['approve', 'decline']) }).parse(Object.fromEntries(form));
  const s = await settleDonation(p.id, 'test', p.outcome === 'approve', p.outcome === 'approve' ? `TEST-${Date.now().toString(36).toUpperCase()}` : null);
  revalidatePath('/', 'layout');
  redirect(`/${p.locale}/give/${s?.slug ?? ''}?status=${s?.status ?? 'failed'}`);
}
