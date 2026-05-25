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

  const { data: settings } = await admin.from('settings').select('*').limit(1).maybeSingle();
  const clientId = settings?.gsc_client_id || process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    return NextResponse.json({
      error: 'GSC Client ID não configurado. Preencha em Configurações → Integrações e salve.',
    }, { status: 400 });
  }

  // redirect_uri MUST match what's registered in Google Cloud Console
  const redirectUri = `${request.nextUrl.origin}/api/gsc/callback`;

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
