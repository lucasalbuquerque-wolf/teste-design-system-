import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logAudit } from '@/lib/audit';

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();

  const [users, invitations, auditLog] = await Promise.all([
    admin.from('users').select('*').order('created_at'),
    profile?.role === 'admin'
      ? admin.from('invitations').select('*').order('created_at', { ascending: false })
      : Promise.resolve({ data: [] }),
    profile?.role === 'admin'
      ? admin.from('user_audit_log').select('*').order('created_at', { ascending: false }).limit(50)
      : Promise.resolve({ data: [] }),
  ]);

  return NextResponse.json({
    users: users.data ?? [],
    invitations: invitations.data ?? [],
    auditLog: auditLog.data ?? [],
    currentRole: profile?.role,
  });
}

export async function PUT(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { action, targetId, newRole } = await request.json();

  if (action === 'change_role') {
    // Prevent demoting last admin
    const { count } = await admin.from('users').select('*', { count: 'exact', head: true }).eq('role', 'admin').eq('is_active', true);
    const { data: target } = await admin.from('users').select('role').eq('id', targetId).single();
    if (target?.role === 'admin' && newRole !== 'admin' && (count ?? 0) <= 1) {
      return NextResponse.json({ error: 'Não é possível rebaixar o último admin.' }, { status: 400 });
    }
    const { error } = await admin.from('users').update({ role: newRole }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAudit({ actorId: user.id, action: 'role_changed', targetUserId: targetId, details: { from_role: target?.role, to_role: newRole } });
    return NextResponse.json({ ok: true });
  }

  if (action === 'deactivate') {
    const { count } = await admin.from('users').select('*', { count: 'exact', head: true }).eq('role', 'admin').eq('is_active', true);
    const { data: target } = await admin.from('users').select('role').eq('id', targetId).single();
    if (target?.role === 'admin' && (count ?? 0) <= 1) {
      return NextResponse.json({ error: 'Não é possível desativar o último admin.' }, { status: 400 });
    }
    const { error } = await admin.from('users').update({ is_active: false, deactivated_at: new Date().toISOString(), deactivated_by: user.id }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAudit({ actorId: user.id, action: 'user_deactivated', targetUserId: targetId });
    return NextResponse.json({ ok: true });
  }

  if (action === 'reactivate') {
    const { error } = await admin.from('users').update({ is_active: true, deactivated_at: null, deactivated_by: null }).eq('id', targetId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAudit({ actorId: user.id, action: 'user_reactivated', targetUserId: targetId });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
