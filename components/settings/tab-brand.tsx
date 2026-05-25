'use client';

import { useState, useEffect } from 'react';
import { Save, Plus, X } from 'lucide-react';

export default function TabBrand({ role }: { role: string }) {
  const [brand, setBrand] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newColor, setNewColor] = useState('#000000');

  const isAdmin = role === 'admin';

  useEffect(() => {
    fetch('/api/brand').then(r => r.json()).then(data => {
      if (data) setBrand(data);
      setLoading(false);
    });
  }, []);

  async function save() {
    setSaving(true);
    const { id, ...body } = brand;
    await fetch('/api/brand', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    setSaving(false);
  }

  function updateArray(field: string, values: string[]) {
    setBrand(prev => ({ ...prev, [field]: values }));
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;

  const colorGroups = [
    { key: 'colors_primary', label: 'Cores Primárias' },
    { key: 'colors_secondary', label: 'Cores Secundárias' },
    { key: 'colors_accent', label: 'Cores Acento' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Identidade Visual</h3>
        {isAdmin && (
          <button onClick={save} disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep disabled:opacity-50">
            <Save size={12} />{saving ? 'Salvando...' : 'Salvar'}
          </button>
        )}
      </div>

      {/* Color pickers */}
      {colorGroups.map(group => {
        const colors = (brand[group.key] as string[]) || [];
        return (
          <div key={group.key}>
            <label className="block text-[11px] font-medium text-muted-foreground mb-2 uppercase tracking-wider font-mono">{group.label}</label>
            <div className="flex flex-wrap items-center gap-2">
              {colors.map((color, i) => (
                <div key={i} className="relative group">
                  <input type="color" value={color} onChange={e => { const c = [...colors]; c[i] = e.target.value; updateArray(group.key, c); }} disabled={!isAdmin}
                    className="w-10 h-10 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] cursor-pointer disabled:cursor-default" />
                  <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-[8px] font-mono text-muted-foreground">{color}</span>
                  {isAdmin && (
                    <button onClick={() => updateArray(group.key, colors.filter((_, j) => j !== i))}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-error/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <X size={8} />
                    </button>
                  )}
                </div>
              ))}
              {isAdmin && (
                <button onClick={() => updateArray(group.key, [...colors, newColor])}
                  className="w-10 h-10 rounded-[8px] border border-dashed border-[rgba(59, 130, 246,0.15)] flex items-center justify-center text-muted-foreground hover:border-primary/30 hover:text-primary transition-colors">
                  <Plus size={14} />
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* Fonts */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Tipografia</label>
        <select value={((brand.fonts as string[]) || [])[0] || ''} onChange={e => setBrand(prev => ({ ...prev, fonts: [e.target.value] }))} disabled={!isAdmin}
          className="w-full px-3 py-2 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground disabled:opacity-60">
          <option value="">Selecione...</option>
          <option value="DM Sans">DM Sans</option>
          <option value="Inter">Inter</option>
          <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
          <option value="Outfit">Outfit</option>
        </select>
      </div>

      {/* Logo URL */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Logo URL</label>
        <input value={(brand.logo_url as string) || ''} onChange={e => setBrand(prev => ({ ...prev, logo_url: e.target.value }))} disabled={!isAdmin}
          placeholder="https://... ou upload via Supabase Storage"
          className="w-full px-3 py-2 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 disabled:opacity-60" />
      </div>

      {/* Reference images */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">
          Imagens de Referência ({((brand.reference_images as string[]) || []).length}/10)
        </label>
        <div className="text-[12px] text-muted-foreground p-4 rounded-[10px] border border-dashed border-[rgba(59, 130, 246,0.1)] text-center">
          Upload de imagens será implementado com Supabase Storage.
        </div>
      </div>

      {/* Ideogram prompt */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Prompt Base Ideogram</label>
        <textarea value={(brand.ideogram_base_prompt as string) || ''} onChange={e => setBrand(prev => ({ ...prev, ideogram_base_prompt: e.target.value }))} disabled={!isAdmin} rows={3}
          placeholder="Ex: Dark teal corporate style, minimal, professional, Umbler brand colors..."
          className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 disabled:opacity-60 resize-y" />
      </div>

      {/* Image rules */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Regras de Imagem por Contexto</label>
        <div className="space-y-2">
          {['Featured Image', 'Diagrama/Fluxo', 'Screenshot', 'Infográfico'].map(ctx => (
            <div key={ctx} className="flex items-center gap-3 p-2 rounded-[8px]">
              <span className="text-[11px] text-muted-foreground w-28">{ctx}</span>
              <select disabled={!isAdmin} className="flex-1 px-2 py-1 rounded-[6px] bg-bg-page border border-[rgba(59, 130, 246,0.08)] text-[11px] text-foreground disabled:opacity-60">
                <option value="ideogram">Ideogram (AI)</option>
                <option value="svg">SVG/HTML gerado</option>
                <option value="manual">Manual (upload)</option>
              </select>
            </div>
          ))}
        </div>
      </div>

      {/* SVG style */}
      <div>
        <label className="block text-[11px] font-medium text-muted-foreground mb-1.5 uppercase tracking-wider font-mono">Estilo SVG/Diagramas</label>
        <textarea value={(brand.svg_style_rules as string) || ''} onChange={e => setBrand(prev => ({ ...prev, svg_style_rules: e.target.value }))} disabled={!isAdmin} rows={3}
          placeholder="Ex: Use cores da paleta Umbler, cantos arredondados, fundo transparente..."
          className="w-full px-3 py-2 rounded-[10px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 disabled:opacity-60 resize-y" />
      </div>
    </div>
  );
}
