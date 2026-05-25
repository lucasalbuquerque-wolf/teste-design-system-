import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { buildPrompt, captureToneSnapshot } from '@/lib/prompts';
import { getInitialStatus } from '@/lib/article-state-machine';

export const maxDuration = 120; // 2 min for long generations

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!['admin', 'editor'].includes(profile?.role || '')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await request.json();
  const { topic, format, keyword, cluster, sourceNews, strategyId, slotId, toneOverrides } = body;

  if (!topic || !format) return NextResponse.json({ error: 'Topic and format required' }, { status: 400 });

  // Get settings for API key and model config
  const { data: settings } = await admin.from('settings').select('*').limit(1).maybeSingle();
  if (!settings?.anthropic_key) return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });

  const startTime = Date.now();
  const steps: { step: string; status: string; duration_ms?: number }[] = [];

  try {
    // ── Step 1: Build prompt (includes research context from knowledge base) ──
    const stepStart = Date.now();
    const prompt = await buildPrompt({ topic, format, keyword, cluster, sourceNews, strategyId, slotId });
    steps.push({ step: 'research', status: 'done', duration_ms: Date.now() - stepStart });

    // ── Step 2: Generate article with Opus ──
    const genStart = Date.now();
    const genModel = settings.model_generation || 'claude-opus-4-6';
    const genRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': settings.anthropic_key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: genModel,
        max_tokens: 8000,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.user }],
      }),
    });

    if (!genRes.ok) {
      const err = await genRes.json().catch(() => ({}));
      return NextResponse.json({ error: `Generation failed: ${err.error?.message || genRes.status}` }, { status: 500 });
    }

    const genData = await genRes.json();
    const genText = genData.content?.[0]?.text || '';
    const genTokens = { input: genData.usage?.input_tokens || 0, output: genData.usage?.output_tokens || 0 };

    // Parse JSON from response
    let article;
    try {
      const jsonMatch = genText.match(/\{[\s\S]*\}/);
      article = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(genText);
    } catch {
      article = { title: topic, html_content: genText, word_count: genText.split(/\s+/).length };
    }
    steps.push({ step: 'generation', status: 'done', duration_ms: Date.now() - genStart });

    // ── Step 3: Image placeholders ──
    const imgStart = Date.now();
    const imageRequests = article.image_requests || [{ type: 'featured', prompt: `Featured image for: ${article.title}`, alt: article.title }];
    steps.push({ step: 'images', status: 'done', duration_ms: Date.now() - imgStart });

    // ── Step 4: Validation with Sonnet ──
    const valStart = Date.now();
    const valModel = settings.model_validation || 'claude-sonnet-4-6';

    // Get banned words for validation
    const { data: bibleGlobal } = await admin.from('bible_configs').select('banned_words').eq('format', 'global').single();
    const { data: bibleFormat } = await admin.from('bible_configs').select('banned_words, cta_positions').eq('format', format).single();
    const bannedWords = [...(bibleGlobal?.banned_words || []), ...(bibleFormat?.banned_words || [])];

    const valRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': settings.anthropic_key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: valModel,
        max_tokens: 2000,
        messages: [{
          role: 'user',
          content: `Valide este artigo. Retorne JSON:
{
  "issues": [{"type": "data|url|banned_word|cta|word_count|tone|structure", "severity": "warning|error", "message": "..."}],
  "banned_words_found": [],
  "cta_count": 0,
  "word_count": 0,
  "tone_match": true,
  "overall": "pass|warning|fail"
}

Palavras proibidas: ${bannedWords.join(', ')}
Posições de CTA esperadas: ${(bibleFormat?.cta_positions || []).join(', ')}

Artigo:
${article.html_content || JSON.stringify(article)}`
        }],
      }),
    });

    let validation = { issues: [], overall: 'pass', word_count: article.word_count || 0 };
    if (valRes.ok) {
      const valData = await valRes.json();
      const valText = valData.content?.[0]?.text || '';
      try {
        const jsonMatch = valText.match(/\{[\s\S]*\}/);
        validation = jsonMatch ? JSON.parse(jsonMatch[0]) : validation;
      } catch { /* keep default */ }
    }
    steps.push({ step: 'validation', status: 'done', duration_ms: Date.now() - valStart });

    // ── Step 5: Self-evaluation with Sonnet ──
    const evalStart = Date.now();
    const { data: evalCriteria } = await admin.from('bible_configs').select('eval_criteria').eq('format', format).single();

    const evalRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': settings.anthropic_key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: valModel,
        max_tokens: 1500,
        messages: [{
          role: 'user',
          content: `Avalie este artigo de 1 a 10 em cada critério. Retorne JSON:
{
  "scores": {"criterion_name": {"score": 8, "comment": "..."}},
  "overall_score": 7.5,
  "summary": "Resumo em 2-3 frases",
  "suggestions": ["sugestão 1", "sugestão 2"]
}

Critérios e pesos: ${JSON.stringify(evalCriteria?.eval_criteria || {})}

Artigo (formato ${format}):
Título: ${article.title}
${article.html_content || JSON.stringify(article.blocks)}`
        }],
      }),
    });

    let selfEval = { scores: {}, overall_score: 0, summary: '', suggestions: [] };
    if (evalRes.ok) {
      const evalData = await evalRes.json();
      const evalText = evalData.content?.[0]?.text || '';
      try {
        const jsonMatch = evalText.match(/\{[\s\S]*\}/);
        selfEval = jsonMatch ? JSON.parse(jsonMatch[0]) : selfEval;
      } catch { /* keep default */ }
    }
    steps.push({ step: 'evaluation', status: 'done', duration_ms: Date.now() - evalStart });

    // ── Save to database ──
    const toneSnapshot = await captureToneSnapshot(format);
    const totalDuration = Date.now() - startTime;

    const { data: savedArticle, error: saveErr } = await admin.from('articles').insert({
      title: article.title || topic,
      subtitle: article.subtitle || null,
      slug: article.slug || null,
      format,
      author_name: article.author_name || 'Equipe Umbler',
      author_role: article.author_role || '',
      html_content: article.html_content || '',
      meta_description: article.meta_description || '',
      tags_seo: article.tags_seo || [],
      schema_markup: article.schema_markup || null,
      blocks: article.blocks || null,
      images: null,
      image_requests: imageRequests,
      internal_links: article.internal_links || null,
      external_links: article.external_links || null,
      primary_keyword: article.primary_keyword || keyword || null,
      secondary_keywords: article.secondary_keywords || [],
      cluster: cluster || null,
      funnel_stage: null,
      source_news: sourceNews || null,
      self_evaluation: selfEval,
      tone_snapshot: toneSnapshot,
      status: getInitialStatus(imageRequests),
      strategy_id: strategyId || null,
      calendar_slot_id: slotId || null,
      created_by: user.id,
      word_count: validation.word_count || article.word_count || 0,
    }).select().single();

    if (saveErr) {
      console.error('[generate] Save error:', saveErr.message);
      return NextResponse.json({ error: saveErr.message }, { status: 500 });
    }

    // Log generation
    await admin.from('generation_logs').insert({
      article_id: savedArticle.id,
      task_type: 'full_generation',
      model_used: genModel,
      prompt_tokens: genTokens.input,
      completion_tokens: genTokens.output,
      total_cost_usd: (genTokens.input * 0.015 + genTokens.output * 0.075) / 1000,
      duration_ms: totalDuration,
    });

    // Update calendar slot if applicable
    if (slotId) {
      await admin.from('calendar_slots').update({ article_id: savedArticle.id, status: 'in_progress' }).eq('id', slotId);
    }

    return NextResponse.json({
      article: savedArticle,
      validation,
      steps,
      duration_ms: totalDuration,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    console.error('[generate] Error:', msg);
    return NextResponse.json({ error: msg, steps }, { status: 500 });
  }
}
