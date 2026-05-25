import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logAudit } from '@/lib/audit';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { invitationId } = await request.json();
  if (!invitationId) return NextResponse.json({ error: 'invitationId required' }, { status: 400 });

  const { data: invite } = await admin.from('invitations').select('email, status').eq('id', invitationId).single();
  if (!invite) return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
  if (invite.status !== 'pending') return NextResponse.json({ error: 'Convite já não está pendente' }, { status: 400 });

  await admin.from('invitations').update({ status: 'cancelled' }).eq('id', invitationId);
  await logAudit({ actorId: user.id, action: 'invite_cancelled', targetEmail: invite.email });

  return NextResponse.json({ ok: true });
}
