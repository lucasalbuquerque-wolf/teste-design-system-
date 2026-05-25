'use client';

import { useState, useEffect } from 'react';
import { Save, X, Plus } from 'lucide-react';

interface BibleConfig {
  id: string;
  format: string;
  system_prompt: string;
  tone_description: string | null;
  banned_words: string[] | null;
  title_formulas: string[] | null;
  eval_criteria: Record<string, number> | null;
  global_instructions: string | null;
  structure_rules: Record<string, unknown> | null;
  cta_positions: string[] | null;
}

const formatLabels: Record<string, string> = {
  global: 'Global (todas)',
  opinion: 'Opinião / Editorial',
  howto: 'How-To / Tutorial',
  comparison: 'Comparativo / Versus',
  listicle: 'Listicle (Melhores X)',
  glossary: 'Glossário / Conceitual',
  checklist: 'Checklist / Template',
};

export default function TabBible({ role }: { role: string }) {
  const [configs, setConfigs] = useState<BibleConfig[]>([]);
  const [selectedFormat, setSelectedFormat] = useState('global');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newWord, setNewWord] = useState('');

  const isAdmin = role === 'admin';
  const config = configs.find(c => c.format === selectedFormat);

  useEffect(() => {
    fetch('/api/bible').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setConfigs(data);
      setLoading(false);
    });
  }, []);

  function updateConfig(field: string, value: unknown) {
    setConfigs(prev => prev.map(c => c.format === selectedFormat ? { ...c, [field]: value } : c));
  }

  async function saveConfig() {
    if (!config) return;
    setSaving(true);
    await fetch('/api/bible', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(config) });
    setSaving(false);
  }

  function addBannedWord() {
    if (!newWord.trim() || !config) return;
    const words = [...(config.banned_words || []), newWord.trim()];
    updateConfig('banned_words', words);
    setNewWord('');
  }

  function removeBannedWord(word: string) {
    if (!config) return;
    updateConfig('banned_words', (config.banned_words || []).filter(w => w !== word));
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;
  if (!config) return <div className="text-[13px] text-muted-foreground">Nenhuma configuração encontrada. Execute a migration de seed.</div>;

  const evalCriteria = config.eval_criteria || {};
  const evalTotal = Object.values(evalCriteria).reduce((s, v) => s + (v as number), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Bíblia Editorial</h3>
        {isAdmin && (
          <button onClick={saveConfig} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
            <Save size={12} />{saving ? 'Salvando...' : 'Salvar'}
          </button>
        )}
      </div>

      {/* Format selector */}
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(formatLabels).map(([key, label]) => (
          <button key={key} onClick={() => setSelectedFormat(key)}
            className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium transition-colors ${
              selectedFormat === key ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-muted-foreground'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* System Prompt */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">System Prompt</label>
        <textarea value={config.system_prompt} onChange={e => updateConfig('system_prompt', e.target.value)} disabled={!isAdmin} rows={6}
          className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 disabled:opacity-60 resize-y font-mono leading-relaxed" />
      </div>

      {/* Tone */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Tom de Voz</label>
        <textarea value={config.tone_description || ''} onChange={e => updateConfig('tone_description', e.target.value)} disabled={!isAdmin} rows={3}
          className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground disabled:opacity-60 resize-y" />
      </div>

      {/* Banned words */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">
          Palavras Proibidas ({(config.banned_words || []).length})
        </label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {(config.banned_words || []).map(word => (
            <span key={word} className="flex items-center gap-1 px-2 py-1 rounded-full bg-error/10 text-error text-[10px] font-mono">
              {word}
              {isAdmin && <button onClick={() => removeBannedWord(word)}><X size={10} /></button>}
            </span>
          ))}
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <input value={newWord} onChange={e => setNewWord(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addBannedWord())}
              placeholder="Adicionar palavra ou expressão..."
              className="flex-1 px-3 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
            <button onClick={addBannedWord} className="px-2 py-1.5 rounded-[8px] bg-primary/10 text-primary hover:bg-primary/20">
              <Plus size={14} />
            </button>
          </div>
        )}
      </div>

      {/* Title formulas */}
      {config.title_formulas && (
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Fórmulas de Título</label>
          <div className="space-y-1">
            {config.title_formulas.map((formula, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-white/30 w-4">{i + 1}.</span>
                <input value={formula}
                  onChange={e => { const f = [...(config.title_formulas || [])]; f[i] = e.target.value; updateConfig('title_formulas', f); }}
                  disabled={!isAdmin}
                  className="flex-1 px-3 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.06)] text-[11px] text-muted-foreground disabled:opacity-60 font-mono" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Eval criteria sliders */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">
          Pesos Autoavaliação (Total: <span className={evalTotal === 100 ? 'text-success' : 'text-error'}>{evalTotal}%</span>)
        </label>
        <div className="space-y-2">
          {Object.entries(evalCriteria).map(([key, val]) => (
            <div key={key} className="flex items-center gap-3">
              <span className="text-[11px] text-muted-foreground w-36 truncate">{key.replace(/_/g, ' ')}</span>
              <input type="range" min="0" max="50" value={val as number}
                onChange={e => { const c = { ...evalCriteria, [key]: parseInt(e.target.value) }; updateConfig('eval_criteria', c); }}
                disabled={!isAdmin}
                className="flex-1 h-1.5 rounded-full appearance-none accent-accent-primary disabled:opacity-50" />
              <span className="text-[11px] font-mono text-foreground w-8 text-right">{val as number}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Global instructions */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Instruções Globais</label>
        <textarea value={config.global_instructions || ''} onChange={e => updateConfig('global_instructions', e.target.value)} disabled={!isAdmin} rows={4}
          className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground disabled:opacity-60 resize-y" />
      </div>
    </div>
  );
}
