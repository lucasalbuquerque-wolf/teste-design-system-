'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Loader2 } from 'lucide-react';

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}

function LoginContent() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') ?? '/';
  const errorParam = searchParams.get('error');

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user && !errorParam) {
        router.replace(redirect);
      } else {
        setChecking(false);
      }
    });
  }, [router, redirect, errorParam]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError('Email ou senha incorretos.');
      setLoading(false);
      return;
    }

    router.push(redirect);
    router.refresh();
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#050510' }}>
        <div className="w-8 h-8 rounded-xl bg-primary/20 flex items-center justify-center animate-pulse">
          <div className="w-4 h-4 rounded-md bg-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* ── Background: same gradient as dashboard ── */}
      <div className="fixed inset-0" style={{ background: 'var(--background)' }} />
      <div className="fixed inset-0" style={{ background: 'var(--glow-background)' }} />

      {/* ── Content ── */}
      <div className="relative z-10 w-full max-w-[420px] px-6">
        {/* Brand — outside the glass box */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-white tracking-tight">Umbler Engine</h1>
        </div>

        {/* Glass card */}
        <div className="rounded-2xl p-8"
          style={{
            background: 'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.03) 100%)',
            backdropFilter: 'blur(20px) saturate(1.3)',
            WebkitBackdropFilter: 'blur(20px) saturate(1.3)',
            border: '1.5px solid rgba(255,255,255,0.12)',
            boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.08), 0 16px 64px rgba(0,0,0,0.4)',
          }}>

          <h2 className="text-lg font-bold text-white mb-1">Entrar</h2>
          <p className="text-[13px] text-white/50 mb-6">
            Use suas credenciais para acessar a plataforma.
          </p>

          {/* Error messages */}
          {errorParam === 'deactivated' && (
            <div className="mb-4 p-3 rounded-xl text-[12px] text-red-400"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
              Sua conta foi desativada. Entre em contato com um administrador.
            </div>
          )}
          {errorParam === 'provision' && (
            <div className="mb-4 p-3 rounded-xl text-[12px] text-red-400"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
              Erro ao provisionar conta. Tente novamente.
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 rounded-xl text-[12px] text-red-400"
              style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)' }}>
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-white/40 mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="seu@email.com"
                className="w-full px-4 py-3 rounded-xl text-[13px] text-white placeholder:text-white/25 transition-all"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.10)',
                }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-mono uppercase tracking-wider text-white/40 mb-1.5">
                Senha
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl text-[13px] text-white placeholder:text-white/25 transition-all"
                style={{
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.10)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full text-[13px] font-semibold text-white disabled:opacity-50 flex items-center justify-center gap-2 transition-all"
              style={{
                background: 'linear-gradient(135deg, #3B82F6, #2563EB)',
                boxShadow: '0 4px 20px rgba(59,130,246,0.3)',
              }}
            >
              {loading ? <><Loader2 size={15} className="animate-spin" /> Entrando...</> : 'Entrar'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
