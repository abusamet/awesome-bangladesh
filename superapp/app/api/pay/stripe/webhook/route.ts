import { NextResponse, type NextRequest } from 'next/server';
import { stripeSignatureOk } from '@/lib/payments';
import { settleDonation } from '@/lib/payments/settle';

/** Stripe → checkout.session.completed / async_payment_* : settles donations even if the donor closes the tab. */
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (!stripeSignatureOk(body, req.headers.get('stripe-signature'))) return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  const evt = JSON.parse(body) as { type: string; data: { object: { id: string; payment_status: string; amount_total: number; metadata?: { donation_id?: string } } } };
  const s = evt.data.object, id = s.metadata?.donation_id;
  if (id && ['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed'].includes(evt.type)) {
    await settleDonation(id, 'stripe', s.payment_status === 'paid', s.id, s.amount_total / 100);
  }
  return NextResponse.json({ received: true });
}
