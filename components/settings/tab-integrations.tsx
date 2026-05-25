'use client';

import { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader2, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

interface ConnectionStatus { ok: boolean; error?: string }

export default function TabIntegrations({ role }: { role: string }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, ConnectionStatus | 'testing'>>({});

  const isAdmin = role === 'admin';

  useEffect(() => {
    fetch('/api/settings').then(r => r.json()).then(data => {
      if (data) setSettings(data);
      setLoading(false);
    });
  }, []);

  async function save(updates: Record<string, string>) {
    setSaving(true);
    // Send ONLY the changed fields, not the entire settings object
    const res = await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updates) });
    const data = await res.json();
    if (data && !data.error) setSettings(data);
    else if (data?.error) console.error('[settings save]', data.error);
    setSaving(false);
  }

  async function testConnection(service: string) {
    setTestResults(prev => ({ ...prev, [service]: 'testing' }));
    const body: Record<string, string> = { service };
    if (service === 'anthropic') body.key = settings.anthropic_key || '';
    if (service === 'ideogram') body.key = settings.ideogram_key || '';
    if (service === 'wordpress') { body.url = settings.wp_url || ''; body.wpUser = settings.wp_user || ''; body.wpPassword = settings.wp_app_password || ''; }
    if (service === 'gsc_sync') {
      // Trigger GSC sync directly
      const syncRes = await fetch('/api/gsc/sync');
      const syncData = await syncRes.json();
      setTestResults(prev => ({ ...prev, [service]: syncData.error ? { ok: false, error: syncData.error } : { ok: true } }));
      return;
    }
    const res = await fetch('/api/settings/test-connection', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json();
    setTestResults(prev => ({ ...prev, [service]: data }));
  }

  function StatusDot({ service }: { service: string }) {
    // GSC: show green if tokens exist
    if (service === 'gsc' && !testResults[service]) {
      return settings.gsc_tokens ? <CheckCircle2 size={14} className="text-success" /> : <span className="w-2 h-2 rounded-full bg-text-disabled" />;
    }
    const r = testResults[service];
    if (!r) return <span className="w-2 h-2 rounded-full bg-text-disabled" />;
    if (r === 'testing') return <Loader2 size={12} className="text-primary animate-spin" />;
    return r.ok
      ? <CheckCircle2 size={14} className="text-success" />
      : <XCircle size={14} className="text-error" />;
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;

  const services = [
    {
      id: 'anthropic', label: 'Anthropic (Claude)', desc: 'API key para geração, validação e parsing',
      fields: [{ key: 'anthropic_key', label: 'API Key', type: 'password' }],
    },
    {
      id: 'ideogram', label: 'Ideogram', desc: 'API key para geração de featured images',
      fields: [{ key: 'ideogram_key', label: 'API Key', type: 'password' }],
    },
    {
      id: 'wordpress', label: 'WordPress', desc: 'Envio de artigos como draft',
      fields: [
        { key: 'wp_url', label: 'URL do site', type: 'text', placeholder: 'https://blog.umbler.com' },
        { key: 'wp_user', label: 'Usuário', type: 'text' },
        { key: 'wp_app_password', label: 'App Password', type: 'password' },
      ],
    },
    {
      id: 'gsc', label: 'Google Search Console', desc: 'Dados de performance orgânica',
      fields: [],
      custom: true,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Integrações & APIs</h3>
        {saving && <span className="text-[11px] text-primary font-mono">Salvando...</span>}
      </div>

      {services.map(svc => (
        <div key={svc.id} className="p-4 rounded-[12px] border border-[rgba(59, 130, 246,0.06)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <StatusDot service={svc.id} />
              <div>
                <p className="text-[13px] font-medium text-foreground">{svc.label}</p>
                <p className="text-[11px] text-muted-foreground">{svc.desc}</p>
              </div>
            </div>
            {isAdmin && svc.id !== 'gsc' && (
              <button onClick={() => testConnection(svc.id)} disabled={testResults[svc.id] === 'testing'}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[11px] font-medium text-primary bg-primary/10 hover:bg-primary/15 transition-colors disabled:opacity-50">
                <RefreshCw size={11} className={testResults[svc.id] === 'testing' ? 'animate-spin' : ''} />
                Testar
              </button>
            )}
          </div>

          {testResults[svc.id] && testResults[svc.id] !== 'testing' && !(testResults[svc.id] as ConnectionStatus).ok && (
            <p className="text-[11px] text-error bg-error/5 px-3 py-1.5 rounded-[6px]">{(testResults[svc.id] as ConnectionStatus).error}</p>
          )}

          {svc.custom ? (
            <div className="space-y-3">
              {settings.gsc_tokens ? (
                <div className="p-3 rounded-[8px] bg-success/5 border border-success/15">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={12} className="text-success" />
                    <span className="text-[11px] text-success font-medium">Conectado ao Google Search Console</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 font-mono">Property: {settings.gsc_property || 'Nenhuma selecionada'}</p>
                </div>
              ) : (
                <div className="p-3 rounded-[8px] border border-[rgba(59, 130, 246,0.06)]">
                  <p className="text-[11px] text-muted-foreground mb-2">Conecte sua conta Google para sincronizar dados de performance.</p>
                </div>
              )}
              {isAdmin && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--text-tertiary)' }}>Client ID</label>
                      <input value={settings.gsc_client_id || ''} onChange={e => setSettings(prev => ({ ...prev, gsc_client_id: e.target.value }))}
                        onBlur={() => { if (settings.gsc_client_id) save({ gsc_client_id: settings.gsc_client_id }); }}
                        placeholder="Google OAuth Client ID"
                        className="w-full px-3 py-2 rounded-[8px] text-[12px] font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--text-tertiary)' }}>Client Secret</label>
                      <input type="password" value={settings.gsc_client_secret || ''} onChange={e => setSettings(prev => ({ ...prev, gsc_client_secret: e.target.value }))}
                        onBlur={() => { if (settings.gsc_client_secret) save({ gsc_client_secret: settings.gsc_client_secret }); }}
                        placeholder="Google OAuth Client Secret"
                        className="w-full px-3 py-2 rounded-[8px] text-[12px] font-mono" />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <a href="/api/gsc/auth"
                      className="btn-secondary flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                      {settings.gsc_tokens ? 'Reconectar' : 'Conectar com Google'}
                    </a>
                    {settings.gsc_tokens && (
                      <button onClick={() => testConnection('gsc_sync')}
                        className="btn-secondary flex items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-medium">
                        <RefreshCw size={11} />Sincronizar
                      </button>
                    )}
                  </div>
                </>
              )}
              {isAdmin && (
                <div>
                  <label className="block text-[11px] font-medium mb-1" style={{ color: 'var(--text-tertiary)' }}>Property GSC</label>
                  <input value={settings.gsc_property || ''} onChange={e => setSettings(prev => ({ ...prev, gsc_property: e.target.value }))}
                    onBlur={() => save({ gsc_property: settings.gsc_property || '' })}
                    placeholder="sc-domain:umbler.com ou https://blog.umbler.com/"
                    className="w-full px-3 py-2 rounded-[8px] text-[12px] font-mono" />
                </div>
              )}
            </div>
          ) : (
            svc.fields.map(field => (
              <div key={field.key}>
                <label className="block text-[11px] font-medium text-muted-foreground mb-1">{field.label}</label>
                <div className="relative">
                  <input
                    type={field.type === 'password' && !showKeys[field.key] ? 'password' : 'text'}
                    value={settings[field.key] || ''}
                    onChange={e => setSettings(prev => ({ ...prev, [field.key]: e.target.value }))}
                    onBlur={() => { if (isAdmin && settings[field.key]) save({ [field.key]: settings[field.key] }); }}
                    placeholder={field.placeholder || `Insira ${field.label.toLowerCase()}`}
                    disabled={!isAdmin}
                    className="w-full px-3 py-2 pr-10 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30 disabled:opacity-50 font-mono"
                  />
                  {field.type === 'password' && (
                    <button onClick={() => setShowKeys(prev => ({ ...prev, [field.key]: !prev[field.key] }))}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-muted-foreground">
                      {showKeys[field.key] ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      ))}
    </div>
  );
}
