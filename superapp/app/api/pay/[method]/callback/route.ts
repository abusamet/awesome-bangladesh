import { NextResponse, type NextRequest } from 'next/server';
import { gateways, type Method } from '@/lib/payments';
import { settleDonation } from '@/lib/payments/settle';
import { siteUrl } from '@/lib/utils';

async function handle(req: NextRequest, method: string, params: URLSearchParams) {
  if (!(method in gateways)) return NextResponse.json({ error: 'unknown gateway' }, { status: 404 });
  const locale = req.cookies.get('locale')?.value === 'en' ? 'en' : 'bn';
  let result;
  try { result = await gateways[method as Method].verify(params); } catch (e) { result = { ok: false, gatewayRef: null, donationId: params.get('d'), reason: (e as Error).message }; }
  if (!result.donationId) return NextResponse.redirect(`${siteUrl()}/${locale}/give?payment=failed`, 303);
  const s = await settleDonation(result.donationId, method as Method, result.ok, result.gatewayRef, result.amountBdt);
  return NextResponse.redirect(`${siteUrl()}/${locale}/give/${s?.slug ?? ''}?donation=${result.donationId}&status=${s?.status ?? 'failed'}`, 303);
}

export async function GET(req: NextRequest, ctx: RouteContext<'/api/pay/[method]/callback'>) {
  return handle(req, (await ctx.params).method, req.nextUrl.searchParams);
}

/** SSLCommerz posts the result (and IPN) as a form. */
export async function POST(req: NextRequest, ctx: RouteContext<'/api/pay/[method]/callback'>) {
  const form = await req.formData();
  const params = new URLSearchParams([...req.nextUrl.searchParams, ...[...form.entries()].map(([k, v]) => [k, String(v)] as [string, string])]);
  return handle(req, (await ctx.params).method, params);
}
