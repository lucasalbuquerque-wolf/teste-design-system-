import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { randomBytes } from 'crypto';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { invitationId } = await request.json();
  if (!invitationId) return NextResponse.json({ error: 'invitationId required' }, { status: 400 });

  const { data: invite } = await admin.from('invitations').select('*').eq('id', invitationId).single();
  if (!invite) return NextResponse.json({ error: 'Invitation not found' }, { status: 404 });
  if (invite.status !== 'pending') return NextResponse.json({ error: 'Convite já não está pendente' }, { status: 400 });

  // Generate new token and extend expiry
  const newToken = randomBytes(32).toString('hex');
  const newExpiry = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

  await admin.from('invitations').update({ token: newToken, expires_at: newExpiry }).eq('id', invitationId);

  const inviteUrl = `${request.nextUrl.origin}/invite/${newToken}`;
  return NextResponse.json({ inviteUrl, expiresAt: newExpiry });
}
