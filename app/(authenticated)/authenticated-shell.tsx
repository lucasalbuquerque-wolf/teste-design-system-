'use client';

import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import Sidebar from '@/components/layout/sidebar';
import Header from '@/components/layout/header';
import type { User } from '@/types';

interface ShellProps {
  user: User;
  activeStrategy?: { title: string; status: string } | null;
  badges?: { dashboard?: number; calendar?: number };
  branding?: { company_name?: string; app_tagline?: string };
  children: React.ReactNode;
}

export default function AuthenticatedShell({ user, badges = {}, branding, children }: ShellProps) {
  const router = useRouter();
  const supabase = createClient();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <div className="flex min-h-screen relative">
      {/* Gradient nebula layer */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        aria-hidden
        style={{ background: 'var(--glow-background)' }}
      />

      <div className="hidden lg:block relative z-10">
        <Sidebar user={user} badges={badges} companyName={branding?.company_name} tagline={branding?.app_tagline} onSignOut={handleSignOut} />
      </div>

      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        <Header />

        <main className="flex-1">
          <div className="max-w-[1120px] mx-auto px-4 md:px-6 pb-6 page-enter">{children}</div>
        </main>
      </div>
    </div>
  );
}
