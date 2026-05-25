import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export const maxDuration = 60;

interface WpSettings {
  wp_url: string;
  wp_user: string;
  wp_app_password: string;
}

function wpAuth(s: WpSettings) {
  return 'Basic ' + Buffer.from(`${s.wp_user}:${s.wp_app_password}`).toString('base64');
}

// Upload a single image to WP media library, return media ID
async function uploadMedia(
  settings: WpSettings,
  imageUrl: string,
  fileName: string,
  altText: string
): Promise<{ id: number; source_url: string } | null> {
  try {
    const imgRes = await fetch(imageUrl);
    if (!imgRes.ok) return null;
    const blob = await imgRes.blob();
    const buffer = Buffer.from(await blob.arrayBuffer());

    const res = await fetch(`${settings.wp_url}/wp-json/wp/v2/media`, {
      method: 'POST',
      headers: {
        Authorization: wpAuth(settings),
        'Content-Disposition': `attachment; filename="${fileName}"`,
        'Content-Type': blob.type || 'image/jpeg',
      },
      body: buffer,
    });

    if (!res.ok) return null;
    const media = await res.json();

    // Set alt text
    if (altText && media.id) {
      await fetch(`${settings.wp_url}/wp-json/wp/v2/media/${media.id}`, {
        method: 'POST',
        headers: {
          Authorization: wpAuth(settings),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ alt_text: altText }),
      }).catch(() => {});
    }

    return { id: media.id, source_url: media.source_url };
  } catch {
    return null;
  }
}

// Ensure WP tags exist, return array of tag IDs
async function ensureTags(settings: WpSettings, tags: string[]): Promise<number[]> {
  const ids: number[] = [];
  for (const tag of tags) {
    try {
      // Search existing
      const searchRes = await fetch(
        `${settings.wp_url}/wp-json/wp/v2/tags?search=${encodeURIComponent(tag)}&per_page=1`,
        { headers: { Authorization: wpAuth(settings) } }
      );
      const existing = await searchRes.json();
      if (Array.isArray(existing) && existing.length > 0 && existing[0].name.toLowerCase() === tag.toLowerCase()) {
        ids.push(existing[0].id);
        continue;
      }
      // Create new
      const createRes = await fetch(`${settings.wp_url}/wp-json/wp/v2/tags`, {
        method: 'POST',
        headers: { Authorization: wpAuth(settings), 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: tag }),
      });
      if (createRes.ok) {
        const created = await createRes.json();
        ids.push(created.id);
      }
    } catch {
      // Skip tag on error
    }
  }
  return ids;
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!['admin', 'approver'].includes(profile?.role || '')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { articleId } = await request.json();
  if (!articleId) return NextResponse.json({ error: 'articleId required' }, { status: 400 });

  const { data: article } = await admin.from('articles').select('*').eq('id', articleId).single();
  if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });

  const { data: settings } = await admin.from('settings')
    .select('wp_url, wp_user, wp_app_password')
    .limit(1).maybeSingle();

  if (!settings?.wp_url || !settings.wp_user || !settings.wp_app_password) {
    return NextResponse.json({ error: 'WordPress não configurado. Vá em Configurações → Integrações.' }, { status: 400 });
  }

  const wpSettings: WpSettings = {
    wp_url: settings.wp_url.replace(/\/+$/, ''), // trim trailing slash
    wp_user: settings.wp_user,
    wp_app_password: settings.wp_app_password,
  };

  try {
    // ── 1. Upload featured image to WP media ──
    let featuredMediaId: number | null = null;

    const images = (article.images as { index: number; type: string; url: string | null; alt: string; status: string }[]) || [];
    const featuredImg = images.find(img => img.type === 'featured' && img.status === 'done' && img.url);

    if (featuredImg?.url) {
      const media = await uploadMedia(
        wpSettings,
        featuredImg.url,
        `${article.slug || 'article'}-featured.jpg`,
        featuredImg.alt || article.title
      );
      if (media) featuredMediaId = media.id;
    }

    // ── 2. Upload body images and replace URLs in HTML ──
    let htmlContent = article.html_content || '';
    const bodyImages = images.filter(img => img.type !== 'featured' && img.status === 'done' && img.url);

    for (const img of bodyImages) {
      if (!img.url) continue;
      const media = await uploadMedia(
        wpSettings,
        img.url,
        `${article.slug || 'article'}-img-${img.index}.jpg`,
        img.alt || ''
      );
      if (media) {
        // Replace the Supabase URL with the WP media URL in html_content
        htmlContent = htmlContent.replace(img.url, media.source_url);
      }
    }

    // ── 3. Ensure tags ──
    const tagIds = (article.tags_seo && article.tags_seo.length > 0)
      ? await ensureTags(wpSettings, article.tags_seo)
      : [];

    // ── 4. Create post ──
    const postBody: Record<string, unknown> = {
      title: article.title,
      content: htmlContent,
      status: 'pending', // pending review in WP
      slug: article.slug || undefined,
      excerpt: article.meta_description || undefined,
    };

    if (featuredMediaId) postBody.featured_media = featuredMediaId;
    if (tagIds.length > 0) postBody.tags = tagIds;

    // Add schema markup as a meta field if available
    if (article.schema_markup) {
      postBody.meta = { _schema_markup: article.schema_markup };
    }

    const res = await fetch(`${wpSettings.wp_url}/wp-json/wp/v2/posts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: wpAuth(wpSettings),
      },
      body: JSON.stringify(postBody),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
      return NextResponse.json({
        error: `WordPress: ${errBody.message || errBody.code || res.status}`,
      }, { status: 500 });
    }

    const wpPost = await res.json();

    // ── 5. Update article in DB ──
    await admin.from('articles').update({
      status: 'sent_to_wp',
      wp_post_id: wpPost.id,
      wp_url: wpPost.link,
      updated_at: new Date().toISOString(),
    }).eq('id', articleId);

    // Update calendar slot if linked
    if (article.calendar_slot_id) {
      await admin.from('calendar_slots').update({ status: 'done' }).eq('id', article.calendar_slot_id);
    }

    return NextResponse.json({
      wp_post_id: wpPost.id,
      wp_url: wpPost.link,
      featured_media_id: featuredMediaId,
      tags_synced: tagIds.length,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Connection failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
