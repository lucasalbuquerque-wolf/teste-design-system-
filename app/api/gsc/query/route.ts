import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const p = request.nextUrl.searchParams;

  const endDefault = new Date(); const startDefault = new Date(); startDefault.setDate(startDefault.getDate() - 28);
  const startDate = p.get('startDate') || p.get('start') || startDefault.toISOString().slice(0, 10);
  const endDate = p.get('endDate') || p.get('end') || endDefault.toISOString().slice(0, 10);
  const dimension = p.get('dimension') || 'query'; // query|page|country|device|date
  const sort = p.get('sort') || 'clicks';
  const order = p.get('order') || 'desc';
  const limit = Math.min(parseInt(p.get('limit') || '100'), 1000);
  const offset = parseInt(p.get('offset') || '0');
  const filterCountry = p.get('filterCountry') || '';
  const filterDevice = p.get('filterDevice') || '';
  const filterPage = p.get('filterPage') || '';
  const filterQuery = p.get('filterQuery') || '';

  // Build query
  let query = admin.from('gsc_data')
    .select('date, page, query, country, device, clicks, impressions, ctr, position')
    .gte('date', startDate)
    .lte('date', endDate);

  if (filterCountry) query = query.eq('country', filterCountry);
  if (filterDevice) query = query.eq('device', filterDevice);
  if (filterPage) query = query.ilike('page', `%${filterPage}%`);
  if (filterQuery) query = query.ilike('query', `%${filterQuery}%`);

  const { data: rawData, error } = await query.limit(25000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = rawData || [];

  // Compute totals
  let totClicks = 0, totImpressions = 0, posSum = 0, posCount = 0;
  for (const r of rows) {
    totClicks += r.clicks; totImpressions += r.impressions; posSum += r.position; posCount++;
  }

  // Aggregate by dimension
  const grouped: Record<string, { key: string; clicks: number; impressions: number; posSum: number; count: number }> = {};

  for (const r of rows) {
    let key: string;
    switch (dimension) {
      case 'page': key = r.page; break;
      case 'country': key = r.country || 'unknown'; break;
      case 'device': key = r.device || 'unknown'; break;
      case 'date': key = r.date; break;
      default: key = r.query || '(not set)'; break;
    }
    if (!grouped[key]) grouped[key] = { key, clicks: 0, impressions: 0, posSum: 0, count: 0 };
    const g = grouped[key];
    g.clicks += r.clicks; g.impressions += r.impressions; g.posSum += r.position; g.count++;
  }

  let result = Object.values(grouped).map(g => ({
    [dimension]: g.key,
    clicks: g.clicks,
    impressions: g.impressions,
    ctr: g.impressions > 0 ? Math.round(g.clicks / g.impressions * 10000) / 100 : 0,
    position: g.count > 0 ? Math.round(g.posSum / g.count * 10) / 10 : 0,
  }));

  // Sort
  const sortField = sort as keyof (typeof result)[0];
  result.sort((a, b) => {
    const av = a[sortField] ?? 0; const bv = b[sortField] ?? 0;
    if (typeof av === 'string') return order === 'asc' ? av.localeCompare(bv as string) : (bv as string).localeCompare(av);
    return order === 'asc' ? (av as number) - (bv as number) : (bv as number) - (av as number);
  });

  const rowCount = result.length;
  result = result.slice(offset, offset + limit);

  return NextResponse.json({
    rows: result,
    totals: {
      clicks: totClicks,
      impressions: totImpressions,
      ctr: totImpressions > 0 ? Math.round(totClicks / totImpressions * 10000) / 100 : 0,
      position: posCount > 0 ? Math.round(posSum / posCount * 10) / 10 : 0,
    },
    rowCount,
    period: { start: startDate, end: endDate },
  });
}
