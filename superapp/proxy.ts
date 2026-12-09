import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const LOCALES = ['bn', 'en'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split('/')[1];

  if (!LOCALES.includes(first ?? '')) {
    const cookie = request.cookies.get('locale')?.value;
    const accept = request.headers.get('accept-language') ?? '';
    const locale = cookie && LOCALES.includes(cookie) ? cookie : /^bn\b|,\s*bn\b/i.test(accept) || !/^en\b/i.test(accept) ? 'bn' : 'en';
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });
  response.cookies.set('locale', first!, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          response.cookies.set('locale', first!, { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
        },
      },
    });
    await supabase.auth.getUser(); // refreshes the session cookie when needed
  }
  return response;
}

export const config = {
  matcher: ['/((?!api|auth|_next|favicon.ico|icon|og|.*\\.(?:png|jpg|svg|webp|avif|ico|txt|xml|json|woff2?)$).*)'],
};
