export type Role = 'admin' | 'editor' | 'approver';

export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'cancelled';

export type ArticleStatus =
  | 'draft'
  | 'pending_images'
  | 'review'
  | 'approved'
  | 'sent_to_wp'
  | 'published'
  | 'needs_update';

export type StrategyStatus = 'draft' | 'active' | 'completed';

export type CalendarSlotStatus = 'empty' | 'planned' | 'in_progress' | 'done';

export type ArticleFormat = 'opinion' | 'howto' | 'comparison' | 'listicle' | 'glossary' | 'checklist';

export type BibleFormat = 'global' | ArticleFormat;

export type FunnelStage = 'tofu' | 'mofu' | 'bofu';

export type CycleType = 'weekly' | 'biweekly' | 'monthly';

export type StrategyMode = 'cold_start' | 'data_driven';

export type FeedbackCategory = 'tone' | 'data' | 'cta' | 'structure' | 'images' | 'seo' | 'other';

export type FeedbackSeverity = 'minor' | 'moderate' | 'major';

export type ToneDriftType =
  | 'too_formal'
  | 'too_generic'
  | 'weak_thesis'
  | 'excessive_cta'
  | 'missing_data'
  | 'wrong_tone';

export type LinkFrequency = 'high' | 'medium' | 'low' | 'never';

export type DecaySeverity = 'low' | 'medium' | 'high' | 'critical';

export type DecayAlertStatus = 'new' | 'acknowledged' | 'resolved' | 'dismissed';

export type AuditAction =
  | 'invite_sent'
  | 'invite_cancelled'
  | 'invite_accepted'
  | 'role_changed'
  | 'user_deactivated'
  | 'user_reactivated';

export type KnowledgeSourceType = 'url' | 'document';

export type LinkType = 'internal' | 'external';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  avatar_url: string | null;
  preferences: Record<string, unknown>;
  is_active: boolean;
  deactivated_at: string | null;
  deactivated_by: string | null;
  created_at: string;
  last_login: string | null;
}

export interface Invitation {
  id: string;
  email: string;
  role: Role;
  token: string;
  expires_at: string;
  status: InvitationStatus;
  invited_by: string | null;
  accepted_at: string | null;
  created_at: string;
}

