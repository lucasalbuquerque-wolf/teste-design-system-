import { createAdminClient } from './supabase-admin';

// ── Drift type → correction instructions (Portuguese) ──
const driftCorrections: Record<string, {
  instruction: string;
  suggestedSlider: string;
  direction: 'decrease' | 'increase';
  delta: number;
}> = {
  too_formal: {
    instruction: 'Reduza a formalidade. Use linguagem mais conversacional e direta. Frases curtas. Sem jargão corporativo. Imagine que está explicando para um amigo empreendedor.',
    suggestedSlider: 'formality',
    direction: 'decrease',
    delta: 15,
  },
  too_generic: {
    instruction: 'Seja mais específico. Use dados internos da Umbler, exemplos reais de clientes, números concretos. Troque "muitas empresas" por "42% das PMEs que usam Umbler Talk". Se não tem o dado exato, sinalize [DADO INTERNO - validar].',
    suggestedSlider: 'data_density',
    direction: 'increase',
    delta: 15,
  },
  weak_thesis: {
    instruction: 'Fortaleça a tese. A opinião precisa ser discordável — alguém razoável deve poder discordar. Evite consensos ("IA é importante"). Defenda uma posição específica com dados que sustentem.',
    suggestedSlider: 'provocation',
    direction: 'increase',
    delta: 15,
  },
  excessive_cta: {
    instruction: 'Reduza a intensidade dos CTAs. Máximo 3 posições (topo suave, meio contextual, fim direto). Remova CTAs que não são a próxima ação lógica do leitor naquele momento. Nenhum CTA genérico ("Saiba mais").',
    suggestedSlider: 'cta_intensity',
    direction: 'decrease',
    delta: 20,
  },
  missing_data: {
    instruction: 'Adicione dados concretos com fonte em cada argumento principal. Priorize: dados internos Umbler > pesquisas externas > observação de mercado. Sempre linkar a fonte. Sem dados sem fonte.',
    suggestedSlider: 'data_density',
    direction: 'increase',
    delta: 15,
  },
  wrong_tone: {
    instruction: 'Revise o tom conforme a Bíblia Editorial do formato. Opinião = CEO conversando com pares. How-To = instrutor paciente. Comparativo = analista honesto. Glossário = professor acessível.',
    suggestedSlider: 'formality',
    direction: 'decrease',
    delta: 10,
  },
};

export interface DriftAnalysis {
  detected: boolean;
  patterns: {
    type: string;
    count: number;
    instruction: string;
    suggestedSlider: string;
    currentValue: number;
    suggestedValue: number;
  }[];
  totalDriftFeedbacks: number;
  format: string;
}

// ── Analyze drift for a format ──
export async function analyzeDrift(format: string): Promise<DriftAnalysis> {
  const admin = createAdminClient();

  // Get last 5 feedbacks with tone_drift_detected for this format
  const { data: feedbacks } = await admin
    .from('article_feedback')
    .select('tone_drift_type, article_id, created_at, articles!inner(format)')
    .eq('tone_drift_detected', true)
    .eq('articles.format', format)
    .order('created_at', { ascending: false })
    .limit(10);

  const driftFeedbacks = (feedbacks || []).filter(f => f.tone_drift_type);

  if (driftFeedbacks.length < 3) {
    return { detected: false, patterns: [], totalDriftFeedbacks: driftFeedbacks.length, format };
  }

  // Count occurrences of each drift type
  const counts: Record<string, number> = {};
  for (const f of driftFeedbacks) {
    const type = f.tone_drift_type as string;
    counts[type] = (counts[type] || 0) + 1;
  }

  // Get current tone settings
  const { data: toneSettings } = await admin
    .from('tone_settings')
    .select('*')
    .eq('format', format)
    .maybeSingle();

  const currentTone = toneSettings || {
    formality: 50, technical_depth: 50, provocation: 50,
    umbler_mentions: 50, data_density: 50, sentence_length: 50, cta_intensity: 50,
  };

  // Build patterns for types with 3+ occurrences
  const patterns = Object.entries(counts)
    .filter(([, count]) => count >= 3)
    .map(([type, count]) => {
      const correction = driftCorrections[type];
      if (!correction) return null;

      const current = (currentTone as Record<string, unknown>)[correction.suggestedSlider] as number || 50;
      const suggested = correction.direction === 'decrease'
        ? Math.max(0, current - correction.delta)
        : Math.min(100, current + correction.delta);

      return {
        type,
        count,
        instruction: correction.instruction,
        suggestedSlider: correction.suggestedSlider,
        currentValue: current,
        suggestedValue: suggested,
      };
    })
    .filter(Boolean) as DriftAnalysis['patterns'];

  return {
    detected: patterns.length > 0,
    patterns,
    totalDriftFeedbacks: driftFeedbacks.length,
    format,
  };
}

