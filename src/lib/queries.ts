import "server-only";
import { query } from "./db";
import type { FarmKind } from "./parser";

/** Sua parte do lucro: service = balance inteiro; pt = lucro total dividido igualmente. */
const SHARE = "(s.balance / GREATEST(s.party_size, 1))";

/**
 * Só PT: quanto você recebe (+) ou paga (-) para acertar a party.
 * = sua parte do lucro - o balance que ficou com o seu char. NULL se não souber qual é o seu char.
 */
const MY_TRANSFER = `(SELECT ${SHARE} - pm.balance FROM session_party_members pm
                      WHERE pm.session_id = s.id AND pm.name = s.my_member)`;

/** No resumo, PT conta só o loot/supplies do seu char (ou a média por pessoa se o char não estiver definido). */
function mine(col: "loot" | "supplies") {
  return `(CASE WHEN s.kind = 'pt' THEN COALESCE(
            (SELECT pm.${col} FROM session_party_members pm WHERE pm.session_id = s.id AND pm.name = s.my_member),
            s.${col} / GREATEST(s.party_size, 1))
          ELSE s.${col} END)`;
}

export type CharKind = "main" | "service";

export interface Filters {
  monster?: string;
  kind?: FarmKind;
  character?: number;
  /** "YYYY-MM-DD" (data do jogo) */
  day?: string;
}

function where(userId: number, f: Filters, params: unknown[]) {
  params.push(userId);
  let sql = `s.user_id = $${params.length}`;
  if (f.monster) {
    params.push(f.monster.toLowerCase());
    sql += ` AND EXISTS (SELECT 1 FROM session_monsters fm WHERE fm.session_id = s.id AND fm.name = $${params.length})`;
  }
  if (f.kind) {
    params.push(f.kind);
    sql += ` AND s.kind = $${params.length}`;
  }
  if (f.character) {
    params.push(f.character);
    sql += ` AND s.character_id = $${params.length}`;
  }
  if (f.day) {
    params.push(f.day);
    sql += ` AND s.started_at::date = $${params.length}::date`;
  }
  return sql;
}

export function parseKind(v: unknown): FarmKind | undefined {
  return v === "service" || v === "pt" ? v : undefined;
}

