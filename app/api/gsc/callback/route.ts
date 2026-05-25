import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GSC_API_BASE = 'https://www.googleapis.com/webmasters/v3';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code');
  const state = request.nextUrl.searchParams.get('state');
  const error = request.nextUrl.searchParams.get('error');

  if (error) {
    return NextResponse.redirect(new URL(`/settings?gsc_error=${encodeURIComponent(error)}`, request.url));
  }
  if (!code || !state) {
    return NextResponse.redirect(new URL('/settings?gsc_error=missing_params', request.url));
  }

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id !== state) {
    return NextResponse.redirect(new URL('/settings?gsc_error=auth_mismatch', request.url));
  }

  const admin = createAdminClient();
  const { data: settings } = await admin.from('settings').select('*').limit(1).maybeSingle();
  const clientId = settings?.gsc_client_id || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = settings?.gsc_client_secret || process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/settings?gsc_error=missing_config', request.url));
  }

  // MUST match the same redirect_uri used in /api/gsc/auth
  const redirectUri = `${request.nextUrl.origin}/api/gsc/callback`;

  const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  if (!tokenRes.ok) {
    const err = await tokenRes.json().catch(() => ({}));
    return NextResponse.redirect(new URL(`/settings?gsc_error=${encodeURIComponent(err.error_description || 'token_exchange_failed')}`, request.url));
  }

  const tokens = await tokenRes.json();
  if (!tokens.refresh_token) {
    return NextResponse.redirect(new URL('/settings?gsc_error=no_refresh_token', request.url));
  }

  // Auto-detect GSC property
  const sitesRes = await fetch(`${GSC_API_BASE}/sites`, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  let gscProperty = '';
  if (sitesRes.ok) {
    const sitesData = await sitesRes.json();
    const sites = sitesData.siteEntry || [];
    const preferredSite = sites.find((s: { siteUrl: string }) => s.siteUrl.toLowerCase().includes('umbler'));
    gscProperty = preferredSite?.siteUrl || sites[0]?.siteUrl || '';
  }

  // Save tokens
  const gscTokens = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
  };

  if (settings?.id) {
    await admin.from('settings').update({
      gsc_tokens: gscTokens,
      gsc_property: gscProperty || undefined,
      updated_at: new Date().toISOString(),
    }).eq('id', settings.id);
  }

  return NextResponse.redirect(new URL('/settings?gsc_connected=true', request.url));
}
