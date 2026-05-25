'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Sparkles, Search, FileUp, ChevronDown, Clock, ArrowRight, Compass, PenTool, Plus } from 'lucide-react';
import type { ArticleFormat } from '@/types';
import { getFormatLabel, getFormatBadge } from '@/lib/format-labels';
import { cn } from '@/lib/utils';
import GenerationSteps from '@/components/editor/generation-steps';
import DriftBanner from '@/components/editor/drift-banner';

import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

interface Slot {
  id: string; planned_date: string; format: string; suggested_topic: string | null;
  suggested_keyword: string | null; status: string; justification: string | null;
}
interface Draft { id: string; title: string; format: string; status: string; updated_at: string; }

const formats: { value: ArticleFormat; label: string }[] = [
  { value: 'opinion', label: 'Opinião' }, { value: 'howto', label: 'How-To' },
  { value: 'comparison', label: 'Comparativo' }, { value: 'listicle', label: 'Listicle' },
  { value: 'glossary', label: 'Glossário' }, { value: 'checklist', label: 'Checklist' },
];

export default function EditorHome({ role, slots, drafts }: { role: string; slots: Slot[]; drafts: Draft[] }) {
  const [mode, setMode] = useState<'main' | 'auto' | 'manual' | 'generating'>('main');
  const [manualTopic, setManualTopic] = useState('');
  const [manualFormat, setManualFormat] = useState<ArticleFormat>('howto');
  const [manualKeyword, setManualKeyword] = useState('');
  const [manualSource, setManualSource] = useState('');
  const [showManualAdvanced, setShowManualAdvanced] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [error, setError] = useState('');
  const router = useRouter();
  const canGenerate = role === 'admin' || role === 'editor';
  const nextSlot = slots[0];

  async function generate(params: { topic: string; format: string; keyword?: string; sourceNews?: string; slotId?: string }) {
    setMode('generating'); setCompletedSteps([]); setError('');
    const steps = ['research', 'generation', 'images', 'validation', 'evaluation'];
    const interval = setInterval(() => {
      setCompletedSteps(prev => prev.length < steps.length ? [...prev, steps[prev.length]] : prev);
    }, 8000);
    try {
      const res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(params) });
      clearInterval(interval); setCompletedSteps(steps);
      const data = await res.json();
      if (data.error) { setError(data.error); setMode('main'); return; }
      setTimeout(() => router.push(`/editor/${data.article.id}`), 500);
    } catch (err) { clearInterval(interval); setError(err instanceof Error ? err.message : 'Erro'); setMode('main'); }
  }

  if (mode === 'generating') return <GenerationSteps completedSteps={completedSteps} />;

  return (
    <div className="space-y-6 page-enter">
      {/* Error banner */}
      {error && (
        <Card style={{ borderLeft: '3px solid var(--destructive)' }}>
          <CardContent className="p-4 text-[12px] text-destructive">{error}</CardContent>
        </Card>
      )}

      {mode === 'main' && <DriftBanner format={nextSlot?.format || 'howto'} />}

      {/* ═══ MAIN VIEW ═══ */}
      {mode === 'main' && (
        <div className="stagger">
          {/* ── Primary action card ── */}
          {nextSlot && canGenerate ? (
            <Card className="glass-card-glow">
              <CardContent className="p-8">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center"
                    style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.15))', boxShadow: '0 0 20px rgba(59,130,246,0.1)' }}>
                    <Sparkles size={20} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider mb-0.5">Próximo artigo</p>
                    <span className={cn('px-2 py-0.5 rounded-full text-[9px] font-mono', getFormatBadge(nextSlot.format))}>
                      {getFormatLabel(nextSlot.format)}
                    </span>
                  </div>
                </div>
                <h2 className="text-xl font-bold text-foreground mb-2">{nextSlot.suggested_topic || 'Artigo planejado'}</h2>
                {nextSlot.suggested_keyword && (
                  <p className="text-[12px] text-primary/70 font-mono mb-1">
                    <span className="text-muted-foreground">Keyword:</span> {nextSlot.suggested_keyword}
                  </p>
                )}
                {nextSlot.justification && <p className="text-[12px] text-muted-foreground mb-5 leading-relaxed">{nextSlot.justification}</p>}
                <Button size="lg" className="rounded-full px-8 gap-2"
                  onClick={() => generate({ topic: nextSlot.suggested_topic || 'Artigo planejado', format: nextSlot.format, keyword: nextSlot.suggested_keyword || undefined, slotId: nextSlot.id })}>
                  <Sparkles size={15} /> Gerar Artigo
                </Button>
              </CardContent>
            </Card>
          ) : (
            /* ── Empty state ── */
            <Card>
              <CardContent className="py-16 px-8 text-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-5"
                  style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.15), rgba(139,92,246,0.10))', boxShadow: '0 0 30px rgba(59,130,246,0.08)' }}>
                  <PenTool size={28} className="text-primary" />
                </div>
                <h3 className="text-lg font-semibold text-foreground mb-2">
                  {slots.length === 0 ? 'Nenhuma estratégia ativa' : 'Todos os slots concluídos'}
                </h3>
                <p className="text-sm text-muted-foreground max-w-md mx-auto mb-8 leading-relaxed">
                  {slots.length === 0 ? 'Crie uma estratégia para popular o calendário, ou gere um artigo avulso.' : 'Parabéns! Crie uma nova estratégia para o próximo ciclo.'}
                </p>
                <div className="flex gap-4 justify-center">
                  <Button size="lg" onClick={() => router.push('/strategy/new')}
                    className="gap-2 rounded-full px-6">
                    <Compass size={16} />Criar Estratégia
                  </Button>
                  {canGenerate && (
                    <Button size="lg" onClick={() => setMode('manual')}
                      className="gap-2 rounded-full px-6">
                      <Plus size={16} />Artigo Avulso
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* ── Quick actions ── */}
          {canGenerate && nextSlot && (
            <div className="flex gap-2 mt-4">
              <Card className="flex-1 cursor-pointer group transition-all hover:ring-1 hover:ring-primary/20"
                onClick={() => setMode('auto')}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                    <Search size={14} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-foreground">Pesquisar pauta</p>
                    <p className="text-[10px] text-muted-foreground">Buscar trends automaticamente</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="flex-1 cursor-pointer group transition-all hover:ring-1 hover:ring-primary/20"
                onClick={() => setMode('manual')}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 group-hover:bg-primary/15 transition-colors">
                    <FileUp size={14} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-foreground">Criar manualmente</p>
                    <p className="text-[10px] text-muted-foreground">Definir tema e formato</p>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* ── All planned slots ── */}
          {slots.length > 1 && canGenerate && (
            <div className="mt-6">
              <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider mb-3">Todos os slots planejados ({slots.length})</p>
              <Card>
                <div className="divide-y divide-white/[0.06]">
                  {slots.map((slot, i) => (
                    <div key={slot.id} className="flex items-center gap-3 px-5 py-3 hover:bg-white/[0.03] transition-colors">
                      <div className="w-16 shrink-0">
                        <p className="text-[10px] font-mono text-muted-foreground">{new Date(slot.planned_date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</p>
                        {i === 0 && <span className="text-[8px] font-mono text-primary">Proximo</span>}
                      </div>
                      <span className={cn('px-2 py-0.5 rounded-full text-[9px] font-mono shrink-0', getFormatBadge(slot.format))}>
                        {getFormatLabel(slot.format)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] text-foreground/80 truncate">{slot.suggested_topic || 'Sem tema definido'}</p>
                        {slot.suggested_keyword && <p className="text-[10px] text-muted-foreground font-mono">kw: {slot.suggested_keyword}</p>}
                      </div>
                      <Button size="sm" variant="outline" className="rounded-full text-[10px] gap-1 shrink-0"
                        onClick={() => generate({ topic: slot.suggested_topic || 'Artigo planejado', format: slot.format, keyword: slot.suggested_keyword || undefined, slotId: slot.id })}>
                        <Sparkles size={11} />Gerar
                      </Button>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {/* ── Recent drafts ── */}
          {drafts.length > 0 && (
            <div className="mt-6">
              <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider mb-3">Rascunhos recentes</p>
              <Card>
                <div className="divide-y divide-white/[0.06]">
                  {drafts.map(d => (
                    <button key={d.id} onClick={() => router.push(`/editor/${d.id}`)}
                      className="w-full flex items-center gap-3 px-5 py-3.5 hover:bg-white/[0.03] transition-colors text-left group first:rounded-t-xl last:rounded-b-xl">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0">
                        <Clock size={13} className="text-muted-foreground" />
                      </div>
                      <span className="text-[13px] text-foreground/80 truncate flex-1 group-hover:text-foreground transition-colors">{d.title}</span>
                      <span className={cn('px-2.5 py-0.5 rounded-full text-[9px] font-mono shrink-0', getFormatBadge(d.format))}>
                        {getFormatLabel(d.format)}
                      </span>
                      <ArrowRight size={14} className="text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                    </button>
                  ))}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* ═══ AUTO SEARCH MODE ═══ */}
      {mode === 'auto' && (
        <div className="space-y-4 page-enter">
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setMode('main')}>
            ← Voltar
          </Button>
          <Card>
            <CardContent className="p-8 text-center">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Search size={20} className="text-primary" />
              </div>
              <h3 className="text-base font-semibold text-foreground mb-2">Pesquisa automática</h3>
              <p className="text-sm text-muted-foreground mb-5">Selecione o formato e a engine pesquisará trends recentes.</p>
              <div className="flex flex-wrap gap-2 justify-center mb-6">
                {formats.map(f => (
                  <Button key={f.value} variant={manualFormat === f.value ? 'default' : 'outline'}
                    size="sm" className="rounded-full"
                    onClick={() => setManualFormat(f.value)}>
                    {f.label}
                  </Button>
                ))}
              </div>
              <Button size="lg" className="rounded-full px-8 gap-2"
                onClick={() => generate({ topic: `Pesquisa automática de trends para formato ${manualFormat}`, format: manualFormat })}>
                <Sparkles size={15} /> Pesquisar e Gerar
              </Button>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ═══ MANUAL MODE ═══ */}
      {mode === 'manual' && (
        <div className="space-y-4 page-enter">
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setMode('main')}>
            ← Voltar
          </Button>
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <PenTool size={18} className="text-primary" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-foreground">Criar artigo manualmente</h3>
                  <p className="text-[11px] text-muted-foreground">Defina o tema, formato e keyword</p>
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Tema / Pauta *</label>
                <textarea value={manualTopic} onChange={e => setManualTopic(e.target.value)} rows={3}
                  placeholder="Cole uma URL de notícia, descreva o tema, ou defina a pauta..."
                  className="w-full px-4 py-3 rounded-xl text-[13px] resize-y" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Formato *</label>
                  <select value={manualFormat} onChange={e => setManualFormat(e.target.value as ArticleFormat)}
                    className="w-full px-3 py-2.5 rounded-xl text-[12px]">
                    {formats.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Keyword</label>
                  <input value={manualKeyword} onChange={e => setManualKeyword(e.target.value)} placeholder="chatbot whatsapp"
                    className="w-full px-3 py-2.5 rounded-xl text-[12px]" />
                </div>
              </div>

              <button onClick={() => setShowManualAdvanced(!showManualAdvanced)}
                className="text-[11px] text-muted-foreground hover:text-foreground flex items-center gap-1.5 transition-colors">
                <ChevronDown size={12} className={cn('transition-transform', showManualAdvanced && 'rotate-180')} />
                Opções avançadas
              </button>
              {showManualAdvanced && (
                <div className="page-enter">
                  <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Fonte / Notícia</label>
                  <input value={manualSource} onChange={e => setManualSource(e.target.value)} placeholder="https://..."
                    className="w-full px-3 py-2.5 rounded-xl text-[12px]" />
                </div>
              )}

              <Button size="lg" className="w-full rounded-full gap-2" disabled={!manualTopic.trim()}
                onClick={() => generate({ topic: manualTopic, format: manualFormat, keyword: manualKeyword || undefined, sourceNews: manualSource || undefined })}>
                <Sparkles size={15} /> Gerar Artigo
              </Button>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
