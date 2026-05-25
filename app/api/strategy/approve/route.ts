import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { extractActionItems } from '@/lib/action-extractor';

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { strategyId, slots: frontendSlots } = await request.json();
  if (!strategyId) return NextResponse.json({ error: 'strategyId required' }, { status: 400 });

  console.log('[approve] slots from frontend:', frontendSlots?.length || 0);

  // Deactivate any currently active strategy
  await admin.from('strategies').update({ status: 'completed' }).eq('status', 'active');

  // Activate this strategy
  await admin.from('strategies').update({ status: 'active', updated_at: new Date().toISOString() }).eq('id', strategyId);

  // ── Determine which slots to create (3 sources, in priority order) ──
  let slotsToInsert: { planned_date: string; format: string; suggested_topic?: string; suggested_keyword?: string; justification?: string }[] = [];

  // Source 1: Frontend sent slots (from generate response still in state)
  if (frontendSlots?.length) {
    slotsToInsert = frontendSlots;
    console.log('[approve] Using slots from frontend:', slotsToInsert.length);
  }

  // Source 2: Slots saved in data_snapshot._slots during generation
  if (!slotsToInsert.length) {
    const { data: strategy } = await admin.from('strategies')
      .select('start_date, end_date, cycle_type, suggested_mix, data_snapshot')
      .eq('id', strategyId).single();

    const snapshot = (strategy?.data_snapshot || {}) as Record<string, unknown>;
    const savedSlots = (snapshot._slots || []) as { planned_date: string; format: string; suggested_topic?: string; suggested_keyword?: string; justification?: string }[];

    if (savedSlots.length > 0) {
      slotsToInsert = savedSlots;
      console.log('[approve] Using slots from data_snapshot._slots:', slotsToInsert.length);
    }

    // Source 3: Generate from suggested_mix counts (last resort)
    if (!slotsToInsert.length && strategy?.suggested_mix) {
      console.log('[approve] Generating slots from suggested_mix counts...');
      const mix = strategy.suggested_mix as Record<string, number>;
      const startD = new Date(strategy.start_date);
      const endD = new Date(strategy.end_date);

      console.log('[approve] strategy:', strategy.start_date, '->', strategy.end_date);
      console.log('[approve] suggested_mix raw:', JSON.stringify(mix));

      // Build flat format list from counts
      const formatList: string[] = [];
      for (const [format, count] of Object.entries(mix)) {
        for (let i = 0; i < (count as number); i++) formatList.push(format);
      }

      if (formatList.length > 0) {
        const totalDays = Math.max(1, Math.round((endD.getTime() - startD.getTime()) / 86400000));
        const intervalDays = Math.max(1, Math.floor(totalDays / formatList.length));

        // Start on first weekday
        const firstDate = new Date(startD);
        const dow0 = firstDate.getDay();
        if (dow0 === 0) firstDate.setDate(firstDate.getDate() + 1);
        else if (dow0 === 6) firstDate.setDate(firstDate.getDate() + 2);

        slotsToInsert = formatList.map((format, i) => {
          const d = new Date(firstDate);
          d.setDate(d.getDate() + i * intervalDays);
          // Skip weekends
          const dow = d.getDay();
          if (dow === 0) d.setDate(d.getDate() + 1);
          else if (dow === 6) d.setDate(d.getDate() + 2);
          // Cap at end date
          if (d > endD) d.setTime(endD.getTime());

          return {
            planned_date: d.toISOString().slice(0, 10),
            format,
            suggested_topic: '',
            suggested_keyword: '',
            justification: `Auto from mix: ${format}`,
          };
        });
        console.log('[approve] Generated', slotsToInsert.length, 'slots from mix');
      }
    }
  }

  // ── Insert slots ──
  let slotsCreated = 0;
  if (slotsToInsert.length) {
    const slotRows = slotsToInsert.map(s => ({
      strategy_id: strategyId,
      planned_date: s.planned_date,
      format: s.format,
      suggested_topic: s.suggested_topic || null,
      suggested_keyword: s.suggested_keyword || null,
      justification: s.justification || null,
      status: 'planned' as const,
    }));

    const { error } = await admin.from('calendar_slots').insert(slotRows);
    if (error) {
      console.error('[approve] Slot insert error:', error.message);
      return NextResponse.json({ error: `Failed to create slots: ${error.message}` }, { status: 500 });
    }
    slotsCreated = slotRows.length;
  }

  console.log('[approve] slots created:', slotsCreated);

  // ── Extract action items ──
  let actionsCreated = 0;
  try {
    const result = await extractActionItems(strategyId);
    actionsCreated = result.saved;
  } catch (err) {
    console.error('[approve] Action extraction failed (non-blocking):', err instanceof Error ? err.message : err);
  }

  return NextResponse.json({ ok: true, slotsCreated, actionsCreated });
}
