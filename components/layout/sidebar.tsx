'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, CalendarDays, Compass, PenTool, FileText, CheckSquare,
  Settings, HelpCircle, PanelLeftClose, PanelLeftOpen, LogOut, User as UserIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { User } from '@/types';

interface SidebarProps {
  user: User;
  badges?: { dashboard?: number; calendar?: number };
  companyName?: string;
  tagline?: string;
  onSignOut: () => void;
}

const mainNav = [
  { label: 'Dashboard', href: '/', icon: LayoutDashboard, badgeKey: 'dashboard' as const },
  { label: 'Calendário', href: '/calendar', icon: CalendarDays, badgeKey: 'calendar' as const },
  { label: 'Estratégia', href: '/strategy', icon: Compass },
  { label: 'Plano de Ação', href: '/plano-de-acao', icon: CheckSquare },
  { label: 'Editor', href: '/editor', icon: PenTool },
  { label: 'Artigos', href: '/articles', icon: FileText },
];
const sysNav = [
  { label: 'Configurações', href: '/settings', icon: Settings },
  { label: 'Guia', href: '/guide', icon: HelpCircle },
];

export default function Sidebar({ user, badges = {}, companyName = 'Umbler', tagline = 'Editorial Engine', onSignOut }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const isActive = (href: string) => href === '/' ? pathname === '/' : pathname.startsWith(href);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [profileOpen]);

  return (
    <aside
      className={cn(
        'sidebar-spotlight flex flex-col h-screen sticky top-0 shrink-0 transition-[width] duration-300 rounded-tr-2xl',
        collapsed ? 'w-[60px]' : 'w-[224px]'
      )}
      style={{
        background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
        backdropFilter: 'blur(20px) saturate(1.3)',
        WebkitBackdropFilter: 'blur(20px) saturate(1.3)',
        borderRight: '1.5px solid rgba(255,255,255,0.10)',
        boxShadow: 'inset 0 1px 0 0 rgba(255,255,255,0.06), 4px 0 24px rgba(0,0,0,0.15)',
      }}
    >
      {/* Logo — more top padding, no bottom border */}
      <div className={cn('flex items-center gap-3 shrink-0 pt-6 pb-5', collapsed ? 'justify-center' : 'px-5')}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-[15px] shrink-0 bg-primary text-primary-foreground">U</div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-[14px] font-bold leading-tight text-white">{companyName}</p>
            <p className="text-[10px] leading-tight font-mono uppercase tracking-[0.12em] text-white/40">{tagline}</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className={cn('flex-1 pt-6 pb-2 space-y-0.5 overflow-y-auto', collapsed ? 'px-2' : 'px-3')}>
        {[mainNav, null, sysNav].map((group, gi) =>
          group === null ? (
            <div key={`sep-${gi}`} className={cn('!my-3 border-t border-white/[0.04]', collapsed ? 'mx-1' : 'mx-2')} />
          ) : (
            group.map(item => {
              const Icon = item.icon;
              const active = isActive(item.href);
              const badge = 'badgeKey' in item ? badges[item.badgeKey as keyof typeof badges] : undefined;
              return (
                <Link key={item.href} href={item.href} title={collapsed ? item.label : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-xl text-[13px] transition-all duration-150',
                    collapsed ? 'justify-center p-2.5' : 'px-3.5 py-2.5',
                    active
                      ? 'text-white font-semibold'
                      : 'text-white/50 hover:text-white/80'
                  )}
                >
                  {active && <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[2.5px] h-5 rounded-r-full bg-primary" />}

                  {/* Icon circle — glassmorphism only on active */}
                  <div className={cn(
                    'w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all duration-200',
                    active ? '' : 'group-hover:scale-110'
                  )}
                    style={active ? {
                      background: 'linear-gradient(145deg, rgba(255,255,255,0.10), rgba(255,255,255,0.03))',
                      border: '1px solid rgba(255,255,255,0.12)',
                      boxShadow: 'inset 0 1px 1px rgba(255,255,255,0.10), 0 2px 12px rgba(59,130,246,0.20)',
                      backdropFilter: 'blur(12px)',
                      WebkitBackdropFilter: 'blur(12px)',
                    } : undefined}
                  >
                    <svg width="0" height="0" className="absolute" aria-hidden>
                      <defs>
                        <linearGradient id={`ico-grad-${item.href}`} x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#60A5FA" />
                          <stop offset="45%" stopColor="#A78BFA" />
                          <stop offset="100%" stopColor="#22D3EE" />
                        </linearGradient>
                      </defs>
                    </svg>
                    <Icon
                      size={17}
                      strokeWidth={active ? 2.2 : 1.6}
                      style={{ stroke: `url(#ico-grad-${item.href})` }}
                    />
                  </div>

                  {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                  {!collapsed && badge !== undefined && badge > 0 && (
                    <span className="flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold font-mono bg-primary/20 text-primary">
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                  {collapsed && badge !== undefined && badge > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })
          )
        )}
      </nav>

      {/* Profile + collapse */}
      <div className={cn('py-4 shrink-0 border-t border-white/[0.04]', collapsed ? 'px-2' : 'px-3')}>
        <div className={cn('flex items-center', collapsed ? 'justify-center' : 'gap-1')} ref={profileRef}>
          <button onClick={() => setProfileOpen(!profileOpen)}
            className={cn('flex items-center gap-3 rounded-xl transition-all hover:bg-white/[0.04] relative', collapsed ? 'p-2 justify-center' : 'px-3 py-2.5 flex-1 min-w-0 text-left')}
          >
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-semibold shrink-0 text-white"
              style={{ background: 'rgba(59,130,246,0.2)', backdropFilter: 'blur(8px)' }}>
              {user.name?.charAt(0).toUpperCase() ?? 'U'}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-medium truncate text-white/80">{user.name}</p>
                <p className="text-[10px] capitalize font-mono text-white/40">{user.role}</p>
              </div>
            )}
          </button>

          {profileOpen && (
            <div className="absolute bottom-16 rounded-xl py-1.5 min-w-[160px] z-50"
              style={{
                left: collapsed ? '60px' : '12px',
                background: 'linear-gradient(135deg, rgba(20,25,35,0.98), rgba(12,15,22,0.98))',
                backdropFilter: 'blur(20px)',
                border: '1px solid rgba(255,255,255,0.12)',
                boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
              }}>
              <Link href="/profile" onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2.5 px-3.5 py-2 text-[12px] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors">
                <UserIcon size={13} /> Perfil
              </Link>
              <div className="my-1 border-t border-white/[0.06]" />
              <button onClick={() => { setProfileOpen(false); onSignOut(); }}
                className="flex items-center gap-2.5 px-3.5 py-2 w-full text-[12px] text-white/50 hover:text-red-400 hover:bg-red-400/[0.06] transition-colors">
                <LogOut size={13} /> Sair
              </button>
            </div>
          )}

          {!collapsed && (
            <button onClick={() => setCollapsed(true)}
              className="p-1.5 text-white/25 hover:text-white/60 transition-colors shrink-0"
              title="Recolher"
            >
              <PanelLeftClose size={14} />
            </button>
          )}
        </div>

        {collapsed && (
          <button onClick={() => setCollapsed(false)}
            className="mx-auto mt-2 p-1.5 text-white/25 hover:text-white/60 transition-colors flex justify-center"
            title="Expandir"
          >
            <PanelLeftOpen size={14} />
          </button>
        )}
      </div>
    </aside>
  );
}
