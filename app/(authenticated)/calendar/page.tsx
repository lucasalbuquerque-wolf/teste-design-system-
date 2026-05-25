'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { getFormatLabel, getFormatBadge } from '@/lib/format-labels';

interface Slot {
  id: string;
  planned_date: string;
  format: string;
  suggested_topic: string | null;
  suggested_keyword: string | null;
  justification: string | null;
  status: string;
  article_id: string | null;
}

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab', 'Dom'];
const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Marco', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const STATUS_DOT: Record<string, string> = { planned: 'bg-muted-foreground', in_progress: 'bg-blue-400', done: 'bg-green-400', empty: 'bg-muted' };

export default function CalendarPage() {
  const router = useRouter();
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [strategyTitle, setStrategyTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSlot, setNewSlot] = useState({ planned_date: '', format: 'howto', suggested_topic: '', suggested_keyword: '' });

  const fetchSlots = useCallback(async () => {
    setLoading(true);
    const res = await fetch('/api/calendar');
    const d = await res.json();
    if (!d.error) {
      setSlots(d.slots || []);
      setStrategyTitle(d.strategy?.title || null);
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchSlots(); }, [fetchSlots]);

  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;

  const slotsByDate: Record<string, Slot[]> = {};
  for (const s of slots) {
    if (!slotsByDate[s.planned_date]) slotsByDate[s.planned_date] = [];
    slotsByDate[s.planned_date].push(s);
  }

  function dateStr(day: number) {
    return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  async function createSlot() {
    if (!newSlot.planned_date || !newSlot.format) return;
    await fetch('/api/calendar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(newSlot) });
    setShowAddModal(false);
    setNewSlot({ planned_date: '', format: 'howto', suggested_topic: '', suggested_keyword: '' });
    fetchSlots();
  }

  const monthSlotsCount = slots.filter(s => { const d = new Date(s.planned_date); return d.getFullYear() === year && d.getMonth() === month; }).length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => setCurrentMonth(new Date(year, month - 1, 1))} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card transition-colors">
            <ChevronLeft size={16} />
          </button>
          <h2 className="text-[17px] font-bold text-foreground min-w-[180px] text-center">{MONTH_NAMES[month]} {year}</h2>
          <button onClick={() => setCurrentMonth(new Date(year, month + 1, 1))} className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-card transition-colors">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="flex items-center gap-2">
          {strategyTitle && <span className="text-[10px] text-muted-foreground font-mono truncate max-w-[200px]">{strategyTitle}</span>}
          <button onClick={() => setShowAddModal(true)} className="btn-primary flex items-center gap-2 px-3 py-2 text-[12px]">
            <Plus size={14} />Slot Avulso
          </button>
        </div>
      </div>

      {loading ? (
        <div className="glass-card p-8"><div className="skeleton h-[400px]" /></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="grid grid-cols-7 border-b border-border">
            {WEEKDAYS.map(day => (
              <div key={day} className="px-2 py-2 text-[10px] font-mono font-medium text-muted-foreground uppercase tracking-wider text-center">{day}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: totalCells }).map((_, i) => {
              const day = i - firstDayOfWeek + 1;
              const valid = day >= 1 && day <= daysInMonth;
              const ds = valid ? dateStr(day) : '';
              const daySlots = valid ? (slotsByDate[ds] || []) : [];
              const isToday = valid && ds === new Date().toISOString().slice(0, 10);
              return (
                <div key={i} className={`min-h-[90px] p-1.5 border-b border-r border-border transition-colors ${valid ? 'hover:bg-card/50' : 'opacity-20'} ${daySlots.length > 0 ? 'cursor-pointer' : ''}`}
                  onClick={() => daySlots.length > 0 && setSelectedSlot(daySlots[0])}>
                  {valid && (<>
                    <span className={`text-[10px] font-mono ${isToday ? 'text-primary font-bold' : 'text-muted-foreground'}`}>{day}</span>
                    {daySlots.map(slot => (
                      <div key={slot.id} className="mt-1">
                        <div className="flex items-center gap-1">
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT[slot.status] || STATUS_DOT.empty}`} />
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono truncate ${getFormatBadge(slot.format)}`}>{getFormatLabel(slot.format)}</span>
                        </div>
                        {slot.suggested_topic && <p className="text-[9px] text-muted-foreground mt-0.5 line-clamp-2 leading-tight">{slot.suggested_topic}</p>}
                      </div>
                    ))}
                  </>)}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!loading && monthSlotsCount === 0 && (
        <p className="text-center text-[12px] text-muted-foreground py-2">
          {slots.length > 0 ? 'Nenhum artigo planejado para este mes' : (
            <>Crie uma <button onClick={() => router.push('/strategy/new')} className="text-primary hover:underline">estrategia</button> para popular</>
          )}
        </p>
      )}

      {/* Slot detail */}
      {selectedSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedSlot(null)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="relative glass-card-elevated p-6 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-semibold text-foreground">Detalhes do Slot</h3>
              <button onClick={() => setSelectedSlot(null)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
            </div>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-1 rounded-full text-[10px] font-mono ${getFormatBadge(selectedSlot.format)}`}>{getFormatLabel(selectedSlot.format)}</span>
                <span className={`w-2 h-2 rounded-full ${STATUS_DOT[selectedSlot.status] || STATUS_DOT.empty}`} />
                <span className="text-[10px] text-muted-foreground capitalize">{selectedSlot.status.replace('_', ' ')}</span>
              </div>
              <div><p className="text-[10px] font-mono text-muted-foreground uppercase">Data</p><p className="text-[13px] text-foreground">{new Date(selectedSlot.planned_date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}</p></div>
              {selectedSlot.suggested_topic && <div><p className="text-[10px] font-mono text-muted-foreground uppercase">Topico</p><p className="text-[13px] text-foreground">{selectedSlot.suggested_topic}</p></div>}
              {selectedSlot.suggested_keyword && <div><p className="text-[10px] font-mono text-muted-foreground uppercase">Keyword</p><p className="text-[12px] text-primary font-mono">{selectedSlot.suggested_keyword}</p></div>}
              {selectedSlot.justification && <div><p className="text-[10px] font-mono text-muted-foreground uppercase">Justificativa</p><p className="text-[12px] text-muted-foreground">{selectedSlot.justification}</p></div>}
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => {
                const p = new URLSearchParams();
                if (selectedSlot.suggested_topic) p.set('topic', selectedSlot.suggested_topic);
                if (selectedSlot.suggested_keyword) p.set('keyword', selectedSlot.suggested_keyword);
                p.set('format', selectedSlot.format);
                p.set('slotId', selectedSlot.id);
                router.push(`/editor?${p}`);
              }} className="btn-primary flex-1 py-2 text-[12px]">Criar Artigo</button>
              <button onClick={() => setSelectedSlot(null)} className="btn-secondary px-4 py-2 text-[12px]">Fechar</button>
            </div>
          </div>
        </div>
      )}

      {/* Add slot modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setShowAddModal(false)}>
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
          <div className="relative glass-card-elevated p-6 w-full max-w-sm space-y-4" onClick={e => e.stopPropagation()}>
            <h3 className="text-[14px] font-semibold text-foreground">Novo Slot Avulso</h3>
            <div className="space-y-3">
              <div><label className="block text-[10px] font-mono text-muted-foreground uppercase mb-1">Data</label>
                <input type="date" value={newSlot.planned_date} onChange={e => setNewSlot(p => ({ ...p, planned_date: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-[12px]" /></div>
              <div><label className="block text-[10px] font-mono text-muted-foreground uppercase mb-1">Formato</label>
                <select value={newSlot.format} onChange={e => setNewSlot(p => ({ ...p, format: e.target.value }))} className="w-full px-3 py-2 rounded-lg text-[12px]">
                  {['howto', 'opinion', 'comparison', 'listicle', 'glossary', 'checklist'].map(f => <option key={f} value={f}>{getFormatLabel(f)}</option>)}
                </select></div>
              <div><label className="block text-[10px] font-mono text-muted-foreground uppercase mb-1">Topico</label>
                <input value={newSlot.suggested_topic} onChange={e => setNewSlot(p => ({ ...p, suggested_topic: e.target.value }))} placeholder="Titulo ou tema" className="w-full px-3 py-2 rounded-lg text-[12px]" /></div>
              <div><label className="block text-[10px] font-mono text-muted-foreground uppercase mb-1">Keyword</label>
                <input value={newSlot.suggested_keyword} onChange={e => setNewSlot(p => ({ ...p, suggested_keyword: e.target.value }))} placeholder="Keyword principal" className="w-full px-3 py-2 rounded-lg text-[12px]" /></div>
            </div>
            <div className="flex gap-2">
              <button onClick={createSlot} className="btn-primary flex-1 py-2 text-[12px]">Criar</button>
              <button onClick={() => setShowAddModal(false)} className="btn-secondary px-4 py-2 text-[12px]">Cancelar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