export interface UserAuditLog {
  id: string;
  actor_id: string | null;
  action: AuditAction;
  target_email: string | null;
  target_user_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface Settings {
  id: string;
  anthropic_key: string;
  ideogram_key: string | null;
  wp_url: string | null;
  wp_user: string | null;
  wp_app_password: string | null;
  gsc_tokens: Record<string, unknown> | null;
  gsc_property: string | null;
  production_capacity: number;
  team_size: number;
  model_generation: string;
  model_validation: string;
  model_parsing: string;
  ai_visibility_queries: string[] | null;
  updated_at: string;
  updated_by: string | null;
}

export interface BibleConfig {
  id: string;
  format: BibleFormat;
  system_prompt: string;
  tone_description: string | null;
  banned_words: string[] | null;
  title_formulas: string[] | null;
  eval_criteria: Record<string, unknown> | null;
  global_instructions: string | null;
  structure_rules: Record<string, unknown> | null;
  cta_positions: string[] | null;
  updated_at: string;
}

export interface ToneSettings {
  id: string;
  format: string;
  formality: number;
  technical_depth: number;
  provocation: number;
  umbler_mentions: number;
  data_density: number;
  sentence_length: number;
  cta_intensity: number;
  custom_instructions: string | null;
  adjustment_history: Record<string, unknown>[];
  updated_at: string;
}

export interface BrandKit {
  id: string;
  colors_primary: string[] | null;
  colors_secondary: string[] | null;
  colors_accent: string[] | null;
  fonts: string[] | null;
  logo_url: string | null;
  reference_images: string[] | null;
  ideogram_base_prompt: string | null;
  image_rules: Record<string, unknown> | null;
  svg_style_rules: string | null;
  visual_instructions: string | null;
  updated_at: string;
}

export interface Strategy {
  id: string;
  title: string;
  cycle_type: CycleType | null;
  start_date: string;
  end_date: string;
  status: StrategyStatus;
  focus_input: string | null;
  focus_weight: number;
  restrictions: string | null;
  mode: StrategyMode;
  data_snapshot: Record<string, unknown> | null;
  suggested_mix: Record<string, unknown> | null;
  mix_justification: string | null;
  competitor_analysis: string | null;
  completion_report: Record<string, unknown> | null;
  learnings: string | null;
  next_recommendations: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarSlot {
  id: string;
  strategy_id: string | null;
  article_id: string | null;
  planned_date: string;
  format: ArticleFormat;
  suggested_topic: string | null;
  suggested_keyword: string | null;
  justification: string | null;
  status: CalendarSlotStatus;
  assigned_to: string | null;
  is_unplanned: boolean;
  sort_order: number;
  created_at: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string | null;
  slug: string | null;
  format: ArticleFormat;
  author_name: string;
  author_role: string;
  html_content: string | null;
  meta_description: string | null;
  tags_seo: string[] | null;
  schema_markup: string | null;
  blocks: Record<string, unknown> | null;
  images: Record<string, unknown> | null;
  image_requests: Record<string, unknown> | null;
  internal_links: Record<string, unknown> | null;
  external_links: Record<string, unknown> | null;
  new_links_pending: Record<string, unknown> | null;
  primary_keyword: string | null;
  secondary_keywords: string[] | null;
  cluster: string | null;
  funnel_stage: FunnelStage | null;
  source_news: string | null;
  tension: string | null;
  take: string | null;
  tier: number | null;
  self_evaluation: Record<string, unknown> | null;
  tone_snapshot: Record<string, unknown> | null;
  status: ArticleStatus;
  wp_post_id: number | null;
  wp_url: string | null;
  published_at: string | null;
  strategy_id: string | null;
  calendar_slot_id: string | null;
  perf_impressions: number;
  perf_clicks: number;
  perf_ctr: number;
  perf_position: number;
  perf_updated_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  word_count: number;
}

export interface ArticleFeedback {
  id: string;
  article_id: string;
  reviewer_id: string | null;
  changes_made: string | null;
  reason: string | null;
  category: FeedbackCategory | null;
  severity: FeedbackSeverity;
  tone_drift_detected: boolean;
  tone_drift_type: ToneDriftType | null;
  created_at: string;
}

export interface KnowledgeSource {
  id: string;
  type: KnowledgeSourceType;
  url: string | null;
  label: string | null;
  file_url: string | null;
  file_name: string | null;
  use_in_formats: string[] | null;
  description: string | null;
  last_crawled_at: string | null;
  crawled_content: string | null;
  is_active: boolean;
  created_at: string;
}

export interface LinkLibraryEntry {
  id: string;
  type: LinkType;
  url: string;
  title: string;
  cluster: string | null;
  source_type: string | null;
  frequency: LinkFrequency;
  usage_count: number;
  last_used_at: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface GscData {
  id: string;
  date: string;
  page: string;
  query: string | null;
  country: string;
  device: string | null;
  impressions: number;
  clicks: number;
  ctr: number;
  position: number;
  synced_at: string;
}

export interface ContentDecayAlert {
  id: string;
  article_id: string;
  alert_type: string | null;
  severity: DecaySeverity | null;
  description: string | null;
  metric_before: number | null;
  metric_after: number | null;
  period_days: number | null;
  suggested_action: string | null;
  status: DecayAlertStatus;
  resolved_at: string | null;
  created_at: string;
}

export interface AiVisibilityCheck {
  id: string;
  query: string;
  results: Record<string, unknown> | null;
  umbler_mentioned: boolean;
  competitors_mentioned: string[] | null;
  checked_at: string;
}

export interface GenerationLog {
  id: string;
  article_id: string | null;
  task_type: string | null;
  model_used: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  total_cost_usd: number | null;
  success: boolean;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
}
