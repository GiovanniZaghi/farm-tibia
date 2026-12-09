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

/**
 * Local: Postgres da máquina. Vercel: DATABASE_URL vem da integração com o Neon.
 * O pg já trata sslmode=require como verify-full; deixamos explícito para não poluir o log com aviso.
 */
function connectionString() {
  // A integração Neon/Vercel cria DATABASE_URL e POSTGRES_URL — ou, se conectada com prefixo, algo como NEON_DATABASE_URL.
  const prefixed = Object.keys(process.env).find((k) => /_(DATABASE_URL|POSTGRES_URL)$/.test(k));
  const url =
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    (prefixed ? process.env[prefixed] : undefined) ??
    (process.env.VERCEL ? undefined : "postgres://postgres:postgres@localhost:5432/spliter_tibia");
  if (!url) {
    throw new Error(
      "DATABASE_URL não está configurada na Vercel. Conecte o banco Neon ao projeto (Storage → Connect) " +
        "ou crie a variável em Settings → Environment Variables, e faça um novo deploy.",
    );
  }
  return url.replace(/([?&])sslmode=(require|prefer|verify-ca)(?=&|$)/, "$1sslmode=verify-full");
}

/** Pool criado no primeiro uso (assim uma variável faltando vira erro claro na requisição, não no import/build). */
export function getPool(): Pool {
  globalForDb.pgPool ??= new Pool({
    connectionString: connectionString(),
    // Em serverless cada instância segura poucas conexões e solta logo as ociosas (o pooler do Neon faz o resto).
    max: process.env.VERCEL ? 3 : 5,
    idleTimeoutMillis: process.env.VERCEL ? 5_000 : 30_000,
    connectionTimeoutMillis: 10_000,
  });
  return globalForDb.pgPool;
}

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
-- Tipo do farm: 'service' (Hunting Session Analyser) ou 'pt' (Party Hunt); my_member = seu char na party.
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'service';
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS my_member TEXT;
UPDATE sessions SET kind = 'pt' WHERE kind = 'service' AND EXISTS (SELECT 1 FROM session_party_members p WHERE p.session_id = sessions.id);
-- Personagens do usuário: main ou service. Cada split pode ficar vinculado a um deles.
CREATE TABLE IF NOT EXISTS characters (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT    NOT NULL,
  kind       TEXT    NOT NULL DEFAULT 'main' CHECK (kind IN ('main', 'service')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS characters_user_name ON characters (user_id, lower(name));
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS character_id INTEGER REFERENCES characters(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_character ON sessions (character_id);
-- PTs antigas: liga ao personagem cadastrado que estava na party (o seu char da party, senão o primeiro que bater).
UPDATE sessions s SET character_id = c.id
FROM characters c
WHERE s.kind = 'pt' AND s.character_id IS NULL AND c.user_id = s.user_id
  AND EXISTS (SELECT 1 FROM session_party_members pm WHERE pm.session_id = s.id AND lower(pm.name) = lower(c.name))
  AND (s.my_member IS NULL OR lower(s.my_member) = lower(c.name)
       OR NOT EXISTS (SELECT 1 FROM characters c2 WHERE c2.user_id = s.user_id AND lower(c2.name) = lower(s.my_member)));
-- Bags raras (Soul War, Primal...): qual item saiu de cada bag dropada na sessão.
CREATE TABLE IF NOT EXISTS session_bags (
  id         SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  bag        TEXT    NOT NULL,
  item       TEXT    NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_session_bags_session ON session_bags (session_id);
-- Valor de venda do item (entra no lucro) e, em PT, quem ficou com ele (repassa a parte dos outros).
ALTER TABLE session_bags ADD COLUMN IF NOT EXISTS value BIGINT NOT NULL DEFAULT 0;
ALTER TABLE session_bags ADD COLUMN IF NOT EXISTS holder TEXT;
-- A sessão só registra quantas bags caíram; item e valor são preenchidos depois na aba Bags (vende depois).
-- O valor fica fora do lucro da sessão; "received" marca quando você recebeu sua parte.
ALTER TABLE session_bags ALTER COLUMN item DROP NOT NULL;
ALTER TABLE session_bags ALTER COLUMN value DROP NOT NULL;
ALTER TABLE session_bags ALTER COLUMN value DROP DEFAULT;
UPDATE session_bags SET value = NULL WHERE value = 0;
ALTER TABLE session_bags ADD COLUMN IF NOT EXISTS received BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE session_bags ADD COLUMN IF NOT EXISTS received_at TIMESTAMPTZ;
-- Login da conta do char (para copiar ao trocar de char). A senha fica criptografada (src/lib/vault.ts).
ALTER TABLE characters ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE characters ADD COLUMN IF NOT EXISTS password_enc TEXT;
-- Nome que você deu para cada hunt (chave = id da hunt conhecida ou o monstro principal).
CREATE TABLE IF NOT EXISTS hunt_names (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hunt_key TEXT    NOT NULL,
  name     TEXT    NOT NULL,
  PRIMARY KEY (user_id, hunt_key)
);
-- Imbuements feitos na hunt: o valor sai do seu lucro da sessão (não mexe na divisão da PT).
CREATE TABLE IF NOT EXISTS session_imbuements (
  id         SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  imbuement  TEXT    NOT NULL,
  tier       TEXT    NOT NULL CHECK (tier IN ('basic', 'intricate', 'powerful')),
  qty        INTEGER NOT NULL DEFAULT 1,
  value      BIGINT  NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_session_imbuements_session ON session_imbuements (session_id);
-- Balance (banco) de cada char ao longo do tempo, para acompanhar no dashboard.
CREATE TABLE IF NOT EXISTS character_balances (
  id           SERIAL PRIMARY KEY,
  character_id INTEGER NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  balance      BIGINT  NOT NULL,
  recorded_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_character_balances_char ON character_balances (character_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_started ON sessions (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_session_monsters_name ON session_monsters (name);
CREATE INDEX IF NOT EXISTS idx_session_items_name ON session_items (name);
`;

/**
 * Cria/atualiza as tabelas uma vez por instância. Roda numa transação com advisory lock para que
 * várias funções subindo ao mesmo tempo (cold start na Vercel) não briguem pelo mesmo CREATE.
 * Se falhar, tenta de novo na próxima requisição.
 */
export function ensureSchema() {
  globalForDb.schemaReady ??= migrate().catch((e) => {
    globalForDb.schemaReady = undefined;
    throw e;
  });
  return globalForDb.schemaReady;
}

async function migrate() {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(717171)");
    await client.query(SCHEMA);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function query<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}
