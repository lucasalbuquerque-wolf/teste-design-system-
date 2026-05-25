import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { article_id, changes_made, reason, category, severity, tone_drift_detected, tone_drift_type } = body;

  if (!article_id) return NextResponse.json({ error: 'article_id required' }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.from('article_feedback').insert({
    article_id,
    reviewer_id: user.id,
    changes_made: changes_made || null,
    reason: reason || null,
    category: category || null,
    severity: severity || 'moderate',
    tone_drift_detected: tone_drift_detected || false,
    tone_drift_type: tone_drift_detected ? (tone_drift_type || null) : null,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
