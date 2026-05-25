import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const p = request.nextUrl.searchParams;
  let q = admin.from('action_items').select('*').order('priority_score', { ascending: false, nullsFirst: false });

  const status = p.get('status');
  const type = p.get('type');
  const strategyId = p.get('strategy_id');
  const priority = p.get('priority');

  if (status) q = q.eq('status', status);
  if (type) q = q.eq('type', type);
  if (strategyId) q = q.eq('strategy_id', strategyId);
  if (priority) q = q.eq('impact_level', priority);

  const { data, error } = await q.limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Counts
  const { count: pendente } = await admin.from('action_items').select('*', { count: 'exact', head: true }).eq('status', 'pendente');
  const { count: emAndamento } = await admin.from('action_items').select('*', { count: 'exact', head: true }).eq('status', 'em_andamento');
  const { count: concluido } = await admin.from('action_items').select('*', { count: 'exact', head: true }).eq('status', 'concluido');

  return NextResponse.json({ items: data || [], counts: { pendente: pendente || 0, em_andamento: emAndamento || 0, concluido: concluido || 0 } });
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const body = await request.json();

  const { data, error } = await admin.from('action_items').insert({
    ...body,
    source: body.source || 'manual',
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
