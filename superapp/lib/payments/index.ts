import 'server-only';
import crypto from 'node:crypto';
import { siteUrl } from '@/lib/utils';

export type Method = 'bkash' | 'nagad' | 'sslcommerz' | 'stripe';
export type StartInput = { donationId: string; amountBdt: number; campaignTitle: string; donorName: string; donorEmail: string | null; locale: string };
export type StartResult = { redirectUrl: string; gatewayRef?: string };
export type VerifyResult = { ok: boolean; gatewayRef: string | null; donationId: string | null; amountBdt?: number; reason?: string };

const env = (k: string) => process.env[k]?.trim() || '';
export const testMode = () => env('PAYMENTS_TEST_MODE') === 'true' && process.env.NODE_ENV !== 'production';
const cb = (m: Method) => `${siteUrl()}/api/pay/${m}/callback`;

/** Which gateways have credentials. The test gateway stands in for all of them in local development only. */
export function configuredMethods(): Method[] {
  const out: Method[] = [];
  if (env('BKASH_APP_KEY') && env('BKASH_APP_SECRET') && env('BKASH_USERNAME') && env('BKASH_PASSWORD')) out.push('bkash');
  if (env('NAGAD_MERCHANT_ID') && env('NAGAD_PUBLIC_KEY') && env('NAGAD_PRIVATE_KEY')) out.push('nagad');
  if (env('SSLCOMMERZ_STORE_ID') && env('SSLCOMMERZ_STORE_PASSWORD')) out.push('sslcommerz');
  if (env('STRIPE_SECRET_KEY')) out.push('stripe');
  return out;
}

// ── bKash Tokenized Checkout ─────────────────────────────────────────────────
async function bkashToken() {
  const r = await fetch(`${env('BKASH_BASE_URL')}/tokenized/checkout/token/grant`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', username: env('BKASH_USERNAME'), password: env('BKASH_PASSWORD') },
    body: JSON.stringify({ app_key: env('BKASH_APP_KEY'), app_secret: env('BKASH_APP_SECRET') }),
  });
  const j = (await r.json()) as { id_token?: string; statusMessage?: string };
  if (!j.id_token) throw new Error(`bKash token: ${j.statusMessage ?? r.status}`);
  return j.id_token;
}
const bkashHeaders = (token: string) => ({ 'Content-Type': 'application/json', Accept: 'application/json', Authorization: token, 'X-APP-Key': env('BKASH_APP_KEY') });

async function bkashStart(i: StartInput): Promise<StartResult> {
  const token = await bkashToken();
  const r = await fetch(`${env('BKASH_BASE_URL')}/tokenized/checkout/create`, {
    method: 'POST', headers: bkashHeaders(token),
    body: JSON.stringify({ mode: '0011', payerReference: i.donationId.slice(0, 20), callbackURL: `${cb('bkash')}?d=${i.donationId}`, amount: i.amountBdt.toFixed(2), currency: 'BDT', intent: 'sale', merchantInvoiceNumber: i.donationId.replace(/-/g, '').slice(0, 20) }),
  });
  const j = (await r.json()) as { bkashURL?: string; paymentID?: string; statusMessage?: string };
  if (!j.bkashURL) throw new Error(`bKash create: ${j.statusMessage ?? r.status}`);
  return { redirectUrl: j.bkashURL, gatewayRef: j.paymentID };
}

async function bkashVerify(q: URLSearchParams): Promise<VerifyResult> {
  const donationId = q.get('d'), paymentID = q.get('paymentID');
  if (q.get('status') !== 'success' || !paymentID) return { ok: false, gatewayRef: paymentID, donationId, reason: q.get('status') ?? 'failed' };
  const token = await bkashToken();
  const r = await fetch(`${env('BKASH_BASE_URL')}/tokenized/checkout/execute`, { method: 'POST', headers: bkashHeaders(token), body: JSON.stringify({ paymentID }) });
  const j = (await r.json()) as { transactionStatus?: string; trxID?: string; amount?: string; statusMessage?: string };
  return { ok: j.transactionStatus === 'Completed', gatewayRef: paymentID, donationId, amountBdt: j.amount ? Number(j.amount) : undefined, reason: j.statusMessage };
}

