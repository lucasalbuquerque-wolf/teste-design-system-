import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { recordToneAdjustment } from '@/lib/learning-engine';

export async function PUT(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!['admin', 'editor'].includes(profile?.role || '')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { format, slider, fromValue, toValue, reason } = await request.json();
  if (!format || !slider) return NextResponse.json({ error: 'format and slider required' }, { status: 400 });

  // Update the tone_settings value
  const { data: current } = await admin.from('tone_settings').select('id').eq('format', format).maybeSingle();

  if (current) {
    await admin.from('tone_settings').update({ [slider]: toValue, updated_at: new Date().toISOString() }).eq('id', current.id);
  } else {
    await admin.from('tone_settings').insert({ format, [slider]: toValue });
  }

  // Record in adjustment_history
  await recordToneAdjustment(format, slider, fromValue, toValue, reason);

  return NextResponse.json({ ok: true });
}
