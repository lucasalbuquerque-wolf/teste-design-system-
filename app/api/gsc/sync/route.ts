import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { queryGsc } from '@/lib/gsc';

export const maxDuration = 120;

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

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

  // backfill = 180 days (6 months), incremental = 3 days
  const daysBack = mode === 'backfill' ? 180 : 3;
  // 7-day chunks for backfill (small enough to never hit 25k), 30 for incremental
  const chunkDays = mode === 'backfill' ? 7 : 30;

  const now = new Date();
  let totalUpserted = 0;
  const errors: string[] = [];

  // Calculate total chunks for logging
  const totalChunks = Math.ceil(daysBack / chunkDays);
  let chunkNum = 0;

  try {
    for (let offset = daysBack; offset > 0; offset -= chunkDays) {
      chunkNum++;
      const cStart = new Date(now); cStart.setDate(cStart.getDate() - offset);
      const cEnd = new Date(now); cEnd.setDate(cEnd.getDate() - Math.max(0, offset - chunkDays));
      if (cEnd > now) cEnd.setTime(now.getTime());

      const startStr = fmt(cStart);
      const endStr = fmt(cEnd);
      if (startStr >= endStr) continue;

      try {
        // Single request per chunk with 5000 row limit (safe, fast)
        const result = await queryGsc({
          startDate: startStr,
          endDate: endStr,
          dimensions: ['date', 'page', 'query', 'country', 'device'],
          rowLimit: 5000,
          startRow: 0,
        });

        const rows = result.rows || [];

        if (rows.length > 0) {
          // Upsert in batches of 300
          for (let i = 0; i < rows.length; i += 300) {
            const batch = rows.slice(i, i + 300).map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
              date: row.keys[0],
              page: row.keys[1],
              query: row.keys[2] || null,
              country: row.keys[3] || 'BRA',
              device: row.keys[4] || null,
              clicks: row.clicks || 0,
              impressions: row.impressions || 0,
              ctr: Math.round(row.ctr * 10000) / 10000,
              position: Math.round(row.position * 10) / 10,
              synced_at: new Date().toISOString(),
            }));

            const { error } = await admin.from('gsc_data').upsert(batch, {
              onConflict: 'date,page,query,country,device',
            });

            if (error) {
              errors.push(`Lote ${chunkNum} batch ${i}: ${error.message}`);
            } else {
              totalUpserted += batch.length;
            }
          }
        }

        console.log(`[gsc/sync] Lote ${chunkNum} de ${totalChunks}: ${startStr} → ${endStr} = ${rows.length} rows (total: ${totalUpserted})`);

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Lote ${chunkNum} (${startStr}–${endStr}): ${msg}`);
        console.error(`[gsc/sync] Lote ${chunkNum} ERRO: ${msg}`);
        // Continue to next chunk
      }

      // 10 second delay between chunks to avoid rate limiting
      if (mode === 'backfill' && offset > chunkDays) {
        await sleep(10000);
      }
    }

    // ── Update article perf metrics ──
    console.log('[gsc/sync] Atualizando métricas de artigos...');
    const perfStart = new Date(); perfStart.setDate(perfStart.getDate() - 28);
    const { data: articles } = await admin.from('articles')
      .select('id, wp_url')
      .not('wp_url', 'is', null)
      .in('status', ['published', 'sent_to_wp']);

    let articlesUpdated = 0;
    for (const article of articles || []) {
      if (!article.wp_url) continue;
      try {
        const pathname = new URL(article.wp_url).pathname;
        const { data: perfData } = await admin.from('gsc_data')
          .select('clicks, impressions, position')
          .ilike('page', `%${pathname}%`)
          .gte('date', fmt(perfStart));

        if (perfData?.length) {
          const totImp = perfData.reduce((s, r) => s + r.impressions, 0);
          const totClk = perfData.reduce((s, r) => s + r.clicks, 0);
          await admin.from('articles').update({
            perf_impressions: totImp,
            perf_clicks: totClk,
            perf_ctr: totImp > 0 ? Math.round(totClk / totImp * 10000) / 100 : 0,
            perf_position: Math.round(perfData.reduce((s, r) => s + r.position, 0) / perfData.length * 10) / 10,
            perf_updated_at: new Date().toISOString(),
          }).eq('id', article.id);
          articlesUpdated++;
        }
      } catch { /* skip */ }
    }

    // ── Verification ──
    const { count: totalRows } = await admin.from('gsc_data').select('*', { count: 'exact', head: true });
    const { data: firstRow } = await admin.from('gsc_data').select('date').order('date', { ascending: true }).limit(1);
    const { data: lastRow } = await admin.from('gsc_data').select('date').order('date', { ascending: false }).limit(1);

    const threeMonthsAgo = new Date(); threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const { data: sumData } = await admin.from('gsc_data')
      .select('clicks, impressions')
      .gte('date', fmt(threeMonthsAgo));
    const sum3mClicks = (sumData || []).reduce((s, r) => s + r.clicks, 0);
    const sum3mImpressions = (sumData || []).reduce((s, r) => s + r.impressions, 0);

    console.log(`[gsc/sync] COMPLETO: ${totalUpserted} rows, ${articlesUpdated} artigos, ${errors.length} erros`);

    return NextResponse.json({
      status: 'complete',
      mode: mode || 'incremental',
      totalUpserted,
      chunksProcessed: chunkNum,
      articlesUpdated,
      errors: errors.slice(0, 5),
      verification: {
        totalRows,
        firstDate: firstRow?.[0]?.date || null,
        lastDate: lastRow?.[0]?.date || null,
        last3Months: { clicks: sum3mClicks, impressions: sum3mImpressions },
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Sync failed';
    console.error('[gsc/sync] FATAL:', msg);
    // Return partial results even on fatal error
    return NextResponse.json({
      status: 'partial',
      totalUpserted,
      chunksProcessed: chunkNum,
      error: msg,
      errors: errors.slice(0, 5),
    }, { status: 500 });
  }
}
