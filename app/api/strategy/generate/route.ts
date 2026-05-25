import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { buildStrategyPrompt } from '@/lib/strategy-engine';

export const maxDuration = 120;

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { strategyId, considerations, articleCount } = await request.json();
  const { data: strategy } = await admin.from('strategies').select('*').eq('id', strategyId).single();
  if (!strategy) return NextResponse.json({ error: 'Strategy not found' }, { status: 404 });

  const { data: settings } = await admin.from('settings').select('anthropic_key, model_generation, production_capacity, team_size').limit(1).maybeSingle();
  if (!settings?.anthropic_key) return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });

  const prompt = await buildStrategyPrompt({
    cycleType: strategy.cycle_type,
    startDate: strategy.start_date,
    endDate: strategy.end_date,
    focusInput: strategy.focus_input || '',
    focusWeight: strategy.focus_weight || 30,
    restrictions: strategy.restrictions || '',
    teamSize: settings.team_size || 2,
    productionCapacity: settings.production_capacity || 2,
    articleCount: articleCount || undefined,
    considerations: considerations || undefined,
  });

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': settings.anthropic_key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: settings.model_generation || 'claude-opus-4-6',
      max_tokens: 6000,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return NextResponse.json({ error: `Generation failed: ${err.error?.message || res.status}` }, { status: 500 });
  }

  const data = await res.json();
  const text = data.content?.[0]?.text || '';

  let result;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    result = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch {
    return NextResponse.json({ error: 'Failed to parse strategy result' }, { status: 500 });
  }

  if (!result) return NextResponse.json({ error: 'No valid result' }, { status: 500 });

  // Update strategy with results — store slots inside data_snapshot so approve can read them
  const snapshot = { ...(result.analysis || {}), _slots: result.slots || [] };
  await admin.from('strategies').update({
    suggested_mix: result.suggested_mix || null,
    mix_justification: result.mix_justification || null,
    competitor_analysis: result.competitor_analysis || null,
    data_snapshot: snapshot,
    updated_at: new Date().toISOString(),
  }).eq('id', strategyId);

  return NextResponse.json({ ...result, strategyId });
}
