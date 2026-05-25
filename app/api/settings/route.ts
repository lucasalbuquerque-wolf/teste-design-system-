import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

// Fields that should never be sent in an update
const READONLY_FIELDS = new Set(['id', 'created_at']);

// Fields that are masked for non-admins
const SENSITIVE_FIELDS: Record<string, (v: string) => string> = {
  anthropic_key: (v) => v ? '••••' + v.slice(-4) : '',
  ideogram_key: (v) => v ? '••••' + v.slice(-4) : '',
  wp_app_password: (v) => v ? '••••••' : '',
  gsc_client_secret: (v) => v ? '••••' + v.slice(-4) : '',
};

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data } = await admin.from('settings').select('*').limit(1).maybeSingle();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();

  if (data && profile?.role !== 'admin') {
    for (const [field, mask] of Object.entries(SENSITIVE_FIELDS)) {
      if (data[field]) data[field] = mask(data[field]);
    }
  }

  return NextResponse.json(data);
}

export async function PUT(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await request.json();

  // Build clean updates — skip readonly fields, masked values, and null/undefined
  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
    updated_by: user.id,
  };

  for (const [key, value] of Object.entries(body)) {
    // Skip readonly fields
    if (READONLY_FIELDS.has(key)) continue;
    // Skip masked values (they haven't been changed)
    if (typeof value === 'string' && value.startsWith('••••')) continue;
    // Skip undefined/null
    if (value === undefined) continue;

    updates[key] = value;
  }

  const { data: existing } = await admin.from('settings').select('id').limit(1).maybeSingle();

  if (existing) {
    const { data, error } = await admin
      .from('settings')
      .update(updates)
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('[settings PUT] Update error:', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(data);
  } else {
    // First-time creation — anthropic_key is required by the schema
    if (!updates.anthropic_key) updates.anthropic_key = '';

    const { data, error } = await admin
      .from('settings')
      .insert(updates)
      .select()
      .single();

    if (error) {
      console.error('[settings PUT] Insert error:', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(data);
  }
}
