import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { redirect } from 'next/navigation';
import EditorHome from './editor-home';

export default async function EditorPage() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();

  // Get available calendar slots from active strategy
  const { data: slots } = await admin.from('calendar_slots')
    .select('id, planned_date, format, suggested_topic, suggested_keyword, status, justification')
    .in('status', ['planned', 'empty'])
    .order('planned_date')
    .limit(20);

  // Get recent drafts
  const { data: drafts } = await admin.from('articles')
    .select('id, title, format, status, created_at, updated_at')
    .eq('created_by', user.id)
    .in('status', ['draft', 'pending_images'])
    .order('updated_at', { ascending: false })
    .limit(5);

  return <EditorHome role={profile?.role || 'editor'} slots={slots || []} drafts={drafts || []} />;
}
