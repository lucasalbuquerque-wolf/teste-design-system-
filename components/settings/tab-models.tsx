'use client';

import { useState, useEffect } from 'react';
import { Save, Cpu } from 'lucide-react';

const models = [
  { value: 'claude-opus-4-6', label: 'Claude Opus 4.6', desc: 'Mais capaz, ~$15/1M input' },
  { value: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6', desc: 'Equilibrado, ~$3/1M input' },
  { value: 'claude-haiku-4-5-20251001', label: 'Claude Haiku 4.5', desc: 'Rápido e barato, ~$0.80/1M input' },
];

const tasks = [
  { key: 'model_generation', label: 'Geração de Artigos', desc: 'Texto completo, análise estratégica, autoavaliação', recommended: 'claude-opus-4-6' },
  { key: 'model_validation', label: 'Validação & Verificação', desc: 'Fact-check, SEO review, tone check', recommended: 'claude-sonnet-4-6' },
  { key: 'model_parsing', label: 'Parsing & Classificação', desc: 'Extração de dados, categorização, crawling', recommended: 'claude-haiku-4-5-20251001' },
];

export default function TabModels({ role }: { role: string }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isAdmin = role === 'admin';

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(data => {
      if (data) setSettings(data);
      setLoading(false);
    });
  }, []);

  async function save() {
    setSaving(true);
    const updates = Object.fromEntries(tasks.map(t => [t.key, settings[t.key]]));
    await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
    setSaving(false);
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Modelos de IA por Tarefa</h3>
        {isAdmin && (
          <button onClick={save} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
            <Save size={12} />{saving ? 'Salvando...' : 'Salvar'}
          </button>
        )}
      </div>

      <div className="space-y-3">
        {tasks.map(task => (
          <div key={task.key} className="p-4 rounded-[12px] border border-[rgba(59, 130, 246,0.06)] space-y-3">
            <div className="flex items-start gap-3">
              <Cpu size={16} className="text-primary-mid mt-0.5" />
              <div>
                <p className="text-[13px] font-medium text-foreground">{task.label}</p>
                <p className="text-[11px] text-muted-foreground">{task.desc}</p>
              </div>
            </div>
            <select value={settings[task.key] || task.recommended} onChange={e => setSettings(prev => ({ ...prev, [task.key]: e.target.value }))} disabled={!isAdmin}
              className="w-full px-3 py-2.5 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground disabled:opacity-60">
              {models.map(m => (
                <option key={m.value} value={m.value}>
                  {m.label} — {m.desc} {m.value === task.recommended ? '(recomendado)' : ''}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-[10px] border border-[rgba(59, 130, 246,0.04)]">
        <p className="text-[11px] text-muted-foreground leading-relaxed">
          <strong className="text-muted-foreground">Dica:</strong> Use Opus para geração (qualidade máxima),
          Sonnet para validação (bom equilíbrio), e Haiku para tarefas simples de parsing (mais barato).
          Custo estimado: ~$60-90/mês para 10 artigos com esta configuração.
        </p>
      </div>
    </div>
  );
}
