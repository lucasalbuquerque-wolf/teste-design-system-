import { createAdminClient } from './supabase-admin';

interface Pauta {
  topic: string;
  format: string;
  keyword?: string;
  cluster?: string;
  sourceNews?: string;
  strategyId?: string;
  slotId?: string;
}

interface ToneRow {
  formality: number;
  technical_depth: number;
  provocation: number;
  umbler_mentions: number;
  data_density: number;
  sentence_length: number;
  cta_intensity: number;
  custom_instructions: string | null;
}

// ── Camada 1: Fixa (Bíblia global + formato) ──
async function getLayer1(format: string) {
  const admin = createAdminClient();
  const [globalRes, formatRes] = await Promise.all([
    admin.from('bible_configs').select('*').eq('format', 'global').single(),
    admin.from('bible_configs').select('*').eq('format', format).single(),
  ]);
  const global = globalRes.data;
  const fmt = formatRes.data;
  if (!global || !fmt) return '';

  const parts = [
    global.system_prompt,
    `\n--- FORMATO: ${format.toUpperCase()} ---`,
    fmt.system_prompt,
    fmt.tone_description ? `TOM: ${fmt.tone_description}` : '',
    fmt.global_instructions || '',
    global.banned_words?.length ? `PALAVRAS PROIBIDAS (global): ${global.banned_words.join(', ')}` : '',
    fmt.banned_words?.length ? `PALAVRAS PROIBIDAS (${format}): ${fmt.banned_words.join(', ')}` : '',
    fmt.structure_rules ? `REGRAS DE ESTRUTURA: ${JSON.stringify(fmt.structure_rules)}` : '',
    fmt.eval_criteria ? `CRITÉRIOS DE AUTOAVALIAÇÃO (use para guiar a qualidade): ${JSON.stringify(fmt.eval_criteria)}` : '',
    fmt.cta_positions?.length ? `POSIÇÕES DE CTA: ${fmt.cta_positions.join(', ')}` : '',
    fmt.title_formulas?.length ? `FÓRMULAS DE TÍTULO: ${fmt.title_formulas.join(' | ')}` : '',
  ];
  return parts.filter(Boolean).join('\n\n');
}

// ── Camada 2: Dinâmica (tom, feedback, performers, drift) ──
async function getLayer2(format: string) {
  const admin = createAdminClient();

  const [toneRes, feedbackRes, performersRes] = await Promise.all([
    admin.from('tone_settings').select('*').eq('format', format).maybeSingle(),
    admin.from('article_feedback').select('changes_made, reason, category, tone_drift_type')
      .order('created_at', { ascending: false }).limit(5),
    admin.from('articles').select('title, primary_keyword, perf_ctr, perf_position, self_evaluation')
      .eq('format', format).eq('status', 'published')
      .order('perf_ctr', { ascending: false }).limit(3),
  ]);

  const parts: string[] = [];

  // Tone modifiers from sliders
  if (toneRes.data) {
    parts.push(buildToneModifiers(toneRes.data));
  }

  // Recent feedback
  if (feedbackRes.data?.length) {
    const summary = feedbackRes.data.map(f =>
      `- [${f.category}] ${f.changes_made || f.reason || ''}${f.tone_drift_type ? ` (drift: ${f.tone_drift_type})` : ''}`
    ).join('\n');
    parts.push(`FEEDBACKS RECENTES DE REVISÃO:\n${summary}`);
  }

  // Drift patterns
  if (feedbackRes.data?.length) {
    const drift = detectToneDriftPatterns(feedbackRes.data);
    if (drift) parts.push(drift);
  }

  // Top performers
  if (performersRes.data?.length) {
    const perf = performersRes.data.map(p =>
      `- "${p.title}" (CTR: ${p.perf_ctr}%, pos: ${p.perf_position})`
    ).join('\n');
    parts.push(`TOP PERFORMERS DO FORMATO:\n${perf}`);
  }

  return parts.filter(Boolean).join('\n\n');
}

