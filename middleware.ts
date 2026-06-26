import { NextResponse, type NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { guestRegex, isDevelopmentEnvironment } from './lib/constants';
import {
  isAuthPage,
  isPersonalChatPath,
  isProtectedAppPath,
  isPublicPath,
} from './lib/auth/routes';

function isGuestToken(email: string | null | undefined): boolean {
  return guestRegex.test(email ?? '');
}

function loginRedirect(request: NextRequest, callbackPath: string) {
  const login = new URL('/login', request.url);
  login.searchParams.set('callbackUrl', callbackPath);
  return NextResponse.redirect(login);
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/ping')) {
    return new Response('pong', { status: 200 });
  }

  if (pathname.startsWith('/api/auth') || pathname.startsWith('/api/inngest')) {
    return NextResponse.next();
  }

  if (isPublicPath(pathname)) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.AUTH_SECRET,
    secureCookie: !isDevelopmentEnvironment,
  });

  const isGuest = isGuestToken(token?.email as string | undefined);

  // Login / register / pending — never force guest auth
  if (isAuthPage(pathname)) {
    if (token && !isGuest) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
    return NextResponse.next();
  }

  // API routes: JSON 401, never redirect to guest HTML
  if (pathname.startsWith('/api/')) {
    if (!token || isGuest) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Dashboard, files, admin — require a real signed-in account
  if (isProtectedAppPath(pathname)) {
    if (!token || isGuest) {
      return loginRedirect(request, pathname);
    }
    return NextResponse.next();
  }

  // Personal AI chat home — anonymous guest is fine
  if (!token && isPersonalChatPath(pathname)) {
    const redirectUrl = encodeURIComponent(request.url);
    return NextResponse.redirect(
      new URL(`/api/auth/guest?redirectUrl=${redirectUrl}`, request.url),
    );
  }

  // Everything else without a session → login
  if (!token) {
    return loginRedirect(request, pathname);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/chat/:id',
    '/api/:path*',
    '/login',
    '/register',
    '/pending',
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
