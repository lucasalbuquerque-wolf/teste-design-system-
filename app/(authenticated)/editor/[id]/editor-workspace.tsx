'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';
import PreviewPanel from '@/components/editor/preview-panel';
import ActionBar from '@/components/editor/action-bar';
import GenerationSteps from '@/components/editor/generation-steps';
import ImagePanel from '@/components/editor/image-panel';
import StatusBadge from '@/components/ui/status-badge';
import StatusActions from '@/components/ui/status-actions';
import type { ArticleStatus, Role } from '@/types';

interface ToneState {
  formality: number; technical_depth: number; provocation: number;
  umbler_mentions: number; data_density: number; sentence_length: number; cta_intensity: number;
  custom_instructions: string;
}

const formatColors: Record<string, string> = {
  howto: 'bg-format-howto/15 text-format-howto', opinion: 'bg-format-opinion/15 text-format-opinion',
  comparison: 'bg-format-comparison/15 text-format-comparison', listicle: 'bg-format-listicle/15 text-format-listicle',
  glossary: 'bg-format-glossary/15 text-format-glossary', checklist: 'bg-format-checklist/15 text-format-checklist',
};

export default function EditorWorkspace({
  article: initialArticle,
  role,
  initialTone,
}: {
  article: Record<string, unknown>;
  role: string;
  initialTone: Record<string, unknown> | null;
}) {
  const router = useRouter();
  const [article, setArticle] = useState(initialArticle);
  const [tone, setTone] = useState<ToneState>({
    formality: (initialTone?.formality as number) ?? 50,
    technical_depth: (initialTone?.technical_depth as number) ?? 50,
    provocation: (initialTone?.provocation as number) ?? 50,
    umbler_mentions: (initialTone?.umbler_mentions as number) ?? 50,
    data_density: (initialTone?.data_density as number) ?? 50,
    sentence_length: (initialTone?.sentence_length as number) ?? 50,
    cta_intensity: (initialTone?.cta_intensity as number) ?? 50,
    custom_instructions: (initialTone?.custom_instructions as string) ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenSteps, setRegenSteps] = useState<string[]>([]);

  const artId = article.id as string;
  const saveDraft = useCallback(async () => {
    setSaving(true);
    const res = await fetch('/api/generate/update', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: artId,
        slug: article.slug,
        meta_description: article.meta_description,
        tags_seo: article.tags_seo,
        status: 'draft',
      }),
    });
    const data = await res.json();
    if (!data.error) setArticle(data);
    setSaving(false);
  }, [artId, article.slug, article.meta_description, article.tags_seo]);

  async function regenerate(withTone = false) {
    setRegenerating(true);
    setRegenSteps([]);
    const stepTimers = ['research', 'generation', 'images', 'validation', 'evaluation'];
    const interval = setInterval(() => {
      setRegenSteps(prev => prev.length < stepTimers.length ? [...prev, stepTimers[prev.length]] : prev);
    }, 8000);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: article.title,
          format: article.format,
          keyword: article.primary_keyword,
          cluster: article.cluster,
          sourceNews: article.source_news,
          strategyId: article.strategy_id,
          slotId: article.calendar_slot_id,
          ...(withTone ? { toneOverrides: tone } : {}),
        }),
      });
      clearInterval(interval);
      const data = await res.json();
      if (!data.error) {
        router.push(`/editor/${data.article.id}`);
      }
    } catch {
      clearInterval(interval);
    }
    setRegenerating(false);
  }

  if (regenerating) {
    return <GenerationSteps completedSteps={regenSteps} />;
  }

  return (
    <div className="space-y-4 -mx-6 -mt-6">
      {/* Top bar */}
      <div className="px-6 py-3 border-b border-[rgba(59, 130, 246,0.06)] flex items-center justify-between bg-bg-page/50 backdrop-blur-sm sticky top-14 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button onClick={() => router.push('/editor')} className="p-1.5 rounded-[8px] text-muted-foreground hover:bg-white/[0.04] hover:text-muted-foreground">
            <ArrowLeft size={16} />
          </button>
          <FileText size={14} className="text-primary-mid shrink-0" />
          <h2 className="text-[14px] font-semibold text-foreground truncate">{article.title as string}</h2>
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono shrink-0 ${formatColors[article.format as string] || ''}`}>{article.format as string}</span>
          <StatusBadge status={article.status as ArticleStatus} />
        </div>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono shrink-0">
          <span>{article.word_count as number} palavras</span>
          <span>|</span>
          <span>{new Date(article.created_at as string).toLocaleDateString('pt-BR')}</span>
        </div>
      </div>

      {/* Split view */}
      <div className="flex gap-4 px-6" style={{ minHeight: 'calc(100vh - 180px)' }}>
        {/* Left — HTML Preview (65%) */}
        <div className="w-[65%] shrink-0">
          <div className="glass-card p-6 overflow-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
            {/* Featured image — generated or placeholder */}
            {(() => {
              const imgRequests = (article.image_requests as { type: string; prompt: string; alt: string }[]) || [];
              const imgResults = (article.images as { index: number; type: string; url: string | null; svg: string | null; status: string }[]) || [];
              const featIdx = imgRequests.findIndex(r => r.type === 'featured');
              const featResult = featIdx >= 0 ? imgResults.find(r => r.index === featIdx) : null;
              if (featIdx < 0) return null;
              if (featResult?.status === 'done' && featResult.url) {
                return <img src={featResult.url} alt={imgRequests[featIdx].alt} className="w-full h-auto rounded-[10px] mb-6 shadow-lg" />;
              }
              return (
                <div className="w-full h-48 rounded-[10px] border border-dashed border-[rgba(59, 130, 246,0.12)] flex items-center justify-center mb-6">
                  <div className="text-center">
                    <p className="text-[11px] text-muted-foreground font-mono">Featured Image</p>
                    <p className="text-[10px] text-white/30 mt-1">{imgRequests[featIdx]?.prompt?.slice(0, 80)}...</p>
                  </div>
                </div>
              );
            })()}

            {/* Article HTML */}
            <div
              id="article-preview"
              className="prose prose-invert prose-sm max-w-none
                prose-headings:text-foreground prose-headings:font-bold
                prose-h1:text-[20px] prose-h2:text-[17px] prose-h3:text-[14px]
                prose-p:text-muted-foreground prose-p:text-[13px] prose-p:leading-relaxed
                prose-a:text-primary prose-a:no-underline hover:prose-a:underline
                prose-strong:text-foreground
                prose-li:text-muted-foreground prose-li:text-[13px]
                prose-blockquote:border-primary/30 prose-blockquote:text-muted-foreground
                prose-code:text-primary-bright prose-code:bg-white/[0.04] prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-[11px]"
              dangerouslySetInnerHTML={{ __html: (article.html_content as string) || '<p class="text-white/30">Sem conteúdo gerado.</p>' }}
            />
          </div>
        </div>

        {/* Right — Controls (35%) */}
        <div className="flex-1 space-y-4 overflow-y-auto" style={{ maxHeight: 'calc(100vh - 200px)' }}>
          {/* Preview panel (eval, tone, SEO, links) */}
          <div className="glass-card p-4">
            <PreviewPanel
              article={{
                id: artId,
                title: article.title as string,
                html_content: article.html_content as string,
                meta_description: article.meta_description as string,
                slug: article.slug as string,
                tags_seo: (article.tags_seo as string[]) || [],
                self_evaluation: (article.self_evaluation as Record<string, unknown> | null) as { scores?: Record<string, { score: number; comment: string }>; overall_score?: number; summary?: string; suggestions?: string[] } | null,
                image_requests: article.image_requests as { type: string; prompt: string; alt: string }[] | null,
                internal_links: article.internal_links as { url: string; anchor: string }[] | null,
                external_links: article.external_links as { url: string; anchor: string }[] | null,
                new_links_pending: null,
              }}
              tone={tone}
              onToneChange={setTone}
              onMetaChange={(field, value) => setArticle(prev => ({ ...prev, [field]: value }))}
              role={role}
            />
          </div>

          {/* Image panel */}
          {((article.image_requests as { type: string; prompt: string; alt: string }[]) || []).length > 0 && (
            <div className="glass-card p-4">
              <ImagePanel
                articleId={artId}
                imageRequests={(article.image_requests as { type: 'featured' | 'diagram' | 'screenshot' | 'infographic'; prompt: string; alt: string }[]) || []}
                images={(article.images as { index: number; type: string; url: string | null; svg: string | null; alt: string; status: 'done' | 'pending_upload' | 'error'; error?: string }[]) || []}
                onImagesUpdated={(imgs, newStatus) => {
                  setArticle(prev => ({ ...prev, images: imgs, ...(newStatus ? { status: newStatus } : {}) }));
                }}
                canEdit={role === 'admin' || role === 'editor'}
              />
            </div>
          )}

          {/* Status transition actions */}
          <div className="glass-card p-4">
            <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider mb-2">Status</p>
            <StatusActions
              articleId={artId}
              status={article.status as ArticleStatus}
              role={role as Role}
              onStatusChange={(newStatus) => setArticle(prev => ({ ...prev, status: newStatus }))}
            />
          </div>

          {/* Action bar */}
          <div className="glass-card p-4">
            <ActionBar
              articleId={artId}
              articleTitle={article.title as string}
              htmlContent={(article.html_content as string) || ''}
              status={article.status as string}
              wpPostId={(article.wp_post_id as number) || null}
              wpUrl={(article.wp_url as string) || null}
              role={role}
              onRegenerate={() => regenerate(false)}
              onRegenerateWithTone={() => regenerate(true)}
              onSaveDraft={saveDraft}
              onStatusChange={(newStatus, newWpUrl) => setArticle(prev => ({ ...prev, status: newStatus, ...(newWpUrl ? { wp_url: newWpUrl } : {}) }))}
              saving={saving}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
