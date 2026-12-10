'use client';
import { useEffect } from 'react';
import { track } from '@/lib/track';

/** Records one view event per page load (wall_viewed / referral_landed). */
export function TrackView({ type, refCode }: { type: 'wall_viewed' | 'referral_landed'; refCode?: string }) {
  useEffect(() => {
    const key = `ab_seen_${type}_${refCode ?? ''}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    track(type, refCode ? { ref: refCode } : {});
  }, [type, refCode]);
  return null;
}
