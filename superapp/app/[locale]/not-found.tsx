import Link from 'next/link';
import { Compass } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

// not-found receives no params, so it speaks both languages.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
      <Compass className="mx-auto size-12 text-emerald-700" />
      <h1 className="text-3xl font-extrabold">পাতাটি পাওয়া যায়নি · Page not found</h1>
      <p className="text-ink/60">লিংকটি পুরোনো বা ভুল হতে পারে। The link may be old or mistyped.</p>
      <div className="flex justify-center gap-2">
        <Link href="/bn" className={buttonVariants()}>হোম</Link>
        <Link href="/en" className={buttonVariants({ variant: 'outline' })}>Home</Link>
      </div>
    </div>
  );
}
