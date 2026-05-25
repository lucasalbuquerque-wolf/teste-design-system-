import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import type { User } from '@/types';
import AuthenticatedShell from './authenticated-shell';

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerSupabaseClient();

  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser) {
    redirect('/login');
  }

  // Use admin client for DB queries (bypasses RLS — safe here because we
  // already validated the auth session above).
  const admin = createAdminClient();

  // Get user profile
  let { data: dbUser } = await admin
    .from('users')
    .select('*')
    .eq('id', authUser.id)
    .maybeSingle();

  // Auto-provision: first login after auth creation (e.g., first admin created
  // via Supabase dashboard, or race condition with invite flow).
  if (!dbUser) {
    const { data: newUser, error: insertErr } = await admin
      .from('users')
      .insert({
        id: authUser.id,
        email: authUser.email!,
        name: authUser.user_metadata?.name || authUser.email!.split('@')[0],
        role: 'admin',
      })
      .select()
      .single();

    if (insertErr) {
      console.error('[layout] Failed to auto-provision user:', insertErr.message);
      redirect('/login?error=provision');
    }

    dbUser = newUser;
  }

  if (!dbUser.is_active) {
    redirect('/login?error=deactivated');
  }

  // Update last_login (fire-and-forget via admin to bypass UPDATE RLS)
  admin
    .from('users')
    .update({ last_login: new Date().toISOString() })
    .eq('id', authUser.id)
    .then(() => {});

  // Fetch active strategy for header badge
  const { data: activeStrat } = await admin
    .from('strategies')
    .select('title, status')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  // Fetch branding
  const { data: settingsData } = await admin.from('settings').select('company_name, app_tagline').limit(1).maybeSingle();

  // Fetch badge counts
  const { count: decayCount } = await admin
    .from('content_decay_alerts')
    .select('*', { count: 'exact', head: true })
    .in('status', ['new']);

  const today = new Date().toISOString().slice(0, 10);
  const { count: overdueCount } = await admin
    .from('calendar_slots')
    .select('*', { count: 'exact', head: true })
    .lt('planned_date', today)
    .in('status', ['empty', 'planned']);

  return (
    <AuthenticatedShell
      user={dbUser as User}
      activeStrategy={activeStrat ?? null}
      badges={{
        dashboard: decayCount ?? 0,
        calendar: overdueCount ?? 0,
      }}
      branding={{
        company_name: settingsData?.company_name || 'Umbler',
        app_tagline: settingsData?.app_tagline || 'Editorial Engine',
      }}
    >
      {children}
    </AuthenticatedShell>
  );
}
