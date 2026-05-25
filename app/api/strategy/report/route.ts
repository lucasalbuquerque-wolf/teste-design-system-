import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { buildReportPrompt } from '@/lib/strategy-engine';
import { analyzeToneCorrelation } from '@/lib/learning-engine';

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { strategyId } = await request.json();
  const admin = createAdminClient();
  const { data: settings } = await admin.from('settings').select('anthropic_key, model_validation').limit(1).maybeSingle();
  if (!settings?.anthropic_key) return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });

  // Build report prompt + tone correlation analysis
  const [prompt, toneCorrelation] = await Promise.all([
    buildReportPrompt(strategyId),
    analyzeToneCorrelation(strategyId),
  ]);

  // Inject tone correlation into the prompt
  const enrichedUser = toneCorrelation
    ? `${prompt.user}\n\nANÁLISE DE CORRELAÇÃO TOM × PERFORMANCE:\n${toneCorrelation}\n\nInclua esses insights nas recomendações.`
    : prompt.user;

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': settings.anthropic_key,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: settings.model_validation || 'claude-sonnet-4-6',
      max_tokens: 4000,
      system: prompt.system,
      messages: [{ role: 'user', content: enrichedUser }],
    }),
  });

  if (!res.ok) return NextResponse.json({ error: 'Report generation failed' }, { status: 500 });

  const data = await res.json();
  const text = data.content?.[0]?.text || '';
  let report;
  try {
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    report = jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch {
    report = { summary: text };
  }

  // Add tone correlation to report
  if (report && toneCorrelation) {
    report.tone_correlation = toneCorrelation;
  }

  // Save report and mark completed
  const nextRecs = [
    ...(report?.recommendations || []),
    ...(toneCorrelation ? [`[Auto-aprendizado] ${toneCorrelation}`] : []),
  ];

  await admin.from('strategies').update({
    status: 'completed',
    completion_report: report,
    learnings: report?.learnings || null,
    next_recommendations: nextRecs.join('\n'),
    updated_at: new Date().toISOString(),
  }).eq('id', strategyId);

  return NextResponse.json(report);
}
