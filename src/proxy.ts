import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth/session';
import { loadDbConfig } from '@/lib/db';

const PUBLIC_PATHS = [
  '/setup',
  '/api/setup',
  '/api/branding',
  '/api/auth',
  '/login',
  '/reset-password',
  '/auth/callback',
  '/portal/c',
  '/api/portal',
  '/api/lead-capture',
  '/api/email/inbound',
  '/api/cron/workflows',
];

const BLOCKED_PROBE_REGEX =
  /(?:^\/(?:\.env|\.git|wp-admin|wp-login|phpmyadmin|xmlrpc\.php)|\.(?:env|git|sql|zip|tar|gz|bak|php)$)/i;

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (BLOCKED_PROBE_REGEX.test(pathname)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const isPublic = PUBLIC_PATHS.some((prefix) => pathname.startsWith(prefix));

  // 1. Check Universal Signed Session Cookie (works for Postgres, MariaDB, MongoDB, Firebase)
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const universalUser = verifySessionToken(sessionCookie);
  if (universalUser) {
    if (pathname === '/login') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  // 2. Check active DB configuration
  const dbCfg = await loadDbConfig();
  if (!dbCfg) {
    if (
      pathname.startsWith('/setup') ||
      pathname.startsWith('/api/setup') ||
      pathname.startsWith('/api/branding')
    ) {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL('/setup', request.url));
  }

  // 3. If Supabase engine, verify Supabase SSR session
  if (dbCfg.engine === 'supabase' && dbCfg.supabaseUrl && dbCfg.supabaseAnonKey) {
    let response = NextResponse.next({ request });

    const supabase = createServerClient(dbCfg.supabaseUrl, dbCfg.supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user && !isPublic) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (user && pathname === '/login') {
      return NextResponse.redirect(new URL('/', request.url));
    }

    return response;
  }

  // 4. Non-Supabase engine with no universal session cookie
  if (!isPublic) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
