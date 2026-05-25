CREATE TABLE IF NOT EXISTS action_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID REFERENCES strategies(id) ON DELETE CASCADE,

  type TEXT NOT NULL CHECK (type IN (
    'criar_conteudo',
    'otimizar_existente',
    'correcao_tecnica',
    'posicionamento',
    'monitorar'
  )),
  subtype TEXT,

  title TEXT NOT NULL,
  description TEXT NOT NULL,
  rationale TEXT NOT NULL,
  how_to TEXT,
  expected_impact TEXT,

  target_url TEXT,
  target_keyword TEXT,
  related_keywords TEXT[],
  gsc_data JSONB,

  impact_score INTEGER CHECK (impact_score BETWEEN 1 AND 10),
  effort_score INTEGER CHECK (effort_score BETWEEN 1 AND 10),
  priority_score NUMERIC GENERATED ALWAYS AS (impact_score::numeric / NULLIF(effort_score, 0)) STORED,
  impact_level TEXT GENERATED ALWAYS AS (
    CASE
      WHEN impact_score >= 8 THEN 'alto'
      WHEN impact_score >= 5 THEN 'medio'
      ELSE 'baixo'
    END
  ) STORED,

  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'em_andamento', 'concluido', 'descartado')),
  assigned_to UUID REFERENCES users(id),
  due_date DATE,
  completed_at TIMESTAMPTZ,
  notes TEXT,

  source TEXT NOT NULL CHECK (source IN ('estrategia', 'diagnostico', 'manual')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_action_items_strategy ON action_items(strategy_id);
CREATE INDEX idx_action_items_status ON action_items(status);
CREATE INDEX idx_action_items_priority ON action_items(priority_score DESC);
CREATE INDEX idx_action_items_type ON action_items(type);
