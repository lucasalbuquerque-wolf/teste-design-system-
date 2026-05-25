'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('');
  const [inviterName, setInviterName] = useState('');
  const [inviteValid, setInviteValid] = useState<boolean | null>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    async function checkInvite() {
      const res = await fetch(`/api/invite/check?token=${encodeURIComponent(token)}`);
      const data = await res.json();

      if (!res.ok || !data.valid) {
        setInviteValid(false);
        setError(data.error ?? 'Convite inválido ou expirado.');
        return;
      }

      setInviteValid(true);
      setInviteEmail(data.email);
      setInviteRole(data.role);
      setInviterName(data.inviterName || '');
    }

    checkInvite();
  }, [token]);

  async function handleAccept(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    if (password.length < 8) {
      setError('A senha deve ter pelo menos 8 caracteres.');
      return;
    }

    setLoading(true);

    const res = await fetch('/api/invite/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, name, password }),
    });

    const data = await res.json();

    if (!res.ok) {
      setError(data.error ?? 'Erro ao aceitar convite.');
      setLoading(false);
      return;
    }

    // Sign in with new credentials
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: inviteEmail,
      password,
    });

    if (signInError) {
      setError('Conta criada, mas erro ao fazer login. Tente fazer login manualmente.');
      setLoading(false);
      return;
    }

    router.push('/');
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden p-8">
      {/* Background glow */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: `
            radial-gradient(ellipse at 50% 30%, rgba(0, 92, 85, 0.35), transparent 60%),
            linear-gradient(180deg, #01100F 0%, #002B27 100%)
          `,
        }}
      />

      <div className="glass-card-elevated w-full max-w-[440px] p-8 relative z-10">
        <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg mb-6">
          U
        </div>

        {inviteValid === null && (
          <div className="text-[13px] text-muted-foreground">Verificando convite...</div>
        )}

        {inviteValid === false && (
          <div>
            <h2 className="text-[17px] font-bold text-foreground mb-2">Convite inválido</h2>
            <p className="text-[13px] text-muted-foreground mb-4">{error}</p>
            <button
              onClick={() => router.push('/login')}
              className="px-4 py-2 rounded-[10px] text-[13px] font-semibold text-primary-foreground"
              style={{ background: 'linear-gradient(135deg, #3B82F6, #2B897F)' }}
            >
              Ir para Login
            </button>
          </div>
        )}

        {inviteValid === true && (
          <>
            <h2 className="text-[17px] font-bold text-foreground mb-1">Aceitar Convite</h2>
            <p className="text-[13px] text-muted-foreground mb-1">
              Você foi convidado como{' '}
              <span className="text-primary font-semibold capitalize">{inviteRole}</span>
              {inviterName && <> por <span className="text-foreground font-medium">{inviterName}</span></>}
            </p>
            <p className="text-[12px] text-muted-foreground mb-6">{inviteEmail}</p>

            {error && (
              <div className="mb-4 p-3 rounded-[10px] bg-error/10 border border-error/20 text-[12px] text-error">
                {error}
              </div>
            )}

            <form onSubmit={handleAccept} className="space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-muted-foreground mb-1.5">
                  Seu nome
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Nome completo"
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30 transition-all"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-muted-foreground mb-1.5">
                  Criar senha
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={8}
                  placeholder="Mínimo 8 caracteres"
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30 transition-all"
                />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-muted-foreground mb-1.5">
                  Confirmar senha
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Repita a senha"
                  className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30 transition-all"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-[10px] text-[13px] font-semibold text-primary-foreground transition-all duration-150 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg, #3B82F6, #2B897F)' }}
              >
                {loading ? 'Criando conta...' : 'Criar conta e entrar'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
