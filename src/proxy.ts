import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE_NAME = 'crm_session';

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

/**
 * Edge-safe structural + expiry check for `crm_session` cookie.
 * Full cryptographic HMAC-SHA256 verification runs in Node.js on all API routes & Server Components.
 */
function hasValidSessionStructure(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  try {
    const base64 = parts[0].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as { id?: string; exp?: number };
    if (!payload.id || !payload.exp) return false;
    return payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function hasAnyDbEnv(): boolean {
  return Boolean(
    process.env.CRM_DB_ENGINE ||
      process.env.DATABASE_URL ||
      process.env.MARIADB_URL ||
      process.env.MONGODB_URI ||
      process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (BLOCKED_PROBE_REGEX.test(pathname)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const isPublic = PUBLIC_PATHS.some((prefix) => pathname.startsWith(prefix));

  // 1. Check Universal Session Cookie (PostgreSQL, MariaDB, MongoDB, Firebase)
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (hasValidSessionStructure(sessionCookie)) {
    if (pathname === '/login') {
      return NextResponse.redirect(new URL('/', request.url));
    }
    return NextResponse.next();
  }

  // 2. If Supabase public env is configured, verify Supabase SSR session
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseAnonKey) {
    let response = NextResponse.next({ request });

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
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

  // 3. No Supabase env: if no DB env at all and visiting root, route to /setup; otherwise /login
  if (!isPublic) {
    if (!hasAnyDbEnv() && pathname === '/') {
      return NextResponse.redirect(new URL('/setup', request.url));
    }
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
