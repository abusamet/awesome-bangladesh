import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-emerald text-white hover:bg-emerald-700',
        crimson: 'bg-crimson-700 text-white hover:bg-crimson',
        outline: 'border border-ink/15 bg-white text-ink hover:bg-ink/5',
        ghost: 'text-ink hover:bg-ink/5',
        soft: 'bg-emerald-50 text-emerald-700 hover:bg-emerald/15',
        dark: 'bg-ink text-white hover:bg-ink/85',
      },
      size: { default: 'h-11 px-5 text-sm', sm: 'h-9 px-4 text-sm', lg: 'h-12 px-6 text-base', icon: 'size-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
