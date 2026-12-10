import * as React from 'react';
import { cn } from '@/lib/utils';

const tones = {
  emerald: 'bg-emerald-50 text-emerald-700',
  crimson: 'bg-crimson-50 text-crimson-700',
  gold: 'bg-amber-50 text-amber-800',
  ink: 'bg-ink/5 text-ink/70',
  terracotta: 'bg-orange-50 text-terracotta-700',
} as const;

export function Badge({ tone = 'ink', className, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)} {...p} />;
}