// ── Nagad (merchant checkout: initialize → complete → verify) ────────────────
const nagadBase = () => env('NAGAD_BASE_URL') || 'http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0';
const pem = (k: string, type: 'PUBLIC' | 'PRIVATE') => (k.includes('BEGIN') ? k : `-----BEGIN ${type} KEY-----\n${k}\n-----END ${type} KEY-----`);
const nagadEncrypt = (data: object) => crypto.publicEncrypt({ key: pem(env('NAGAD_PUBLIC_KEY'), 'PUBLIC'), padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(JSON.stringify(data))).toString('base64');
const nagadSign = (data: object) => crypto.createSign('SHA256').update(JSON.stringify(data)).sign(pem(env('NAGAD_PRIVATE_KEY'), 'PRIVATE'), 'base64');
const nagadDecrypt = (b64: string) => JSON.parse(crypto.privateDecrypt({ key: pem(env('NAGAD_PRIVATE_KEY'), 'PRIVATE'), padding: crypto.constants.RSA_PKCS1_PADDING }, Buffer.from(b64, 'base64')).toString());
const nagadTime = () => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()).replace(/(\d+)\/(\d+)\/(\d+), (\d+):(\d+):(\d+)/, '$3$2$1$4$5$6');

async function nagadStart(i: StartInput): Promise<StartResult> {
  const mid = env('NAGAD_MERCHANT_ID'), orderId = i.donationId.replace(/-/g, '').slice(0, 20), dt = nagadTime();
  const headers = { 'Content-Type': 'application/json', 'X-KM-Api-Version': 'v-0.2.0', 'X-KM-IP-V4': '127.0.0.1', 'X-KM-Client-Type': 'PC_WEB' };
  const sensitive = { merchantId: mid, datetime: dt, orderId, challenge: crypto.randomBytes(20).toString('hex') };
  const init = await fetch(`${nagadBase()}/api/dfs/check-out/initialize/${mid}/${orderId}`, { method: 'POST', headers, body: JSON.stringify({ dateTime: dt, sensitiveData: nagadEncrypt(sensitive), signature: nagadSign(sensitive) }) });
  const ij = (await init.json()) as { sensitiveData?: string; reason?: string };
  if (!ij.sensitiveData) throw new Error(`Nagad init: ${ij.reason ?? init.status}`);
  const { paymentReferenceId, challenge } = nagadDecrypt(ij.sensitiveData) as { paymentReferenceId: string; challenge: string };
  const order = { merchantId: mid, orderId, currencyCode: '050', amount: i.amountBdt.toFixed(2), challenge };
  const comp = await fetch(`${nagadBase()}/api/dfs/check-out/complete/${paymentReferenceId}`, { method: 'POST', headers, body: JSON.stringify({ sensitiveData: nagadEncrypt(order), signature: nagadSign(order), merchantCallbackURL: `${cb('nagad')}?d=${i.donationId}`, additionalMerchantInfo: { donation: i.donationId } }) });
  const cj = (await comp.json()) as { callBackUrl?: string; reason?: string };
  if (!cj.callBackUrl) throw new Error(`Nagad complete: ${cj.reason ?? comp.status}`);
  return { redirectUrl: cj.callBackUrl, gatewayRef: paymentReferenceId };
}

async function nagadVerify(q: URLSearchParams): Promise<VerifyResult> {
  const ref = q.get('payment_ref_id'), donationId = q.get('d');
  if (!ref) return { ok: false, gatewayRef: null, donationId, reason: q.get('status') ?? 'failed' };
  const r = await fetch(`${nagadBase()}/api/dfs/verify/payment/${ref}`, { headers: { 'X-KM-Api-Version': 'v-0.2.0', 'X-KM-IP-V4': '127.0.0.1', 'X-KM-Client-Type': 'PC_WEB' } });
  const j = (await r.json()) as { status?: string; amount?: string; issuerPaymentRefNo?: string };
  return { ok: j.status === 'Success', gatewayRef: ref, donationId, amountBdt: j.amount ? Number(j.amount) : undefined, reason: j.status };
}

