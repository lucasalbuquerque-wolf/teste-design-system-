import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { service, key, url, wpUser, wpPassword } = await request.json();

  try {
    if (service === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 10,
          messages: [{ role: 'user', content: 'ping' }],
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return NextResponse.json({ ok: false, error: err.error?.message || `HTTP ${res.status}` });
      }
      return NextResponse.json({ ok: true });
    }

    if (service === 'ideogram') {
      const res = await fetch('https://api.ideogram.ai/describe', {
        method: 'POST',
        headers: { 'Api-Key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: 'https://placehold.co/100x100.png' }),
      });
      // Even a 4xx with valid auth format confirms the key works
      return NextResponse.json({ ok: res.status !== 401 && res.status !== 403, error: res.status === 401 ? 'Invalid API key' : undefined });
    }

    if (service === 'wordpress') {
      const res = await fetch(`${url}/wp-json/wp/v2/posts?per_page=1&status=draft`, {
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${wpUser}:${wpPassword}`).toString('base64'),
        },
      });
      if (res.status === 401) return NextResponse.json({ ok: false, error: 'Credenciais inválidas' });
      if (!res.ok) return NextResponse.json({ ok: false, error: `HTTP ${res.status}` });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown service' });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    return NextResponse.json({ ok: false, error: msg });
  }
}
