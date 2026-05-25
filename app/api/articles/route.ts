import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const url = request.nextUrl;
  const search = url.searchParams.get('q') || '';
  const format = url.searchParams.get('format') || '';
  const status = url.searchParams.get('status') || '';
  const cluster = url.searchParams.get('cluster') || '';
  const funnel = url.searchParams.get('funnel') || '';
  const from = url.searchParams.get('from') || '';
  const to = url.searchParams.get('to') || '';

  let query = admin.from('articles').select(
    'id, title, format, status, primary_keyword, cluster, funnel_stage, self_evaluation, perf_ctr, perf_position, perf_impressions, perf_clicks, word_count, created_at, updated_at, published_at'
  ).order('created_at', { ascending: false });

  if (search) query = query.or(`title.ilike.%${search}%,primary_keyword.ilike.%${search}%,cluster.ilike.%${search}%`);
  if (format) query = query.eq('format', format);
  if (status) query = query.eq('status', status);
  if (cluster) query = query.eq('cluster', cluster);
  if (funnel) query = query.eq('funnel_stage', funnel);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data, error } = await query.limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
