'use client';

import { useState } from 'react';
import { Star, Sliders, Tags, Link2, ChevronDown, ChevronUp } from 'lucide-react';

interface Article {
  id: string;
  title: string;
  html_content: string;
  meta_description: string;
  slug: string;
  tags_seo: string[];
  self_evaluation: { scores?: Record<string, { score: number; comment: string }>; overall_score?: number; summary?: string; suggestions?: string[] } | null;
  image_requests: { type: string; prompt: string; alt: string }[] | null;
  internal_links: { url: string; anchor: string }[] | null;
  external_links: { url: string; anchor: string }[] | null;
  new_links_pending: { url: string; anchor: string; approved?: boolean }[] | null;
}

interface ToneState {
  formality: number; technical_depth: number; provocation: number;
  umbler_mentions: number; data_density: number; sentence_length: number; cta_intensity: number;
  custom_instructions: string;
}

interface Props {
  article: Article;
  tone: ToneState;
  onToneChange: (tone: ToneState) => void;
  onMetaChange: (field: string, value: unknown) => void;
  role: string;
}

const toneSliders = [
  { key: 'formality', label: 'Formalidade', low: 'Descontraído', high: 'Institucional' },
  { key: 'technical_depth', label: 'Profundidade', low: 'Leigo', high: 'Técnico' },
  { key: 'provocation', label: 'Provocação', low: 'Neutro', high: 'Provocativo' },
  { key: 'umbler_mentions', label: 'Menções Umbler', low: 'Mínimo', high: 'Frequente' },
  { key: 'data_density', label: 'Dados', low: 'Narrativo', high: 'Data-heavy' },
  { key: 'sentence_length', label: 'Frases', low: 'Curtas', high: 'Elaboradas' },
  { key: 'cta_intensity', label: 'CTAs', low: 'Sutis', high: 'Diretos' },
];

