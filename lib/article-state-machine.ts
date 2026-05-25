import type { ArticleStatus, Role } from '@/types';

// ── Valid transitions ──
// Key: current status → array of valid next statuses
const transitions: Record<ArticleStatus, ArticleStatus[]> = {
  draft:          ['pending_images', 'review', 'draft'], // draft→draft for regenerate
  pending_images: ['review', 'draft'],
  review:         ['approved', 'draft'],
  approved:       ['sent_to_wp', 'draft'],
  sent_to_wp:     ['published', 'draft'],
  published:      ['needs_update'],
  needs_update:   ['draft'],
};

// ── Who can trigger each transition ──
const transitionRoles: Record<string, Role[]> = {
  'draft→pending_images':   ['admin', 'editor'],       // auto after generation with images
  'draft→review':           ['admin', 'editor'],       // auto after generation without images
  'draft→draft':            ['admin', 'editor'],       // regenerate
  'pending_images→review':  ['admin', 'editor'],       // auto when all images uploaded
  'pending_images→draft':   ['admin', 'editor'],       // regenerate
  'review→approved':        ['admin', 'approver'],     // manual approval
  'review→draft':           ['admin', 'editor'],       // regenerate / send back
  'approved→sent_to_wp':    ['admin', 'approver'],     // auto after WP API
  'approved→draft':         ['admin'],                 // revert
  'sent_to_wp→published':   ['admin', 'approver'],     // auto when WP confirms publish
  'sent_to_wp→draft':       ['admin'],                 // revert
  'published→needs_update': ['admin'],                 // content decay / manual
  'needs_update→draft':     ['admin', 'editor'],       // start update cycle
};

export function canTransition(
  from: ArticleStatus,
  to: ArticleStatus,
  role: Role
): boolean {
  const validTargets = transitions[from];
  if (!validTargets?.includes(to)) return false;

  const key = `${from}→${to}`;
  const allowedRoles = transitionRoles[key];
  if (!allowedRoles) return false;

  return allowedRoles.includes(role);
}

export function getValidTransitions(from: ArticleStatus, role: Role): ArticleStatus[] {
  return (transitions[from] || []).filter(to => canTransition(from, to, role));
}

// ── Determine initial status after generation ──
export function getInitialStatus(
  imageRequests: { type: string }[] | null
): ArticleStatus {
  const hasScreenshots = imageRequests?.some(r => r.type === 'screenshot');
  if (hasScreenshots) return 'pending_images';

  // If only AI-generated images (featured/diagram/infographic) or no images → review
  return imageRequests?.length ? 'pending_images' : 'review';
}

// ── Check if all images are complete ──
export function areAllImagesDone(
  imageRequests: { type: string }[] | null | undefined,
  images: { index: number; status: string }[] | null | undefined
): boolean {
  if (!imageRequests?.length) return true;
  return imageRequests.every((_, i) => {
    const img = images?.find(im => im.index === i);
    return img && (img.status === 'done' || img.status === 'error');
  });
}

// ── Status display config ──
export const statusConfig: Record<ArticleStatus, {
  label: string;
  dotColor: string;
  badgeClass: string;
  description: string;
}> = {
  draft: {
    label: 'Rascunho',
    dotColor: 'bg-text-muted',
    badgeClass: 'bg-bg-mid text-text-muted',
    description: 'Artigo gerado, aguardando revisão de imagens ou envio para review.',
  },
  pending_images: {
    label: 'Imagens Pendentes',
    dotColor: 'bg-surface-cream',
    badgeClass: 'bg-surface-cream/20 text-surface-cream',
    description: 'Screenshots do Umbler Talk precisam ser uploaded manualmente.',
  },
  review: {
    label: 'Em Revisão',
    dotColor: 'bg-accent-mid',
    badgeClass: 'bg-accent-mid/20 text-accent-mid',
    description: 'Pronto para revisão humana e aprovação.',
  },
  approved: {
    label: 'Aprovado',
    dotColor: 'bg-success',
    badgeClass: 'bg-success/15 text-success',
    description: 'Aprovado para envio ao WordPress.',
  },
  sent_to_wp: {
    label: 'Enviado ao WP',
    dotColor: 'bg-accent-primary',
    badgeClass: 'bg-accent-primary/15 text-accent-primary',
    description: 'Post criado no WordPress como pendente. Aguardando publicação.',
  },
  published: {
    label: 'Publicado',
    dotColor: 'bg-success',
    badgeClass: 'bg-success/20 text-success',
    description: 'Publicado no WordPress. Performance sendo monitorada.',
  },
  needs_update: {
    label: 'Atualizar',
    dotColor: 'bg-error',
    badgeClass: 'bg-error/15 text-error',
    description: 'Content decay ou mudança detectada. Precisa atualização.',
  },
};

// ── Actions available per status × role ──
export interface StatusAction {
  id: string;
  label: string;
  targetStatus?: ArticleStatus;
  roles: Role[];
  variant: 'primary' | 'secondary' | 'danger';
  requiresConfirm?: boolean;
}

export function getStatusActions(status: ArticleStatus, role: Role): StatusAction[] {
  const actions: StatusAction[] = [];

  switch (status) {
    case 'draft':
      if (['admin', 'editor'].includes(role)) {
        actions.push({ id: 'send_review', label: 'Enviar para Revisão', targetStatus: 'review', roles: ['admin', 'editor'], variant: 'primary' });
      }
      break;

    case 'pending_images':
      // No manual action — auto-transitions when images uploaded
      break;

    case 'review':
      if (['admin', 'approver'].includes(role)) {
        actions.push({ id: 'approve', label: 'Aprovar', targetStatus: 'approved', roles: ['admin', 'approver'], variant: 'primary' });
      }
      if (['admin', 'editor'].includes(role)) {
        actions.push({ id: 'send_back', label: 'Devolver para Edição', targetStatus: 'draft', roles: ['admin', 'editor'], variant: 'secondary' });
      }
      break;

    case 'approved':
      // WP send is handled by action bar, not status button
      break;

    case 'sent_to_wp':
      // Check WP status is handled by action bar
      break;

    case 'published':
      if (role === 'admin') {
        actions.push({ id: 'mark_needs_update', label: 'Marcar para Atualização', targetStatus: 'needs_update', roles: ['admin'], variant: 'danger', requiresConfirm: true });
      }
      break;

    case 'needs_update':
      if (['admin', 'editor'].includes(role)) {
        actions.push({ id: 'start_update', label: 'Iniciar Atualização', targetStatus: 'draft', roles: ['admin', 'editor'], variant: 'primary' });
      }
      break;
  }

  return actions.filter(a => a.roles.includes(role));
}
