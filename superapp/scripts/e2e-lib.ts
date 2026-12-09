/* Shared helpers for the end-to-end run against `next dev` + local Supabase (Mailpit catches auth email). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Page = any;

export const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
export const MAILPIT = process.env.E2E_MAILPIT_URL ?? 'http://127.0.0.1:54324';

export async function latestCode(email: string, after: number): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}&limit=5`);
    const j = (await r.json()) as { messages: Array<{ ID: string; Created: string }> };
    const m = j.messages?.find((x) => new Date(x.Created).getTime() >= after - 2000);
    if (m) {
      const body = (await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json()) as { Text: string; HTML: string };
      const code = (body.Text || body.HTML).match(/\b(\d{6})\b/)?.[1];
      if (code) return code;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`no code email for ${email}`);
}

export async function signIn(page: Page, email: string, locale = 'en', next?: string) {
  await page.goto(`${BASE}/${locale}/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  const t0 = Date.now();
  await page.getByTestId('signin-email').fill(email);
  await page.getByTestId('signin-send').click();
  await page.getByTestId('signin-code').waitFor();
  await page.getByTestId('signin-code').fill(await latestCode(email, t0));
  await page.getByTestId('signin-verify').click();
  await page.waitForURL((u: URL) => !u.pathname.includes('/sign-in'));
}

export function check(cond: unknown, msg: string) {
  if (!cond) throw new Error(`✗ ${msg}`);
  console.log(`  ✓ ${msg}`);
}
