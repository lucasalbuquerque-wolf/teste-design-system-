import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createProxySupabaseClient } from '@/lib/supabase-proxy';
import { createClient } from '@supabase/supabase-js';

const publicPaths = ['/login', '/invite'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Allow static assets and auth/invite API routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/invite') ||
    pathname.startsWith('/api/auth') ||
    pathname.startsWith('/api/gsc/callback') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  const supabase = createProxySupabaseClient(request, response);

  // Always call getUser to refresh session cookies
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Public paths: allow through (session already refreshed)
  if (publicPaths.some((p) => pathname.startsWith(p))) {
    return response;
  }

  // Not authenticated → redirect to login
  if (!user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Check if user is active (use service role to bypass RLS)
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (serviceKey) {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceKey,
      { auth: { autoRefreshToken: false, persistSession: false } }
    );
    const { data: dbUser } = await admin
      .from('users')
      .select('is_active')
      .eq('id', user.id)
      .maybeSingle();

    if (dbUser && !dbUser.is_active) {
      // Deactivated → sign out and redirect with message
      await supabase.auth.signOut();
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('error', 'deactivated');
      return NextResponse.redirect(loginUrl);
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