// ── Camada 3: Contextual (estratégia, pauta, fontes, links) ──
async function getLayer3(pauta: Pauta) {
  const admin = createAdminClient();

  const tasks = [
    admin.from('knowledge_sources').select('url, label, crawled_content')
      .eq('is_active', true).limit(10),
    admin.from('link_library').select('url, title, cluster, frequency')
      .eq('is_active', true).in('frequency', ['high', 'medium']).limit(20),
    admin.from('articles').select('title').limit(50),
    admin.from('brand_kit').select('*').limit(1).maybeSingle(),
    pauta.strategyId
      ? admin.from('strategies').select('focus_input, focus_weight, restrictions').eq('id', pauta.strategyId).single()
      : Promise.resolve({ data: null }),
    admin.from('settings').select('company_name, product_name, blog_url').limit(1).maybeSingle(),
  ] as const;

  const [sourcesRes, linksRes, titlesRes, brandRes, stratRes, settingsRes] = await Promise.all(tasks);

  const companyName = (settingsRes as { data: { company_name?: string } | null }).data?.company_name || 'Umbler';
  const productName = (settingsRes as { data: { product_name?: string } | null }).data?.product_name || 'Umbler Talk';
  const blogUrl = (settingsRes as { data: { blog_url?: string } | null }).data?.blog_url || 'https://blog.umbler.com';

  const parts: string[] = [];

  parts.push(`EMPRESA: ${companyName}. PRODUTO PRINCIPAL: ${productName}. BLOG: ${blogUrl}.`);

  if (stratRes.data) {
    const s = stratRes.data;
    parts.push(`FOCO ESTRATÉGICO: ${s.focus_input} (peso ${s.focus_weight}%)${s.restrictions ? `\nRestrições: ${s.restrictions}` : ''}`);
  }

  parts.push(`PAUTA: ${pauta.topic}\nFormato: ${pauta.format}${pauta.keyword ? `\nKeyword: ${pauta.keyword}` : ''}${pauta.sourceNews ? `\nFonte/Notícia: ${pauta.sourceNews}` : ''}`);

  // GSC related queries for semantic context
  if (pauta.keyword) {
    const { data: relatedQueries } = await admin.from('gsc_data')
      .select('page, clicks, impressions')
      .eq('country', 'breakdown_query').eq('device', 'breakdown_query')
      .like('page', `%${pauta.keyword.split(' ')[0]}%`)
      .order('clicks', { ascending: false }).limit(10);
    if (relatedQueries?.length) {
      const qs = relatedQueries.map(r => `- "${r.page.replace('__query__:', '')}" (${r.clicks} cliques)`).join('\n');
      parts.push(`QUERIES RELACIONADAS NO GSC (use para enriquecer o conteúdo):\n${qs}`);
    }
  }

  // Published articles in same cluster (avoid cannibalization)
  if (pauta.cluster) {
    const { data: clusterArticles } = await admin.from('articles')
      .select('title, wp_url').eq('cluster', pauta.cluster).eq('status', 'published').limit(10);
    if (clusterArticles?.length) {
      const ca = clusterArticles.map(a => `- "${a.title}"${a.wp_url ? ` (${a.wp_url})` : ''}`).join('\n');
      parts.push(`ARTIGOS JÁ PUBLICADOS NESTE CLUSTER (diferencie-se deles):\n${ca}`);
    }
  }

  if (sourcesRes.data?.length) {
    const srcs = sourcesRes.data.map(s => `- ${s.label || s.url}${s.crawled_content ? `: ${s.crawled_content.slice(0, 200)}...` : ''}`).join('\n');
    parts.push(`FONTES DA BASE DE CONHECIMENTO:\n${srcs}`);
  }

  if (linksRes.data?.length) {
    const relevant = pauta.cluster
      ? linksRes.data.filter(l => l.cluster === pauta.cluster || l.frequency === 'high')
      : linksRes.data.filter(l => l.frequency === 'high');
    if (relevant.length) {
      const lnks = relevant.map(l => `- [${l.title}](${l.url}) (${l.frequency})`).join('\n');
      parts.push(`LINKS PARA USAR:\n${lnks}`);
    }
  }

  if (titlesRes.data?.length) {
    parts.push(`TÍTULOS EXISTENTES (evitar duplicação):\n${titlesRes.data.map(t => t.title).join('; ')}`);
  }

  if (brandRes.data) {
    const b = brandRes.data;
    parts.push(`BRAND KIT: Cores primárias: ${b.colors_primary?.join(', ') || 'N/A'}. Ideogram prompt base: ${b.ideogram_base_prompt || 'N/A'}. SVG style: ${b.svg_style_rules || 'N/A'}.`);
  }

  return parts.filter(Boolean).join('\n\n');
}

// ── Tone modifiers ──
export function buildToneModifiers(s: ToneRow): string {
  const m: string[] = [];
  if (s.formality < 40) m.push('Tom descontraído e direto. Frases curtas. Sem jargão corporativo.');
  if (s.formality > 60) m.push('Tom institucional e sóbrio. Evite coloquialismos.');
  if (s.technical_depth < 40) m.push('Linguagem simples, acessível a leigos. Exemplos do dia a dia.');
  if (s.technical_depth > 60) m.push('Profundidade técnica. Termos especializados com explicações breves.');
  if (s.provocation > 60) m.push('Seja provocativo. Teses ousadas. Perguntas retóricas fortes.');
  if (s.provocation < 40) m.push('Tom moderado. Evite polêmicas desnecessárias.');
  if (s.data_density > 60) m.push('Mais dados: estatísticas e fontes em cada seção.');
  if (s.data_density < 40) m.push('Narrativo: histórias e exemplos em vez de dados brutos.');
  if (s.umbler_mentions < 40) m.push('Reduza menções ao Umbler Talk. Artigo útil independente do produto.');
  if (s.umbler_mentions > 60) m.push('Mencione Umbler Talk naturalmente em cada seção principal.');
  if (s.sentence_length < 40) m.push('Frases bem curtas (máx 15 palavras). Parágrafos de 2-3 frases.');
  if (s.sentence_length > 60) m.push('Frases mais elaboradas permitidas. Parágrafos desenvolvidos.');
  if (s.cta_intensity < 40) m.push('CTAs sutis e contextuais. Sem urgência artificial.');
  if (s.cta_intensity > 60) m.push('CTAs diretos e urgentes. Botões claros. Senso de oportunidade.');
  if (s.custom_instructions) m.push(s.custom_instructions);
  return m.length ? 'AJUSTES DE TOM:\n' + m.join('\n') : '';
}

