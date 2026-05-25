'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CheckSquare, ExternalLink, ChevronDown, ChevronUp, Plus, Target, Wrench, Eye, TrendingUp, AlertTriangle, PenTool } from 'lucide-react';

interface ActionItem {
  id: string; strategy_id: string; type: string; subtype: string;
  title: string; description: string; rationale: string; how_to: string; expected_impact: string;
  target_url: string; target_keyword: string; related_keywords: string[]; gsc_data: Record<string, number> | null;
  impact_score: number; effort_score: number; priority_score: number; impact_level: string;
  status: string; notes: string; created_at: string;
}

const TYPE_CONFIG: Record<string, { label: string; icon: typeof Target; color: string }> = {
  criar_conteudo: { label: 'Criar Conteúdo', icon: Plus, color: 'text-primary bg-primary/10' },
  otimizar_existente: { label: 'Otimizar', icon: TrendingUp, color: 'text-amber-400 bg-amber-400/10' },
  correcao_tecnica: { label: 'Correção Técnica', icon: Wrench, color: 'text-blue-400 bg-blue-400/10' },
  posicionamento: { label: 'Posicionamento', icon: Target, color: 'text-purple-400 bg-purple-400/10' },
  monitorar: { label: 'Monitorar', icon: Eye, color: 'text-muted-foreground bg-muted/50' },
};
const IMPACT_BADGE: Record<string, string> = { alto: 'bg-red-500/15 text-red-400', medio: 'bg-amber-500/15 text-amber-400', baixo: 'bg-muted text-muted-foreground' };
const STATUS_OPTIONS = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'em_andamento', label: 'Em andamento' },
  { value: 'concluido', label: 'Concluído' },
  { value: 'descartado', label: 'Descartado' },
];

