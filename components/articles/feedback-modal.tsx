'use client';

import { useState } from 'react';
import { X, Loader2 } from 'lucide-react';

interface Props {
  articleId: string;
  onClose: () => void;
  onSaved: () => void;
  canMarkDrift: boolean;
}

const categories = [
  { value: 'tone', label: 'Tom de voz' },
  { value: 'data', label: 'Dados / Fontes' },
  { value: 'cta', label: 'CTAs' },
  { value: 'structure', label: 'Estrutura' },
  { value: 'images', label: 'Imagens' },
  { value: 'seo', label: 'SEO' },
  { value: 'other', label: 'Outro' },
];

const severities = [
  { value: 'minor', label: 'Menor', color: 'text-primary-mid' },
  { value: 'moderate', label: 'Moderado', color: 'text-surface-cream' },
  { value: 'major', label: 'Grave', color: 'text-error' },
];

const driftTypes = [
  { value: 'too_formal', label: 'Muito formal' },
  { value: 'too_generic', label: 'Muito genérico' },
  { value: 'weak_thesis', label: 'Tese fraca' },
  { value: 'excessive_cta', label: 'CTAs excessivos' },
  { value: 'missing_data', label: 'Faltam dados' },
  { value: 'wrong_tone', label: 'Tom errado' },
];

export default function FeedbackModal({ articleId, onClose, onSaved, canMarkDrift }: Props) {
  const [changesMade, setChangesMade] = useState('');
  const [reason, setReason] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('moderate');
  const [driftDetected, setDriftDetected] = useState(false);
  const [driftType, setDriftType] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (!changesMade.trim() && !reason.trim()) {
      setError('Descreva o que foi alterado ou o motivo.');
      return;
    }
    setSaving(true);
    setError('');

    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        article_id: articleId,
        changes_made: changesMade || null,
        reason: reason || null,
        category: category || null,
        severity,
        tone_drift_detected: driftDetected,
        tone_drift_type: driftDetected ? driftType : null,
      }),
    });

    const data = await res.json();
    setSaving(false);
    if (data.error) { setError(data.error); return; }
    onSaved();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-bg-page/80 backdrop-blur-sm" />

      {/* Modal */}
      <div className="relative w-full max-w-lg glass-card-elevated p-6 space-y-4" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="text-[14px] font-semibold text-foreground">Feedback de Revisão</h3>
          <button onClick={onClose} className="p-1 rounded-[6px] text-muted-foreground hover:bg-white/[0.04]"><X size={16} /></button>
        </div>

        {error && <p className="text-[11px] text-error bg-error/5 px-3 py-1.5 rounded-[8px]">{error}</p>}

        {/* What changed */}
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">O que foi alterado?</label>
          <textarea value={changesMade} onChange={e => setChangesMade(e.target.value)} rows={3} placeholder="Descreva as mudanças feitas no artigo..."
            className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 resize-y" />
        </div>

        {/* Why */}
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">Por quê?</label>
          <textarea value={reason} onChange={e => setReason(e.target.value)} rows={2} placeholder="Razão da mudança..."
            className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 resize-y" />
        </div>

        {/* Category + Severity */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">Categoria</label>
            <select value={category} onChange={e => setCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground">
              <option value="">Selecione...</option>
              {categories.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1.5">Severidade</label>
            <div className="flex gap-1">
              {severities.map(s => (
                <button key={s.value} onClick={() => setSeverity(s.value)}
                  className={`flex-1 px-2 py-2 rounded-[8px] text-[11px] font-medium transition-colors ${severity === s.value ? `bg-white/[0.10] ${s.color}` : 'text-muted-foreground hover:bg-white/[0.04]'}`}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tone drift */}
        {canMarkDrift && (
          <div className="p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.06)] space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={driftDetected} onChange={e => setDriftDetected(e.target.checked)}
                className="w-4 h-4 rounded border-primary-mid/30 text-primary focus:ring-accent-primary/20" />
              <span className="text-[11px] font-medium text-muted-foreground">Tone drift detectado</span>
            </label>
            {driftDetected && (
              <select value={driftType} onChange={e => setDriftType(e.target.value)}
                className="w-full px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground">
                <option value="">Tipo de drift...</option>
                {driftTypes.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </select>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-2">
          <button onClick={onClose} className="px-4 py-2 rounded-[8px] text-[11px] text-muted-foreground hover:bg-white/[0.04]">Cancelar</button>
          <button onClick={submit} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
            {saving ? <Loader2 size={12} className="animate-spin" /> : null}
            {saving ? 'Salvando...' : 'Enviar Feedback'}
          </button>
        </div>
      </div>
    </div>
  );
}
