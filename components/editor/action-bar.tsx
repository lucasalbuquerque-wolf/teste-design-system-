'use client';

import { useState, useEffect, useCallback } from 'react';
import { Send, Copy, Download, RefreshCw, Save, Check, Loader2, Sliders, ExternalLink, CheckCircle2, Clock } from 'lucide-react';

interface Props {
  articleId: string;
  articleTitle: string;
  htmlContent: string;
  status: string;
  wpPostId: number | null;
  wpUrl: string | null;
  role: string;
  onRegenerate: () => void;
  onRegenerateWithTone: () => void;
  onSaveDraft: () => void;
  onStatusChange: (newStatus: string, wpUrl?: string) => void;
  saving: boolean;
}

interface Toast {
  message: string;
  type: 'success' | 'error' | 'info';
}

export default function ActionBar({
  articleId, articleTitle, htmlContent, status, wpPostId, wpUrl,
  role, onRegenerate, onRegenerateWithTone, onSaveDraft, onStatusChange, saving,
}: Props) {
  const [sendingWp, setSendingWp] = useState(false);
  const [checkingWp, setCheckingWp] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const canGenerate = role === 'admin' || role === 'editor';
  const canApprove = role === 'admin' || role === 'approver';

  // Auto-dismiss toast
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  async function sendToWordPress() {
    setSendingWp(true);
    setToast(null);

    const res = await fetch('/api/wordpress/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId }),
    });

    const data = await res.json();
    setSendingWp(false);

    if (data.error) {
      setToast({ message: data.error, type: 'error' });
      return;
    }

    onStatusChange('sent_to_wp', data.wp_url);
    setToast({
      message: `Enviado ao WordPress! Post #${data.wp_post_id}${data.tags_synced ? ` • ${data.tags_synced} tags` : ''}${data.featured_media_id ? ' • Featured image' : ''}`,
      type: 'success',
    });
  }

  const checkWpStatus = useCallback(async () => {
    if (!wpPostId) return;
    setCheckingWp(true);

    const res = await fetch(`/api/wordpress/status?articleId=${articleId}`);
    const data = await res.json();
    setCheckingWp(false);

    if (data.error) {
      setToast({ message: data.error, type: 'error' });
      return;
    }

    if (data.article_status === 'published' && status !== 'published') {
      onStatusChange('published', data.wp_url);
      setToast({ message: 'Artigo publicado no WordPress!', type: 'success' });
    } else {
      setToast({ message: `Status WP: ${data.wp_status}`, type: 'info' });
    }
  }, [wpPostId, articleId, status, onStatusChange]);

  function copyHtml() {
    navigator.clipboard.writeText(htmlContent).then(() => {
      setToast({ message: 'HTML copiado para o clipboard!', type: 'success' });
    }).catch(() => {
      // Fallback: textarea select
      const ta = document.createElement('textarea');
      ta.value = htmlContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setToast({ message: 'HTML copiado!', type: 'success' });
    });
  }

  function downloadHtml() {
    const fullHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${articleTitle}</title>
  <style>
    body { font-family: 'DM Sans', system-ui, sans-serif; max-width: 800px; margin: 2rem auto; padding: 0 1rem; line-height: 1.7; color: #1a1a1a; }
    h1 { font-size: 2rem; line-height: 1.2; }
    h2 { font-size: 1.5rem; margin-top: 2rem; }
    h3 { font-size: 1.25rem; margin-top: 1.5rem; }
    img { max-width: 100%; height: auto; border-radius: 8px; }
    a { color: #3B82F6; }
    blockquote { border-left: 3px solid #3B82F6; padding-left: 1rem; margin-left: 0; color: #555; }
    code { background: #f4f4f4; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
    table { border-collapse: collapse; width: 100%; }
    th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
    th { background: #f8f8f8; }
  </style>
</head>
<body>
${htmlContent}
</body>
</html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${articleTitle.replace(/[^a-zA-Z0-9-_]/g, '-').slice(0, 60)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    setToast({ message: 'Arquivo .html baixado!', type: 'success' });
  }

  return (
    <div className="space-y-2">
      <p className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">Ações</p>

      {/* Toast notification */}
      {toast && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-[8px] text-[10px] font-medium animate-in fade-in duration-300 ${
          toast.type === 'success' ? 'bg-success/10 text-success border border-success/20' :
          toast.type === 'error' ? 'bg-error/10 text-error border border-error/20' :
          'bg-primary/10 text-primary border border-primary/20'
        }`}>
          {toast.type === 'success' && <CheckCircle2 size={12} />}
          {toast.type === 'info' && <Clock size={12} />}
          <span className="flex-1">{toast.message}</span>
        </div>
      )}

      {/* WordPress actions */}
      <div className="space-y-1.5">
        {canApprove && status !== 'sent_to_wp' && status !== 'published' && (
          <button onClick={sendToWordPress} disabled={sendingWp}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep hover:shadow-[0_0_20px_rgba(59, 130, 246,0.15)] disabled:opacity-50 transition-shadow">
            {sendingWp ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
            {sendingWp ? 'Enviando post + imagens + tags...' : 'Aprovar → WordPress'}
          </button>
        )}

        {/* WP sent status */}
        {(status === 'sent_to_wp' || status === 'published') && (
          <div className="p-3 rounded-[8px] border border-[rgba(59, 130, 246,0.08)] space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                {status === 'published' ? (
                  <CheckCircle2 size={12} className="text-success" />
                ) : (
                  <Clock size={12} className="text-surface-cream" />
                )}
                <span className="text-[10px] font-medium text-foreground">
                  {status === 'published' ? 'Publicado' : 'Enviado — aguardando publicação'}
                </span>
              </div>
              {wpPostId && (
                <span className="text-[9px] font-mono text-muted-foreground">#{wpPostId}</span>
              )}
            </div>

            {wpUrl && (
              <a href={wpUrl} target="_blank" rel="noreferrer"
                className="flex items-center gap-1 text-[10px] text-primary hover:underline truncate">
                <ExternalLink size={10} />{wpUrl}
              </a>
            )}

            {status === 'sent_to_wp' && (
              <button onClick={checkWpStatus} disabled={checkingWp}
                className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-[6px] text-[10px] font-medium text-primary-mid bg-primary-mid/5 hover:bg-primary-mid/10 border border-primary-mid/10 disabled:opacity-50">
                {checkingWp ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                Verificar status no WP
              </button>
            )}
          </div>
        )}
      </div>

      {/* Fallback buttons — always visible, all roles */}
      <div className="grid grid-cols-2 gap-1.5">
        <button onClick={copyHtml}
          className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-[8px] text-[10px] font-medium text-muted-foreground border border-[rgba(59, 130, 246,0.08)] hover:border-primary/20 hover:text-foreground transition-colors">
          <Copy size={11} />Copiar HTML
        </button>
        <button onClick={downloadHtml}
          className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-[8px] text-[10px] font-medium text-muted-foreground border border-[rgba(59, 130, 246,0.08)] hover:border-primary/20 hover:text-foreground transition-colors">
          <Download size={11} />Baixar .html
        </button>
      </div>

      {/* Generation actions */}
      {canGenerate && (
        <>
          <div className="border-t border-[rgba(59, 130, 246,0.06)] my-2" />
          <div className="space-y-1.5">
            <button onClick={onSaveDraft} disabled={saving}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[8px] text-[10px] font-medium text-muted-foreground border border-[rgba(59, 130, 246,0.08)] hover:border-primary/20 disabled:opacity-50 transition-colors">
              {saving ? <Loader2 size={11} className="animate-spin" /> : <Save size={11} />}
              Salvar Draft
            </button>
            <button onClick={onRegenerateWithTone}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[8px] text-[10px] font-medium text-primary bg-primary/5 border border-primary/10 hover:bg-primary/10 transition-colors">
              <Sliders size={11} />Regerar com Tom Ajustado
            </button>
            <button onClick={onRegenerate}
              className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-[8px] text-[10px] font-medium text-muted-foreground hover:text-muted-foreground hover:bg-white/[0.04] transition-colors">
              <RefreshCw size={11} />Regerar Completo
            </button>
          </div>
        </>
      )}
    </div>
  );
}
