import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();

  // Find active strategy
  const { data: activeStrategy } = await admin.from('strategies')
    .select('id, title').eq('status', 'active').limit(1).maybeSingle();

  if (!activeStrategy) {
    return NextResponse.json({ slots: [], strategy: null, message: 'Nenhuma estrategia ativa' });
  }

  // Get all slots for active strategy
  const { data: slots } = await admin.from('calendar_slots')
    .select('id, planned_date, format, suggested_topic, suggested_keyword, justification, status, article_id')
    .eq('strategy_id', activeStrategy.id)
    .order('planned_date');

  return NextResponse.json({ slots: slots || [], strategy: activeStrategy });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const body = await request.json();

  // Find active strategy
  const { data: activeStrategy } = await admin.from('strategies')
    .select('id').eq('status', 'active').limit(1).maybeSingle();

  const { data, error } = await admin.from('calendar_slots').insert({
    strategy_id: activeStrategy?.id || null,
    planned_date: body.planned_date,
    format: body.format,
    suggested_topic: body.suggested_topic || null,
    suggested_keyword: body.suggested_keyword || null,
    justification: body.justification || null,
    status: 'planned',
    is_unplanned: true,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
