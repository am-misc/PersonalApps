-- Personal Life OS — Neon PostgreSQL Schema
-- Run this in your Neon SQL Editor (https://console.neon.tech)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Universal Pages (Goals, nested Pages, Tables, Tasks)
CREATE TABLE IF NOT EXISTS pages (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   UUID REFERENCES pages(id) ON DELETE CASCADE,
  page_type   TEXT NOT NULL DEFAULT 'page',  -- 'goal' | 'page' | 'task' | 'table'
  title       TEXT NOT NULL,
  icon        TEXT DEFAULT '📄',
  content     TEXT DEFAULT '',               -- Notes / markdown body
  properties  JSONB DEFAULT '{}'::jsonb,     -- status, priority, tags, etc.
  due_date    DATE,
  is_done     BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pages_parent ON pages(parent_id);
CREATE INDEX IF NOT EXISTS idx_pages_due ON pages(due_date);

-- 2. Interconnecting Links (Two-way relations between any two pages/goals/tasks)
CREATE TABLE IF NOT EXISTS page_relations (
  source_id   UUID REFERENCES pages(id) ON DELETE CASCADE,
  target_id   UUID REFERENCES pages(id) ON DELETE CASCADE,
  label       TEXT NOT NULL DEFAULT 'related_to',
  created_at  TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (source_id, target_id, label)
);

-- 3. Spending Categories (migrated from spend_cats)
CREATE TABLE IF NOT EXISTS spend_categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL,
  color       TEXT
);

-- 4. Spending Entries (migrated from spend_items + optional link to Goal/Page)
CREATE TABLE IF NOT EXISTS spend_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  amount      NUMERIC(12,2) NOT NULL,
  category    TEXT NOT NULL,
  spent_date  DATE NOT NULL,
  note        TEXT DEFAULT '',
  page_id     UUID REFERENCES pages(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_spend_date ON spend_entries(spent_date);

-- Seed default spending categories
INSERT INTO spend_categories (name) VALUES
  ('🍜 Food'),
  ('🚌 Transport'),
  ('🛍️ Shopping'),
  ('🎮 Fun'),
  ('🏠 Home'),
  ('💊 Health'),
  ('📚 Study')
ON CONFLICT (name) DO NOTHING;
