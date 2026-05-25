import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const articleId = request.nextUrl.searchParams.get('articleId');
  if (!articleId) return NextResponse.json({ error: 'articleId required' }, { status: 400 });

  const admin = createAdminClient();

  const { data: article } = await admin.from('articles')
    .select('id, wp_post_id, wp_url, status')
    .eq('id', articleId)
    .single();

  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
  if (!article.wp_post_id) return NextResponse.json({ error: 'Not sent to WordPress' }, { status: 400 });

  const { data: settings } = await admin.from('settings')
    .select('wp_url, wp_user, wp_app_password')
    .limit(1).maybeSingle();

  if (!settings?.wp_url || !settings.wp_user || !settings.wp_app_password) {
    return NextResponse.json({ error: 'WordPress not configured' }, { status: 400 });
  }

  const wpUrl = settings.wp_url.replace(/\/+$/, '');

  try {
    const res = await fetch(
      `${wpUrl}/wp-json/wp/v2/posts/${article.wp_post_id}?context=edit`,
      {
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${settings.wp_user}:${settings.wp_app_password}`).toString('base64'),
        },
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        wp_status: 'unknown',
        error: `WordPress HTTP ${res.status}`,
      });
    }

    const wpPost = await res.json();
    const wpStatus = wpPost.status; // 'publish', 'pending', 'draft', 'future', 'private', 'trash'
    const wpLink = wpPost.link;

    // Auto-transition: if WP post is published, update our article
    if (wpStatus === 'publish' && article.status !== 'published') {
      await admin.from('articles').update({
        status: 'published',
        wp_url: wpLink,
        published_at: wpPost.date_gmt ? new Date(wpPost.date_gmt + 'Z').toISOString() : new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }).eq('id', articleId);
    }

    return NextResponse.json({
      wp_post_id: article.wp_post_id,
      wp_status: wpStatus,
      wp_url: wpLink,
      wp_modified: wpPost.modified_gmt,
      article_status: wpStatus === 'publish' ? 'published' : article.status,
    });
  } catch (err: unknown) {
    return NextResponse.json({
      wp_status: 'error',
      error: err instanceof Error ? err.message : 'Connection failed',
    });
  }
}
