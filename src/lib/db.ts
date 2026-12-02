import "server-only";
import { Pool, types } from "pg";

// timestamp (sem fuso) volta como string crua: é o horário do jogo, não queremos conversão de fuso.
types.setTypeParser(1114, (v) => v);
// bigint / numeric viram number (valores de gold cabem com folga em Number).
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));

const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  schemaReady?: Promise<void>;
};

export const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      "postgres://postgres:postgres@localhost:5432/spliter_tibia",
    max: 5,
  });
globalForDb.pgPool = pool;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower ON users (lower(username));

CREATE TABLE IF NOT EXISTS auth_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id              SERIAL PRIMARY KEY,
  started_at      TIMESTAMP,
  ended_at        TIMESTAMP,
  duration_min    INTEGER NOT NULL DEFAULT 0,
  loot            BIGINT  NOT NULL DEFAULT 0,
  supplies        BIGINT  NOT NULL DEFAULT 0,
  balance         BIGINT  NOT NULL DEFAULT 0,
  raw_xp          BIGINT,
  xp              BIGINT,
  raw_xp_h        BIGINT,
  xp_h            BIGINT,
  damage          BIGINT,
  damage_h        BIGINT,
  healing         BIGINT,
  healing_h       BIGINT,
  loot_type       TEXT,
  party_size      INTEGER NOT NULL DEFAULT 1,
  extra           JSONB   NOT NULL DEFAULT '{}'::jsonb,
  received        BOOLEAN NOT NULL DEFAULT FALSE,
  received_at     TIMESTAMPTZ,
  notes           TEXT,
  raw_text        TEXT    NOT NULL,
  content_hash    TEXT    NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS session_monsters (
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  count      INTEGER NOT NULL,
  PRIMARY KEY (session_id, name)
);

CREATE TABLE IF NOT EXISTS session_items (
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  count      INTEGER NOT NULL,
  PRIMARY KEY (session_id, name)
);

CREATE TABLE IF NOT EXISTS session_party_members (
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  is_leader  BOOLEAN NOT NULL DEFAULT FALSE,
  loot       BIGINT  NOT NULL DEFAULT 0,
  supplies   BIGINT  NOT NULL DEFAULT 0,
  balance    BIGINT  NOT NULL DEFAULT 0,
  damage     BIGINT,
  healing    BIGINT,
  PRIMARY KEY (session_id, name)
);

-- Cada split pertence a um usuário; o mesmo split só é bloqueado para o mesmo usuário.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE sessions DROP CONSTRAINT IF EXISTS sessions_content_hash_key;
CREATE UNIQUE INDEX IF NOT EXISTS sessions_user_hash ON sessions (user_id, content_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_session_monsters_name ON session_monsters (name);
CREATE INDEX IF NOT EXISTS idx_session_items_name ON session_items (name);
`;

export function ensureSchema() {
  globalForDb.schemaReady ??= pool.query(SCHEMA).then(() => undefined);
  return globalForDb.schemaReady;
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const res = await pool.query(text, params);
  return res.rows as T[];
}
