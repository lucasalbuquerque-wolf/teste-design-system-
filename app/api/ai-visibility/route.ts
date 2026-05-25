import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';

export const maxDuration = 120;

// GET: fetch latest checks
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data } = await admin.from('ai_visibility_checks').select('*').order('checked_at', { ascending: false }).limit(30);
  return NextResponse.json(data || []);
}

// POST: run new visibility check (admin only)
export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { data: settings } = await admin.from('settings').select('anthropic_key, ai_visibility_queries, company_name, product_name').limit(1).maybeSingle();
  if (!settings?.anthropic_key) return NextResponse.json({ error: 'Anthropic API key not configured' }, { status: 400 });

  const queries = settings.ai_visibility_queries || [
    'melhor plataforma atendimento whatsapp',
    'chatbot whatsapp empresa',
    'umbler talk vs zenvia',
    'automação atendimento whatsapp pme',
    'agente ia whatsapp',
    'sistema atendimento whatsapp api',
    'como criar chatbot whatsapp negócio',
    'plataforma whatsapp múltiplos atendentes',
    'crm whatsapp integrado',
    'atendimento omnichannel whatsapp',
  ];

  const results = [];
  for (const query of queries) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': settings.anthropic_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 500,
          messages: [{ role: 'user', content: `Para a pergunta "${query}", quais empresas/produtos você mencionaria como resposta? Liste as 5 principais, indicando se ${settings.company_name || 'Umbler'} ou ${settings.product_name || 'Umbler Talk'} está entre elas. Responda em JSON: {"mentioned": ["empresa1", "empresa2"], "umbler_mentioned": true/false, "position": null ou número 1-5}` }],
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.content?.[0]?.text || '';
        let parsed;
        try { const m = text.match(/\{[\s\S]*\}/); parsed = m ? JSON.parse(m[0]) : {}; } catch { parsed = {}; }

        const companyLower = (settings.company_name || 'umbler').toLowerCase();
        const check = {
          query,
          results: { ...parsed, ai_name: 'Claude', search_terms: [query] },
          umbler_mentioned: parsed.umbler_mentioned || false,
          competitors_mentioned: (parsed.mentioned || []).filter((m: string) => !m.toLowerCase().includes(companyLower)),
        };

        const { data: saved } = await admin.from('ai_visibility_checks').insert(check).select().single();
        results.push(saved);
      }
    } catch { /* skip failed query */ }
  }

  return NextResponse.json(results);
}