export default function PlanoDeAcaoPage() {
  const router = useRouter();
  const [items, setItems] = useState<ActionItem[]>([]);
  const [counts, setCounts] = useState({ pendente: 0, em_andamento: 0, concluido: 0 });
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterImpact, setFilterImpact] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const fetchItems = useCallback(async () => {
    const params = new URLSearchParams();
    if (filterType) params.set('type', filterType);
    if (filterStatus) params.set('status', filterStatus);
    if (filterImpact) params.set('priority', filterImpact);
    const res = await fetch(`/api/action-items?${params}`);
    const d = await res.json();
    if (!d.error) { setItems(d.items || []); setCounts(d.counts || {}); }
    setLoading(false);
  }, [filterType, filterStatus, filterImpact]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/action-items/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    fetchItems();
  }

  function toggleExpand(id: string) {
    setExpanded(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  if (loading) return <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="skeleton h-24 rounded-xl" />)}</div>;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[17px] font-bold text-foreground">Plano de Ação</h2>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            {counts.pendente} pendentes · {counts.em_andamento} em andamento · {counts.concluido} concluídas
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <select value={filterType} onChange={e => setFilterType(e.target.value)} className="px-3 py-1.5 rounded-full text-[11px]">
          <option value="">Todos os tipos</option>
          {Object.entries(TYPE_CONFIG).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filterImpact} onChange={e => setFilterImpact(e.target.value)} className="px-3 py-1.5 rounded-full text-[11px]">
          <option value="">Todo impacto</option>
          <option value="alto">Alto</option><option value="medio">Médio</option><option value="baixo">Baixo</option>
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="px-3 py-1.5 rounded-full text-[11px]">
          <option value="">Todo status</option>
          {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </div>

      {/* Items */}
      {items.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <CheckSquare className="w-10 h-10 mx-auto mb-3 text-primary" />
          <p className="text-[14px] font-semibold text-foreground">Nenhuma tarefa ainda</p>
          <p className="text-[12px] text-muted-foreground mt-1">Aprove uma estratégia para gerar tarefas automaticamente.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {items.map(item => {
            const tc = TYPE_CONFIG[item.type] || TYPE_CONFIG.monitorar;
            const Icon = tc.icon;
            const isExpanded = expanded.has(item.id);
            return (
              <div key={item.id} className="glass-card overflow-hidden">
                {/* Collapsed row */}
                <div className="p-4 flex items-start gap-3 cursor-pointer" onClick={() => toggleExpand(item.id)}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tc.color}`}>
                    <Icon size={15} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono ${tc.color}`}>{tc.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono ${IMPACT_BADGE[item.impact_level] || IMPACT_BADGE.baixo}`}>
                        {item.impact_level}
                      </span>
                      <span className="text-[9px] font-mono text-muted-foreground">
                        {item.impact_score}/{item.effort_score} = {item.priority_score?.toFixed(1)}
                      </span>
                    </div>
                    <p className="text-[13px] font-medium text-foreground mt-1">{item.title}</p>
                    <div className="flex items-center gap-3 mt-1 text-[10px] text-muted-foreground">
                      {item.target_keyword && <span className="font-mono">kw: {item.target_keyword}</span>}
                      {item.gsc_data && <span>{item.gsc_data.impressions} imp · {item.gsc_data.clicks} clk · {item.gsc_data.ctr}% CTR</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.type === 'criar_conteudo' && (
                      <button onClick={e => { e.stopPropagation(); const p = new URLSearchParams(); if (item.target_keyword) p.set('topic', item.target_keyword); if (item.title) p.set('title', item.title); if (item.subtype) p.set('format', item.subtype); p.set('actionId', item.id); router.push(`/editor?${p}`); }}
                        className="btn-primary flex items-center gap-1 px-2.5 py-1 text-[10px]">
                        <PenTool size={10} />Gerar
                      </button>
                    )}
                    <select value={item.status} onClick={e => e.stopPropagation()} onChange={e => updateStatus(item.id, e.target.value)}
                      className="px-2 py-1 rounded-lg text-[10px] bg-transparent border border-border">
                      {STATUS_OPTIONS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                    {isExpanded ? <ChevronUp size={14} className="text-muted-foreground" /> : <ChevronDown size={14} className="text-muted-foreground" />}
                  </div>
                </div>

                {/* Expanded details */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-0 space-y-3 border-t border-border ml-11">
                    {item.target_url && (
                      <a href={item.target_url} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-[11px] text-primary hover:underline">
                        <ExternalLink size={10} />{item.target_url}
                      </a>
                    )}
                    <div>
                      <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Descrição</p>
                      <p className="text-[12px] text-muted-foreground leading-relaxed whitespace-pre-line">{item.description}</p>
                    </div>
                    {item.rationale && (
                      <div>
                        <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Justificativa</p>
                        <p className="text-[12px] text-muted-foreground leading-relaxed">{item.rationale}</p>
                      </div>
                    )}
                    {item.how_to && (
                      <div>
                        <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Como fazer</p>
                        <p className="text-[12px] text-muted-foreground leading-relaxed whitespace-pre-line">{item.how_to}</p>
                      </div>
                    )}
                    {item.expected_impact && (
                      <div>
                        <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Impacto esperado</p>
                        <p className="text-[12px] text-muted-foreground">{item.expected_impact}</p>
                      </div>
                    )}
                    {item.related_keywords?.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {item.related_keywords.map((kw, i) => <span key={i} className="px-2 py-0.5 rounded-full text-[9px] bg-primary/10 text-primary">{kw}</span>)}
                      </div>
                    )}
                    {item.type === 'criar_conteudo' && (
                      <button onClick={() => { const p = new URLSearchParams(); if (item.target_keyword) p.set('topic', item.target_keyword); if (item.title) p.set('title', item.title); if (item.subtype) p.set('format', item.subtype); p.set('actionId', item.id); router.push(`/editor?${p}`); }}
                        className="btn-primary flex items-center gap-2 px-4 py-2 text-[12px] w-fit mt-2">
                        <PenTool size={13} />Gerar artigo
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
