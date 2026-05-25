import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const SCOPES = 'https://www.googleapis.com/auth/webmasters.readonly';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  // Read client credentials — try settings table first, env as fallback
  const { data: settings, error: settingsErr } = await admin.from('settings').select('*').limit(1).maybeSingle();

  if (settingsErr) {
    console.error('[auth/google] Settings query error:', settingsErr.message);
  }

  const clientId = settings?.gsc_client_id || process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    // Return a clear JSON error instead of redirect
    return NextResponse.json({
      error: 'GSC Client ID não configurado. Preencha o Client ID em Configurações → Integrações → Google Search Console e salve antes de clicar em Conectar.',
      debug: {
        settingsExists: !!settings,
        gscClientIdInSettings: !!settings?.gsc_client_id,
        gscClientIdInEnv: !!process.env.GOOGLE_CLIENT_ID,
        settingsError: settingsErr?.message || null,
      },
    }, { status: 400 });
  }

  const redirectUri = `${request.nextUrl.origin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    state: user.id,
  });

  return NextResponse.redirect(`${GOOGLE_AUTH_URL}?${params}`);
}
