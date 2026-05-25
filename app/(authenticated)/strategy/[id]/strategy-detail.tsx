'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Zap, Clock, CheckCircle2, Loader2, RefreshCw, FileText, Download, Trash2, AlertTriangle } from 'lucide-react';

interface Slot {
  id: string; planned_date: string; format: string; suggested_topic: string | null;
  suggested_keyword: string | null; justification: string | null; status: string;
  article: { id: string; title: string; status: string; perf_ctr: number } | null;
}

const formatColors: Record<string, string> = { howto: 'bg-format-howto/20 text-format-howto', opinion: 'bg-format-opinion/20 text-format-opinion', comparison: 'bg-format-comparison/20 text-format-comparison', listicle: 'bg-format-listicle/20 text-format-listicle', glossary: 'bg-format-glossary/20 text-format-glossary', checklist: 'bg-format-checklist/20 text-format-checklist' };
const statusBadge: Record<string, string> = { draft: 'bg-white/[0.04] text-muted-foreground', active: 'bg-success/15 text-success', completed: 'bg-text-muted/15 text-muted-foreground' };

export default function StrategyDetail({ strategy: initial, slots, role }: { strategy: Record<string, unknown>; slots: Slot[]; role: string }) {
  const router = useRouter();
  const [strategy, setStrategy] = useState(initial);
  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [report, setReport] = useState<Record<string, unknown> | null>((strategy.completion_report as Record<string, unknown>) || null);
  const [generatedSlots, setGeneratedSlots] = useState<Slot[]>([]);
  const [error, setError] = useState('');
  const [considerations, setConsiderations] = useState('');
  const [showEdit, setShowEdit] = useState(false);
  const [editMix, setEditMix] = useState<Record<string, number>>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = role === 'admin';
  const stStatus = strategy.status as string;
  const stTitle = strategy.title as string;
  const stCycleType = strategy.cycle_type as string;
  const stStartDate = strategy.start_date as string;
  const stEndDate = strategy.end_date as string;
  const stFocusInput = (strategy.focus_input as string) || '';
  const stFocusWeight = (strategy.focus_weight as number) || 30;
  const stRestrictions = (strategy.restrictions as string) || '';
  const stJustification = (strategy.mix_justification as string) || '';
  const mix = (strategy.suggested_mix as Record<string, number>) || {};
  const analysis = (strategy.data_snapshot as Record<string, string>) || {};

  async function generate() {
    setGenerating(true); setError('');
    const res = await fetch('/api/strategy/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ strategyId: strategy.id, considerations: considerations || undefined }) });
    const data = await res.json();
    setGenerating(false);
    if (data.error) { setError(data.error); return; }
    setStrategy(prev => ({ ...prev, suggested_mix: data.suggested_mix, mix_justification: data.mix_justification, data_snapshot: data.analysis, competitor_analysis: data.competitor_analysis }));
    setGeneratedSlots(data.slots || []);
  }

  async function approve() {
    setApproving(true); setError('');
    const slotsToCreate = generatedSlots.length > 0 ? generatedSlots : [];
    const res = await fetch('/api/strategy/approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ strategyId: strategy.id, slots: slotsToCreate }) });
    const data = await res.json();
    setApproving(false);
    if (data.error) { setError(data.error); return; }
    setStrategy(prev => ({ ...prev, status: 'active' }));
    router.refresh();
  }

  async function generateReport() {
    setReporting(true); setError('');
    const res = await fetch('/api/strategy/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ strategyId: strategy.id }) });
    const data = await res.json();
    setReporting(false);
    if (data.error) { setError(data.error); return; }
    setReport(data);
    setStrategy(prev => ({ ...prev, status: 'completed' }));
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/strategy')} className="p-1.5 rounded-[8px] text-muted-foreground hover:bg-white/[0.04]"><ArrowLeft size={16} /></button>
          <div>
            <h2 className="text-[17px] font-bold text-foreground">{stTitle}</h2>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-mono mt-0.5">
              <span>{stCycleType}</span>
              <span>{new Date(stStartDate).toLocaleDateString('pt-BR')} — {new Date(stEndDate).toLocaleDateString('pt-BR')}</span>
            </div>
          </div>
        </div>
        <span className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono ${statusBadge[stStatus] || ''}`}>
          {stStatus === 'active' ? <Zap size={10} /> : stStatus === 'completed' ? <CheckCircle2 size={10} /> : <Clock size={10} />}
          {stStatus === 'active' ? 'Ativa' : stStatus === 'completed' ? 'Concluída' : 'Rascunho'}
        </span>
      </div>

      {error && <div className="p-3 rounded-[10px] bg-error/10 border border-error/20 text-[12px] text-error">{error}</div>}

      {/* Config summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stFocusInput && (
          <div className="glass-card p-4">
            <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Foco</p>
            <p className="text-[12px] text-muted-foreground">{stFocusInput}</p>
            <p className="text-[10px] text-primary font-mono mt-1">Peso: {stFocusWeight}%</p>
          </div>
        )}
        {stRestrictions && (
          <div className="glass-card p-4">
            <p className="text-[10px] font-mono text-muted-foreground uppercase mb-1">Restrições</p>
            <p className="text-[12px] text-muted-foreground">{stRestrictions}</p>
          </div>
        )}
        {Object.keys(mix).length > 0 && (
          <div className="glass-card p-4">
            <p className="text-[10px] font-mono text-muted-foreground uppercase mb-2">Mix de Conteúdo</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(mix).filter(([, v]) => v > 0).map(([fmt, count]) => (
                <span key={fmt} className={`px-2 py-1 rounded-[6px] text-[10px] font-mono font-medium ${formatColors[fmt] || 'bg-white/[0.04] text-muted-foreground'}`}>
                  {fmt} ×{count}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Analysis */}
      {Object.keys(analysis).length > 0 && (
        <div className="glass-card p-5 space-y-4">
          <h3 className="text-[13px] font-semibold text-foreground">Análise (Framework 4 Variáveis)</h3>
          {Object.entries(analysis).map(([key, val]) => (
            <div key={key}>
              <p className="text-[10px] font-mono text-primary uppercase mb-1.5">{key.replace(/_/g, ' ')}</p>
              <FormattedText text={val} />
            </div>
          ))}
        </div>
      )}

      {/* Justification */}
      {stJustification && (
        <div className="glass-card p-5">
          <h3 className="text-[13px] font-semibold text-foreground mb-2">Justificativa</h3>
          <p className="text-[12px] text-muted-foreground leading-relaxed whitespace-pre-line">{stJustification}</p>
        </div>
      )}

      {/* Generated/existing slots */}
      {(generatedSlots.length > 0 || slots.length > 0) && (
        <div className="glass-card p-5">
          <h3 className="text-[13px] font-semibold text-foreground mb-3">
            {stStatus === 'draft' ? 'Pautas Sugeridas' : 'Calendário do Ciclo'} ({(generatedSlots.length || slots.length)})
          </h3>
          <div className="space-y-2">
            {(generatedSlots.length > 0 ? generatedSlots : slots).map((slot, i) => (
              <div key={slot.id || i} className="flex items-center gap-3 p-3 rounded-[8px] border border-[rgba(59, 130, 246,0.04)]">
                <span className="text-[10px] font-mono text-white/30 w-16 shrink-0">{new Date(slot.planned_date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono shrink-0 ${formatColors[slot.format] || ''}`}>{slot.format}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-foreground truncate">{slot.suggested_topic || '—'}</p>
                  {slot.suggested_keyword && <p className="text-[9px] text-muted-foreground font-mono">kw: {slot.suggested_keyword}</p>}
                </div>
                {slot.article && (
                  <button onClick={() => router.push(`/editor/${slot.article!.id}`)}
                    className="flex items-center gap-1 px-2 py-0.5 rounded text-[9px] text-primary bg-primary/5 hover:bg-primary/10 shrink-0">
                    <FileText size={9} />Abrir
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Considerations for regeneration */}
      {isAdmin && stStatus === 'draft' && Object.keys(mix).length > 0 && (
        <div className="glass-card p-4 space-y-3">
          <label className="block text-[11px] font-mono text-muted-foreground uppercase tracking-wider">Considerações para a próxima geração</label>
          <textarea value={considerations} onChange={e => setConsiderations(e.target.value)} rows={3}
            placeholder="Ex: focar mais em TOFU, reduzir artigos de opinião, priorizar cluster WhatsApp Business, aumentar how-tos..."
            className="w-full px-3 py-2 rounded-[10px] text-[12px] resize-y" />
        </div>
      )}

      {/* Edit modal */}
      {showEdit && (
        <div className="glass-card p-5 space-y-4">
          <h4 className="text-[13px] font-semibold text-foreground">Editar Mix de Formatos</h4>
          <div className="grid grid-cols-3 gap-3">
            {['opinion', 'howto', 'comparison', 'listicle', 'glossary', 'checklist'].map(fmt => (
              <div key={fmt}>
                <label className="block text-[10px] font-mono text-muted-foreground mb-1 capitalize">{fmt}</label>
                <input type="number" min="0" max="20" value={editMix[fmt] || 0}
                  onChange={e => setEditMix(prev => ({ ...prev, [fmt]: parseInt(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-[8px] text-[12px]" />
              </div>
            ))}
          </div>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowEdit(false)} className="px-3 py-1.5 rounded-[8px] text-[11px] text-muted-foreground">Cancelar</button>
            <button onClick={async () => {
              await fetch('/api/strategy', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: strategy.id, suggested_mix: editMix }) });
              setStrategy(prev => ({ ...prev, suggested_mix: editMix }));
              setShowEdit(false);
            }} className="btn-primary px-4 py-1.5 text-[11px]">Salvar</button>
          </div>
        </div>
      )}

      {/* Admin actions */}
      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          {stStatus === 'draft' && !Object.keys(mix).length && (
            <button onClick={generate} disabled={generating}
              className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px] disabled:opacity-50">
              {generating ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
              {generating ? 'Gerando estratégia...' : 'Gerar com IA'}
            </button>
          )}
          {stStatus === 'draft' && Object.keys(mix).length > 0 && (
            <>
              <button onClick={approve} disabled={approving}
                className="btn-primary flex items-center gap-2 px-4 py-2.5 text-[12px] disabled:opacity-50">
                {approving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                {approving ? 'Criando slots...' : 'Aprovar e Criar Calendário'}
              </button>
              <button onClick={() => { setEditMix({ ...mix }); setShowEdit(!showEdit); }}
                className="btn-secondary flex items-center gap-2 px-4 py-2.5 text-[12px]">
                Editar
              </button>
              <button onClick={generate} disabled={generating}
                className="btn-secondary flex items-center gap-2 px-4 py-2.5 text-[12px] disabled:opacity-50">
                <RefreshCw size={14} />Regerar
              </button>
            </>
          )}
          {stStatus === 'active' && (
            <button onClick={generateReport} disabled={reporting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-[10px] text-[12px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
              {reporting ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
              {reporting ? 'Gerando relatório...' : 'Concluir e Gerar Relatório'}
            </button>
          )}

          {/* Delete button — always visible for admin */}
          <button onClick={() => setConfirmDelete(true)}
            className="flex items-center gap-2 px-4 py-2.5 text-[12px] font-medium text-destructive hover:bg-destructive/10 rounded-[10px] border border-destructive/20 transition-colors">
            <Trash2 size={14} />Excluir
          </button>
        </div>
      )}

      {/* Delete confirmation dialog */}
      {confirmDelete && (
        <div className="glass-card p-5 space-y-3 border-destructive/30">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-destructive" />
            <h4 className="text-[13px] font-semibold text-foreground">Excluir estratégia?</h4>
          </div>
          <p className="text-[12px] text-muted-foreground">
            Isso vai excluir permanentemente a estratégia <strong>"{stTitle}"</strong> e todos os slots do calendário associados. Artigos já gerados não serão afetados.
          </p>
          <div className="flex gap-2 justify-end">
            <button onClick={() => setConfirmDelete(false)}
              className="btn-secondary px-4 py-2 text-[11px]">
              Cancelar
            </button>
            <button onClick={async () => {
              setDeleting(true);
              const res = await fetch('/api/strategy', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: strategy.id }) });
              const data = await res.json();
              setDeleting(false);
              if (data.error) { setError(data.error); setConfirmDelete(false); return; }
              router.push('/strategy');
            }} disabled={deleting}
              className="flex items-center gap-2 px-4 py-2 text-[11px] font-semibold text-white bg-destructive hover:bg-destructive/90 rounded-full disabled:opacity-50 transition-colors">
              {deleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
              {deleting ? 'Excluindo...' : 'Sim, excluir'}
            </button>
          </div>
        </div>
      )}

      {/* Completion report */}
      {report && (
        <div className="glass-card-elevated p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-foreground">Relatório de Período</h3>
            <button onClick={() => { const el = document.getElementById('report-content'); if (el) { const w = window.open(); w?.document.write(`<html><head><title>Relatório</title><style>body{font-family:sans-serif;max-width:800px;margin:2rem auto;padding:1rem;}</style></head><body>${el.innerHTML}</body></html>`); w?.print(); } }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[10px] font-medium text-muted-foreground border border-[rgba(59, 130, 246,0.08)] hover:border-primary/20">
              <Download size={11} />Exportar PDF
            </button>
          </div>
          <div id="report-content" className="space-y-4">
            {report.summary ? <p className="text-[12px] text-muted-foreground leading-relaxed whitespace-pre-line">{String(report.summary)}</p> : null}
            {(report.planned_vs_executed as Record<string, number>) && (
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Planejado', value: (report.planned_vs_executed as Record<string, number>).planned },
                  { label: 'Executado', value: (report.planned_vs_executed as Record<string, number>).executed },
                  { label: 'Taxa', value: `${(report.planned_vs_executed as Record<string, number>).completion_rate}%` },
                ].map(m => (
                  <div key={m.label} className="p-3 rounded-[10px]">
                    <p className="text-[10px] font-mono text-muted-foreground">{m.label}</p>
                    <p className="text-[20px] font-bold text-foreground">{String(m.value)}</p>
                  </div>
                ))}
              </div>
            )}
            {(report.patterns as string[])?.length > 0 && (
              <div>
                <p className="text-[11px] font-mono text-muted-foreground uppercase mb-1">Padrões Identificados</p>
                {(report.patterns as string[]).map((p, i) => <p key={i} className="text-[12px] text-muted-foreground pl-3 border-l-2 border-primary/20 mb-1">{p}</p>)}
              </div>
            )}
            {(report.recommendations as string[])?.length > 0 && (
              <div>
                <p className="text-[11px] font-mono text-muted-foreground uppercase mb-1">Recomendações</p>
                {(report.recommendations as string[]).map((r, i) => <p key={i} className="text-[12px] text-primary pl-3 border-l-2 border-primary/30 mb-1">{r}</p>)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Formatted text: renders numbered items, bold headers, lists ── */
function FormattedText({ text }: { text: string }) {
  if (!text || typeof text !== 'string') return null;
  const textStr = String(text);
  // Split by numbered patterns like (1), (2) or 1., 2.
  const parts = textStr.split(/(?=\(\d+\))|(?=\n\d+\.\s)/);
  return (
    <div className="space-y-2">
      {parts.map((part, i) => {
        const trimmed = part.trim();
        if (!trimmed) return null;
        // Highlight UPPERCASE HEADERS followed by ":"
        const highlighted = trimmed.replace(
          /([A-ZÁÉÍÓÚÂÊÔÀÃÕÇ][A-ZÁÉÍÓÚÂÊÔÀÃÕÇ\s/]{3,}):/g,
          '<strong class="text-foreground">$&</strong>'
        );
        // Detect if it starts with a number pattern
        const isNumbered = /^\(\d+\)|^\d+\.\s/.test(trimmed);
        return (
          <div key={i} className={isNumbered ? 'pl-3 border-l-2 border-primary/20' : ''}>
            <p className="text-[12px] text-muted-foreground leading-relaxed"
              dangerouslySetInnerHTML={{ __html: highlighted.replace(/\n—\s/g, '<br/>— ') }} />
          </div>
        );
      })}
    </div>
  );
}
