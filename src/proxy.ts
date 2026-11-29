import { NextResponse, type NextRequest } from 'next/server';

/**
 * Optimistic gate for the CMS: bounce visitors without a session cookie to the
 * sign-in page. The real check (is the session valid?) runs on the server in
 * every admin page, server action and admin API route via requireUser().
 */
export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login') && !req.cookies.has('nk_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/admin/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
