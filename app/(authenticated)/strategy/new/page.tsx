'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Search, Zap, CalendarDays, ChevronDown, ArrowRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const cycleOptions = [
  { value: 'weekly', label: 'Semanal' },
  { value: 'biweekly', label: 'Quinzenal' },
  { value: 'monthly', label: 'Mensal' },
];

export default function NewStrategyPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'select' | 'diagnose' | 'full' | 'free'>('select');
  const [focus, setFocus] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [restrictions, setRestrictions] = useState('');
  const [focusWeight, setFocusWeight] = useState(30);
  const [cycleType, setCycleType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [articleCount, setArticleCount] = useState<number | ''>('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const now = new Date();
    setStartDate(now.toISOString().slice(0, 10));
    const end = new Date(now); end.setMonth(end.getMonth() + 1);
    setEndDate(end.toISOString().slice(0, 10));
  }, []);

  async function createAndGenerate() {
    setCreating(true); setError('');
    // Create strategy
    const title = mode === 'diagnose' ? `Diagnóstico — ${new Date().toLocaleDateString('pt-BR')}` : `Estratégia — ${new Date().toLocaleDateString('pt-BR')}`;
    const res = await fetch('/api/strategy', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title, cycle_type: cycleType || 'monthly',
        start_date: startDate, end_date: endDate,
        focus_input: focus || null, focus_weight: focusWeight,
        restrictions: restrictions || null, mode: 'cold_start',
      }),
    });
    const strategy = await res.json();
    if (strategy.error) { setError(strategy.error); setCreating(false); return; }

    // Generate strategy with AI
    const genRes = await fetch('/api/strategy/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ strategyId: strategy.id }),
    });
    const genData = await genRes.json();
    setCreating(false);
    if (genData.error) { setError(genData.error); return; }
    router.push(`/strategy/${strategy.id}`);
  }

  return (
    <div className="max-w-2xl space-y-6 page-enter">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => mode === 'select' ? router.push('/strategy') : setMode('select')}
          className="p-2 rounded-lg text-white/40 hover:text-white/80 hover:bg-white/[0.04] transition-colors">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h2 className="text-lg font-bold text-foreground">Nova Estratégia</h2>
          {mode === 'select' && <p className="text-[12px] text-muted-foreground">Escolha como deseja planejar seu conteúdo</p>}
        </div>
      </div>

      {error && (
        <Card style={{ borderLeft: '3px solid var(--destructive)' }}>
          <CardContent className="p-4 text-[12px] text-destructive">{error}</CardContent>
        </Card>
      )}

      {/* MODE SELECT */}
      {mode === 'select' && (
        <div className="space-y-3 stagger">
          {[
            { id: 'diagnose' as const, icon: Search, title: 'Diagnóstico', desc: 'Analise o estado atual do blog sem propor ações. Identifica gaps, keywords em queda, clusters incompletos.', badge: 'Análise' },
            { id: 'full' as const, icon: Zap, title: 'Estratégia Completa', desc: 'A engine define o plano completo baseado em dados: ciclo, mix de formatos, pautas específicas — tudo justificado.', badge: 'Recomendado' },
            { id: 'free' as const, icon: CalendarDays, title: 'Livre', desc: 'Crie slots manuais sem estratégia formal. Para artigos pontuais, reações a notícias, etc.', badge: 'Manual' },
          ].map(opt => (
            <Card key={opt.id}
              className={`cursor-pointer group transition-all hover:ring-1 hover:ring-primary/30 ${opt.id === 'full' ? 'glass-card-glow' : ''}`}
              onClick={() => opt.id === 'free' ? router.push('/calendar') : setMode(opt.id)}>
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      background: opt.id === 'full'
                        ? 'linear-gradient(135deg, rgba(59,130,246,0.25), rgba(139,92,246,0.15))'
                        : 'rgba(59,130,246,0.1)',
                      boxShadow: opt.id === 'full' ? '0 0 20px rgba(59,130,246,0.1)' : 'none',
                    }}>
                    <opt.icon size={20} className="text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-[14px] font-semibold text-foreground">{opt.title}</h3>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono uppercase tracking-wider ${
                        opt.id === 'full'
                          ? 'bg-primary/15 text-primary'
                          : 'bg-white/[0.06] text-white/40'
                      }`}>{opt.badge}</span>
                    </div>
                    <p className="text-[12px] text-muted-foreground leading-relaxed">{opt.desc}</p>
                  </div>
                  <ArrowRight size={16} className="text-white/20 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-3" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* DIAGNOSE or FULL STRATEGY */}
      {(mode === 'diagnose' || mode === 'full') && (
        <Card>
          <CardContent className="p-6 space-y-5">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ background: 'linear-gradient(135deg, rgba(59,130,246,0.2), rgba(139,92,246,0.12))' }}>
                {mode === 'diagnose' ? <Search size={18} className="text-primary" /> : <Zap size={18} className="text-primary" />}
              </div>
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {mode === 'diagnose' ? 'Diagnóstico do Blog' : 'Estratégia Completa'}
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  {mode === 'diagnose' ? 'A IA irá analisar seus dados do GSC' : 'A IA irá criar o plano editorial completo'}
                </p>
              </div>
            </div>

            {mode === 'full' && (
              <div>
                <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Foco (opcional)</label>
                <input value={focus} onChange={e => setFocus(e.target.value)}
                  placeholder="Ex: queremos focar em API oficial do WhatsApp"
                  className="w-full px-4 py-3 rounded-xl text-[13px]" />
              </div>
            )}

            {/* Advanced options */}
            <button onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors">
              <ChevronDown size={12} className={`transition-transform ${showAdvanced ? 'rotate-180' : ''}`} />
              Personalizar
            </button>

            {showAdvanced && (
              <div className="space-y-4 pl-4 border-l-2 border-primary/20 page-enter">
                <div>
                  <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Restrições</label>
                  <textarea value={restrictions} onChange={e => setRestrictions(e.target.value)} rows={2}
                    placeholder="Ex: Não criar comparativos neste ciclo"
                    className="w-full px-3 py-2 rounded-xl text-[12px] resize-y" />
                </div>
                {mode === 'full' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] text-muted-foreground font-mono uppercase tracking-wider">Peso do Foco</label>
                      <span className="text-[12px] font-mono text-primary font-bold">{focusWeight}%</span>
                    </div>
                    <input type="range" min="0" max="100" value={focusWeight} onChange={e => setFocusWeight(parseInt(e.target.value))}
                      className="w-full h-1.5 rounded-full appearance-none bg-white/[0.06] accent-[#3B82F6]" />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Artigos no ciclo</label>
                  <input type="number" min="1" max="50" value={articleCount} onChange={e => { const v = e.target.value; setArticleCount(v === '' ? '' : parseInt(v) || ''); }}
                    placeholder="Quantidade de artigos"
                    className="w-full px-3 py-2 rounded-xl text-[12px]" />
                  <p className="text-[9px] text-muted-foreground mt-1">
                    {(() => {
                      if (cycleType === 'weekly') return 'Recomendamos 1-2 artigos';
                      if (cycleType === 'biweekly') return 'Recomendamos 2-4 artigos';
                      if (cycleType === 'monthly') return 'Recomendamos 4-8 artigos';
                      if (startDate && endDate) {
                        const days = Math.round((new Date(endDate).getTime() - new Date(startDate).getTime()) / 86400000);
                        if (days > 0) {
                          const base = Math.round(days / 7 * 2);
                          const lo = Math.max(1, base - 1);
                          const hi = base + 1;
                          return `Recomendamos ${lo}-${hi} artigos (${days} dias)`;
                        }
                      }
                      return 'Recomendamos 4-8 artigos';
                    })()}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Ciclo</label>
                    <select value={cycleType} onChange={e => setCycleType(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[12px]">
                      <option value="">Automático</option>
                      {cycleOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Início</label>
                    <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[12px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-muted-foreground font-mono uppercase tracking-wider mb-1.5">Fim</label>
                    <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl text-[12px]" />
                  </div>
                </div>
              </div>
            )}

            <Button size="lg" className="w-full rounded-full gap-2" disabled={creating}
              onClick={createAndGenerate}>
              {creating ? <Loader2 size={16} className="animate-spin" /> : mode === 'diagnose' ? <Search size={16} /> : <Zap size={16} />}
              {creating ? 'Analisando com IA...' : mode === 'diagnose' ? 'Diagnosticar' : 'Gerar Estratégia'}
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
