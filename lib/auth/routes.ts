/** Routes that must never auto-create a guest session. */
export const AUTH_PAGES = ['/login', '/register', '/pending'] as const;

/** Professor platform — real account required (no guest). */
export const PROTECTED_APP_PREFIXES = ['/dashboard', '/files', '/admin'] as const;

/** Personal AI chat — guest sessions are OK. */
export function isPersonalChatPath(pathname: string): boolean {
  return pathname === '/' || pathname.startsWith('/chat/');
}

export function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isProtectedAppPath(pathname: string): boolean {
  return PROTECTED_APP_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

export function isPublicPath(pathname: string): boolean {
  return (
    pathname.startsWith('/c/') ||
    pathname.startsWith('/api/public/') ||
    pathname === '/widget.js'
  );
}
