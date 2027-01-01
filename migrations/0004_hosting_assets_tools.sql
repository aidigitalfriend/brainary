-- Brainary Phase 2 Schema: Real Hosting, Encrypted Credentials, Assets & Tool Execution History
PRAGMA foreign_keys = ON;

-- 1. Real Hosted Websites (served live at https://brainary.io/sites/<slug>/*)
CREATE TABLE IF NOT EXISTS hosted_sites (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT 'html',
  main_file TEXT NOT NULL DEFAULT 'index.html',
  files_json TEXT NOT NULL DEFAULT '{}',
  env_vars_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  view_count INTEGER NOT NULL DEFAULT 0,
  source_app TEXT NOT NULL DEFAULT 'canvas',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_hosted_sites_user_updated ON hosted_sites(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_hosted_sites_project_id ON hosted_sites(project_id);

-- 2. Encrypted Deploy Provider Credentials (AES-256-GCM)
CREATE TABLE IF NOT EXISTS deploy_credentials (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  label TEXT,
  username TEXT,
  token_encrypted TEXT NOT NULL,
  iv TEXT NOT NULL,
  extras_json TEXT NOT NULL DEFAULT '{}',
  is_valid INTEGER NOT NULL DEFAULT 1,
  last_validated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(user_id, provider),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_deploy_credentials_user ON deploy_credentials(user_id);

-- 3. User Uploaded Assets (persisted in D1 and served via /api/assets/:id/raw)
CREATE TABLE IF NOT EXISTS user_assets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'document',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size INTEGER NOT NULL DEFAULT 0,
  data_base64 TEXT NOT NULL,
  source_app TEXT NOT NULL DEFAULT 'canvas',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_assets_user_created ON user_assets(user_id, created_at DESC);

-- 4. Agent Tool Execution History
CREATE TABLE IF NOT EXISTS tool_executions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  tool TEXT NOT NULL,
  input_json TEXT NOT NULL DEFAULT '{}',
  result_json TEXT NOT NULL DEFAULT '{}',
  success INTEGER NOT NULL DEFAULT 1,
  execution_ms INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_tool_executions_user_created ON tool_executions(user_id, created_at DESC);