// ── Drift detection ──
export function detectToneDriftPatterns(feedback: { tone_drift_type?: string | null }[]): string {
  const drifts = feedback.filter(f => f.tone_drift_type).map(f => f.tone_drift_type!);
  if (!drifts.length) return '';

  const counts: Record<string, number> = {};
  for (const d of drifts) counts[d] = (counts[d] || 0) + 1;

  const patterns = Object.entries(counts)
    .filter(([, c]) => c >= 3) // Threshold: 3+ occurrences to trigger
    .map(([type, count]) => {
      const fixes: Record<string, string> = {
        too_formal: 'Reduza a formalidade. Use linguagem mais conversacional e direta. Frases curtas. Sem jargão corporativo.',
        too_generic: 'Seja mais específico. Use dados internos da Umbler, exemplos reais de clientes, números concretos. Troque "muitas empresas" por dados verificáveis.',
        weak_thesis: 'Fortaleça a tese. A opinião precisa ser discordável. Evite consensos. Defenda uma posição específica com dados.',
        excessive_cta: 'Reduza CTAs. Máximo 3 posições (topo suave, meio contextual, fim direto). Sem CTAs genéricos.',
        missing_data: 'Adicione dados concretos com fonte em cada argumento. Priorize dados internos Umbler. Sem dados sem fonte.',
        wrong_tone: 'Revise o tom conforme a Bíblia Editorial do formato. Opinião=CEO, How-To=instrutor, Comparativo=analista, Glossário=professor.',
      };
      return `⚠ DRIFT DETECTADO (${count}x): ${type} → ${fixes[type] || 'Ajustar conforme feedback.'}`;
    });

  return patterns.length ? 'PADRÕES DE DRIFT AUTO-DETECTADOS:\n' + patterns.join('\n') : '';
}

// ── Main builder ──
export async function buildPrompt(pauta: Pauta) {
  const [layer1, layer2, layer3] = await Promise.all([
    getLayer1(pauta.format),
    getLayer2(pauta.format),
    getLayer3(pauta),
  ]);

  const system = [layer1, layer2, layer3].filter(Boolean).join('\n\n---\n\n');

  const user = `Gere um artigo completo no formato ${pauta.format} sobre: "${pauta.topic}"${pauta.keyword ? `\nKeyword principal: ${pauta.keyword}` : ''}${pauta.sourceNews ? `\nBaseado na notícia/fonte: ${pauta.sourceNews}` : ''}

Retorne um objeto JSON com esta estrutura:
{
  "title": "Título do artigo (máx 70 chars)",
  "subtitle": "Subtítulo opcional",
  "slug": "url-slug-seo-friendly",
  "meta_description": "Meta description 130-155 chars",
  "tags_seo": ["tag1", "tag2", "tag3"],
  "primary_keyword": "keyword principal",
  "secondary_keywords": ["kw2", "kw3"],
  "html_content": "<article>HTML completo do artigo com headings, parágrafos, listas, CTAs</article>",
  "blocks": [{"type": "heading|paragraph|list|cta|image|faq", "content": "..."}],
  "schema_markup": "JSON-LD schema markup",
  "image_requests": [{"type": "featured|diagram|screenshot", "prompt": "descrição da imagem", "alt": "alt text"}],
  "internal_links": [{"url": "...", "anchor": "...", "context": "..."}],
  "external_links": [{"url": "...", "anchor": "...", "source": "..."}],
  "word_count": 1200,
  "author_name": "...",
  "author_role": "..."
}`;

  return { system, user };
}

// ── Tone snapshot ──
export async function captureToneSnapshot(format: string) {
  const admin = createAdminClient();
  const { data } = await admin.from('tone_settings').select('*').eq('format', format).maybeSingle();
  return data ? {
    formality: data.formality,
    technical_depth: data.technical_depth,
    provocation: data.provocation,
    umbler_mentions: data.umbler_mentions,
    data_density: data.data_density,
    sentence_length: data.sentence_length,
    cta_intensity: data.cta_intensity,
    custom_instructions: data.custom_instructions,
    captured_at: new Date().toISOString(),
  } : null;
}
