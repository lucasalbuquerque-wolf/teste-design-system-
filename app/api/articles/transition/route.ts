import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { canTransition } from '@/lib/article-state-machine';
import type { ArticleStatus, Role } from '@/types';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!profile) return NextResponse.json({ error: 'User not found' }, { status: 404 });

  const { articleId, targetStatus } = await request.json();
  if (!articleId || !targetStatus) {
    return NextResponse.json({ error: 'articleId and targetStatus required' }, { status: 400 });
  }

  const { data: article } = await admin.from('articles')
    .select('id, status')
    .eq('id', articleId)
    .single();

  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });

  const currentStatus = article.status as ArticleStatus;
  const role = profile.role as Role;

  if (!canTransition(currentStatus, targetStatus as ArticleStatus, role)) {
    return NextResponse.json({
      error: `Transição inválida: ${currentStatus} → ${targetStatus} (role: ${role})`,
    }, { status: 403 });
  }

  const updates: Record<string, unknown> = {
    status: targetStatus,
    updated_at: new Date().toISOString(),
  };

  // Reset published fields when reverting to draft
  if (targetStatus === 'draft' && ['published', 'needs_update'].includes(currentStatus)) {
    updates.wp_post_id = null;
    updates.wp_url = null;
    updates.published_at = null;
  }

  const { data: updated, error } = await admin.from('articles')
    .update(updates)
    .eq('id', articleId)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(updated);
}
