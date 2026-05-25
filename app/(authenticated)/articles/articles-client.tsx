'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Filter, FileText, AlertTriangle, ChevronDown } from 'lucide-react';
import ArticleDetail from '@/components/articles/article-detail';

interface ArticleRow {
  id: string; title: string; format: string; status: string; primary_keyword: string | null;
  cluster: string | null; funnel_stage: string | null;
  self_evaluation: { overall_score?: number } | null;
  perf_ctr: number; perf_position: number; perf_impressions: number; perf_clicks: number;
  word_count: number; created_at: string; updated_at: string; published_at: string | null;
}

const formatColors: Record<string, string> = {
  howto: 'bg-format-howto/15 text-format-howto', opinion: 'bg-format-opinion/15 text-format-opinion',
  comparison: 'bg-format-comparison/15 text-format-comparison', listicle: 'bg-format-listicle/15 text-format-listicle',
  glossary: 'bg-format-glossary/15 text-format-glossary', checklist: 'bg-format-checklist/15 text-format-checklist',
};

const statusConfig: Record<string, { label: string; dot: string }> = {
  draft: { label: 'Rascunho', dot: 'bg-text-muted' },
  pending_images: { label: 'Imagens', dot: 'bg-surface-cream' },
  review: { label: 'Revisão', dot: 'bg-primary-mid' },
  approved: { label: 'Aprovado', dot: 'bg-success' },
  sent_to_wp: { label: 'WP', dot: 'bg-primary' },
  published: { label: 'Publicado', dot: 'bg-success' },
  needs_update: { label: 'Atualizar', dot: 'bg-error' },
};

const allFormats = ['howto', 'opinion', 'comparison', 'listicle', 'glossary', 'checklist'];
const allStatuses = ['draft', 'pending_images', 'review', 'approved', 'sent_to_wp', 'published', 'needs_update'];