// ── SSLCommerz (cards, mobile banking, internet banking) ─────────────────────
const sslBase = () => (env('SSLCOMMERZ_IS_LIVE') === 'true' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com');

async function sslStart(i: StartInput): Promise<StartResult> {
  const body = new URLSearchParams({
    store_id: env('SSLCOMMERZ_STORE_ID'), store_passwd: env('SSLCOMMERZ_STORE_PASSWORD'), total_amount: i.amountBdt.toFixed(2), currency: 'BDT', tran_id: i.donationId,
    success_url: cb('sslcommerz'), fail_url: cb('sslcommerz'), cancel_url: cb('sslcommerz'), ipn_url: cb('sslcommerz'),
    cus_name: i.donorName || 'Donor', cus_email: i.donorEmail || 'donor@example.org', cus_add1: 'Bangladesh', cus_city: 'Dhaka', cus_country: 'Bangladesh', cus_phone: '01700000000',
    shipping_method: 'NO', product_name: i.campaignTitle.slice(0, 100), product_category: 'Donation', product_profile: 'non-physical-goods', value_a: i.donationId,
  });
  const r = await fetch(`${sslBase()}/gwprocess/v4/api.php`, { method: 'POST', body });
  const j = (await r.json()) as { status: string; GatewayPageURL?: string; failedreason?: string; sessionkey?: string };
  if (j.status !== 'SUCCESS' || !j.GatewayPageURL) throw new Error(`SSLCommerz: ${j.failedreason ?? j.status}`);
  return { redirectUrl: j.GatewayPageURL, gatewayRef: j.sessionkey };
}

async function sslVerify(q: URLSearchParams): Promise<VerifyResult> {
  const valId = q.get('val_id'), donationId = q.get('tran_id') ?? q.get('value_a');
  if (!valId) return { ok: false, gatewayRef: null, donationId, reason: q.get('status') ?? 'failed' };
  const u = new URL(`${sslBase()}/validator/api/validationserverAPI.php`);
  u.search = new URLSearchParams({ val_id: valId, store_id: env('SSLCOMMERZ_STORE_ID'), store_passwd: env('SSLCOMMERZ_STORE_PASSWORD'), format: 'json' }).toString();
  const j = (await (await fetch(u)).json()) as { status: string; tran_id: string; amount: string; bank_tran_id?: string };
  return { ok: ['VALID', 'VALIDATED'].includes(j.status) && j.tran_id === donationId, gatewayRef: valId, donationId, amountBdt: Number(j.amount), reason: j.status };
}

// ── Stripe Checkout (international cards; BDT) ───────────────────────────────
async function stripe(path: string, init?: { method?: string; body?: URLSearchParams }) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { method: init?.method ?? 'GET', body: init?.body, headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}`, 'Content-Type': 'application/x-www-form-urlencoded' } });
  const j = await r.json();
  if (!r.ok) throw new Error(`Stripe: ${j.error?.message ?? r.status}`);
  return j;
}

async function stripeStart(i: StartInput): Promise<StartResult> {
  const s = await stripe('checkout/sessions', { method: 'POST', body: new URLSearchParams({
    mode: 'payment', 'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'bdt', 'line_items[0][price_data][unit_amount]': String(Math.round(i.amountBdt * 100)),
    'line_items[0][price_data][product_data][name]': i.campaignTitle.slice(0, 120), client_reference_id: i.donationId, 'metadata[donation_id]': i.donationId,
    success_url: `${cb('stripe')}?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${cb('stripe')}?cancelled=1&d=${i.donationId}`, ...(i.donorEmail ? { customer_email: i.donorEmail } : {}),
  }) });
  return { redirectUrl: s.url, gatewayRef: s.id };
}

async function stripeVerify(q: URLSearchParams): Promise<VerifyResult> {
  const id = q.get('session_id');
  if (!id) return { ok: false, gatewayRef: null, donationId: q.get('d'), reason: 'cancelled' };
  const s = await stripe(`checkout/sessions/${encodeURIComponent(id)}`);
  return { ok: s.payment_status === 'paid', gatewayRef: s.id, donationId: s.metadata?.donation_id ?? s.client_reference_id, amountBdt: s.amount_total / 100, reason: s.payment_status };
}

/** Verifies a Stripe webhook signature header (t=…,v1=…) against the raw body. */
export function stripeSignatureOk(payload: string, header: string | null, toleranceSec = 300) {
  const secret = env('STRIPE_WEBHOOK_SECRET');
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
  if (!parts.t || !parts.v1 || Math.abs(Date.now() / 1000 - Number(parts.t)) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${payload}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1.padEnd(expected.length).slice(0, expected.length)));
}

export const gateways = {
  bkash: { start: bkashStart, verify: bkashVerify },
  nagad: { start: nagadStart, verify: nagadVerify },
  sslcommerz: { start: sslStart, verify: sslVerify },
  stripe: { start: stripeStart, verify: stripeVerify },
} satisfies Record<Method, { start: (i: StartInput) => Promise<StartResult>; verify: (q: URLSearchParams) => Promise<VerifyResult> }>;
