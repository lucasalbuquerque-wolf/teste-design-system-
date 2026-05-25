import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { queryGsc } from '@/lib/gsc';

export const maxDuration = 120;

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// This endpoint fetches ONLY date+page dimensions (no query/country/device).
// This gives accurate totals per page per day without hitting the 5k row limit.
// Rows are stored with query=null, country='all', device='all'.

export async function GET(request: NextRequest) {
  // Auth
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    // cron OK
  } else {
    const { createServerSupabaseClient } = await import('@/lib/supabase-server');
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const adminCheck = createAdminClient();
    const { data: profile } = await adminCheck.from('users').select('role').eq('id', user.id).single();
    if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const admin = createAdminClient();
  const mode = request.nextUrl.searchParams.get('mode');
  const daysParam = parseInt(request.nextUrl.searchParams.get('days') || '0');
  const daysBack = daysParam > 0 ? daysParam : (mode === 'backfill' ? 180 : 3);
  const chunkDays = mode === 'backfill' ? 7 : 30;
  const now = new Date();
  let totalUpserted = 0;
  const errors: string[] = [];
  const totalChunks = Math.ceil(daysBack / chunkDays);
  let chunkNum = 0;

  try {
    for (let offset = Math.min(chunkDays, daysBack); offset <= daysBack + chunkDays; offset += chunkDays) {
      chunkNum++;
      const cEnd = new Date(now); cEnd.setDate(cEnd.getDate() - (offset - chunkDays));
      const cStart = new Date(now); cStart.setDate(cStart.getDate() - Math.min(offset, daysBack));
      if (cEnd > now) cEnd.setTime(now.getTime());
      const startStr = fmt(cStart);
      const endStr = fmt(cEnd);
      if (startStr >= endStr) continue;

      try {
        // ── Call 0: date only (true site totals, matches GSC UI exactly) ──
        console.log(`[sync-simple] Lote ${chunkNum}: ${startStr} → ${endStr} (offset=${offset}, cEnd=${cEnd.toISOString()})`);
        const totalResult = await queryGsc({
          startDate: startStr, endDate: endStr,
          dimensions: ['date'],
          rowLimit: 500,
          startRow: 0,
        });
        const totalBatch = (totalResult.rows || []).map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
          date: row.keys[0],
          page: '__total__',
          query: null,
          country: 'all',
          device: 'all',
          clicks: row.clicks || 0,
          impressions: row.impressions || 0,
          ctr: Math.round(row.ctr * 10000) / 10000,
          position: Math.round(row.position * 10) / 10,
          synced_at: new Date().toISOString(),
        }));
        // Delete existing __total__ rows for this date range first
        await admin.from('gsc_data')
          .delete()
          .eq('page', '__total__')
          .eq('country', 'all')
          .eq('device', 'all')
          .gte('date', startStr)
          .lte('date', endStr);

        // Then insert fresh
        const { error: totalErr } = await admin.from('gsc_data').insert(totalBatch);
        if (totalErr) console.error('[sync-simple] __total__ insert error:', totalErr.message);
        else console.log('[sync-simple] __total__ saved:', totalBatch.length, 'rows');

        // ── Call 1: date + page (accurate per-page totals) ──
        let startRow = 0;
        let pageRows = 0;
        while (true) {
          const result = await queryGsc({
            startDate: startStr, endDate: endStr,
            dimensions: ['date', 'page'],
            rowLimit: 25000,
            startRow,
          });
          const rows = result.rows || [];
          if (rows.length === 0) break;

          const batch = rows.map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
            date: row.keys[0],
            page: row.keys[1],
            query: null,
            country: 'breakdown_pages',
            device: 'breakdown_pages',
            clicks: row.clicks || 0,
            impressions: row.impressions || 0,
            ctr: Math.round(row.ctr * 10000) / 10000,
            position: Math.round(row.position * 10) / 10,
            synced_at: new Date().toISOString(),
          }));

          // Upsert in sub-batches of 500
          for (let i = 0; i < batch.length; i += 500) {
            const sub = batch.slice(i, i + 500);
            const { error } = await admin.from('gsc_data').upsert(sub, {
              onConflict: 'date,page,country,device',
            });
            if (error) errors.push(`Lote ${chunkNum} page-batch ${i}: ${error.message}`);
            else totalUpserted += sub.length;
          }

          pageRows += rows.length;
          if (rows.length < 25000) break;
          startRow += rows.length;
        }

        console.log(`[sync-simple] Lote ${chunkNum}/${totalChunks}: ${startStr} → ${endStr} | pages: ${pageRows} rows (total: ${totalUpserted})`);

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Lote ${chunkNum} (${startStr}–${endStr}): ${msg}`);
        console.error(`[sync-simple] Lote ${chunkNum} ERRO:`, msg);
      }

      // 5s delay between chunks
      if (mode === 'backfill' && offset > chunkDays) {
        await sleep(2000);
      }
    }

    // ── Update article perf metrics ──
    console.log('[sync-simple] Atualizando artigos...');
    const perfStart = new Date(); perfStart.setDate(perfStart.getDate() - 28);
    const { data: articles } = await admin.from('articles')
      .select('id, wp_url').not('wp_url', 'is', null).in('status', ['published', 'sent_to_wp']);

    let articlesUpdated = 0;
    for (const article of articles || []) {
      if (!article.wp_url) continue;
      try {
        const pathname = new URL(article.wp_url).pathname;
        const { data: perfData } = await admin.from('gsc_data')
          .select('clicks, impressions, position')
          .ilike('page', `%${pathname}%`)
          .eq('country', 'breakdown_pages').eq('device', 'breakdown_pages')
          .gte('date', fmt(perfStart));
        if (perfData?.length) {
          const totImp = perfData.reduce((s, r) => s + r.impressions, 0);
          const totClk = perfData.reduce((s, r) => s + r.clicks, 0);
          await admin.from('articles').update({
            perf_impressions: totImp, perf_clicks: totClk,
            perf_ctr: totImp > 0 ? Math.round(totClk / totImp * 10000) / 100 : 0,
            perf_position: Math.round(perfData.reduce((s, r) => s + r.position, 0) / perfData.length * 10) / 10,
            perf_updated_at: new Date().toISOString(),
          }).eq('id', article.id);
          articlesUpdated++;
        }
      } catch { /* skip */ }
    }

    // Verification
    const { count: totalRows } = await admin.from('gsc_data').select('*', { count: 'exact', head: true });
    const { data: firstRow } = await admin.from('gsc_data').select('date').order('date', { ascending: true }).limit(1);
    const { data: lastRow } = await admin.from('gsc_data').select('date').order('date', { ascending: false }).limit(1);

    const threeMonthsAgo = new Date(); threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const { data: sumData } = await admin.from('gsc_data')
      .select('clicks, impressions')
      .eq('page', '__total__').eq('country', 'all').eq('device', 'all')
      .gte('date', fmt(threeMonthsAgo));
    const sum3m = { clicks: (sumData || []).reduce((s, r) => s + r.clicks, 0), impressions: (sumData || []).reduce((s, r) => s + r.impressions, 0) };

    console.log(`[sync-simple] COMPLETO: ${totalUpserted} rows, ${articlesUpdated} artigos, ${errors.length} erros`);
    console.log(`[sync-simple] Verificação 3 meses: ${sum3m.clicks} cliques, ${sum3m.impressions} impressões`);

    return NextResponse.json({
      status: 'complete', totalUpserted, chunksProcessed: chunkNum, articlesUpdated,
      errors: errors.slice(0, 5),
      verification: { totalRows, firstDate: firstRow?.[0]?.date, lastDate: lastRow?.[0]?.date, last3Months: sum3m },
    });
  } catch (err: unknown) {
    return NextResponse.json({ status: 'partial', totalUpserted, error: err instanceof Error ? err.message : 'Failed', errors: errors.slice(0, 5) }, { status: 500 });
  }
}
