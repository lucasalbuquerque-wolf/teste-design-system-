'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Compass, Clock, CheckCircle2, Zap } from 'lucide-react';

interface Strategy {
  id: string; title: string; cycle_type: string; start_date: string; end_date: string;
  status: string; suggested_mix: Record<string, number> | null; created_at: string;
}

const formatLabels: Record<string, string> = { opinion: 'Opinião', howto: 'How-To', comparison: 'Comparativo', listicle: 'Listicle', glossary: 'Glossário', checklist: 'Checklist' };
const formatColors: Record<string, string> = { howto: 'bg-format-howto/20 text-format-howto', opinion: 'bg-format-opinion/20 text-format-opinion', comparison: 'bg-format-comparison/20 text-format-comparison', listicle: 'bg-format-listicle/20 text-format-listicle', glossary: 'bg-format-glossary/20 text-format-glossary', checklist: 'bg-format-checklist/20 text-format-checklist' };
const statusBadge: Record<string, { label: string; cls: string; icon: typeof Compass }> = {
  draft: { label: 'Rascunho', cls: 'bg-white/[0.04] text-muted-foreground', icon: Clock },
  active: { label: 'Ativa', cls: 'bg-success/15 text-success', icon: Zap },
  completed: { label: 'Concluída', cls: 'bg-text-muted/15 text-muted-foreground', icon: CheckCircle2 },
};

export default function StrategyList({ role }: { role: string }) {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('');
  const router = useRouter();
  const isAdmin = role === 'admin';

  useEffect(() => {
    fetch('/api/strategy').then(r => r.json()).then(d => { if (Array.isArray(d)) setStrategies(d); setLoading(false); });
  }, []);

  const filtered = filter ? strategies.filter(s => s.status === filter) : strategies;
  const active = strategies.find(s => s.status === 'active');
  const counts = { draft: strategies.filter(s => s.status === 'draft').length, active: strategies.filter(s => s.status === 'active').length, completed: strategies.filter(s => s.status === 'completed').length };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-muted-foreground font-mono uppercase tracking-wider">Estratégias</p>
        {isAdmin && (
          <button onClick={() => router.push('/strategy/new')}
            className="flex items-center gap-2 px-3 py-2 rounded-[10px] text-[12px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep hover:shadow-[0_0_20px_rgba(59, 130, 246,0.2)] transition-shadow">
            <Plus size={14} />Nova Estratégia
          </button>
        )}
      </div>

      {/* Active strategy highlight */}
      {active && (
        <div className="glass-card-glow p-5">
          <div className="flex items-center gap-2 mb-3">
            <Zap size={14} className="text-success" />
            <span className="text-[11px] font-mono text-success uppercase tracking-wider">Estratégia Ativa</span>
          </div>
          <h3 className="text-[15px] font-bold text-foreground mb-2">{active.title}</h3>
          <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-mono mb-3">
            <span>{active.cycle_type}</span>
            <span>{new Date(active.start_date).toLocaleDateString('pt-BR')} — {new Date(active.end_date).toLocaleDateString('pt-BR')}</span>
          </div>
          {active.suggested_mix && (
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(active.suggested_mix).filter(([, v]) => v > 0).map(([fmt, count]) => (
                <span key={fmt} className={`px-2 py-1 rounded-[6px] text-[10px] font-mono font-medium ${formatColors[fmt] || 'bg-white/[0.04] text-muted-foreground'}`}>
                  {formatLabels[fmt] || fmt} ×{count}
                </span>
              ))}
            </div>
          )}
          <button onClick={() => router.push(`/strategy/${active.id}`)}
            className="mt-3 text-[11px] text-primary hover:underline">Ver detalhes →</button>
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 rounded-[10px] w-fit">
        {[
          { key: '', label: 'Todas', count: strategies.length },
          { key: 'draft', label: 'Rascunho', count: counts.draft },
          { key: 'active', label: 'Ativas', count: counts.active },
          { key: 'completed', label: 'Concluídas', count: counts.completed },
        ].map(tab => (
          <button key={tab.key} onClick={() => setFilter(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${filter === tab.key ? 'bg-white/[0.10] text-white' : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'}`}>
            {tab.label} <span className="font-mono text-[10px] opacity-60">{tab.count}</span>
          </button>
        ))}
      </div>

      {/* Strategy list */}
      {loading ? (
        <p className="text-[12px] text-muted-foreground text-center py-8">Carregando...</p>
      ) : filtered.length === 0 ? (
        <div className="glass-card p-12 text-center">
          <Compass size={24} className="text-white/30 mx-auto mb-3" />
          <h3 className="text-[14px] font-semibold text-foreground mb-2">Nenhuma estratégia {filter ? `com status "${filter}"` : 'criada'}</h3>
          <p className="text-[13px] text-muted-foreground max-w-md mx-auto">
            {isAdmin ? 'Crie sua primeira estratégia para definir o mix de conteúdo.' : 'O admin precisa criar uma estratégia.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(s => {
            const badge = statusBadge[s.status] || statusBadge.draft;
            const BadgeIcon = badge.icon;
            return (
              <button key={s.id} onClick={() => router.push(`/strategy/${s.id}`)}
                className="w-full glass-card p-4 text-left hover:border-[rgba(59, 130, 246,0.2)] transition-all group">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">{s.title}</h4>
                  <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-mono ${badge.cls}`}>
                    <BadgeIcon size={10} />{badge.label}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground font-mono">
                  <span>{s.cycle_type}</span>
                  <span>{new Date(s.start_date).toLocaleDateString('pt-BR')} — {new Date(s.end_date).toLocaleDateString('pt-BR')}</span>
                </div>
                {s.suggested_mix && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {Object.entries(s.suggested_mix).filter(([, v]) => v > 0).map(([fmt, count]) => (
                      <span key={fmt} className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-medium border border-white/[0.06] ${formatColors[fmt] || 'bg-white/[0.04] text-muted-foreground'}`}>
                        {formatLabels[fmt] || fmt} ×{count}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
