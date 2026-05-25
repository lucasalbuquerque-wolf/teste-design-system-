import type { Role } from '@/types';

type Access = true | false | 'read-only';

interface RoleAccess {
  admin: Access;
  editor: Access;
  approver: Access;
  [key: string]: Access;
}

interface PermissionMap {
  [action: string]: RoleAccess;
}

// Section F: Complete permissions matrix per module

const dashboard: PermissionMap = {
  'view_kpis':              { admin: true,  editor: true,  approver: true },
  'tab_performance':        { admin: true,  editor: true,  approver: true },
  'tab_formats_clusters':   { admin: true,  editor: true,  approver: true },
  'tab_correlations':       { admin: true,  editor: false, approver: 'read-only' },
  'tab_content_decay':      { admin: true,  editor: true,  approver: true },
  'tab_ai_visibility':      { admin: true,  editor: false, approver: 'read-only' },
  'tab_costs':              { admin: true,  editor: false, approver: 'read-only' },
  'filters':                { admin: true,  editor: true,  approver: true },
  'export':                 { admin: true,  editor: false, approver: true },
  'run_ai_visibility':      { admin: true,  editor: false, approver: false },
  'alert_generate_edit':    { admin: true,  editor: true,  approver: false },
  'alert_approve':          { admin: true,  editor: false, approver: true },
};

const calendar: PermissionMap = {
  'view':                   { admin: true,  editor: true,  approver: true },
  'drag_drop':              { admin: true,  editor: false, approver: false },
  'create_unplanned':       { admin: true,  editor: true,  approver: false },
  'change_date':            { admin: true,  editor: false, approver: false },
  'change_assigned':        { admin: true,  editor: false, approver: false },
  'click_to_editor':        { admin: true,  editor: true,  approver: false },
  'click_published':        { admin: true,  editor: true,  approver: true },
};

const strategy: PermissionMap = {
  'view_list':              { admin: true,  editor: 'read-only', approver: 'read-only' },
  'create':                 { admin: true,  editor: false, approver: false },
  'configure':              { admin: true,  editor: false, approver: false },
  'generate':               { admin: true,  editor: false, approver: false },
  'adjust_mix':             { admin: true,  editor: false, approver: false },
  'approve_calendar':       { admin: true,  editor: false, approver: false },
  'regenerate':             { admin: true,  editor: false, approver: false },
  'view_report':            { admin: true,  editor: true,  approver: true },
  'mark_completed':         { admin: true,  editor: false, approver: false },
};

const editor: PermissionMap = {
  'generate_strategy':      { admin: true,  editor: true,  approver: false },
  'generate_auto':          { admin: true,  editor: true,  approver: false },
  'generate_manual':        { admin: true,  editor: true,  approver: false },
  'view_preview':           { admin: true,  editor: true,  approver: true },
  'edit_seo':               { admin: true,  editor: true,  approver: false },
  'adjust_tone':            { admin: true,  editor: true,  approver: false },
  'regenerate_tone':        { admin: true,  editor: true,  approver: false },
  'reset_tone':             { admin: true,  editor: false, approver: false },
  'upload_screenshot':      { admin: true,  editor: true,  approver: false },
  'approve_link':           { admin: true,  editor: true,  approver: false },
  'save_draft':             { admin: true,  editor: true,  approver: false },
  'send_review':            { admin: true,  editor: true,  approver: false },
  'approve_wordpress':      { admin: true,  editor: false, approver: true },
  'copy_html':              { admin: true,  editor: true,  approver: true },
  'download_html':          { admin: true,  editor: true,  approver: true },
  'regenerate_article':     { admin: true,  editor: true,  approver: false },
  'delete_article':         { admin: true,  editor: false, approver: false },
};

const articles: PermissionMap = {
  'view_list':              { admin: true,  editor: true,  approver: true },
  'search_filter':          { admin: true,  editor: true,  approver: true },
  'view_detail':            { admin: true,  editor: true,  approver: true },
  'view_evaluation':        { admin: true,  editor: true,  approver: true },
  'view_gsc':               { admin: true,  editor: true,  approver: true },
  'view_feedback':          { admin: true,  editor: true,  approver: true },
  'give_feedback':          { admin: true,  editor: true,  approver: true },
  'mark_tone_drift':        { admin: true,  editor: true,  approver: false },
  'update_article':         { admin: true,  editor: true,  approver: false },
  'view_tone_snapshot':     { admin: true,  editor: true,  approver: false },
};

const settings: PermissionMap = {
  'access':                 { admin: true,  editor: true,  approver: 'read-only' },
  'integrations_view':      { admin: true,  editor: false, approver: true },
  'integrations_edit':      { admin: true,  editor: false, approver: false },
  'integrations_test':      { admin: true,  editor: false, approver: false },
  'bible_view':             { admin: true,  editor: 'read-only', approver: 'read-only' },
  'bible_edit':             { admin: true,  editor: false, approver: false },
  'sources_view':           { admin: true,  editor: true,  approver: 'read-only' },
  'sources_edit':           { admin: true,  editor: true,  approver: false },
  'sources_delete':         { admin: true,  editor: false, approver: false },
  'brand_view':             { admin: true,  editor: 'read-only', approver: 'read-only' },
  'brand_edit':             { admin: true,  editor: false, approver: false },
  'models_view':            { admin: true,  editor: false, approver: 'read-only' },
  'models_edit':            { admin: true,  editor: false, approver: false },
  'team_view':              { admin: true,  editor: true,  approver: true },
  'team_manage':            { admin: true,  editor: false, approver: false },
  'team_invites':           { admin: true,  editor: false, approver: false },
  'team_deactivated':       { admin: true,  editor: false, approver: false },
  'team_audit':             { admin: true,  editor: false, approver: false },
};

const guide: PermissionMap = {
  'access':                 { admin: true,  editor: true,  approver: true },
};

const profile: PermissionMap = {
  'edit_self':              { admin: true,  editor: true,  approver: true },
  'view_stats':             { admin: true,  editor: true,  approver: true },
  'change_own_role':        { admin: false, editor: false, approver: false },
};

const modules: Record<string, PermissionMap> = {
  dashboard,
  calendar,
  strategy,
  editor,
  articles,
  settings,
  guide,
  profile,
};

export function hasPermission(
  role: Role,
  module: string,
  action: string
): Access {
  const modulePerms = modules[module];
  if (!modulePerms) return false;

  const actionPerms = modulePerms[action];
  if (!actionPerms) return false;

  return actionPerms[role];
}

export function canAccess(role: Role, module: string, action: string): boolean {
  const perm = hasPermission(role, module, action);
  return perm === true || perm === 'read-only';
}

export function isReadOnly(role: Role, module: string, action: string): boolean {
  return hasPermission(role, module, action) === 'read-only';
}

// Sidebar visibility: which modules each role can see
export function getVisibleModules(role: Role): string[] {
  const allModules = ['dashboard', 'calendar', 'strategy', 'editor', 'articles', 'settings', 'guide'];
  return allModules.filter((mod) => {
    const perms = modules[mod];
    if (!perms) return false;
    // Module visible if role has at least one truthy permission
    return Object.values(perms).some((p) => p[role] === true || p[role] === 'read-only');
  });
}