export default function ArticlesClient({ role }: { role: string }) {
  const [articles, setArticles] = useState<ArticleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterFormat, setFilterFormat] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchArticles = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (filterFormat) params.set('format', filterFormat);
    if (filterStatus) params.set('status', filterStatus);
    const res = await fetch(`/api/articles?${params}`);
    const data = await res.json();
    if (Array.isArray(data)) setArticles(data);
    setLoading(false);
  }, [search, filterFormat, filterStatus]);

  useEffect(() => { fetchArticles(); }, [fetchArticles]);

  // Debounce search
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const sixMonthsAgo = new Date(); sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  return (
    <div className="space-y-4">
      {/* Search + Filter bar */}
      <div className="flex items-center gap-3">
        <div className="flex-1 relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input type="text" value={searchInput} onChange={e => setSearchInput(e.target.value)}
            placeholder="Buscar por título, keyword ou cluster..."
            className="w-full pl-9 pr-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30" />
        </div>
        <button onClick={() => setShowFilters(!showFilters)}
          className={`flex items-center gap-2 px-3 py-2.5 rounded-[10px] text-[12px] font-medium border transition-colors ${showFilters ? 'bg-primary/10 border-primary/20 text-primary' : 'text-muted-foreground border-[rgba(59, 130, 246,0.12)] hover:border-[rgba(59, 130, 246,0.25)]'}`}>
          <Filter size={14} />Filtros
          <ChevronDown size={12} className={`transition-transform ${showFilters ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="glass-card p-4 space-y-3">
          <div>
            <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1.5">Formato</p>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setFilterFormat('')}
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase transition-colors ${!filterFormat ? 'bg-primary/15 text-primary font-bold' : 'text-muted-foreground hover:text-muted-foreground'}`}>
                Todos
              </button>
              {allFormats.map(f => (
                <button key={f} onClick={() => setFilterFormat(filterFormat === f ? '' : f)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-mono uppercase transition-all ${filterFormat === f ? `${formatColors[f]} font-bold` : 'text-muted-foreground opacity-60 hover:opacity-100'}`}>
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1.5">Status</p>
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setFilterStatus('')}
                className={`px-2.5 py-1 rounded-full text-[10px] font-mono transition-colors ${!filterStatus ? 'bg-primary/15 text-primary font-bold' : 'text-muted-foreground hover:text-muted-foreground'}`}>
                Todos
              </button>
              {allStatuses.map(s => {
                const cfg = statusConfig[s];
                return (
                  <button key={s} onClick={() => setFilterStatus(filterStatus === s ? '' : s)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono transition-colors ${filterStatus === s ? 'bg-white/[0.10] text-foreground font-bold' : 'text-muted-foreground hover:text-muted-foreground'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
          {(filterFormat || filterStatus) && (
            <button onClick={() => { setFilterFormat(''); setFilterStatus(''); }}
              className="text-[10px] text-primary hover:underline">Limpar filtros</button>
          )}
        </div>
      )}

      {/* Results count */}
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-muted-foreground font-mono">{articles.length} artigo{articles.length !== 1 ? 's' : ''}</p>
      </div>

      {/* Table */}
      <div className="glass-card overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-[1fr_90px_90px_60px_80px_70px_80px] gap-3 px-5 py-2.5 border-b border-[rgba(59, 130, 246,0.08)]">
          {['Título', 'Formato', 'Status', 'Nota', 'Keyword', 'Cluster', 'Data'].map(col => (
            <span key={col} className="text-[9px] font-mono font-medium text-muted-foreground uppercase tracking-wider">{col}</span>
          ))}
        </div>

        {/* Rows */}
        {loading ? (
          <div className="py-12 text-center text-[12px] text-muted-foreground">Carregando...</div>
        ) : articles.length === 0 ? (
          <div className="py-16 text-center">
            <FileText size={28} className="text-white/30 mx-auto mb-3" />
            <p className="text-[13px] text-muted-foreground">Nenhum artigo encontrado</p>
            <p className="text-[11px] text-white/30 mt-1">{search || filterFormat || filterStatus ? 'Tente ajustar os filtros' : 'Gere seu primeiro artigo pelo Editor'}</p>
          </div>
        ) : (
          <div>
            {articles.map(art => {
              const sc = statusConfig[art.status] || statusConfig.draft;
              const score = art.self_evaluation?.overall_score;
              const isStale = new Date(art.updated_at) < sixMonthsAgo;
              const needsUpdate = art.status === 'needs_update';

              return (
                <button key={art.id} onClick={() => setSelectedId(art.id)}
                  className="w-full grid grid-cols-[1fr_90px_90px_60px_80px_70px_80px] gap-3 px-5 py-3 border-b border-[rgba(59, 130, 246,0.03)] hover:bg-white/[0.04] transition-colors text-left items-center group">
                  {/* Title */}
                  <div className="flex items-center gap-2 min-w-0">
                    {(isStale || needsUpdate) && <AlertTriangle size={12} className="text-error shrink-0" />}
                    <span className="text-[12px] text-foreground truncate group-hover:text-primary transition-colors">{art.title}</span>
                  </div>
                  {/* Format */}
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono w-fit ${formatColors[art.format] || 'bg-white/[0.04] text-muted-foreground'}`}>{art.format}</span>
                  {/* Status */}
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${sc.dot}`} />
                    <span className="text-[10px] text-muted-foreground">{sc.label}</span>
                  </div>
                  {/* Score */}
                  <span className={`text-[11px] font-mono font-bold ${score && score >= 7 ? 'text-success' : score && score >= 5 ? 'text-surface-cream' : score ? 'text-error' : 'text-white/30'}`}>
                    {score ? score.toFixed(1) : '—'}
                  </span>
                  {/* Keyword */}
                  <span className="text-[10px] text-muted-foreground font-mono truncate">{art.primary_keyword || '—'}</span>
                  {/* Cluster */}
                  <span className="text-[10px] text-muted-foreground truncate">{art.cluster || '—'}</span>
                  {/* Date */}
                  <span className="text-[10px] text-white/30 font-mono">{new Date(art.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Article detail slide-over */}
      {selectedId && (
        <ArticleDetail articleId={selectedId} role={role} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
}
