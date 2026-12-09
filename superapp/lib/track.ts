'use client';
/** Fire-and-forget analytics event; uses a random per-browser id, never a user id. */
export function track(type: string, extra: { cardId?: string; ref?: string; hashtags?: string[] } = {}) {
  try {
    let sessionId = localStorage.getItem('ab_sid');
    if (!sessionId) { sessionId = crypto.randomUUID(); localStorage.setItem('ab_sid', sessionId); }
    const body = JSON.stringify({ type, sessionId, ...extra });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/events', new Blob([body], { type: 'application/json' }));
    else void fetch('/api/events', { method: 'POST', body, headers: { 'content-type': 'application/json' }, keepalive: true });
  } catch { /* analytics never blocks the user */ }
}
