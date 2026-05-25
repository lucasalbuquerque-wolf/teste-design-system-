import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const url = request.nextUrl;

  // Format date as YYYY-MM-DD in LOCAL timezone (not UTC)
  const fmtD = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  // Parse dates
  const customStart = url.searchParams.get('start');
  const customEnd = url.searchParams.get('end');
  const days = parseInt(url.searchParams.get('days') || '28');
  const compare = url.searchParams.get('compare') === 'true';
  const format = url.searchParams.get('format') || '';
  const cluster = url.searchParams.get('cluster') || '';
  const funnel = url.searchParams.get('funnel') || '';
  const country = url.searchParams.get('country') || '';
  const device = url.searchParams.get('device') || '';

  // When custom dates are passed as strings (YYYY-MM-DD), use them directly
  // to avoid timezone conversion issues
  let startStr: string;
  let endStr: string;

  if (customStart && customEnd) {
    startStr = customStart;
    endStr = customEnd;
  } else {
    const now = new Date();
    endStr = fmtD(now);
    const s = new Date(now);
    s.setDate(s.getDate() - (days - 1));
    startStr = fmtD(s);
  }

  // For periodDays calculation and prev period, parse back
  const periodDays = Math.round((new Date(endStr).getTime() - new Date(startStr).getTime()) / 86400000);
  const prevEndD = new Date(startStr); prevEndD.setDate(prevEndD.getDate() - 1);
  const prevStartD = new Date(prevEndD); prevStartD.setDate(prevStartD.getDate() - periodDays);
  const prevStartStr = fmtD(prevStartD);
  const prevEndStr = fmtD(prevEndD);

  // ── TIME SERIES from __total__ rows (exact GSC totals per date) ──
  const { data: tsRaw } = await admin.from('gsc_data')
    .select('date, clicks, impressions, ctr, position')
    .eq('page', '__total__')
    .eq('country', 'all')
    .eq('device', 'all')
    .gte('date', startStr)
    .lte('date', endStr)
    .order('date');

  const timeSeries = (tsRaw || []).map(r => ({
    date: r.date,
    clicks: Number(r.clicks),
    impressions: Number(r.impressions),
    ctr: Number(r.ctr),
    position: Number(r.position),
  }));

  const totalClicks = timeSeries.reduce((s, d) => s + d.clicks, 0);
  const totalImpressions = timeSeries.reduce((s, d) => s + d.impressions, 0);
  const avgCtr = totalImpressions > 0 ? Math.round(totalClicks / totalImpressions * 10000) / 100 : 0;
  const avgPosition = timeSeries.length > 0 ? Math.round(timeSeries.reduce((s, d) => s + d.position, 0) / timeSeries.length * 10) / 10 : 0;

  // ── PREVIOUS PERIOD ──
  let prevTimeSeries: typeof timeSeries = [];
  let prevClicks = 0, prevImpressions = 0;
  if (compare) {
    const { data: prevData } = await admin.from('gsc_data')
      .select('date, clicks, impressions, ctr, position')
      .eq('page', '__total__')
      .eq('country', 'all')
      .eq('device', 'all')
      .gte('date', prevStartStr)
      .lte('date', prevEndStr)
      .order('date');
    prevTimeSeries = (prevData || []).map(r => ({
      date: r.date,
      clicks: Number(r.clicks),
      impressions: Number(r.impressions),
      ctr: Number(r.ctr),
      position: Number(r.position),
    }));
    prevClicks = prevTimeSeries.reduce((s, d) => s + d.clicks, 0);
    prevImpressions = prevTimeSeries.reduce((s, d) => s + d.impressions, 0);
  }

  // ── PAGE PERFORMANCE — direct query, aggregate in JS ──
  const { data: pgRaw, error: pgErr } = await admin.from('gsc_data')
    .select('page, clicks, impressions, position')
    .eq('country', 'breakdown_pages').eq('device', 'breakdown_pages')
    .gte('date', startStr).lte('date', endStr)
    .limit(50000);

  console.log('[dashboard] pgRaw count:', (pgRaw || []).length, 'error:', pgErr?.message);

  const byPg: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
  for (const r of pgRaw || []) {
    if (!byPg[r.page]) byPg[r.page] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
    byPg[r.page].clicks += r.clicks; byPg[r.page].impressions += r.impressions;
    byPg[r.page].posSum += r.position; byPg[r.page].count++;
  }
  const pagePerformance = Object.entries(byPg).map(([page, d]) => ({
    page, clicks: d.clicks, impressions: d.impressions,
    ctr: d.impressions > 0 ? Math.round(d.clicks / d.impressions * 10000) / 100 : 0,
    avg_position: d.count > 0 ? Math.round(d.posSum / d.count * 10) / 10 : 0,
  })).sort((a, b) => b.clicks - a.clicks).slice(0, 100);

  console.log('[dashboard] pagePerformance:', pagePerformance.length, 'pages from', (pgRaw || []).length, 'raw rows');

  // ── COUNTRIES BREAKDOWN ──
  const { data: countriesRaw } = await admin.from('gsc_data')
    .select('country, clicks, impressions, ctr, position')
    .eq('device', 'breakdown_country')
    .gte('date', startStr)
    .lte('date', endStr)
    .neq('country', 'breakdown_country');

  const byCountry: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
  for (const r of countriesRaw || []) {
    if (!byCountry[r.country]) byCountry[r.country] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
    byCountry[r.country].clicks += r.clicks;
    byCountry[r.country].impressions += r.impressions;
    byCountry[r.country].posSum += r.position;
    byCountry[r.country].count++;
  }
  const countryPerformance = Object.entries(byCountry).map(([cty, d]) => ({
    country: cty,
    clicks: d.clicks,
    impressions: d.impressions,
    ctr: d.impressions > 0 ? Math.round(d.clicks / d.impressions * 10000) / 100 : 0,
    position: d.count > 0 ? Math.round(d.posSum / d.count * 10) / 10 : 0,
  })).sort((a, b) => b.clicks - a.clicks);

  // ── DEVICES BREAKDOWN ──
  const { data: devicesRaw } = await admin.from('gsc_data')
    .select('device, clicks, impressions, ctr, position')
    .eq('country', 'breakdown_device')
    .gte('date', startStr)
    .lte('date', endStr)
    .neq('device', 'breakdown_device');

  const byDevice: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
  for (const r of devicesRaw || []) {
    if (!byDevice[r.device]) byDevice[r.device] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
    byDevice[r.device].clicks += r.clicks;
    byDevice[r.device].impressions += r.impressions;
    byDevice[r.device].posSum += r.position;
    byDevice[r.device].count++;
  }
  const devicePerformance = Object.entries(byDevice).map(([dev, d]) => ({
    device: dev,
    clicks: d.clicks,
    impressions: d.impressions,
    ctr: d.impressions > 0 ? Math.round(d.clicks / d.impressions * 10000) / 100 : 0,
    position: d.count > 0 ? Math.round(d.posSum / d.count * 10) / 10 : 0,
  })).sort((a, b) => b.clicks - a.clicks);

  // ── QUERIES BREAKDOWN ──
  const { data: queriesRaw, error: qErr } = await admin.from('gsc_data')
    .select('page, clicks, impressions, ctr, position')
    .like('page', '__query__%')
    .eq('country', 'breakdown_query')
    .eq('device', 'breakdown_query')
    .gte('date', startStr)
    .lte('date', endStr)
    .limit(50000);

  if (qErr) console.error('[dashboard] queries error:', qErr.message);

  const byQuery: Record<string, { clicks: number; impressions: number; posSum: number; count: number }> = {};
  for (const r of queriesRaw || []) {
    const query = (r.page as string).replace('__query__:', '');
    if (!byQuery[query]) byQuery[query] = { clicks: 0, impressions: 0, posSum: 0, count: 0 };
    byQuery[query].clicks += Number(r.clicks);
    byQuery[query].impressions += Number(r.impressions);
    byQuery[query].posSum += Number(r.position);
    byQuery[query].count++;
  }
  const queryPerformance = Object.entries(byQuery).map(([query, d]) => ({
    query,
    clicks: d.clicks,
    impressions: d.impressions,
    ctr: d.impressions > 0 ? Math.round(d.clicks / d.impressions * 10000) / 100 : 0,
    position: d.count > 0 ? Math.round(d.posSum / d.count * 10) / 10 : 0,
  })).sort((a, b) => b.clicks - a.clicks).slice(0, 100);

  // ── ARTICLES ──
  let artQ = admin.from('articles').select('id, title, format, status, cluster, funnel_stage, perf_clicks, perf_impressions, perf_ctr, perf_position, self_evaluation, wp_url, updated_at');
  if (format) artQ = artQ.eq('format', format);
  if (cluster) artQ = artQ.eq('cluster', cluster);
  if (funnel) artQ = artQ.eq('funnel_stage', funnel);
  const { data: articles } = await artQ.order('perf_clicks', { ascending: false }).limit(200);

  // ── STRATEGY ──
  const { data: activeStrategy } = await admin.from('strategies').select('id, title, suggested_mix').eq('status', 'active').limit(1).maybeSingle();
  const { data: activeSlots } = activeStrategy
    ? await admin.from('calendar_slots').select('id, status, article_id').eq('strategy_id', activeStrategy.id)
    : { data: [] };

  // ── TOP ARTICLE — from articles table, fallback to top GSC page ──
  const topFromArticles = (articles || []).find(a => a.perf_clicks > 0);
  let topArticle: { title: string; perf_clicks: number } | null = null;
  if (topFromArticles) {
    topArticle = { title: topFromArticles.title, perf_clicks: topFromArticles.perf_clicks };
  } else if (pagePerformance.length > 0) {
    const topPage = pagePerformance[0];
    // Extract readable name from URL
    const pagePath = topPage.page.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '') || topPage.page;
    topArticle = { title: pagePath, perf_clicks: topPage.clicks };
  }
  console.log('[dashboard] topArticle:', topArticle?.title, topArticle?.perf_clicks, '| articles with perf_clicks>0:', (articles || []).filter(a => a.perf_clicks > 0).length, '| pagePerformance count:', pagePerformance.length);

  // ── DECAY ALERTS ──
  const { data: decayAlerts } = await admin.from('content_decay_alerts').select('*').in('status', ['new', 'acknowledged']).order('created_at', { ascending: false }).limit(20);

  // ── FORMAT/CLUSTER AGG ──
  const formatAgg: Record<string, { count: number; clicks: number; impressions: number; ctr: number }> = {};
  const clusterAgg: Record<string, { count: number; clicks: number; impressions: number }> = {};
  for (const a of articles || []) {
    const f = a.format; const c = a.cluster || 'Sem cluster';
    if (!formatAgg[f]) formatAgg[f] = { count: 0, clicks: 0, impressions: 0, ctr: 0 };
    formatAgg[f].count++; formatAgg[f].clicks += a.perf_clicks || 0; formatAgg[f].impressions += a.perf_impressions || 0;
    if (!clusterAgg[c]) clusterAgg[c] = { count: 0, clicks: 0, impressions: 0 };
    clusterAgg[c].count++; clusterAgg[c].clicks += a.perf_clicks || 0; clusterAgg[c].impressions += a.perf_impressions || 0;
  }
  for (const f of Object.values(formatAgg)) f.ctr = f.impressions > 0 ? Math.round(f.clicks / f.impressions * 10000) / 100 : 0;

  // ── COSTS ──
  const { data: genLogs } = await admin.from('generation_logs').select('model_used, total_cost_usd').gte('created_at', startStr);
  const costByModel: Record<string, number> = {};
  let totalCost = 0;
  for (const log of genLogs || []) { const c = log.total_cost_usd || 0; costByModel[log.model_used || 'unknown'] = (costByModel[log.model_used || 'unknown'] || 0) + c; totalCost += c; }

  // ── ALERTS ──
  const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const staleArticles = (articles || []).filter(a => a.status === 'published' && new Date(a.updated_at) < sixMonthsAgo);

  // ── AVAILABLE FILTERS ──
  const allFormats = [...new Set((articles || []).map(a => a.format))];
  const allClusters = [...new Set((articles || []).map(a => a.cluster).filter(Boolean))];

  return NextResponse.json({
    kpis: { totalClicks, totalImpressions, avgCtr, avgPosition, prevClicks, prevImpressions },
    timeSeries,
    prevTimeSeries: compare ? prevTimeSeries : [],
    pagePerformance: pagePerformance || [],
    countryPerformance,
    devicePerformance,
    queryPerformance,
    articles: articles || [],
    topArticle,
    strategy: activeStrategy ? { ...activeStrategy, slotsTotal: activeSlots?.length || 0, slotsDone: activeSlots?.filter(s => s.status === 'done').length || 0 } : null,
    formatAgg, clusterAgg,
    decayAlerts: decayAlerts || [],
    costs: { totalCost, byModel: costByModel, articleCount: (genLogs || []).length },
    alerts: { staleCount: staleArticles.length, decayCount: (decayAlerts || []).filter(d => d.severity === 'high' || d.severity === 'critical').length },
    filters: { formats: allFormats, clusters: allClusters },
    period: { start: startStr, end: endStr, days: periodDays },
  });
}