export function parseId(v: unknown): number | undefined {
  const n = typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function parseDay(v: unknown): string | undefined {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
}

export interface Summary {
  sessions: number;
  minutes: number;
  loot: number;
  supplies: number;
  balance: number;
  share: number;
  toReceive: number;
  received: number;
  pendingSessions: number;
  transferIn: number; // PT: total que os outros têm que te passar (pendente)
  transferOut: number; // PT: total que você tem que passar (pendente)
  ptWithoutChar: number; // PTs sem "meu char" definido
}

export async function getSummary(userId: number, f: Filters = {}): Promise<Summary> {
  const params: unknown[] = [];
  const [row] = await query<Summary>(
    `SELECT
       COUNT(*)::int                                                    AS sessions,
       COALESCE(SUM(s.duration_min), 0)::int                            AS minutes,
       COALESCE(SUM(${mine("loot")}), 0)                                AS loot,
       COALESCE(SUM(${mine("supplies")}), 0)                            AS supplies,
       COALESCE(SUM(s.balance), 0)                                      AS balance,
       COALESCE(SUM(${SHARE}), 0)                                       AS share,
       COALESCE(SUM(${SHARE}) FILTER (WHERE NOT s.received), 0)         AS "toReceive",
       COALESCE(SUM(${SHARE}) FILTER (WHERE s.received), 0)             AS received,
       COUNT(*) FILTER (WHERE NOT s.received)::int                      AS "pendingSessions",
       COALESCE(SUM(GREATEST(${MY_TRANSFER}, 0)) FILTER (WHERE NOT s.received AND s.kind = 'pt'), 0)  AS "transferIn",
       COALESCE(SUM(GREATEST(-${MY_TRANSFER}, 0)) FILTER (WHERE NOT s.received AND s.kind = 'pt'), 0) AS "transferOut",
       COUNT(*) FILTER (WHERE s.kind = 'pt' AND s.my_member IS NULL)::int AS "ptWithoutChar"
     FROM sessions s
     WHERE ${where(userId, f, params)}`,
    params,
  );
  return row;
}

export async function getKindCounts(userId: number) {
  const rows = await query<{ kind: FarmKind; n: number }>(
    "SELECT kind, COUNT(*)::int AS n FROM sessions WHERE user_id = $1 GROUP BY kind",
    [userId],
  );
  const out = { service: 0, pt: 0 };
  for (const r of rows) out[r.kind] = r.n;
  return out;
}

export interface SessionRow {
  id: number;
  started_at: string | null;
  ended_at: string | null;
  duration_min: number;
  loot: number;
  supplies: number;
  balance: number;
  share: number;
  party_size: number;
  received: boolean;
  xp: number | null;
  kind: FarmKind;
  my_member: string | null;
  my_transfer: number | null;
  character_id: number | null;
  character_name: string | null;
  member_names: string[];
  monsters: { name: string; count: number }[];
}

export async function getSessions(userId: number, f: Filters & { limit?: number } = {}) {
  const params: unknown[] = [];
  const w = where(userId, f, params);
  let limit = "";
  if (f.limit) {
    params.push(f.limit);
    limit = `LIMIT $${params.length}`;
  }
  return query<SessionRow>(
    `SELECT s.id, s.started_at, s.ended_at, s.duration_min, s.loot, s.supplies, s.balance,
            ${SHARE} AS share, s.party_size, s.received, s.xp, s.kind, s.my_member,
            ${MY_TRANSFER} AS my_transfer, s.character_id,
            (SELECT c.name FROM characters c WHERE c.id = s.character_id) AS character_name,
            COALESCE((SELECT json_agg(pm.name ORDER BY pm.is_leader DESC, pm.name)
                      FROM session_party_members pm WHERE pm.session_id = s.id), '[]') AS member_names,
            COALESCE((SELECT json_agg(json_build_object('name', m.name, 'count', m.count) ORDER BY m.count DESC)
                      FROM session_monsters m WHERE m.session_id = s.id), '[]') AS monsters
     FROM sessions s
     WHERE ${w}
     ORDER BY s.started_at DESC NULLS LAST, s.id DESC
     ${limit}`,
    params,
  );
}

export interface MonsterTotal {
  name: string;
  kills: number;
  sessions: number;
  minutes: number;
  share: number;
}

export async function getMonsterTotals(userId: number, f: Filters = {}) {
  const params: unknown[] = [];
  return query<MonsterTotal>(
    `SELECT m.name,
            SUM(m.count)::int               AS kills,
            COUNT(DISTINCT s.id)::int       AS sessions,
            SUM(s.duration_min)::int        AS minutes,
            SUM(${SHARE})                   AS share
     FROM session_monsters m
     JOIN sessions s ON s.id = m.session_id
     WHERE ${where(userId, { kind: f.kind, character: f.character }, params)}
     GROUP BY m.name
     ORDER BY kills DESC`,
    params,
  );
}

export interface ItemTotal {
  name: string;
  count: number;
  sessions: number;
}

export async function getItemTotals(userId: number, f: Filters = {}) {
  const params: unknown[] = [];
  return query<ItemTotal>(
    `SELECT i.name, SUM(i.count)::int AS count, COUNT(DISTINCT s.id)::int AS sessions
     FROM session_items i
     JOIN sessions s ON s.id = i.session_id
     WHERE ${where(userId, f, params)}
     GROUP BY i.name
     ORDER BY count DESC`,
    params,
  );
}

export interface SessionDetail extends Omit<SessionRow, "monsters" | "member_names"> {  raw_xp: number | null;
  raw_xp_h: number | null;
  xp_h: number | null;
  damage: number | null;
  damage_h: number | null;
  healing: number | null;
  healing_h: number | null;
  loot_type: string | null;
  notes: string | null;
  raw_text: string;
  received_at: string | null;
  extra: Record<string, string>;
  monsters: { name: string; count: number }[];
  items: { name: string; count: number }[];
  members: {
    name: string;
    is_leader: boolean;
    loot: number;
    supplies: number;
    balance: number;
    damage: number | null;
    healing: number | null;
  }[];
}

export async function getSession(userId: number, id: number): Promise<SessionDetail | null> {
  const [row] = await query<SessionDetail>(
    `SELECT s.*, ${SHARE} AS share, ${MY_TRANSFER} AS my_transfer,
       (SELECT c.name FROM characters c WHERE c.id = s.character_id) AS character_name,
       COALESCE((SELECT json_agg(json_build_object('name', m.name, 'count', m.count) ORDER BY m.count DESC)
                 FROM session_monsters m WHERE m.session_id = s.id), '[]') AS monsters,
       COALESCE((SELECT json_agg(json_build_object('name', i.name, 'count', i.count) ORDER BY i.count DESC)
                 FROM session_items i WHERE i.session_id = s.id), '[]') AS items,
       COALESCE((SELECT json_agg(p ORDER BY p.is_leader DESC, p.balance DESC)
                 FROM session_party_members p WHERE p.session_id = s.id), '[]') AS members
     FROM sessions s WHERE s.id = $1 AND s.user_id = $2`,
    [id, userId],
  );
  return row ?? null;
}

/** Chars que você já marcou como seus em PTs (para pré-selecionar no próximo split). */
export async function getMyChars(userId: number) {
  const rows = await query<{ my_member: string }>(
    `SELECT my_member FROM sessions WHERE user_id = $1 AND my_member IS NOT NULL
     GROUP BY my_member ORDER BY MAX(id) DESC`,
    [userId],
  );
  return rows.map((r) => r.my_member);
}

export interface Character {
  id: number;
  name: string;
  kind: CharKind;
  sessions: number;
  minutes: number;
  share: number;
  last_hunt: string | null;
}

/** Seus personagens com o total acumulado de cada um. */
export async function getCharacters(userId: number) {
  return query<Character>(
    `SELECT c.id, c.name, c.kind,
            COUNT(s.id)::int                      AS sessions,
            COALESCE(SUM(s.duration_min), 0)::int AS minutes,
            COALESCE(SUM(${SHARE}), 0)            AS share,
            MAX(s.started_at)                     AS last_hunt
     FROM characters c
     LEFT JOIN sessions s ON s.character_id = c.id
     WHERE c.user_id = $1
     GROUP BY c.id
     ORDER BY (c.kind = 'main') DESC, lower(c.name)`,
    [userId],
  );
}

/** Char usado no último split de service (para pré-selecionar no formulário). */
export async function getLastServiceCharacter(userId: number) {
  const [row] = await query<{ character_id: number }>(
    `SELECT character_id FROM sessions WHERE user_id = $1 AND kind = 'service' AND character_id IS NOT NULL
     ORDER BY id DESC LIMIT 1`,
    [userId],
  );
  return row?.character_id ?? null;
}
