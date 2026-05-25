import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { logAudit } from '@/lib/audit';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { token, name, password } = body;

  if (!token || !name || !password) {
    return NextResponse.json({ error: 'Dados incompletos.' }, { status: 400 });
  }

  if (password.length < 8) {
    return NextResponse.json(
      { error: 'A senha deve ter pelo menos 8 caracteres.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();

  // Validate invite (admin client bypasses RLS)
  const { data: invitation, error: invError } = await admin
    .from('invitations')
    .select('*')
    .eq('token', token)
    .single();

  if (invError || !invitation) {
    return NextResponse.json({ error: 'Convite não encontrado.' }, { status: 404 });
  }

  if (invitation.status !== 'pending') {
    return NextResponse.json(
      { error: 'Este convite já foi utilizado ou cancelado.' },
      { status: 400 }
    );
  }

  if (new Date(invitation.expires_at) < new Date()) {
    await admin
      .from('invitations')
      .update({ status: 'expired' })
      .eq('id', invitation.id);
    return NextResponse.json({ error: 'Este convite expirou.' }, { status: 400 });
  }

  // Create auth user via admin API
  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email: invitation.email,
    password,
    email_confirm: true,
    user_metadata: { name },
  });

  if (authError) {
    if (!authError.message.includes('already')) {
      return NextResponse.json(
        { error: `Erro ao criar usuário: ${authError.message}` },
        { status: 500 }
      );
    }
  }

  const userId = authData?.user?.id;

  if (userId) {
    const { error: profileError } = await admin
      .from('users')
      .insert({
        id: userId,
        email: invitation.email,
        name,
        role: invitation.role,
      });

    if (profileError && !profileError.message.includes('duplicate')) {
      console.error('[invite/accept] Profile creation error:', profileError);
    }
  }

  // Mark invitation as accepted
  await admin
    .from('invitations')
    .update({
      status: 'accepted',
      accepted_at: new Date().toISOString(),
    })
    .eq('id', invitation.id);

  // Log audit
  if (invitation.invited_by) {
    await logAudit({
      actorId: invitation.invited_by,
      action: 'invite_accepted',
      targetEmail: invitation.email,
      targetUserId: userId ?? undefined,
      details: { role: invitation.role },
    });
  }

  return NextResponse.json({ success: true });
}
