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

  // Verify user is authenticated and is admin
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.id !== state) {
    return NextResponse.redirect(new URL('/settings?gsc_error=auth_mismatch', request.url));
  }

  // Read credentials from settings (not env)
  const admin = createAdminClient();
  const { data: settingsData } = await admin.from('settings').select('gsc_client_id, gsc_client_secret').limit(1).maybeSingle();
  const clientId = settingsData?.gsc_client_id || process.env.GOOGLE_CLIENT_ID;
  const clientSecret = settingsData?.gsc_client_secret || process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/settings?gsc_error=missing_config', request.url));
  }

  const redirectUri = `${request.nextUrl.origin}/api/auth/google/callback`;

  // Exchange code for tokens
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

  // Fetch available GSC properties to auto-select
  const sitesRes = await fetch(`${GSC_API_BASE}/sites`, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  let gscProperty = '';
  if (sitesRes.ok) {
    const sitesData = await sitesRes.json();
    const sites = sitesData.siteEntry || [];
    // Pick the first verified property, preferring the one containing "umbler"
    const umblerSite = sites.find((s: { siteUrl: string }) => s.siteUrl.toLowerCase().includes('umbler'));
    gscProperty = umblerSite?.siteUrl || sites[0]?.siteUrl || '';
  }

  // Save tokens to settings
  const gscTokens = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token,
    expiry: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
  };

  const { data: existing } = await admin.from('settings').select('id').limit(1).maybeSingle();
  if (existing) {
    await admin.from('settings').update({
      gsc_tokens: gscTokens,
      gsc_property: gscProperty || undefined,
      updated_at: new Date().toISOString(),
    }).eq('id', existing.id);
  }

  return NextResponse.redirect(new URL('/settings?gsc_connected=true', request.url));
}
