import { createAdminClient } from './supabase-admin';

export interface StrategyInput {
  cycleType: 'weekly' | 'biweekly' | 'monthly';
  startDate: string;
  endDate: string;
  focusInput: string;
  focusWeight: number;
  restrictions: string;
  teamSize: number;
  productionCapacity: number;
  articleCount?: number;
  considerations?: string;
}

export function getRecommendedCapacity(cycleType: string, teamSize: number): number {
  const weeksMap: Record<string, number> = { weekly: 1, biweekly: 2, monthly: 4 };
  const weeks = weeksMap[cycleType] || 4;
  return Math.max(2, Math.min(teamSize * weeks, 12));
}

export function recommendCycleType(teamSize: number): string {
  if (teamSize <= 1) return 'monthly';
  if (teamSize <= 3) return 'biweekly';
  return 'weekly';
}

const fmtDaysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

export async function buildStrategyPrompt(input: StrategyInput) {
  const admin = createAdminClient();
  const since90 = fmtDaysAgo(90);
  const since180 = fmtDaysAgo(180);

  // ══ 12 SOURCES IN PARALLEL ══
  const [
    settingsRes, articlesAllRes,
    gscTotalsCurrRes, gscTotalsPrevRes,
    gscPagesCurrRes, gscPagesPrevRes,
    gscQueriesCurrRes, gscQueriesPrevRes,
    bibleGlobalRes, feedbackRes, decayRes,
  ] = await Promise.all([
    admin.from('settings').select('company_name, product_name, blog_url').limit(1).maybeSingle(),
    admin.from('articles').select('id, title, format, status, cluster, funnel_stage, perf_clicks, perf_impressions, perf_ctr, perf_position, wp_url, primary_keyword, secondary_keywords'),
    admin.from('gsc_data').select('clicks, impressions, ctr, position')
      .eq('page', '__total__').eq('country', 'all').eq('device', 'all').gte('date', since90),
    admin.from('gsc_data').select('clicks, impressions, ctr, position')
      .eq('page', '__total__').eq('country', 'all').eq('device', 'all').gte('date', since180).lt('date', since90),
    admin.from('gsc_data').select('page, clicks, impressions, position')
      .eq('country', 'breakdown_pages').eq('device', 'breakdown_pages')
      .gte('date', since90).gt('impressions', 0).limit(5000),
    admin.from('gsc_data').select('page, clicks, impressions, position')
      .eq('country', 'breakdown_pages').eq('device', 'breakdown_pages')
      .gte('date', since180).lt('date', since90).gt('impressions', 0).limit(5000),
    admin.from('gsc_data').select('page, clicks, impressions')
      .eq('country', 'breakdown_query').eq('device', 'breakdown_query')
      .like('page', '__query__%').gte('date', since90).gt('impressions', 0).limit(5000),
    admin.from('gsc_data').select('page, clicks, impressions')
      .eq('country', 'breakdown_query').eq('device', 'breakdown_query')
      .like('page', '__query__%').gte('date', since180).lt('date', since90).gt('impressions', 0).limit(5000),
    admin.from('bible_configs').select('format, system_prompt, tone_description').eq('format', 'global').single(),
    admin.from('article_feedback').select('category, tone_drift_type').order('created_at', { ascending: false }).limit(20),
    admin.from('content_decay_alerts').select('description, severity').eq('status', 'new').limit(10),
  ]);

  const companyName = settingsRes.data?.company_name || 'Umbler';
  const productName = settingsRes.data?.product_name || 'Umbler Talk';
  const blogUrl = settingsRes.data?.blog_url || 'https://blog.umbler.com';

  // ── Aggregate helper ──
  function agg(rows: Record<string, unknown>[], keyField: string, prefix?: string) {
    const m: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
    for (const r of rows) {
      let key = String(r[keyField] || '');
      if (prefix) key = key.replace(prefix, '');
      if (!m[key]) m[key] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
      m[key].clicks += Number(r.clicks || 0);
      m[key].impressions += Number(r.impressions || 0);
      m[key].posSum += Number(r.position || 0);
      m[key].count++;
    }
    return m;
  }

  // ══ PROCESS ══
  const curr = gscTotalsCurrRes.data || []; const prev = gscTotalsPrevRes.data || [];
  const cClk = curr.reduce((s, r) => s + r.clicks, 0); const cImp = curr.reduce((s, r) => s + r.impressions, 0);
  const cCtr = cImp > 0 ? cClk / cImp * 100 : 0; const cPos = curr.length > 0 ? curr.reduce((s, r) => s + r.position, 0) / curr.length : 0;
  const pClk = prev.reduce((s, r) => s + r.clicks, 0); const pImp = prev.reduce((s, r) => s + r.impressions, 0);
  const pCtr = pImp > 0 ? pClk / pImp * 100 : 0; const pPos = prev.length > 0 ? prev.reduce((s, r) => s + r.position, 0) / prev.length : 0;
  const pct = (c: number, p: number) => p > 0 ? ((c - p) / p * 100).toFixed(1) : 'N/A';

  const pagesCurr = agg(gscPagesCurrRes.data || [], 'page');
  const queriesCurr = agg(gscQueriesCurrRes.data || [], 'page', '__query__:');
  const queriesPrev = agg(gscQueriesPrevRes.data || [], 'page', '__query__:');
  const topPages = Object.entries(pagesCurr).sort((a, b) => b[1].clicks - a[1].clicks).slice(0, 15);
  const topQueries = Object.entries(queriesCurr).sort((a, b) => b[1].clicks - a[1].clicks).slice(0, 30);

  console.log(`[strategy] Páginas: ${Object.keys(pagesCurr).length} | Queries: ${Object.keys(queriesCurr).length}`);

  // Velocity
  const rising: string[] = []; const falling: string[] = []; const emerging: string[] = [];
  for (const [q, d] of Object.entries(queriesCurr)) {
    const p = queriesPrev[q];
    if (p) {
      const posCurr = d.count > 0 ? d.posSum / d.count : 99;
      const posPrev = p.count > 0 ? p.posSum / p.count : 99;
      const delta = posPrev - posCurr;
      if (delta > 3) rising.push(`"${q}": pos ${posPrev.toFixed(1)} → ${posCurr.toFixed(1)} (↑${delta.toFixed(1)}), ${d.clicks} cliques`);
      if (delta < -3) falling.push(`"${q}": pos ${posPrev.toFixed(1)} → ${posCurr.toFixed(1)} (↓${Math.abs(delta).toFixed(1)}), ${d.clicks} cliques`);
    } else if (d.impressions >= 10) {
      emerging.push(`"${q}": ${d.impressions} imp, pos ${(d.count > 0 ? d.posSum / d.count : 99).toFixed(1)}`);
    }
  }

  // Gaps
  const articles = articlesAllRes.data || [];
  const articleKws = new Set<string>();
  for (const a of articles) {
    if (a.primary_keyword) articleKws.add(a.primary_keyword.toLowerCase());
    if (a.secondary_keywords) for (const kw of a.secondary_keywords) articleKws.add(kw.toLowerCase());
  }
  const gaps: string[] = [];
  for (const [q, d] of Object.entries(queriesCurr)) {
    if (d.impressions >= 200 && (d.count > 0 ? d.posSum / d.count : 99) > 20) {
      const ql = q.toLowerCase();
      if (![...articleKws].some(kw => ql.includes(kw) || kw.includes(ql)))
        gaps.push(`"${q}": ${d.impressions} imp, pos ${(d.posSum / d.count).toFixed(1)}`);
    }
  }

  // Articles distribution
  const statusC: Record<string, number> = {}; const fmtC: Record<string, number> = {}; const funC: Record<string, number> = {}; const cluC: Record<string, number> = {};
  for (const a of articles) { statusC[a.status] = (statusC[a.status] || 0) + 1; fmtC[a.format] = (fmtC[a.format] || 0) + 1; if (a.funnel_stage) funC[a.funnel_stage] = (funC[a.funnel_stage] || 0) + 1; if (a.cluster) cluC[a.cluster] = (cluC[a.cluster] || 0) + 1; }
  const topArt = articles.filter(a => a.perf_clicks > 0).sort((a, b) => b.perf_clicks - a.perf_clicks).slice(0, 5);

  // Sitemap — supports sitemap index (sub-sitemaps)
  let sitemapCount = 0;
  try {
    const rootRes = await fetch(`${blogUrl}/sitemap.xml`, { signal: AbortSignal.timeout(5000) });
    if (rootRes.ok) {
      const rootXml = await rootRes.text();
      // Check if it's a sitemap index (contains <sitemap> tags)
      const subSitemapUrls = [...rootXml.matchAll(/<sitemap>\s*<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
      if (subSitemapUrls.length > 0) {
        // It's a sitemap index — fetch each sub-sitemap
        const fetches = subSitemapUrls.map(async (url) => {
          try {
            const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
            if (r.ok) {
              const xml = await r.text();
              return (xml.match(/<url>\s*<loc>/g) || []).length;
            }
          } catch { /* skip failed sub-sitemap */ }
          return 0;
        });
        const counts = await Promise.all(fetches);
        sitemapCount = counts.reduce((s, c) => s + c, 0);
      } else {
        // It's a regular sitemap — count <url><loc> directly
        sitemapCount = (rootXml.match(/<url>\s*<loc>/g) || []).length;
      }
    }
    console.log(`[strategy] Sitemap: ${sitemapCount} URLs encontradas`);
  } catch {
    console.log('[strategy] Sitemap: não acessível');
  }

  // CTR opportunities
  const ctrOpps = topPages.filter(([, d]) => (d.count > 0 ? d.posSum / d.count : 99) <= 10 && d.impressions > 100 && (d.clicks / d.impressions * 100) < 2)
    .slice(0, 5).map(([p, d]) => `${p.replace(/^https?:\/\/[^/]+/, '')}: pos ${(d.posSum / d.count).toFixed(1)}, CTR ${(d.clicks / d.impressions * 100).toFixed(1)}%, ${d.impressions} imp`);

  const bible = bibleGlobalRes.data;
  const feedback = feedbackRes.data || [];
  const decay = decayRes.data || [];
  const total = input.articleCount || getRecommendedCapacity(input.cycleType, input.teamSize);

  const system = `Estrategista editorial da ${companyName}. Produto: ${productName}. Blog: ${blogUrl}. Público: agências, devs, PMEs. Território: WhatsApp + IA + PMEs.

${bible ? `BÍBLIA: ${bible.system_prompt?.slice(0, 1000) || ''}\nTom: ${bible.tone_description || ''}` : ''}

FRAMEWORK: Maturidade 25% | Funil 25% | Oportunidades 25% | Foco ${input.focusWeight}%: "${input.focusInput || 'Nenhum'}"
${input.restrictions ? `RESTRIÇÕES: ${input.restrictions}` : ''}${input.considerations ? `\nCONSIDERAÇÕES: ${input.considerations}` : ''}

═══ DADOS REAIS ═══

📊 COMPARATIVO 90 DIAS:
Atual: ${cClk.toLocaleString('pt-BR')} cliques, ${cImp.toLocaleString('pt-BR')} imp, ${cCtr.toFixed(2)}% CTR, pos ${cPos.toFixed(1)}
Anterior: ${pClk.toLocaleString('pt-BR')} cliques, ${pImp.toLocaleString('pt-BR')} imp, ${pCtr.toFixed(2)}% CTR, pos ${pPos.toFixed(1)}
Variação: cliques ${pct(cClk, pClk)}%, imp ${pct(cImp, pImp)}%, CTR ${(cCtr - pCtr).toFixed(2)}pp, pos ${(pPos - cPos).toFixed(1)}

📄 TOP 15 PÁGINAS (${Object.keys(pagesCurr).length} total):
${topPages.map(([p, d], i) => `${i + 1}. ${p.replace(/^https?:\/\/[^/]+/, '')} — ${d.clicks} clk, ${d.impressions} imp`).join('\n') || '(sem dados)'}

🔍 TOP 30 QUERIES (${Object.keys(queriesCurr).length} total):
${topQueries.map(([q, d], i) => `${i + 1}. "${q}" — ${d.clicks} clk, ${d.impressions} imp`).join('\n') || '(sem dados)'}

📈 SUBINDO: ${rising.slice(0, 5).join('\n') || '(nenhuma)'}
📉 CAINDO: ${falling.slice(0, 5).join('\n') || '(nenhuma)'}
🆕 EMERGENTES: ${emerging.slice(0, 5).join('\n') || '(nenhuma)'}
🕳️ GAPS (200+ imp, pos >20, sem artigo): ${gaps.slice(0, 10).join('\n') || '(nenhum)'}
⚡ OPORTUNIDADES CTR (pos ≤10, CTR <2%): ${ctrOpps.join('\n') || '(nenhuma)'}

📝 ARTIGOS: Blog real: ${sitemapCount > 0 ? `${sitemapCount} URLs` : 'sitemap N/A'} | Internos: ${articles.length} (${Object.entries(statusC).map(([s, c]) => `${c} ${s}`).join(', ')})
Formatos: ${Object.entries(fmtC).map(([f, c]) => `${f}:${c}`).join(', ') || 'nenhum'} | Funil: ${Object.entries(funC).map(([f, c]) => `${f}:${c}`).join(', ') || '-'} | Clusters: ${Object.entries(cluC).map(([c, n]) => `${c}:${n}`).join(', ') || '-'}
Top performance: ${topArt.map(a => `"${a.title}" ${a.perf_clicks}clk`).join(', ') || '-'}
Feedbacks: ${feedback.map(f => f.category).join(', ') || '-'} | Decay: ${decay.length} alertas
Capacidade: ${total} artigos (${input.cycleType}, equipe ${input.teamSize})`;

  const user = `Estratégia para ${input.startDate} a ${input.endDate}. Use dados reais. JSON:
{"analysis":{"maturity":"...","funnel_gaps":"...","opportunities":"...","focus_alignment":"..."},"suggested_mix":{"opinion":0,"howto":0,"comparison":0,"listicle":0,"glossary":0,"checklist":0},"mix_justification":"...","competitor_analysis":"...","slots":[{"planned_date":"YYYY-MM-DD","format":"howto","suggested_topic":"...","suggested_keyword":"...","justification":"..."}]}
IMPORTANT: The suggested_mix values MUST sum to exactly ${total}. The slots array MUST have exactly ${total} items with dates distributed between ${input.startDate} and ${input.endDate}. Use real GSC queries to suggest topics.`;

  return { system, user };
}

export async function buildReportPrompt(strategyId: string) {
  const admin = createAdminClient();
  const { data: strategy } = await admin.from('strategies').select('*').eq('id', strategyId).single();
  if (!strategy) throw new Error('Strategy not found');
  const { data: settings } = await admin.from('settings').select('company_name').limit(1).maybeSingle();
  const { data: slots } = await admin.from('calendar_slots').select('*, article:articles(title, format, status, perf_ctr, perf_position, perf_impressions, self_evaluation, word_count)').eq('strategy_id', strategyId);
  const planned = slots?.length || 0;
  const executed = slots?.filter(s => s.article && ['published', 'sent_to_wp', 'approved'].includes(s.article?.status)).length || 0;
  const articles = slots?.filter(s => s.article).map(s => s.article) || [];
  return {
    system: `Analista de performance editorial da ${settings?.company_name || 'Umbler'}.`,
    user: `Estratégia: "${strategy.title}" | ${strategy.start_date} a ${strategy.end_date}
Mix: ${JSON.stringify(strategy.suggested_mix)} | Planejado: ${planned}, Executado: ${executed}
Artigos: ${articles.map((a: Record<string, unknown>) => `"${a.title}" (${a.format}) CTR:${a.perf_ctr}% Pos:${a.perf_position}`).join(' | ')}
Retorne JSON: {"summary":"...","planned_vs_executed":{...},"format_performance":[...],"patterns":[...],"learnings":"...","recommendations":[...]}`,
  };
}
