'use client';

import { statusConfig } from '@/lib/article-state-machine';
import type { ArticleStatus } from '@/types';

interface Props {
  status: ArticleStatus;
  size?: 'sm' | 'md';
  showDot?: boolean;
}

export default function StatusBadge({ status, size = 'sm', showDot = true }: Props) {
  const cfg = statusConfig[status] || statusConfig.draft;

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full font-mono ${
      size === 'sm' ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-1 text-[10px]'
    } ${cfg.badgeClass}`}>
      {showDot && <span className={`w-1.5 h-1.5 rounded-full ${cfg.dotColor}`} />}
      {cfg.label}
    </span>
  );
}
