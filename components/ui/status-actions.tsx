'use client';

import { useState } from 'react';
import { Loader2, AlertTriangle } from 'lucide-react';
import { getStatusActions } from '@/lib/article-state-machine';
import type { ArticleStatus, Role } from '@/types';

interface Props {
  articleId: string;
  status: ArticleStatus;
  role: Role;
  onStatusChange: (newStatus: ArticleStatus) => void;
}

export default function StatusActions({ articleId, status, role, onStatusChange }: Props) {
  const [loading, setLoading] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState('');

  const actions = getStatusActions(status, role);
  if (actions.length === 0) return null;

  async function executeTransition(actionId: string, targetStatus: ArticleStatus) {
    setLoading(actionId);
    setError('');
    setConfirm(null);

    const res = await fetch('/api/articles/transition', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, targetStatus }),
    });

    const data = await res.json();
    setLoading(null);

    if (data.error) {
      setError(data.error);
      return;
    }

    onStatusChange(data.status as ArticleStatus);
  }

  return (
    <div className="space-y-1.5">
      {error && (
        <p className="text-[10px] text-error bg-error/5 px-2 py-1 rounded-[6px]">{error}</p>
      )}

      {actions.map(action => {
        const isLoading = loading === action.id;
        const needsConfirm = action.requiresConfirm && confirm !== action.id;

        return (
          <div key={action.id}>
            {confirm === action.id && (
              <div className="flex items-center gap-2 p-2 rounded-[8px] bg-error/5 border border-error/15 mb-1">
                <AlertTriangle size={12} className="text-error shrink-0" />
                <span className="text-[10px] text-error flex-1">Tem certeza?</span>
                <button onClick={() => executeTransition(action.id, action.targetStatus!)}
                  className="px-2 py-0.5 rounded text-[9px] font-medium bg-error/20 text-error hover:bg-error/30">
                  Confirmar
                </button>
                <button onClick={() => setConfirm(null)}
                  className="px-2 py-0.5 rounded text-[9px] text-muted-foreground hover:text-muted-foreground">
                  Cancelar
                </button>
              </div>
            )}
            <button
              onClick={() => needsConfirm ? setConfirm(action.id) : executeTransition(action.id, action.targetStatus!)}
              disabled={isLoading}
              className={`w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[8px] text-[11px] font-medium transition-colors disabled:opacity-50 ${
                action.variant === 'primary'
                  ? 'text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep hover:shadow-[0_0_15px_rgba(59, 130, 246,0.15)]'
                  : action.variant === 'danger'
                  ? 'text-error bg-error/5 border border-error/15 hover:bg-error/10'
                  : 'text-muted-foreground border border-[rgba(59, 130, 246,0.08)] hover:border-primary/20'
              }`}
            >
              {isLoading && <Loader2 size={12} className="animate-spin" />}
              {action.label}
            </button>
          </div>
        );
      })}
    </div>
  );
}
