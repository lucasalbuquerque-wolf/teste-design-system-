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
  const daysParam = parseInt(request.nextUrl.searchParams.get('days') || '0');
  const daysBack = daysParam > 0 ? daysParam : 90;
  const chunkDays = 30;
  const now = new Date();
  let totalUpserted = 0;
  const errors: string[] = [];
  const totalChunks = Math.ceil(daysBack / chunkDays);
  let chunkNum = 0;

  try {
    for (let offset = chunkDays; offset <= daysBack; offset += chunkDays) {
      chunkNum++;
      const cEnd = new Date(now); cEnd.setDate(cEnd.getDate() - (offset - chunkDays));
      const cStart = new Date(now); cStart.setDate(cStart.getDate() - offset);
      if (cEnd > now) cEnd.setTime(now.getTime());
      const startStr = fmt(cStart);
      const endStr = fmt(cEnd);
      if (startStr >= endStr) continue;

      try {
        // ── Country breakdown ──
        const countryResult = await queryGsc({
          startDate: startStr, endDate: endStr,
          dimensions: ['date', 'country'],
          rowLimit: 5000, startRow: 0,
        });
        const countryBatch = (countryResult.rows || []).map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
          date: row.keys[0], page: '__total__', query: null,
          country: row.keys[1], device: 'breakdown_country',
          clicks: row.clicks || 0, impressions: row.impressions || 0,
          ctr: Math.round(row.ctr * 10000) / 10000,
          position: Math.round(row.position * 10) / 10,
          synced_at: new Date().toISOString(),
        }));
        for (let i = 0; i < countryBatch.length; i += 500) {
          const { error } = await admin.from('gsc_data').upsert(countryBatch.slice(i, i + 500), { onConflict: 'date,page,country,device' });
          if (error) errors.push(`country ${chunkNum}: ${error.message}`);
          else totalUpserted += Math.min(500, countryBatch.length - i);
        }

        await sleep(2000);

        // ── Device breakdown ──
        const deviceResult = await queryGsc({
          startDate: startStr, endDate: endStr,
          dimensions: ['date', 'device'],
          rowLimit: 5000, startRow: 0,
        });
        const deviceBatch = (deviceResult.rows || []).map((row: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }) => ({
          date: row.keys[0], page: '__total__', query: null,
          country: 'breakdown_device', device: row.keys[1],
          clicks: row.clicks || 0, impressions: row.impressions || 0,
          ctr: Math.round(row.ctr * 10000) / 10000,
          position: Math.round(row.position * 10) / 10,
          synced_at: new Date().toISOString(),
        }));
        for (let i = 0; i < deviceBatch.length; i += 500) {
          const { error } = await admin.from('gsc_data').upsert(deviceBatch.slice(i, i + 500), { onConflict: 'date,page,country,device' });
          if (error) errors.push(`device ${chunkNum}: ${error.message}`);
          else totalUpserted += Math.min(500, deviceBatch.length - i);
        }

        await sleep(2000);

        // ── Query breakdown ──
        // Step 1: Fetch ALL pages of query data for this chunk
        let startRow = 0;
        let queryRows = 0;
        const allQueryRows: { date: string; page: string; query: string | null; country: string; device: string; clicks: number; impressions: number; ctr: number; position: number; synced_at: string }[] = [];

        while (true) {
          const queryResult = await queryGsc({
            startDate: startStr, endDate: endStr,
            dimensions: ['date', 'query'],
            rowLimit: 25000, startRow,
          });
          const rows = queryResult.rows || [];
          if (rows.length === 0) break;

          for (const row of rows) {
            allQueryRows.push({
              date: (row as { keys: string[] }).keys[0],
              page: `__query__:${(row as { keys: string[] }).keys[1] || ''}`,
              query: null,
              country: 'breakdown_query',
              device: 'breakdown_query',
              clicks: (row as { clicks: number }).clicks || 0,
              impressions: (row as { impressions: number }).impressions || 0,
              ctr: Math.round((row as { ctr: number }).ctr * 10000) / 10000,
              position: Math.round((row as { position: number }).position * 10) / 10,
              synced_at: new Date().toISOString(),
            });
          }

          queryRows += rows.length;
          if (rows.length < 25000) break;
          startRow += rows.length;
        }

        // Step 2: Deduplicate all rows by date+query
        const dedupMap: Record<string, typeof allQueryRows[0]> = {};
        for (const row of allQueryRows) {
          const key = `${row.date}||${row.page}`;
          if (!dedupMap[key]) {
            dedupMap[key] = row;
          } else {
            dedupMap[key].clicks += row.clicks;
            dedupMap[key].impressions += row.impressions;
          }
        }
        const queryBatch = Object.values(dedupMap);

        // Step 3: DELETE existing query rows for this date range
        const { error: delErr } = await admin.from('gsc_data')
          .delete()
          .like('page', '__query__%')
          .eq('country', 'breakdown_query')
          .eq('device', 'breakdown_query')
          .gte('date', startStr)
          .lte('date', endStr);
        if (delErr) console.error('[sync-dimensions] query delete error:', delErr.message);

        // Step 4: INSERT fresh
        for (let i = 0; i < queryBatch.length; i += 500) {
          const sub = queryBatch.slice(i, i + 500);
          const { error: insErr } = await admin.from('gsc_data').insert(sub);
          if (insErr) {
            errors.push(`query ${chunkNum} batch ${i}: ${insErr.message}`);
            console.error('[sync-dimensions] query insert error:', insErr.message);
          } else {
            totalUpserted += sub.length;
            console.log('[sync-dimensions] query inserted batch', i, ':', sub.length, 'rows');
          }
        }

        console.log(`[sync-dimensions] Lote ${chunkNum}/${totalChunks}: ${startStr} → ${endStr} | country:${countryBatch.length} device:${deviceBatch.length} query:${queryRows} (total: ${totalUpserted})`);

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Lote ${chunkNum}: ${msg}`);
        console.error(`[sync-dimensions] Lote ${chunkNum} ERRO:`, msg);
      }

      await sleep(2000);
    }

    console.log(`[sync-dimensions] COMPLETO: ${totalUpserted} rows, ${errors.length} erros`);

    return NextResponse.json({
      status: 'complete', totalUpserted, chunksProcessed: chunkNum,
      errors: errors.slice(0, 10),
    });
  } catch (err: unknown) {
    return NextResponse.json({
      status: 'partial', totalUpserted, error: err instanceof Error ? err.message : 'Failed',
      errors: errors.slice(0, 10),
    }, { status: 500 });
  }
}
