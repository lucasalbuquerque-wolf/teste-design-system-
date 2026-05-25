'use client';

import { useState, useEffect } from 'react';
import { AlertTriangle, Sliders, X, ExternalLink, Check, Loader2 } from 'lucide-react';

interface DriftPattern {
  type: string;
  count: number;
  instruction: string;
  suggestedSlider: string;
  currentValue: number;
  suggestedValue: number;
}

interface DriftAnalysis {
  detected: boolean;
  patterns: DriftPattern[];
  totalDriftFeedbacks: number;
  format: string;
}

const sliderLabels: Record<string, string> = {
  formality: 'Formalidade', technical_depth: 'Profundidade Técnica', provocation: 'Provocação',
  umbler_mentions: 'Menções Umbler', data_density: 'Densidade de Dados', sentence_length: 'Tamanho de Frases', cta_intensity: 'Intensidade de CTAs',
};

const driftTypeLabels: Record<string, string> = {
  too_formal: 'formalidade excessiva', too_generic: 'conteúdo genérico', weak_thesis: 'tese fraca',
  excessive_cta: 'CTAs excessivos', missing_data: 'falta de dados', wrong_tone: 'tom incorreto',
};

export default function DriftBanner({ format }: { format: string }) {
  const [analysis, setAnalysis] = useState<DriftAnalysis | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch(`/api/tone/suggest?format=${format}`)
      .then(r => r.json())
      .then(d => { if (d.detected) setAnalysis(d); });
  }, [format]);

  if (!analysis?.detected || dismissed) return null;

  async function apply(pattern: DriftPattern) {
    setApplying(pattern.type);
    await fetch('/api/tone/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        format: analysis!.format,
        slider: pattern.suggestedSlider,
        fromValue: pattern.currentValue,
        toValue: pattern.suggestedValue,
        driftType: pattern.type,
      }),
    });
    setApplying(null);
    setApplied(prev => new Set([...prev, pattern.type]));
  }

  return (
    <div className="rounded-[12px] bg-surface-cream/[0.04] border border-surface-cream/20 p-4 space-y-3">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle size={14} className="text-surface-cream shrink-0" />
          <span className="text-[12px] font-semibold text-surface-cream">Drift de Tom Detectado</span>
        </div>
        <button onClick={() => setDismissed(true)} className="p-0.5 rounded text-muted-foreground hover:text-muted-foreground">
          <X size={14} />
        </button>
      </div>

      {analysis.patterns.map(pattern => (
        <div key={pattern.type} className="p-3 rounded-[8px] border border-[rgba(59, 130, 246,0.06)] space-y-2">
          <p className="text-[11px] text-muted-foreground">
            Últimos <span className="text-surface-cream font-bold">{pattern.count}</span> artigos de{' '}
            <span className="text-foreground font-medium">{format}</span> foram corrigidos por{' '}
            <span className="text-surface-cream font-medium">{driftTypeLabels[pattern.type] || pattern.type}</span>.
          </p>
          <p className="text-[11px] text-muted-foreground">
            Sugestão: ajustar <span className="font-mono text-primary">{sliderLabels[pattern.suggestedSlider]}</span> de{' '}
            <span className="font-mono font-bold text-foreground">{pattern.currentValue}</span> para{' '}
            <span className="font-mono font-bold text-primary">{pattern.suggestedValue}</span>
          </p>

          <div className="flex items-center gap-2">
            {applied.has(pattern.type) ? (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[10px] font-medium text-success bg-success/10">
                <Check size={10} />Aplicado
              </span>
            ) : (
              <button onClick={() => apply(pattern)} disabled={applying === pattern.type}
                className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[10px] font-medium text-primary-foreground bg-primary hover:bg-primary/90 disabled:opacity-50">
                {applying === pattern.type ? <Loader2 size={10} className="animate-spin" /> : <Sliders size={10} />}
                Aplicar sugestão
              </button>
            )}
            <a href={`/articles?format=${format}&drift=true`}
              className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[10px] font-medium text-muted-foreground hover:text-muted-foreground hover:bg-white/[0.04]">
              <ExternalLink size={10} />Ver feedbacks
            </a>
          </div>
        </div>
      ))}
    </div>
  );
}
