import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { areAllImagesDone } from '@/lib/article-state-machine';

export const maxDuration = 60;

interface ImageRequest {
  type: 'featured' | 'diagram' | 'screenshot' | 'infographic';
  prompt: string;
  alt: string;
  index: number;
}

interface ImageResult {
  index: number;
  type: string;
  url: string | null;
  svg: string | null;
  alt: string;
  status: 'done' | 'pending_upload' | 'error';
  error?: string;
}

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!['admin', 'editor'].includes(profile?.role || '')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { articleId, imageRequests } = await request.json() as { articleId: string; imageRequests: ImageRequest[] };
  if (!articleId || !imageRequests?.length) return NextResponse.json({ error: 'articleId and imageRequests required' }, { status: 400 });

  const { data: settings } = await admin.from('settings').select('anthropic_key, ideogram_key, model_generation').limit(1).maybeSingle();
  const { data: brandKit } = await admin.from('brand_kit').select('*').limit(1).maybeSingle();

  const results: ImageResult[] = [];

  for (const req of imageRequests) {
    try {
      if (req.type === 'featured' || req.type === 'infographic') {
        // ── Ideogram API ──
        if (!settings?.ideogram_key) {
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: 'Ideogram API key not configured' });
          continue;
        }

        const basePrompt = brandKit?.ideogram_base_prompt || '';
        const fullPrompt = `${basePrompt}${basePrompt ? '. ' : ''}${req.prompt}. Professional, clean, 16:9 aspect ratio.`;

        const ideogramBody: Record<string, unknown> = {
          image_request: {
            prompt: fullPrompt,
            aspect_ratio: 'ASPECT_16_9',
            model: 'V_2_TURBO',
            magic_prompt_option: 'AUTO',
          },
        };

        // Style reference from brand kit
        if (brandKit?.reference_images?.length) {
          ideogramBody.image_request = {
            ...ideogramBody.image_request as Record<string, unknown>,
            style_type: 'REALISTIC',
          };
        }

        const ideRes = await fetch('https://api.ideogram.ai/generate', {
          method: 'POST',
          headers: { 'Api-Key': settings.ideogram_key, 'Content-Type': 'application/json' },
          body: JSON.stringify(ideogramBody),
        });

        if (!ideRes.ok) {
          const err = await ideRes.text().catch(() => 'Unknown error');
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: `Ideogram: ${err}` });
          continue;
        }

        const ideData = await ideRes.json();
        const imageUrl = ideData.data?.[0]?.url || null;

        if (imageUrl) {
          // Upload to Supabase Storage
          const imgRes = await fetch(imageUrl);
          const imgBlob = await imgRes.blob();
          const fileName = `articles/${articleId}/${req.type}-${req.index}-${Date.now()}.jpg`;

          const { data: uploadData, error: uploadErr } = await admin.storage
            .from('images')
            .upload(fileName, imgBlob, { contentType: 'image/jpeg', upsert: true });

          if (uploadErr) {
            // Fallback: use the Ideogram URL directly
            results.push({ index: req.index, type: req.type, url: imageUrl, svg: null, alt: req.alt, status: 'done' });
          } else {
            const { data: publicUrl } = admin.storage.from('images').getPublicUrl(uploadData.path);
            results.push({ index: req.index, type: req.type, url: publicUrl.publicUrl, svg: null, alt: req.alt, status: 'done' });
          }
        } else {
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: 'No image returned' });
        }

      } else if (req.type === 'diagram') {
        // ── SVG/HTML diagram via Claude ──
        if (!settings?.anthropic_key) {
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: 'Anthropic API key not configured' });
          continue;
        }

        const brandColors = brandKit?.colors_primary?.join(', ') || '#0ECABB, #002B27, #01100F';
        const svgStyle = brandKit?.svg_style_rules || 'Clean, minimal, dark background, teal accents';

        const svgRes = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': settings.anthropic_key,
            'anthropic-version': '2023-06-01',
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            model: settings.model_generation || 'claude-opus-4-6',
            max_tokens: 4000,
            messages: [{
              role: 'user',
              content: `Create an SVG diagram for a blog article. Return ONLY the SVG code, nothing else.

Description: ${req.prompt}

Style rules:
- Brand colors: ${brandColors}
- Background: #01100F (dark teal)
- Text color: #EFF9F8
- Accent: #0ECABB
- Font: 'DM Sans', sans-serif
- ${svgStyle}
- Width: 800px, responsive viewBox
- Rounded corners (rx="8")
- Clean, professional, minimal
- No decorative elements that don't convey information
- Use text labels, not just shapes`,
            }],
          }),
        });

        if (!svgRes.ok) {
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: 'SVG generation failed' });
          continue;
        }

        const svgData = await svgRes.json();
        const svgText = svgData.content?.[0]?.text || '';
        // Extract SVG from response
        const svgMatch = svgText.match(/<svg[\s\S]*?<\/svg>/i);
        const svgContent = svgMatch ? svgMatch[0] : null;

        if (svgContent) {
          results.push({ index: req.index, type: req.type, url: null, svg: svgContent, alt: req.alt, status: 'done' });
        } else {
          results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: 'No SVG in response' });
        }

      } else if (req.type === 'screenshot') {
        // Screenshots require manual upload
        results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'pending_upload' });
      }
    } catch (err) {
      results.push({ index: req.index, type: req.type, url: null, svg: null, alt: req.alt, status: 'error', error: err instanceof Error ? err.message : 'Unknown error' });
    }
  }

  // Save results to article
  const { data: article } = await admin.from('articles').select('images, image_requests, status').eq('id', articleId).single();
  const existingImages = (article?.images as ImageResult[]) || [];
  const mergedImages = [...existingImages];

  for (const result of results) {
    const idx = mergedImages.findIndex(img => img.index === result.index);
    if (idx >= 0) mergedImages[idx] = result;
    else mergedImages.push(result);
  }

  // Check if all images complete → auto-transition pending_images → review
  const imgRequests = (article?.image_requests as { type: string }[]) || [];
  const allDone = areAllImagesDone(imgRequests, mergedImages);
  const newStatus = allDone && article?.status === 'pending_images' ? 'review' : article?.status;

  await admin.from('articles').update({
    images: mergedImages,
    status: newStatus,
    updated_at: new Date().toISOString(),
  }).eq('id', articleId);

  return NextResponse.json({ images: mergedImages, status: newStatus });
}