// ── Build tone correlation analysis for strategy report ──
export async function analyzeToneCorrelation(strategyId: string): Promise<string> {
  const admin = createAdminClient();

  const { data: articles } = await admin
    .from('articles')
    .select('title, format, tone_snapshot, perf_clicks, perf_ctr, perf_position, perf_impressions')
    .eq('strategy_id', strategyId)
    .not('tone_snapshot', 'is', null)
    .gt('perf_impressions', 0);

  if (!articles?.length || articles.length < 3) return '';

  const insights: string[] = [];

  // Analyze each slider dimension
  const sliders = ['formality', 'technical_depth', 'provocation', 'umbler_mentions', 'data_density', 'sentence_length', 'cta_intensity'];
  const sliderLabels: Record<string, string> = {
    formality: 'formalidade', technical_depth: 'profundidade técnica', provocation: 'provocação',
    umbler_mentions: 'menções Umbler', data_density: 'densidade de dados', sentence_length: 'tamanho de frases', cta_intensity: 'intensidade de CTAs',
  };

  const avgCtr = articles.reduce((s, a) => s + (a.perf_ctr || 0), 0) / articles.length;

  for (const slider of sliders) {
    // Split articles into low (<40) and high (>60) for this slider
    const low = articles.filter(a => {
      const snap = a.tone_snapshot as Record<string, number>;
      return snap && snap[slider] < 40;
    });
    const high = articles.filter(a => {
      const snap = a.tone_snapshot as Record<string, number>;
      return snap && snap[slider] > 60;
    });

    if (low.length >= 2 && high.length >= 2) {
      const lowCtr = low.reduce((s, a) => s + (a.perf_ctr || 0), 0) / low.length;
      const highCtr = high.reduce((s, a) => s + (a.perf_ctr || 0), 0) / high.length;

      if (Math.abs(lowCtr - highCtr) > 0.5) {
        const better = lowCtr > highCtr ? 'baixa' : 'alta';
        const betterCtr = Math.max(lowCtr, highCtr);
        const diff = Math.abs(lowCtr - highCtr);
        insights.push(
          `Artigos com ${sliderLabels[slider]} ${better} (<40 ou >60) tiveram CTR ${diff.toFixed(1)}% ${better === 'baixa' ? 'maior' : 'maior'} que a média (${betterCtr.toFixed(1)}% vs ${avgCtr.toFixed(1)}%).`
        );
      }
    }
  }

  // Format × performance
  const formatPerf: Record<string, { count: number; ctr: number; clicks: number }> = {};
  for (const a of articles) {
    if (!formatPerf[a.format]) formatPerf[a.format] = { count: 0, ctr: 0, clicks: 0 };
    formatPerf[a.format].count++;
    formatPerf[a.format].ctr += a.perf_ctr || 0;
    formatPerf[a.format].clicks += a.perf_clicks || 0;
  }

  const topFormat = Object.entries(formatPerf).sort((a, b) => (b[1].ctr / b[1].count) - (a[1].ctr / a[1].count))[0];
  if (topFormat) {
    insights.push(`Formato com melhor CTR: ${topFormat[0]} (${(topFormat[1].ctr / topFormat[1].count).toFixed(1)}% médio, ${topFormat[1].clicks} cliques total).`);
  }

  return insights.length
    ? 'CORRELAÇÃO TOM × PERFORMANCE:\n' + insights.join('\n')
    : '';
}

// ── Apply suggested adjustment ──
export async function applySuggestion(
  format: string,
  slider: string,
  fromValue: number,
  toValue: number,
  driftType: string
): Promise<boolean> {
  const admin = createAdminClient();

  const { data: current } = await admin
    .from('tone_settings')
    .select('id, adjustment_history')
    .eq('format', format)
    .maybeSingle();

  if (!current) {
    // Create tone_settings row if doesn't exist
    const newRow: Record<string, unknown> = {
      format,
      [slider]: toValue,
      adjustment_history: [{
        date: new Date().toISOString(),
        slider,
        from: fromValue,
        to: toValue,
        reason: `Auto-sugestão: drift ${driftType} detectado 3+ vezes`,
        auto_suggested: true,
      }],
    };
    const { error } = await admin.from('tone_settings').insert(newRow);
    return !error;
  }

  const history = (current.adjustment_history as Record<string, unknown>[]) || [];
  history.push({
    date: new Date().toISOString(),
    slider,
    from: fromValue,
    to: toValue,
    reason: `Auto-sugestão: drift ${driftType} detectado 3+ vezes`,
    auto_suggested: true,
  });

  const { error } = await admin
    .from('tone_settings')
    .update({ [slider]: toValue, adjustment_history: history, updated_at: new Date().toISOString() })
    .eq('id', current.id);

  return !error;
}

// ── Record manual tone adjustment ──
export async function recordToneAdjustment(
  format: string,
  slider: string,
  fromValue: number,
  toValue: number,
  reason?: string
): Promise<boolean> {
  const admin = createAdminClient();

  const { data: current } = await admin
    .from('tone_settings')
    .select('id, adjustment_history')
    .eq('format', format)
    .maybeSingle();

  if (!current) return false;

  const history = (current.adjustment_history as Record<string, unknown>[]) || [];
  history.push({
    date: new Date().toISOString(),
    slider,
    from: fromValue,
    to: toValue,
    reason: reason || 'Ajuste manual',
    auto_suggested: false,
  });

  const { error } = await admin
    .from('tone_settings')
    .update({ [slider]: toValue, adjustment_history: history, updated_at: new Date().toISOString() })
    .eq('id', current.id);

  return !error;
}
