import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { redirect } from 'next/navigation';
import EditorWorkspace from './editor-workspace';

export default async function EditorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const [{ data: profile }, { data: article }] = await Promise.all([
    admin.from('users').select('role').eq('id', user.id).single(),
    admin.from('articles').select('*').eq('id', id).single(),
  ]);

  if (!article) redirect('/editor');

  // Get tone settings for this format
  const { data: tone } = await admin.from('tone_settings').select('*').eq('format', article.format).maybeSingle();

  return <EditorWorkspace article={article} role={profile?.role || 'editor'} initialTone={tone} />;
}
