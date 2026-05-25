import { createAdminClient } from './supabase-admin';
import type { AuditAction } from '@/types';

export async function logAudit({
  actorId,
  action,
  targetEmail,
  targetUserId,
  details,
}: {
  actorId: string;
  action: AuditAction;
  targetEmail?: string;
  targetUserId?: string;
  details?: Record<string, unknown>;
}) {
  try {
    const admin = createAdminClient();

    const { error } = await admin.from('user_audit_log').insert({
      actor_id: actorId,
      action,
      target_email: targetEmail ?? null,
      target_user_id: targetUserId ?? null,
      details: details ?? null,
    });

    if (error) {
      console.error('[audit] Failed to log:', error.message);
    }
  } catch (err) {
    console.error('[audit] Error:', err);
  }
}
