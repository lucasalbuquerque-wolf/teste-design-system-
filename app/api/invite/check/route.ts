import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  if (!token) return NextResponse.json({ valid: false, error: 'Token não fornecido.' }, { status: 400 });

  const admin = createAdminClient();

  const { data: invitation, error } = await admin
    .from('invitations')
    .select('email, role, status, expires_at, invited_by')
    .eq('token', token)
    .single();

  if (error || !invitation) return NextResponse.json({ valid: false, error: 'Convite não encontrado.' }, { status: 404 });

  if (invitation.status !== 'pending') {
    return NextResponse.json({ valid: false, error: 'Este convite já foi utilizado ou cancelado.' }, { status: 400 });
  }

  if (new Date(invitation.expires_at) < new Date()) {
    // Auto-mark as expired
    await admin.from('invitations').update({ status: 'expired' }).eq('token', token);
    return NextResponse.json({ valid: false, error: 'Este convite expirou.' }, { status: 400 });
  }

  // Fetch inviter name
  let inviterName = '';
  if (invitation.invited_by) {
    const { data: inviter } = await admin.from('users').select('name').eq('id', invitation.invited_by).single();
    inviterName = inviter?.name || '';
  }

  return NextResponse.json({
    valid: true,
    email: invitation.email,
    role: invitation.role,
    inviterName,
  });
}
