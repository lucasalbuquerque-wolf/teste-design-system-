'use client';

import { useState, useEffect, useRef } from 'react';
import { MoreHorizontal, UserPlus, Shield, UserMinus, UserCheck, Clock, Copy, Check, RefreshCw, XCircle, AlertTriangle } from 'lucide-react';

interface UserRow { id: string; email: string; name: string; role: string; is_active: boolean; created_at: string; last_login?: string; deactivated_at?: string; }
interface InviteRow { id: string; email: string; role: string; status: string; expires_at: string; created_at: string; }
interface AuditRow { id: string; actor_id: string; action: string; target_email?: string; target_user_id?: string; details?: Record<string, unknown>; created_at: string; }

export default function TabTeam({ role, currentUserId }: { role: string; currentUserId: string }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [invitations, setInvitations] = useState<InviteRow[]>([]);
  const [auditLog, setAuditLog] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'active' | 'invites' | 'deactivated' | 'audit'>('active');
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('editor');
  const [inviteUrl, setInviteUrl] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ id: string; action: string; label: string } | null>(null);
  const [settings, setSettings] = useState<Record<string, number>>({});
  const menuRef = useRef<HTMLDivElement>(null);

  const isAdmin = role === 'admin';

  useEffect(() => {
    Promise.all([
      fetch('/api/users').then(r => r.json()),
      fetch('/api/settings').then(r => r.json()),
    ]).then(([userData, settingsData]) => {
      setUsers(userData.users || []);
      setInvitations(userData.invitations || []);
      setAuditLog(userData.auditLog || []);
      if (settingsData) setSettings({ production_capacity: settingsData.production_capacity || 2, team_size: settingsData.team_size || 2 });
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    function handler(e: MouseEvent) { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpenMenu(null); }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  async function refresh() {
    const res = await fetch('/api/users').then(r => r.json());
    setUsers(res.users || []);
    setInvitations(res.invitations || []);
    setAuditLog(res.auditLog || []);
  }

  async function sendInvite() {
    setError(''); setSending(true);
    const res = await fetch('/api/invite/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: inviteEmail, role: inviteRole }) });
    const data = await res.json();
    if (data.error) { setError(data.error); setSending(false); return; }
    setInviteUrl(data.inviteUrl);
    setSending(false);
    refresh();
  }

  async function userAction(action: string, targetId: string, newRole?: string) {
    setOpenMenu(null); setConfirmAction(null);
    const res = await fetch('/api/users', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, targetId, newRole }) });
    const data = await res.json();
    if (data.error) { alert(data.error); return; }
    refresh();
  }

  async function cancelInvite(invitationId: string) {
    const res = await fetch('/api/invite/cancel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitationId }) });
    const data = await res.json();
    if (data.error) { alert(data.error); return; }
    refresh();
  }

  async function resendInvite(invitationId: string) {
    const res = await fetch('/api/invite/resend', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invitationId }) });
    const data = await res.json();
    if (data.error) { alert(data.error); return; }
    if (data.inviteUrl) {
      await navigator.clipboard.writeText(data.inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    refresh();
  }

  async function saveCapacity() {
    await fetch('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) });
  }

  if (loading) return <div className="text-[13px] text-muted-foreground">Carregando...</div>;

  const activeUsers = users.filter(u => u.is_active);
  const deactivatedUsers = users.filter(u => !u.is_active);
  const pendingInvites = invitations.filter(i => i.status === 'pending');
  const adminCount = activeUsers.filter(u => u.role === 'admin').length;

  const roleLabel = (r: string) => r === 'admin' ? 'Admin' : r === 'editor' ? 'Editor' : 'Approver';
  const roleColor = (r: string) => r === 'admin' ? 'bg-primary/15 text-primary' : r === 'editor' ? 'bg-primary-mid/15 text-primary-mid' : 'bg-surface-cream/15 text-surface-cream';
  const formatDate = (d: string | undefined) => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '—';
  const timeAgo = (d: string | undefined) => {
    if (!d) return 'nunca';
    const diff = Date.now() - new Date(d).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}min atrás`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h atrás`;
    const days = Math.floor(hours / 24);
    return `${days}d atrás`;
  };

  const auditActionLabel: Record<string, string> = {
    invite_sent: 'Convite enviado',
    invite_cancelled: 'Convite cancelado',
    invite_accepted: 'Convite aceito',
    role_changed: 'Role alterado',
    user_deactivated: 'Usuário desativado',
    user_reactivated: 'Usuário reativado',
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-[14px] font-semibold text-foreground">Equipe</h3>
        {isAdmin && (
          <button onClick={() => { setShowInvite(!showInvite); setInviteUrl(''); setError(''); setInviteEmail(''); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep">
            <UserPlus size={12} />Convidar Membro
          </button>
        )}
      </div>

      {/* Capacity (admin only) */}
      {isAdmin && (
        <div className="flex gap-4">
          <div className="flex-1">
            <label className="block text-[11px] text-muted-foreground font-mono mb-1">Artigos/semana</label>
            <input type="number" min="1" max="50" value={settings.production_capacity || 2}
              onChange={e => setSettings(p => ({ ...p, production_capacity: parseInt(e.target.value) || 2 }))} onBlur={saveCapacity}
              className="w-full px-3 py-2 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground" />
          </div>
          <div className="flex-1">
            <label className="block text-[11px] text-muted-foreground font-mono mb-1">Tamanho equipe</label>
            <input type="number" min="1" max="50" value={settings.team_size || 2}
              onChange={e => setSettings(p => ({ ...p, team_size: parseInt(e.target.value) || 2 }))} onBlur={saveCapacity}
              className="w-full px-3 py-2 rounded-[8px] border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground" />
          </div>
        </div>
      )}

      {/* Invite form */}
      {showInvite && isAdmin && (
        <div className="p-4 rounded-[10px] border border-primary/20 space-y-3">
          {!inviteUrl ? (<>
            <div className="grid grid-cols-[1fr_auto] gap-2">
              <input type="email" placeholder="Email do novo membro" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground placeholder:text-white/30" />
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value)}
                className="px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[12px] text-foreground">
                <option value="editor">Editor</option><option value="approver">Approver</option><option value="admin">Admin</option>
              </select>
            </div>
            {error && <p className="text-[11px] text-error">{error}</p>}
            <div className="flex gap-2 justify-end">
              <button onClick={() => setShowInvite(false)} className="px-3 py-1.5 rounded-[8px] text-[11px] text-muted-foreground hover:bg-white/[0.04]">Cancelar</button>
              <button onClick={sendInvite} disabled={sending || !inviteEmail}
                className="px-3 py-1.5 rounded-[8px] text-[11px] font-semibold text-primary-foreground bg-primary disabled:opacity-50">
                {sending ? 'Enviando...' : 'Enviar Convite'}
              </button>
            </div>
          </>) : (
            <div className="space-y-2">
              <p className="text-[12px] text-success font-medium">Convite criado! Compartilhe o link (válido por 72h):</p>
              <div className="flex gap-2">
                <input value={inviteUrl} readOnly className="flex-1 px-3 py-2 rounded-[8px] bg-bg-page border border-[rgba(59, 130, 246,0.1)] text-[11px] text-foreground font-mono" />
                <button onClick={() => { navigator.clipboard.writeText(inviteUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                  className="px-2.5 py-2 rounded-[8px] bg-primary/10 text-primary hover:bg-primary/20">
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
              <button onClick={() => { setShowInvite(false); setInviteUrl(''); setInviteEmail(''); }} className="text-[11px] text-muted-foreground hover:text-muted-foreground">Fechar</button>
            </div>
          )}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex gap-1 p-1 rounded-[10px] w-fit">
        {isAdmin ? (
          [
            ['active', `Ativos (${activeUsers.length})`],
            ['invites', `Convites (${pendingInvites.length})`],
            ['deactivated', `Desativados (${deactivatedUsers.length})`],
            ['audit', 'Audit Log'],
          ] as [string, string][]
        ).map(([key, label]) => (
          <button key={key} onClick={() => setSubTab(key as typeof subTab)}
            className={`px-3 py-1.5 rounded-[8px] text-[11px] font-medium transition-colors ${subTab === key ? 'bg-white/[0.10] text-foreground' : 'text-muted-foreground hover:text-muted-foreground'}`}>
            {label}
          </button>
        )) : (
          <button className="px-3 py-1.5 rounded-[8px] text-[11px] font-medium text-foreground">Membros ({activeUsers.length})</button>
        )}
      </div>

      {/* Confirm dialog */}
      {confirmAction && (
        <div className="flex items-center gap-2 p-3 rounded-[10px] bg-error/5 border border-error/15">
          <AlertTriangle size={14} className="text-error shrink-0" />
          <span className="text-[11px] text-error flex-1">{confirmAction.label}</span>
          <button onClick={() => userAction(confirmAction.action, confirmAction.id)}
            className="px-2.5 py-1 rounded-[6px] text-[10px] font-medium bg-error/20 text-error hover:bg-error/30">Confirmar</button>
          <button onClick={() => setConfirmAction(null)}
            className="px-2.5 py-1 rounded-[6px] text-[10px] text-muted-foreground hover:text-muted-foreground">Cancelar</button>
        </div>
      )}

      {/* Active members */}
      {subTab === 'active' && (
        <div className="space-y-2" ref={menuRef}>
          {activeUsers.map(u => {
            const isLastAdmin = u.role === 'admin' && adminCount <= 1;
            const isSelf = u.id === currentUserId;
            return (
              <div key={u.id} className="flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)] group">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-deep to-accent-primary/40 flex items-center justify-center text-[11px] font-semibold text-foreground">
                    {u.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <div>
                    <p className="text-[12px] font-medium text-foreground">
                      {u.name} {isSelf && <span className="text-muted-foreground">(você)</span>}
                    </p>
                    <p className="text-[10px] text-muted-foreground font-mono">{u.email}</p>
                    <p className="text-[9px] text-white/30">Último acesso: {timeAgo(u.last_login)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-medium ${roleColor(u.role)}`}>{roleLabel(u.role)}</span>
                  {isAdmin && !isSelf && (
                    <div className="relative">
                      <button onClick={() => setOpenMenu(openMenu === u.id ? null : u.id)}
                        className="p-1 rounded-[6px] text-muted-foreground hover:bg-white/[0.04] opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreHorizontal size={14} />
                      </button>
                      {openMenu === u.id && (
                        <div className="absolute right-0 top-8 z-20 w-52 py-1 rounded-[10px] glass-card-elevated shadow-xl">
                          <p className="px-3 py-1 text-[10px] text-muted-foreground font-mono">Mudar role</p>
                          {['admin', 'editor', 'approver'].filter(r => r !== u.role).map(r => (
                            <button key={r} onClick={() => userAction('change_role', u.id, r)}
                              className="w-full px-3 py-1.5 text-left text-[11px] text-muted-foreground hover:bg-white/[0.04] flex items-center gap-2">
                              <Shield size={11} />{roleLabel(r)}
                            </button>
                          ))}
                          <div className="my-1 border-t border-[rgba(59, 130, 246,0.08)]" />
                          {isLastAdmin ? (
                            <div className="px-3 py-1.5 text-[10px] text-white/30 flex items-center gap-2" title="Não é possível desativar o último admin">
                              <UserMinus size={11} />Desativar <span className="text-[8px] ml-auto">(último admin)</span>
                            </div>
                          ) : (
                            <button onClick={() => { setOpenMenu(null); setConfirmAction({ id: u.id, action: 'deactivate', label: `Desativar ${u.name}? O usuário perderá acesso.` }); }}
                              className="w-full px-3 py-1.5 text-left text-[11px] text-error/80 hover:bg-error/5 flex items-center gap-2">
                              <UserMinus size={11} />Desativar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pending invites */}
      {subTab === 'invites' && isAdmin && (
        <div className="space-y-2">
          {pendingInvites.length === 0 && <p className="text-center text-[12px] text-white/30 py-6">Nenhum convite pendente.</p>}
          {pendingInvites.map(inv => {
            const isExpired = new Date(inv.expires_at) < new Date();
            return (
              <div key={inv.id} className={`flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)] ${isExpired ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-3">
                  <Clock size={14} className={isExpired ? 'text-error' : 'text-surface-cream'} />
                  <div>
                    <p className="text-[12px] text-foreground font-mono">{inv.email}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {isExpired ? <span className="text-error">Expirado</span> : `Expira: ${formatDate(inv.expires_at)}`}
                      {' · Enviado: ' + formatDate(inv.created_at)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${roleColor(inv.role)}`}>{roleLabel(inv.role)}</span>
                  <button onClick={() => resendInvite(inv.id)} title="Reenviar (gera novo link)"
                    className="p-1 rounded-[6px] text-primary-mid hover:bg-white/[0.04]"><RefreshCw size={12} /></button>
                  <button onClick={() => cancelInvite(inv.id)} title="Cancelar convite"
                    className="p-1 rounded-[6px] text-error/60 hover:bg-error/10"><XCircle size={12} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Deactivated */}
      {subTab === 'deactivated' && isAdmin && (
        <div className="space-y-2">
          {deactivatedUsers.length === 0 && <p className="text-center text-[12px] text-white/30 py-6">Nenhum usuário desativado.</p>}
          {deactivatedUsers.map(u => (
            <div key={u.id} className="flex items-center justify-between p-3 rounded-[10px] border border-[rgba(59, 130, 246,0.04)] opacity-60">
              <div>
                <p className="text-[12px] text-foreground">{u.name}</p>
                <p className="text-[10px] text-muted-foreground font-mono">{u.email}</p>
                {u.deactivated_at && <p className="text-[9px] text-white/30">Desativado em {formatDate(u.deactivated_at)}</p>}
              </div>
              <button onClick={() => userAction('reactivate', u.id)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-[6px] text-[10px] text-primary bg-primary/10 hover:bg-primary/20">
                <UserCheck size={11} />Reativar
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Audit log */}
      {subTab === 'audit' && isAdmin && (
        <div className="space-y-0.5">
          {auditLog.length === 0 && <p className="text-center text-[12px] text-white/30 py-6">Nenhuma ação registrada.</p>}
          {auditLog.map(log => {
            const actor = users.find(u => u.id === log.actor_id);
            const target = log.target_user_id ? users.find(u => u.id === log.target_user_id) : null;
            return (
              <div key={log.id} className="flex items-start gap-3 px-3 py-2.5 rounded-[8px] hover:bg-white/[0.04] group">
                {/* Timeline dot */}
                <div className="flex flex-col items-center mt-1.5">
                  <div className={`w-2 h-2 rounded-full ${
                    log.action.includes('deactivat') ? 'bg-error' : log.action.includes('role') ? 'bg-primary' : 'bg-primary-mid'
                  }`} />
                  <div className="w-px h-full bg-[rgba(59, 130, 246,0.06)] mt-1" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-medium text-foreground">{actor?.name || 'Sistema'}</span>
                    <span className="text-[10px] text-muted-foreground">{auditActionLabel[log.action] || log.action}</span>
                    {log.target_email && <span className="text-[10px] font-mono text-primary-mid">{log.target_email}</span>}
                    {target && !log.target_email && <span className="text-[10px] font-mono text-primary-mid">{target.name}</span>}
                  </div>
                  {log.details && Object.keys(log.details).length > 0 && (
                    <p className="text-[9px] text-white/30 font-mono mt-0.5">
                      {Object.entries(log.details).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                    </p>
                  )}
                  <p className="text-[9px] text-white/30 mt-0.5">
                    {new Date(log.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
