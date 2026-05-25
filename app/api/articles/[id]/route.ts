import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const [{ data: article }, { data: feedback }, { data: gscData }] = await Promise.all([
    admin.from('articles').select('*').eq('id', id).single(),
    admin.from('article_feedback').select('*, reviewer:users!reviewer_id(name, email)').eq('article_id', id).order('created_at', { ascending: false }),
    admin.from('gsc_data').select('*').eq('page', `placeholder-${id}`).order('date', { ascending: false }).limit(30),
  ]);

  if (!article) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ article, feedback: feedback || [], gscData: gscData || [] });
}
