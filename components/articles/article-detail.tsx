'use client';

import { useState, useEffect } from 'react';
import { X, Star, MessageSquare, BarChart3, Sliders, AlertTriangle, ExternalLink } from 'lucide-react';
import FeedbackModal from './feedback-modal';

interface Props {
  articleId: string;
  role: string;
  onClose: () => void;
}

const formatColors: Record<string, string> = {
  howto: 'bg-format-howto/15 text-format-howto', opinion: 'bg-format-opinion/15 text-format-opinion',
  comparison: 'bg-format-comparison/15 text-format-comparison', listicle: 'bg-format-listicle/15 text-format-listicle',
  glossary: 'bg-format-glossary/15 text-format-glossary', checklist: 'bg-format-checklist/15 text-format-checklist',
};

const statusLabels: Record<string, { label: string; color: string }> = {
  draft: { label: 'Rascunho', color: 'bg-white/[0.04] text-muted-foreground' },
  pending_images: { label: 'Imagens Pendentes', color: 'bg-surface-cream/20 text-surface-cream' },
  review: { label: 'Em Revisão', color: 'bg-primary-mid/20 text-primary-mid' },
  approved: { label: 'Aprovado', color: 'bg-success/15 text-success' },
  sent_to_wp: { label: 'Enviado WP', color: 'bg-primary/15 text-primary' },
  published: { label: 'Publicado', color: 'bg-success/20 text-success' },
  needs_update: { label: 'Atualizar', color: 'bg-error/15 text-error' },
};

