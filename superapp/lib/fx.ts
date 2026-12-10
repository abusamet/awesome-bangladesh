import 'server-only';

/** Bangladesh Bank reference rate on 9 Dec 2026, used only when the live feed is unreachable. */
export const FALLBACK_USD_BDT = Number(process.env.USD_BDT_FALLBACK_RATE ?? 124.69);

export async function usdBdtRate(): Promise<{ rate: number; live: boolean; asOf: string }> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    const j = (await r.json()) as { result: string; rates: Record<string, number>; time_last_update_utc: string };
    if (j.result === 'success' && j.rates.BDT > 50) return { rate: j.rates.BDT, live: true, asOf: j.time_last_update_utc };
  } catch { /* fall through */ }
  return { rate: FALLBACK_USD_BDT, live: false, asOf: '2026-12-09' };
}
