-- Umbler Editorial Engine — Initial Schema
-- All 17 tables from PRD Section B

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- 3.1 users
-- ============================================
CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT UNIQUE NOT NULL,
  name            TEXT NOT NULL,
  role            TEXT CHECK (role IN ('admin','editor','approver')) DEFAULT 'editor',
  avatar_url      TEXT,
  preferences     JSONB DEFAULT '{}',
  is_active       BOOLEAN DEFAULT true,
  deactivated_at  TIMESTAMPTZ,
  deactivated_by  UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT now(),
  last_login      TIMESTAMPTZ
);

-- ============================================
-- 3.2 invitations
-- ============================================
CREATE TABLE invitations (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT NOT NULL,
  role            TEXT CHECK (role IN ('admin','editor','approver')) NOT NULL,
  token           TEXT UNIQUE NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL,
  status          TEXT CHECK (status IN ('pending','accepted','expired','cancelled')) DEFAULT 'pending',
  invited_by      UUID REFERENCES users(id),
  accepted_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.3 user_audit_log
-- ============================================
CREATE TABLE user_audit_log (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id        UUID REFERENCES users(id),
  action          TEXT NOT NULL,
  -- 'invite_sent'|'invite_cancelled'|'invite_accepted'|'role_changed'|'user_deactivated'|'user_reactivated'
  target_email    TEXT,
  target_user_id  UUID REFERENCES users(id),
  details         JSONB,
  -- ex: {"from_role":"editor","to_role":"approver"}
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.4 settings (singleton)
-- ============================================
CREATE TABLE settings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- APIs (encrypt via Supabase Vault in production)
  anthropic_key         TEXT NOT NULL,
  ideogram_key          TEXT,
  wp_url                TEXT,
  wp_user               TEXT,
  wp_app_password       TEXT,
  gsc_tokens            JSONB,
  gsc_property          TEXT,
  -- Capacity
  production_capacity   INT DEFAULT 2,
  team_size             INT DEFAULT 2,
  -- AI models per task
  model_generation      TEXT DEFAULT 'claude-opus-4-6',
  model_validation      TEXT DEFAULT 'claude-sonnet-4-6',
  model_parsing         TEXT DEFAULT 'claude-haiku-4-5-20251001',
  -- AI visibility queries
  ai_visibility_queries TEXT[],
  -- Meta
  updated_at            TIMESTAMPTZ DEFAULT now(),
  updated_by            UUID REFERENCES users(id)
);

-- ============================================
-- 3.5 bible_configs (7 rows: 1 global + 6 formats)
-- ============================================
CREATE TABLE bible_configs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  format                TEXT NOT NULL UNIQUE,
  -- 'global'|'opinion'|'howto'|'comparison'|'listicle'|'glossary'|'checklist'
  system_prompt         TEXT NOT NULL,
  tone_description      TEXT,
  banned_words          TEXT[],
  title_formulas        TEXT[],
  eval_criteria         JSONB,
  global_instructions   TEXT,
  structure_rules       JSONB,
  cta_positions         TEXT[],
  updated_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.6 tone_settings (fine-tuning controls)
-- ============================================
CREATE TABLE tone_settings (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  format                TEXT NOT NULL UNIQUE,
  formality             INT DEFAULT 50 CHECK (formality BETWEEN 0 AND 100),
  -- 0=very informal, 50=Bible default, 100=very formal
  technical_depth       INT DEFAULT 50 CHECK (technical_depth BETWEEN 0 AND 100),
  -- 0=layperson, 50=default, 100=very technical
  provocation           INT DEFAULT 50 CHECK (provocation BETWEEN 0 AND 100),
  -- 0=neutral, 50=default, 100=provocative
  umbler_mentions       INT DEFAULT 50 CHECK (umbler_mentions BETWEEN 0 AND 100),
  -- 0=almost none, 50=default, 100=every section
  data_density          INT DEFAULT 50 CHECK (data_density BETWEEN 0 AND 100),
  -- 0=narrative, 50=default, 100=data in every paragraph
  sentence_length       INT DEFAULT 50 CHECK (sentence_length BETWEEN 0 AND 100),
  -- 0=short sentences, 50=default, 100=long sentences
  cta_intensity         INT DEFAULT 50 CHECK (cta_intensity BETWEEN 0 AND 100),
  -- 0=subtle CTAs, 50=default, 100=aggressive CTAs
  custom_instructions   TEXT,
  adjustment_history    JSONB DEFAULT '[]',
  updated_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.7 brand_kit (singleton)
-- ============================================
CREATE TABLE brand_kit (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  colors_primary        TEXT[],
  colors_secondary      TEXT[],
  colors_accent         TEXT[],
  fonts                 TEXT[],
  logo_url              TEXT,
  reference_images      TEXT[],
  ideogram_base_prompt  TEXT,
  image_rules           JSONB,
  svg_style_rules       TEXT,
  visual_instructions   TEXT,
  updated_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.8 strategies
-- ============================================
CREATE TABLE strategies (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title                 TEXT NOT NULL,
  cycle_type            TEXT CHECK (cycle_type IN ('weekly','biweekly','monthly')),
  start_date            DATE NOT NULL,
  end_date              DATE NOT NULL,
  status                TEXT CHECK (status IN ('draft','active','completed')) DEFAULT 'draft',
  focus_input           TEXT,
  focus_weight          INT CHECK (focus_weight BETWEEN 0 AND 100) DEFAULT 30,
  restrictions          TEXT,
  mode                  TEXT CHECK (mode IN ('cold_start','data_driven')) DEFAULT 'cold_start',
  data_snapshot         JSONB,
  suggested_mix         JSONB,
  mix_justification     TEXT,
  competitor_analysis   TEXT,
  completion_report     JSONB,
  learnings             TEXT,
  next_recommendations  TEXT,
  created_by            UUID REFERENCES users(id),
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.9 calendar_slots
-- ============================================
CREATE TABLE calendar_slots (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id           UUID REFERENCES strategies(id) ON DELETE SET NULL,
  article_id            UUID, -- FK added after articles table
  planned_date          DATE NOT NULL,
  format                TEXT NOT NULL,
  suggested_topic       TEXT,
  suggested_keyword     TEXT,
  justification         TEXT,
  status                TEXT CHECK (status IN ('empty','planned','in_progress','done')) DEFAULT 'empty',
  assigned_to           UUID REFERENCES users(id),
  is_unplanned          BOOLEAN DEFAULT false,
  sort_order            INT DEFAULT 0,
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.10 articles
-- ============================================
CREATE TABLE articles (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title                 TEXT NOT NULL,
  subtitle              TEXT,
  slug                  TEXT,
  format                TEXT NOT NULL,
  author_name           TEXT DEFAULT 'Flávio Augusto',
  author_role           TEXT DEFAULT 'CEO da Umbler',
  html_content          TEXT,
  meta_description      TEXT,
  tags_seo              TEXT[],
  schema_markup         TEXT,
  blocks                JSONB,
  images                JSONB,
  image_requests        JSONB,
  internal_links        JSONB,
  external_links        JSONB,
  new_links_pending     JSONB,
  primary_keyword       TEXT,
  secondary_keywords    TEXT[],
  cluster               TEXT,
  funnel_stage          TEXT CHECK (funnel_stage IN ('tofu','mofu','bofu')),
  source_news           TEXT,
  tension               TEXT,
  take                  TEXT,
  tier                  INT,
  self_evaluation       JSONB,
  tone_snapshot         JSONB,
  status                TEXT CHECK (status IN (
    'draft','pending_images','review','approved','sent_to_wp','published','needs_update'
  )) DEFAULT 'draft',
  wp_post_id            INT,
  wp_url                TEXT,
  published_at          TIMESTAMPTZ,
  strategy_id           UUID REFERENCES strategies(id) ON DELETE SET NULL,
  calendar_slot_id      UUID REFERENCES calendar_slots(id) ON DELETE SET NULL,
  perf_impressions      INT DEFAULT 0,
  perf_clicks           INT DEFAULT 0,
  perf_ctr              DECIMAL(5,2) DEFAULT 0,
  perf_position         DECIMAL(5,1) DEFAULT 0,
  perf_updated_at       TIMESTAMPTZ,
  created_by            UUID REFERENCES users(id),
  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now(),
  word_count            INT DEFAULT 0
);

-- Add FK from calendar_slots to articles
ALTER TABLE calendar_slots
  ADD CONSTRAINT fk_calendar_slots_article
  FOREIGN KEY (article_id) REFERENCES articles(id) ON DELETE SET NULL;

-- ============================================
-- 3.11 article_feedback
-- ============================================
CREATE TABLE article_feedback (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id            UUID REFERENCES articles(id) ON DELETE CASCADE,
  reviewer_id           UUID REFERENCES users(id),
  changes_made          TEXT,
  reason                TEXT,
  category              TEXT,
  -- 'tone'|'data'|'cta'|'structure'|'images'|'seo'|'other'
  severity              TEXT CHECK (severity IN ('minor','moderate','major')) DEFAULT 'moderate',
  tone_drift_detected   BOOLEAN DEFAULT false,
  tone_drift_type       TEXT,
  -- 'too_formal'|'too_generic'|'weak_thesis'|'excessive_cta'|'missing_data'|'wrong_tone'
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.12 knowledge_sources
-- ============================================
CREATE TABLE knowledge_sources (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type                  TEXT CHECK (type IN ('url','document')) NOT NULL,
  url                   TEXT,
  label                 TEXT,
  file_url              TEXT,
  file_name             TEXT,
  use_in_formats        TEXT[],
  description           TEXT,
  last_crawled_at       TIMESTAMPTZ,
  crawled_content       TEXT,
  is_active             BOOLEAN DEFAULT true,
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.13 link_library
-- ============================================
CREATE TABLE link_library (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type                  TEXT CHECK (type IN ('internal','external')) NOT NULL,
  url                   TEXT NOT NULL,
  title                 TEXT NOT NULL,
  cluster               TEXT,
  source_type           TEXT,
  frequency             TEXT CHECK (frequency IN ('high','medium','low','never')) DEFAULT 'medium',
  usage_count           INT DEFAULT 0,
  last_used_at          TIMESTAMPTZ,
  notes                 TEXT,
  is_active             BOOLEAN DEFAULT true,
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.14 gsc_data
-- ============================================
CREATE TABLE gsc_data (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  date                  DATE NOT NULL,
  page                  TEXT NOT NULL,
  query                 TEXT,
  country               TEXT DEFAULT 'BRA',
  device                TEXT,
  impressions           INT DEFAULT 0,
  clicks                INT DEFAULT 0,
  ctr                   DECIMAL(5,4) DEFAULT 0,
  position              DECIMAL(5,1) DEFAULT 0,
  synced_at             TIMESTAMPTZ DEFAULT now(),
  UNIQUE(date, page, query, country, device)
);

-- ============================================
-- 3.15 content_decay_alerts
-- ============================================
CREATE TABLE content_decay_alerts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id            UUID REFERENCES articles(id) ON DELETE CASCADE,
  alert_type            TEXT,
  severity              TEXT CHECK (severity IN ('low','medium','high','critical')),
  description           TEXT,
  metric_before         DECIMAL,
  metric_after          DECIMAL,
  period_days           INT,
  suggested_action      TEXT,
  status                TEXT CHECK (status IN ('new','acknowledged','resolved','dismissed')) DEFAULT 'new',
  resolved_at           TIMESTAMPTZ,
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.16 ai_visibility_checks
-- ============================================
CREATE TABLE ai_visibility_checks (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query                 TEXT NOT NULL,
  results               JSONB,
  umbler_mentioned      BOOLEAN DEFAULT false,
  competitors_mentioned TEXT[],
  checked_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- 3.17 generation_logs
-- ============================================
CREATE TABLE generation_logs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id            UUID REFERENCES articles(id),
  task_type             TEXT,
  model_used            TEXT,
  prompt_tokens         INT,
  completion_tokens     INT,
  total_cost_usd        DECIMAL(8,4),
  success               BOOLEAN DEFAULT true,
  error_message         TEXT,
  duration_ms           INT,
  created_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_articles_status ON articles(status);
CREATE INDEX idx_articles_format ON articles(format);
CREATE INDEX idx_articles_strategy ON articles(strategy_id);
CREATE INDEX idx_articles_created_by ON articles(created_by);
CREATE INDEX idx_calendar_slots_strategy ON calendar_slots(strategy_id);
CREATE INDEX idx_calendar_slots_date ON calendar_slots(planned_date);
CREATE INDEX idx_calendar_slots_status ON calendar_slots(status);
CREATE INDEX idx_gsc_data_date_page ON gsc_data(date, page);
CREATE INDEX idx_gsc_data_query ON gsc_data(query);
CREATE INDEX idx_article_feedback_article ON article_feedback(article_id);
CREATE INDEX idx_content_decay_article ON content_decay_alerts(article_id);
CREATE INDEX idx_content_decay_status ON content_decay_alerts(status);
CREATE INDEX idx_invitations_token ON invitations(token);
CREATE INDEX idx_invitations_email ON invitations(email);
CREATE INDEX idx_user_audit_log_actor ON user_audit_log(actor_id);
CREATE INDEX idx_generation_logs_article ON generation_logs(article_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_active ON users(is_active);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE bible_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tone_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE brand_kit ENABLE ROW LEVEL SECURITY;
ALTER TABLE strategies ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE link_library ENABLE ROW LEVEL SECURITY;
ALTER TABLE gsc_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_decay_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_visibility_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE generation_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- RLS POLICIES
-- ============================================

-- Users
CREATE POLICY "Users can view all active users" ON users
  FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- Invitations
CREATE POLICY "Admins can manage invitations" ON invitations
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );
CREATE POLICY "Anyone can read invitations by token" ON invitations
  FOR SELECT USING (true);

-- Settings
CREATE POLICY "Authenticated can read settings" ON settings
  FOR SELECT USING (true);
CREATE POLICY "Admins can update settings" ON settings
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );

-- Bible configs
CREATE POLICY "Authenticated can read bible" ON bible_configs
  FOR SELECT USING (true);
CREATE POLICY "Admins can update bible" ON bible_configs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );

-- Tone settings
CREATE POLICY "Authenticated can read tone" ON tone_settings
  FOR SELECT USING (true);
CREATE POLICY "Admins and editors can update tone" ON tone_settings
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin','editor') AND is_active = true)
  );

-- Brand kit
CREATE POLICY "Authenticated can read brand" ON brand_kit
  FOR SELECT USING (true);
CREATE POLICY "Admins can update brand" ON brand_kit
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );

-- Strategies
CREATE POLICY "Authenticated can read strategies" ON strategies
  FOR SELECT USING (true);
CREATE POLICY "Admins can manage strategies" ON strategies
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );

-- Calendar slots
CREATE POLICY "Authenticated can read calendar" ON calendar_slots
  FOR SELECT USING (true);
CREATE POLICY "Admins and editors can manage calendar" ON calendar_slots
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin','editor') AND is_active = true)
  );

-- Articles
CREATE POLICY "Authenticated can read articles" ON articles
  FOR SELECT USING (true);
CREATE POLICY "Admins and editors can manage articles" ON articles
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin','editor') AND is_active = true)
  );

-- Article feedback
CREATE POLICY "Authenticated can read feedback" ON article_feedback
  FOR SELECT USING (true);
CREATE POLICY "Authenticated can create feedback" ON article_feedback
  FOR INSERT WITH CHECK (true);

-- Knowledge sources
CREATE POLICY "Authenticated can read sources" ON knowledge_sources
  FOR SELECT USING (true);
CREATE POLICY "Admins and editors can manage sources" ON knowledge_sources
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin','editor') AND is_active = true)
  );

-- Link library
CREATE POLICY "Authenticated can read links" ON link_library
  FOR SELECT USING (true);
CREATE POLICY "Admins and editors can manage links" ON link_library
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin','editor') AND is_active = true)
  );

-- GSC data
CREATE POLICY "Authenticated can read gsc" ON gsc_data
  FOR SELECT USING (true);
CREATE POLICY "System can manage gsc" ON gsc_data
  FOR ALL USING (true);

-- Content decay alerts
CREATE POLICY "Authenticated can read decay" ON content_decay_alerts
  FOR SELECT USING (true);
CREATE POLICY "System can manage decay" ON content_decay_alerts
  FOR ALL USING (true);

-- AI visibility checks
CREATE POLICY "Authenticated can read ai checks" ON ai_visibility_checks
  FOR SELECT USING (true);
CREATE POLICY "Admins can manage ai checks" ON ai_visibility_checks
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );

-- Generation logs
CREATE POLICY "Authenticated can read logs" ON generation_logs
  FOR SELECT USING (true);
CREATE POLICY "System can create logs" ON generation_logs
  FOR INSERT WITH CHECK (true);

-- Audit log
CREATE POLICY "Admins can read audit log" ON user_audit_log
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin' AND is_active = true)
  );
CREATE POLICY "System can create audit log" ON user_audit_log
  FOR INSERT WITH CHECK (true);
