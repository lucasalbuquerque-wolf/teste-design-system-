import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logAudit } from '@/lib/audit';
import { randomBytes } from 'crypto';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const { email, role } = await request.json();
  if (!email || !role) return NextResponse.json({ error: 'Email e role são obrigatórios' }, { status: 400 });

  // Check if user already exists
  const { data: existingUser } = await admin.from('users').select('id').eq('email', email).maybeSingle();
  if (existingUser) return NextResponse.json({ error: 'Usuário com este email já existe.' }, { status: 400 });

  // Check pending invite
  const { data: existingInvite } = await admin.from('invitations').select('id').eq('email', email).eq('status', 'pending').maybeSingle();
  if (existingInvite) return NextResponse.json({ error: 'Já existe um convite pendente para este email.' }, { status: 400 });

  const token = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(); // 72h

  const { data: invitation, error } = await admin.from('invitations').insert({
    email,
    role,
    token,
    expires_at: expiresAt,
    invited_by: user.id,
  }).select().single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await logAudit({ actorId: user.id, action: 'invite_sent', targetEmail: email, details: { role } });

  // In production, send email here. For now, return the invite link.
  const inviteUrl = `${request.nextUrl.origin}/invite/${token}`;
  return NextResponse.json({ invitation, inviteUrl });
}