export default function PreviewPanel({ article, tone, onToneChange, onMetaChange, role }: Props) {
  const [section, setSection] = useState<'eval' | 'tone' | 'seo' | 'links'>('eval');
  const canEdit = role === 'admin' || role === 'editor';
  const evalScores = article.self_evaluation?.scores || {};
  const overallScore = article.self_evaluation?.overall_score || 0;

  return (
    <div className="space-y-3 h-full overflow-y-auto">
      {/* Section toggles */}
      <div className="flex flex-wrap gap-1">
        {([
          ['eval', 'Avaliação', Star],
          ['tone', 'Tom', Sliders],
          ['seo', 'SEO/Meta', Tags],
          ['links', 'Links', Link2],
        ] as [string, string, typeof Star][]).map(([id, label, Icon]) => (
          <button key={id} onClick={() => setSection(id as typeof section)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[10px] font-medium transition-colors ${
              section === id ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-muted-foreground'
            }`}>
            <Icon size={11} />{label}
          </button>
        ))}
      </div>

      {/* Evaluation */}
      {section === 'eval' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono text-muted-foreground">NOTA GERAL</span>
            <span className={`text-[20px] font-extrabold ${overallScore >= 7 ? 'text-success' : overallScore >= 5 ? 'text-surface-cream' : 'text-error'}`}>
              {overallScore.toFixed(1)}
            </span>
          </div>
          {Object.entries(evalScores).map(([key, val]) => (
            <div key={key}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                <span className="text-[10px] font-mono text-foreground">{val.score}/10</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${val.score * 10}%`,
                    background: `linear-gradient(90deg, ${val.score >= 7 ? '#3B82F6' : val.score >= 5 ? '#FCFFBF' : '#FF6B6B'}, ${val.score >= 7 ? '#2B897F' : val.score >= 5 ? '#5FAAA2' : '#FF6B6B'})`,
                  }} />
              </div>
              {val.comment && <p className="text-[9px] text-muted-foreground mt-0.5">{val.comment}</p>}
            </div>
          ))}
          {article.self_evaluation?.suggestions?.length ? (
            <div className="mt-3">
              <p className="text-[10px] font-mono text-muted-foreground mb-1">SUGESTÕES</p>
              {article.self_evaluation.suggestions.map((s, i) => (
                <p key={i} className="text-[10px] text-muted-foreground pl-2 border-l-2 border-primary/20 mb-1">{s}</p>
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Tone sliders */}
      {section === 'tone' && (
        <div className="space-y-3">
          {toneSliders.map(slider => (
            <div key={slider.key}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] text-muted-foreground">{slider.label}</span>
                <span className="text-[10px] font-mono text-foreground">{tone[slider.key as keyof ToneState] as number}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[8px] text-white/30 w-16 text-right">{slider.low}</span>
                <input type="range" min="0" max="100"
                  value={tone[slider.key as keyof ToneState] as number}
                  onChange={e => canEdit && onToneChange({ ...tone, [slider.key]: parseInt(e.target.value) })}
                  disabled={!canEdit}
                  className="flex-1 h-1.5 rounded-full appearance-none accent-accent-primary disabled:opacity-50" />
                <span className="text-[8px] text-white/30 w-16">{slider.high}</span>
              </div>
            </div>
          ))}
          <div>
            <label className="block text-[10px] text-muted-foreground mb-1">Instruções custom</label>
            <textarea value={tone.custom_instructions} onChange={e => canEdit && onToneChange({ ...tone, custom_instructions: e.target.value })}
              disabled={!canEdit} rows={2} placeholder="Ex: Mais exemplos práticos, menos teoria..."
              className="w-full px-2.5 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.08)] text-[10px] text-foreground placeholder:text-white/30 disabled:opacity-50 resize-y" />
          </div>
        </div>
      )}

      {/* SEO / Meta */}
      {section === 'seo' && (
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] text-muted-foreground mb-1">Slug</label>
            <input value={article.slug || ''} onChange={e => canEdit && onMetaChange('slug', e.target.value)}
              disabled={!canEdit}
              className="w-full px-2.5 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.08)] text-[10px] text-foreground font-mono disabled:opacity-50" />
          </div>
          <div>
            <label className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
              <span>Meta Description</span>
              <span className={`font-mono ${(article.meta_description?.length || 0) > 155 ? 'text-error' : 'text-white/30'}`}>
                {article.meta_description?.length || 0}/155
              </span>
            </label>
            <textarea value={article.meta_description || ''} onChange={e => canEdit && onMetaChange('meta_description', e.target.value)}
              disabled={!canEdit} rows={3}
              className="w-full px-2.5 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.08)] text-[10px] text-foreground disabled:opacity-50 resize-y" />
          </div>
          <div>
            <label className="block text-[10px] text-muted-foreground mb-1">Tags SEO</label>
            <div className="flex flex-wrap gap-1">
              {(article.tags_seo || []).map((tag, i) => (
                <span key={i} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-primary/10 text-primary-mid">{tag}</span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Links */}
      {section === 'links' && (
        <div className="space-y-3">
          {article.internal_links?.length ? (
            <div>
              <p className="text-[10px] font-mono text-muted-foreground mb-1">INTERNAL ({article.internal_links.length})</p>
              {article.internal_links.map((l, i) => (
                <p key={i} className="text-[10px] text-primary truncate">{l.anchor}: <span className="text-muted-foreground font-mono">{l.url}</span></p>
              ))}
            </div>
          ) : null}
          {article.external_links?.length ? (
            <div>
              <p className="text-[10px] font-mono text-muted-foreground mb-1">EXTERNAL ({article.external_links.length})</p>
              {article.external_links.map((l, i) => (
                <p key={i} className="text-[10px] text-primary-mid truncate">{l.anchor}: <span className="text-muted-foreground font-mono">{l.url}</span></p>
              ))}
            </div>
          ) : null}
          {!article.internal_links?.length && !article.external_links?.length && (
            <p className="text-[11px] text-white/30 text-center py-4">Nenhum link identificado</p>
          )}
        </div>
      )}
    </div>
  );
}
