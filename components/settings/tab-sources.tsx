'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, ExternalLink, RefreshCw, FileText } from 'lucide-react';

interface Source { id: string; type: string; url?: string; label?: string; file_url?: string; file_name?: string; use_in_formats?: string[]; description?: string; is_active: boolean; last_crawled_at?: string; }
interface Link { id: string; type: string; url: string; title: string; cluster?: string; frequency: string; usage_count: number; is_active: boolean; }

export default function TabSources({ role }: { role: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'urls' | 'docs' | 'links'>('urls');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  const canEdit = role === 'admin' || role === 'editor';
  const canDelete = role === 'admin';

  useEffect(() => {
    fetch('/api/sources').then(r => r.json()).then(data => {
      setSources(data.sources || []);
      setLinks(data.links || []);
      setLoading(false);
    });
  }, []);

  async function addSource() {
    const body = subTab === 'links'
      ? { _table: 'link_library', type: form.linkType || 'internal', url: form.url, title: form.title, cluster: form.cluster, frequency: form.frequency || 'medium' }
      : { _table: 'knowledge_sources', type: subTab === 'urls' ? 'url' : 'document', url: form.url, label: form.label, description: form.description, use_in_formats: form.formats ? form.formats.split(',').map(f => f.trim()) : null };

    const res = await fetch('/api/sources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!data.error) {
      if (subTab === 'links') setLinks(prev => [data, ...prev]);
      else setSources(prev => [data, ...prev]);
      setShowAdd(false);
      setForm({});
    }
  }

  async function deleteItem(table: string, id: string) {
    await fetch('/api/sources', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table, id }) });
    if (table === 'link_library') setLinks(prev => prev.filter(l => l.id !== id));
    else setSources(prev => prev.filter(s => s.id !== id));
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;

  const urlSources = sources.filter(s => s.type === 'url');
  const docSources = sources.filter(s => s.type === 'document');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Base de Conhecimento & Links</h3>
        {canEdit && (
          <button onClick={() => setShowAdd(!showAdd)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep">
            <Plus size={12} />Adicionar
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-1 p-1 rounded-[10px] w-fit">
        {([['urls', `URLs (${urlSources.length})`], ['docs', `Docs (${docSources.length})`], ['links', `Links (${links.length})`]] as [string, string][]).map(([key, label]) => (
          <button key={key} onClick={() => { setSubTab(key as typeof subTab); setShowAdd(false); }}
            className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium transition-colors ${subTab === key ? 'bg-white/[0.10] text-foreground' : 'text-muted-foreground hover:text-muted-foreground'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="p-4 rounded-[10px] border border-primary/20 space-y-3">
          {subTab === 'urls' && (<>
            <input placeholder="URL (ex: https://umbler.com/sobre)" value={form.url || ''} onChange={e => setForm(p => ({ ...p, url: e.target.value }))}
              className="w-full px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
            <input placeholder="Label (ex: Página Institucional)" value={form.label || ''} onChange={e => setForm(p => ({ ...p, label: e.target.value }))}
              className="w-full px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
            <input placeholder="Formatos (ex: howto,opinion)" value={form.formats || ''} onChange={e => setForm(p => ({ ...p, formats: e.target.value }))}
              className="w-full px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
          </>)}
          {subTab === 'docs' && (
            <div className="text-center py-6">
              <FileText size={24} className="text-muted-foreground mx-auto mb-2" />
              <p className="text-[12px] text-muted-foreground">Upload de PDFs será implementado com Supabase Storage na próxima fase.</p>
            </div>
          )}
          {subTab === 'links' && (<>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="URL" value={form.url || ''} onChange={e => setForm(p => ({ ...p, url: e.target.value }))}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
              <input placeholder="Título" value={form.title || ''} onChange={e => setForm(p => ({ ...p, title: e.target.value }))}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="Cluster" value={form.cluster || ''} onChange={e => setForm(p => ({ ...p, cluster: e.target.value }))}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
              <select value={form.linkType || 'internal'} onChange={e => setForm(p => ({ ...p, linkType: e.target.value }))}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground">
                <option value="internal">Interno</option>
                <option value="external">Externo</option>
              </select>
              <select value={form.frequency || 'medium'} onChange={e => setForm(p => ({ ...p, frequency: e.target.value }))}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground">
                <option value="high">Alta</option>
                <option value="medium">Média</option>
                <option value="low">Baixa</option>
                <option value="never">Nunca</option>
              </select>
            </div>
          </>)}
          {subTab !== 'docs' && (
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setShowAdd(false); setForm({}); }} className="px-3 py-1.5 rounded-[8px] text-[11px] text-muted-foreground hover:bg-white/[0.04]">Cancelar</button>
              <button onClick={addSource} className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-primary">Salvar</button>
            </div>
          )}
        </div>
      )}

      {/* List */}
      <div className="space-y-2">
        {subTab === 'urls' && urlSources.map(s => (
          <div key={s.id} className="flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)] group">
            <div className="min-w-0">
              <p className="text-[12px] font-medium text-foreground truncate">{s.label || s.url}</p>
              <p className="text-[10px] text-muted-foreground truncate font-mono">{s.url}</p>
              {s.use_in_formats && <div className="flex gap-1 mt-1">{s.use_in_formats.map(f => <span key={f} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-primary/10 text-primary-mid">{f}</span>)}</div>}
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              <button className="p-1.5 rounded-[6px] text-primary-mid hover:bg-white/[0.04]"><RefreshCw size={12} /></button>
              <a href={s.url || '#'} target="_blank" rel="noreferrer" className="p-1.5 rounded-[6px] text-primary-mid hover:bg-white/[0.04]"><ExternalLink size={12} /></a>
              {canDelete && <button onClick={() => deleteItem('knowledge_sources', s.id)} className="p-1.5 rounded-[6px] text-error/60 hover:bg-error/10"><Trash2 size={12} /></button>}
            </div>
          </div>
        ))}
        {subTab === 'docs' && docSources.map(s => (
          <div key={s.id} className="flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)]">
            <div className="flex items-center gap-2">
              <FileText size={14} className="text-primary-mid" />
              <p className="text-[12px] text-foreground">{s.file_name || s.label || 'Documento'}</p>
            </div>
          </div>
        ))}
        {subTab === 'links' && links.map(l => (
          <div key={l.id} className="flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)] group">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="text-[12px] font-medium text-foreground truncate">{l.title}</p>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${l.type === 'internal' ? 'bg-primary/10 text-primary' : 'bg-primary-mid/10 text-primary-mid'}`}>{l.type}</span>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
                  l.frequency === 'high' ? 'bg-success/10 text-success' : l.frequency === 'never' ? 'bg-error/10 text-error' : 'bg-white/[0.04] text-muted-foreground'
                }`}>{l.frequency}</span>
              </div>
              <p className="text-[10px] text-muted-foreground truncate font-mono">{l.url}</p>
              {l.cluster && <span className="text-[10px] text-primary-deep">Cluster: {l.cluster}</span>}
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {canDelete && <button onClick={() => deleteItem('link_library', l.id)} className="p-1.5 rounded-[6px] text-error/60 hover:bg-error/10"><Trash2 size={12} /></button>}
            </div>
          </div>
        ))}
        {((subTab === 'urls' && urlSources.length === 0) || (subTab === 'docs' && docSources.length === 0) || (subTab === 'links' && links.length === 0)) && (
          <p className="text-center text-[12px] text-white/30 py-8">Nenhum item ainda.</p>
        )}
      </div>
    </div>
  );
}
