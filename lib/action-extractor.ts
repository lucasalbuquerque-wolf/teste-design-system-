import { createAdminClient } from './supabase-admin';

interface ActionItem {
  type: string;
  subtype: string;
  title: string;
  description: string;
  rationale: string;
  how_to: string;
  expected_impact: string;
  target_url: string | null;
  target_keyword: string;
  related_keywords: string[];
  gsc_data: Record<string, number> | null;
  impact_score: number;
  effort_score: number;
  source: string;
}

export async function extractActionItems(strategyId: string) {
  const admin = createAdminClient();
  const since90 = new Date(); since90.setDate(since90.getDate() - 90);
  const since90Str = since90.toISOString().slice(0, 10);

  // Fetch strategy — select ALL fields to find where analysis lives
  const { data: strategy } = await admin.from('strategies').select('*').eq('id', strategyId).single();
  if (!strategy) throw new Error('Strategy not found');

  console.log('[action-extractor] strategy fields:', Object.keys(strategy || {}));

  // Build analysis text from all available fields
  const snapshot = (strategy.data_snapshot as Record<string, string>) || {};
  const analysisText = [
    ...Object.values(snapshot),
    strategy.mix_justification || '',
    strategy.competitor_analysis || '',
    strategy.learnings || '',
    strategy.next_recommendations || '',
  ].filter(Boolean).join('\n\n');

  console.log('[action-extractor] analysisText length:', analysisText.length);

  if (analysisText.length < 50) {
    console.log('[action-extractor] Analysis text too short, skipping extraction');
    return { items: [], saved: 0 };
  }

  // Fetch GSC data
  const [pagesRes, queriesRes, articlesRes, bibleRes, settingsRes] = await Promise.all([
    admin.from('gsc_data').select('page, clicks, impressions, position')
      .eq('country', 'breakdown_pages').eq('device', 'breakdown_pages')
      .gte('date', since90Str).gt('clicks', 0).limit(2000),
    admin.from('gsc_data').select('page, clicks, impressions')
      .eq('country', 'breakdown_query').eq('device', 'breakdown_query')
      .like('page', '__query__%').gte('date', since90Str).gt('impressions', 0).limit(2000),
    admin.from('articles').select('id, title, format, wp_url, perf_clicks, primary_keyword'),
    admin.from('bible_configs').select('format, system_prompt').eq('format', 'global').single(),
    admin.from('settings').select('anthropic_key, model_validation, model_generation').limit(1).maybeSingle(),
  ]);

  if (!settingsRes.data?.anthropic_key) throw new Error('Anthropic API key not configured');

  // Aggregate pages
  const pageMap: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
  for (const r of pagesRes.data || []) {
    if (!pageMap[r.page]) pageMap[r.page] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
    pageMap[r.page].clicks += r.clicks; pageMap[r.page].impressions += r.impressions; pageMap[r.page].posSum += r.position; pageMap[r.page].count++;
  }
  const topPages = Object.entries(pageMap).sort((a, b) => b[1].clicks - a[1].clicks).slice(0, 20)
    .map(([p, d]) => ({ page: p.replace(/^https?:\/\/[^/]+/, ''), clicks: d.clicks, impressions: d.impressions, position: Math.round(d.posSum / d.count * 10) / 10, ctr: d.impressions > 0 ? Math.round(d.clicks / d.impressions * 10000) / 100 : 0 }));

  // Aggregate queries
  const queryMap: Record<string, { clicks: number; impressions: number }> = {};
  for (const r of queriesRes.data || []) {
    const q = r.page.replace('__query__:', '');
    if (!queryMap[q]) queryMap[q] = { clicks: 0, impressions: 0 };
    queryMap[q].clicks += r.clicks; queryMap[q].impressions += r.impressions;
  }
  const topQueries = Object.entries(queryMap).sort((a, b) => b[1].clicks - a[1].clicks).slice(0, 20)
    .map(([q, d]) => ({ query: q, clicks: d.clicks, impressions: d.impressions }));

  const articles = (articlesRes.data || []).map(a => ({ title: a.title, format: a.format, url: a.wp_url, clicks: a.perf_clicks, keyword: a.primary_keyword }));

  // Extract company context from bible system_prompt (first 200 chars contain company/product name)
  const bibleContext = bibleRes.data?.system_prompt?.slice(0, 200) || '';

  console.log(`[action-extractor] Data: ${topPages.length} pages, ${topQueries.length} queries, ${articles.length} articles`);

  const prompt = [
    `You are an SEO and editorial content strategy expert.`,
    bibleContext ? `Company context: ${bibleContext}` : '',
    `Analyze the following strategy and extract ALL actionable tasks.`,
    ``,
    `STRATEGY ANALYSIS:`,
    analysisText.slice(0, 3000),
    ``,
    bibleRes.data ? `EDITORIAL BIBLE (summary): ${bibleRes.data.system_prompt?.slice(0, 500) || ''}` : '',
    ``,
    `TOP 20 PAGES:`,
    topPages.map(p => `${p.page} - ${p.clicks} clicks, ${p.impressions} imp, CTR ${p.ctr}%, pos ${p.position}`).join('\n'),
    ``,
    `TOP 20 QUERIES:`,
    topQueries.map(q => `"${q.query}" - ${q.clicks} clicks, ${q.impressions} imp`).join('\n'),
    ``,
    `EXISTING ARTICLES:`,
    articles.map(a => `"${a.title}" (${a.format}) ${a.url || ''} - ${a.clicks || 0} clicks`).join('\n'),
    ``,
    `Generate MAX 15 tasks prioritized by impact. Be concise:`,
    `- description: max 2 short paragraphs`,
    `- how_to: max 5 steps`,
    `- rationale: max 2 sentences`,
    ``,
    `Each task as JSON: { "type": "otimizar_existente|criar_conteudo|correcao_tecnica|posicionamento|monitorar", "subtype": "string", "title": "max 80 chars, Portuguese infinitive verb", "description": "string", "rationale": "string with GSC data", "how_to": "numbered steps", "expected_impact": "string", "target_url": "string|null", "target_keyword": "string", "related_keywords": ["string"], "gsc_data": {"impressions":0,"clicks":0,"ctr":0,"position":0}, "impact_score": 1-10, "effort_score": 1-10, "source": "estrategia" }`,
    ``,
    `Scoring: impact 8-10 = 1000+ imp or CTR fix. 5-7 = 200-999 imp. 1-4 = minor. effort 1-3 = title rewrite. 4-6 = short article. 7-10 = long content.`,
    ``,
    `Return ONLY a valid JSON array. No markdown fences. No text before or after the array.`,
  ].filter(Boolean).join('\n');

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': settingsRes.data.anthropic_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: settingsRes.data.model_validation || 'claude-sonnet-4-6',
      max_tokens: 32000,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    console.error(`[action-extractor] AI error ${res.status}:`, errBody.slice(0, 200));
    throw new Error(`AI error: ${res.status}`);
  }

  const data = await res.json();
  const text = data.content?.[0]?.text || '';

  console.log('[action-extractor] AI response length:', text.length);

  // Parse JSON array — robust: handles ```json, truncated JSON, special chars
  let items: ActionItem[] = [];
  try {
    let cleaned = text.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');

    if (start === -1 || end === -1 || end <= start) {
      console.error('[action-extractor] No valid JSON array bounds found');
      return { items: [], saved: 0 };
    }

    cleaned = cleaned.slice(start, end + 1);

    // Try direct parse first
    try {
      items = JSON.parse(cleaned);
    } catch {
      // If direct parse fails, salvage valid objects individually
      console.warn('[action-extractor] Direct parse failed, attempting salvage...');
      const salvaged: ActionItem[] = [];
      let depth = 0;
      let objStart = -1;

      for (let i = 0; i < cleaned.length; i++) {
        if (cleaned[i] === '{') {
          if (depth === 0) objStart = i;
          depth++;
        } else if (cleaned[i] === '}') {
          depth--;
          if (depth === 0 && objStart !== -1) {
            try {
              const obj = JSON.parse(cleaned.slice(objStart, i + 1));
              if (obj.type && obj.title && obj.description) salvaged.push(obj);
            } catch { /* skip malformed object */ }
            objStart = -1;
          }
        }
      }
      items = salvaged;
      console.log('[action-extractor] Salvaged', items.length, 'items from partial JSON');
    }
  } catch (e) {
    console.error('[action-extractor] Parse completely failed:', e instanceof Error ? e.message : e);
    return { items: [], saved: 0 };
  }

  // Validate and save
  const validTypes = ['criar_conteudo', 'otimizar_existente', 'correcao_tecnica', 'posicionamento', 'monitorar'];
  const validItems = items.filter(i => i.title && i.description && validTypes.includes(i.type));
  console.log('[action-extractor] Parsed items:', items.length, 'valid:', validItems.length);

  let saved = 0;
  for (const item of validItems) {
    const { error } = await admin.from('action_items').insert({
      strategy_id: strategyId,
      type: item.type,
      subtype: item.subtype || null,
      title: item.title.slice(0, 200),
      description: item.description,
      rationale: item.rationale || '',
      how_to: item.how_to || null,
      expected_impact: item.expected_impact || null,
      target_url: item.target_url || null,
      target_keyword: item.target_keyword || '',
      related_keywords: item.related_keywords || [],
      gsc_data: item.gsc_data || null,
      impact_score: Math.min(10, Math.max(1, item.impact_score || 5)),
      effort_score: Math.min(10, Math.max(1, item.effort_score || 5)),
      source: 'estrategia',
    });
    if (error) {
      console.error('[action-extractor] Insert error:', error.message);
    } else {
      saved++;
    }
  }

  console.log(`[action-extractor] ${validItems.length} items parsed, ${saved} saved for strategy ${strategyId}`);
  return { items: validItems, saved };
}
