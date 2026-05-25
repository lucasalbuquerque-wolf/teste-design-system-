import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { redirect } from 'next/navigation';
import StrategyDetail from './strategy-detail';

export default async function StrategyDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const [{ data: profile }, { data: strategy }, { data: slots }] = await Promise.all([
    admin.from('users').select('role').eq('id', user.id).single(),
    admin.from('strategies').select('*').eq('id', id).single(),
    admin.from('calendar_slots').select('*, article:articles(id, title, status, perf_ctr)').eq('strategy_id', id).order('planned_date'),
  ]);

  if (!strategy) redirect('/strategy');

  return <StrategyDetail strategy={strategy} slots={slots || []} role={profile?.role || 'editor'} />;
}