export default function ArticleDetail({ articleId, role, onClose }: Props) {
  const [data, setData] = useState<{ article: Record<string, unknown>; feedback: Record<string, unknown>[]; gscData: Record<string, unknown>[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'preview' | 'eval' | 'gsc' | 'feedback' | 'tone'>('preview');
  const [showFeedback, setShowFeedback] = useState(false);

  const canGiveFeedback = true; // all roles
  const canMarkDrift = role === 'admin' || role === 'editor';

  useEffect(() => {
    fetch(`/api/articles/${articleId}`).then(r => r.json()).then(d => { setData(d); setLoading(false); });
  }, [articleId]);

  function refresh() {
    fetch(`/api/articles/${articleId}`).then(r => r.json()).then(d => setData(d));
    setShowFeedback(false);
  }

  if (loading) return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg-page/80 backdrop-blur-sm">
      <div className="text-[13px] text-muted-foreground">Carregando...</div>
    </div>
  );
  if (!data?.article) return null;

  const art = data.article;
  const artTitle = art.title as string;
  const artFormat = art.format as string;
  const artStatus = art.status as string;
  const artKeyword = (art.primary_keyword as string) || '—';
  const artCluster = (art.cluster as string) || '';
  const artWordCount = (art.word_count as number) || 0;
  const artCreatedAt = art.created_at as string;
  const artUpdatedAt = art.updated_at as string;
  const artHtmlContent = (art.html_content as string) || '';
  const artWpUrl = (art.wp_url as string) || '';
  const artPerfImpressions = (art.perf_impressions as number) || 0;
  const artPerfClicks = (art.perf_clicks as number) || 0;
  const artPerfCtr = (art.perf_ctr as number) || 0;
  const artPerfPosition = (art.perf_position as number) || 0;
  const status = statusLabels[artStatus] || statusLabels.draft;
  const evalData = (art.self_evaluation as Record<string, unknown>) || {};
  const overallScore = (evalData.overall_score as number) || 0;
  const evalSummary = (evalData.summary as string) || '';
  const evalSuggestions = (evalData.suggestions as string[]) || [];
  const scores = (evalData.scores || {}) as Record<string, { score: number; comment: string }>;
  const toneSnap = (art.tone_snapshot as Record<string, unknown>) || {};

  // Stale alert: 6+ months since update
  const lastUpdate = new Date(artUpdatedAt);
  const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
  const isStale = lastUpdate < sixMonthsAgo;
  const isNeedsUpdate = artStatus === 'needs_update';

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="absolute inset-0 bg-bg-page/70 backdrop-blur-sm" />

      <div className="relative ml-auto w-full max-w-4xl h-full overflow-y-auto" onClick={e => e.stopPropagation()}
        style={{ background: 'linear-gradient(180deg, #01100F 0%, #002B27 100%)' }}>
        {/* Header */}
        <div className="sticky top-0 z-10 px-6 py-4 border-b border-[rgba(59, 130, 246,0.08)] bg-bg-page/90 backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <h2 className="text-[15px] font-bold text-foreground truncate">{artTitle}</h2>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono shrink-0 ${formatColors[artFormat] || ''}`}>{artFormat}</span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono shrink-0 ${status.color}`}>{status.label}</span>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-[8px] text-muted-foreground hover:bg-white/[0.04]"><X size={18} /></button>
          </div>

          {/* Alerts */}
          {(isStale || isNeedsUpdate) && (
            <div className="flex items-center gap-2 mt-2 px-3 py-2 rounded-[8px] bg-error/5 border border-error/15">
              <AlertTriangle size={13} className="text-error shrink-0" />
              <span className="text-[11px] text-error">
                {isNeedsUpdate ? 'Este artigo foi marcado para atualização.' : `Sem atualização há ${Math.floor((Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24 * 30))} meses.`}
              </span>
            </div>
          )}

          {/* Meta row */}
          <div className="flex items-center gap-4 mt-2 text-[10px] text-muted-foreground font-mono">
            <span>{artWordCount} palavras</span>
            <span>Keyword: {artKeyword}</span>
            {artCluster && <span>Cluster: {artCluster}</span>}
            <span>Criado: {new Date(artCreatedAt).toLocaleDateString('pt-BR')}</span>
            {artWpUrl && <a href={artWpUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-primary"><ExternalLink size={10} />WP</a>}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 mt-3">
            {([
              ['preview', 'Preview'], ['eval', 'Avaliação'], ['gsc', 'GSC'], ['feedback', `Feedback (${data.feedback.length})`], ['tone', 'Tom'],
            ] as [string, string][]).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id as typeof tab)}
                className={`px-3 py-1.5 rounded-[8px] text-[10px] font-medium transition-colors ${tab === id ? 'bg-primary/15 text-primary' : 'text-muted-foreground hover:text-muted-foreground'}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab content */}
        <div className="p-6">
          {/* Preview */}
          {tab === 'preview' && (
            <div className="glass-card p-6">
              <div className="prose prose-invert prose-sm max-w-none prose-headings:text-foreground prose-p:text-muted-foreground prose-p:text-[13px] prose-a:text-primary"
                dangerouslySetInnerHTML={{ __html: artHtmlContent || '<p class="text-white/30">Sem conteúdo.</p>' }} />
            </div>
          )}

          {/* Evaluation */}
          {tab === 'eval' && (
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-foreground">Autoavaliação</h3>
                <span className={`text-[24px] font-extrabold ${overallScore >= 7 ? 'text-success' : overallScore >= 5 ? 'text-surface-cream' : 'text-error'}`}>
                  {overallScore.toFixed(1)}/10
                </span>
              </div>
              {evalSummary && <p className="text-[12px] text-muted-foreground">{evalSummary}</p>}
              <div className="space-y-3">
                {Object.entries(scores).map(([key, val]) => (
                  <div key={key}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-muted-foreground capitalize">{key.replace(/_/g, ' ')}</span>
                      <span className="text-[11px] font-mono text-foreground">{val.score}/10</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: `${val.score * 10}%`,
                        background: `linear-gradient(90deg, ${val.score >= 7 ? '#3B82F6' : val.score >= 5 ? '#FCFFBF' : '#FF6B6B'}, ${val.score >= 7 ? '#2B897F' : val.score >= 5 ? '#5FAAA2' : '#FF6B6B'})`,
                      }} />
                    </div>
                    {val.comment && <p className="text-[10px] text-muted-foreground mt-0.5">{val.comment}</p>}
                  </div>
                ))}
              </div>
              {evalSuggestions.length > 0 ? (
                <div>
                  <p className="text-[11px] font-mono text-muted-foreground mb-2">SUGESTÕES</p>
                  {evalSuggestions.map((s, i) => (
                    <p key={i} className="text-[11px] text-muted-foreground pl-3 border-l-2 border-primary/20 mb-1.5">{s}</p>
                  ))}
                </div>
              ) : null}
            </div>
          )}

          {/* GSC */}
          {tab === 'gsc' && (
            <div className="glass-card p-6">
              {artStatus === 'published' ? (
                data.gscData.length > 0 ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-4 gap-3">
                      {[
                        { label: 'Impressões', value: artPerfImpressions },
                        { label: 'Cliques', value: artPerfClicks },
                        { label: 'CTR', value: `${artPerfCtr}%` },
                        { label: 'Posição', value: artPerfPosition },
                      ].map(m => (
                        <div key={m.label} className="p-3 rounded-[10px]">
                          <p className="text-[10px] font-mono text-muted-foreground">{m.label}</p>
                          <p className="text-[17px] font-bold text-foreground">{m.value as string}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <BarChart3 size={24} className="text-white/30 mx-auto mb-2" />
                    <p className="text-[12px] text-muted-foreground">Dados GSC pendentes de sincronização.</p>
                    <p className="text-[10px] text-white/30 mt-1">Métricas atuais: {artPerfImpressions} impressões, {artPerfClicks} cliques</p>
                  </div>
                )
              ) : (
                <div className="text-center py-8">
                  <BarChart3 size={24} className="text-white/30 mx-auto mb-2" />
                  <p className="text-[12px] text-muted-foreground">Dados disponíveis após publicação.</p>
                </div>
              )}
            </div>
          )}

          {/* Feedback */}
          {tab === 'feedback' && (
            <div className="space-y-3">
              {canGiveFeedback && (
                <button onClick={() => setShowFeedback(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-[10px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep">
                  <MessageSquare size={12} />Dar Feedback
                </button>
              )}
              {data.feedback.length === 0 && <p className="text-center text-[12px] text-white/30 py-8">Nenhum feedback ainda.</p>}
              {data.feedback.map((fb: Record<string, unknown>) => {
                const fbId = fb.id as string;
                const fbCategory = fb.category as string | null;
                const fbSeverity = fb.severity as string;
                const fbDrift = fb.tone_drift_detected as boolean;
                const fbDriftType = fb.tone_drift_type as string | null;
                const fbDate = fb.created_at as string;
                const fbChanges = fb.changes_made as string | null;
                const fbReason = fb.reason as string | null;
                const fbReviewer = fb.reviewer as { name: string } | null;
                return (
                <div key={fbId} className="glass-card p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {fbCategory && <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-primary/10 text-primary-mid">{fbCategory}</span>}
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                        fbSeverity === 'major' ? 'bg-error/10 text-error' : fbSeverity === 'moderate' ? 'bg-surface-cream/10 text-surface-cream' : 'bg-white/[0.04] text-muted-foreground'
                      }`}>{fbSeverity}</span>
                      {fbDrift && <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-error/10 text-error">drift: {fbDriftType}</span>}
                    </div>
                    <span className="text-[9px] text-white/30 font-mono">{new Date(fbDate).toLocaleDateString('pt-BR')}</span>
                  </div>
                  {fbChanges && <p className="text-[12px] text-foreground">{fbChanges}</p>}
                  {fbReason && <p className="text-[11px] text-muted-foreground">{fbReason}</p>}
                  {fbReviewer && <p className="text-[10px] text-white/30">— {fbReviewer.name}</p>}
                </div>
                );
              })}
            </div>
          )}

          {/* Tone snapshot */}
          {tab === 'tone' && (
            <div className="glass-card p-6 space-y-3">
              <h3 className="text-[13px] font-semibold text-foreground">Tone Snapshot (na geração)</h3>
              {Object.keys(toneSnap).length > 0 ? (
                <div className="space-y-2">
                  {['formality', 'technical_depth', 'provocation', 'umbler_mentions', 'data_density', 'sentence_length', 'cta_intensity'].map(key => (
                    <div key={key} className="flex items-center gap-3">
                      <span className="text-[10px] text-muted-foreground w-28 capitalize">{key.replace(/_/g, ' ')}</span>
                      <div className="flex-1 h-1.5 rounded-full overflow-hidden">
                        <div className="h-full rounded-full bg-primary/60" style={{ width: `${(toneSnap[key] as number) || 50}%` }} />
                      </div>
                      <span className="text-[10px] font-mono text-foreground w-6 text-right">{(toneSnap[key] as number) ?? 50}</span>
                    </div>
                  ))}
                  {toneSnap.custom_instructions ? (
                    <div className="mt-2 p-2 rounded-[8px]">
                      <p className="text-[10px] font-mono text-muted-foreground">Custom:</p>
                      <p className="text-[11px] text-muted-foreground">{String(toneSnap.custom_instructions)}</p>
                    </div>
                  ) : null}
                </div>
              ) : (
                <p className="text-[12px] text-white/30 text-center py-4">Nenhum snapshot salvo.</p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Feedback modal */}
      {showFeedback && (
        <FeedbackModal articleId={articleId} onClose={() => setShowFeedback(false)} onSaved={refresh} canMarkDrift={canMarkDrift} />
      )}
    </div>
  );
}
