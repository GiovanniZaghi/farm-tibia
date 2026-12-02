import "server-only";
import { query } from "./db";

/** Parte do jogador: solo = balance inteiro; party = balance dividido igualmente. */
const SHARE = "(s.balance / GREATEST(s.party_size, 1))";

function monsterFilter(monster: string | undefined, params: unknown[]) {
  if (!monster) return "";
  params.push(monster.toLowerCase());
  return `AND EXISTS (SELECT 1 FROM session_monsters fm WHERE fm.session_id = s.id AND fm.name = $${params.length})`;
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
}

export async function getSummary(userId: number, monster?: string): Promise<Summary> {
  const params: unknown[] = [userId];
  const [row] = await query<Summary>(
    `SELECT
       COUNT(*)::int                                                  AS sessions,
       COALESCE(SUM(s.duration_min), 0)::int                          AS minutes,
       COALESCE(SUM(s.loot), 0)                                       AS loot,
       COALESCE(SUM(s.supplies), 0)                                   AS supplies,
       COALESCE(SUM(s.balance), 0)                                    AS balance,
       COALESCE(SUM(${SHARE}), 0)                                     AS share,
       COALESCE(SUM(${SHARE}) FILTER (WHERE NOT s.received), 0)       AS "toReceive",
       COALESCE(SUM(${SHARE}) FILTER (WHERE s.received), 0)           AS received,
       COUNT(*) FILTER (WHERE NOT s.received)::int                    AS "pendingSessions"
     FROM sessions s
     WHERE s.user_id = $1 ${monsterFilter(monster, params)}`,
    params,
  );
  return row;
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
  monsters: { name: string; count: number }[];
}

export async function getSessions(userId: number, opts: { monster?: string; limit?: number } = {}) {
  const params: unknown[] = [userId];
  const filter = monsterFilter(opts.monster, params);
  let limit = "";
  if (opts.limit) {
    params.push(opts.limit);
    limit = `LIMIT $${params.length}`;
  }
  return query<SessionRow>(
    `SELECT s.id, s.started_at, s.ended_at, s.duration_min, s.loot, s.supplies, s.balance,
            ${SHARE} AS share, s.party_size, s.received, s.xp,
            COALESCE((SELECT json_agg(json_build_object('name', m.name, 'count', m.count) ORDER BY m.count DESC)
                      FROM session_monsters m WHERE m.session_id = s.id), '[]') AS monsters
     FROM sessions s
     WHERE s.user_id = $1 ${filter}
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

export async function getMonsterTotals(userId: number) {
  return query<MonsterTotal>(
    `SELECT m.name,
            SUM(m.count)::int               AS kills,
            COUNT(DISTINCT s.id)::int       AS sessions,
            SUM(s.duration_min)::int        AS minutes,
            SUM(${SHARE})                   AS share
     FROM session_monsters m
     JOIN sessions s ON s.id = m.session_id
     WHERE s.user_id = $1
     GROUP BY m.name
     ORDER BY kills DESC`,
    [userId],
  );
}

export interface ItemTotal {
  name: string;
  count: number;
  sessions: number;
}

export async function getItemTotals(userId: number, monster?: string) {
  const params: unknown[] = [userId];
  return query<ItemTotal>(
    `SELECT i.name, SUM(i.count)::int AS count, COUNT(DISTINCT s.id)::int AS sessions
     FROM session_items i
     JOIN sessions s ON s.id = i.session_id
     WHERE s.user_id = $1 ${monsterFilter(monster, params)}
     GROUP BY i.name
     ORDER BY count DESC`,
    params,
  );
}

export interface SessionDetail extends Omit<SessionRow, "monsters"> {
  raw_xp: number | null;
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
    `SELECT s.*, ${SHARE} AS share,
       COALESCE((SELECT json_agg(json_build_object('name', m.name, 'count', m.count) ORDER BY m.count DESC)
                 FROM session_monsters m WHERE m.session_id = s.id), '[]') AS monsters,
       COALESCE((SELECT json_agg(json_build_object('name', i.name, 'count', i.count) ORDER BY i.count DESC)
                 FROM session_items i WHERE i.session_id = s.id), '[]') AS items,
       COALESCE((SELECT json_agg(p ORDER BY p.balance DESC)
                 FROM session_party_members p WHERE p.session_id = s.id), '[]') AS members
     FROM sessions s WHERE s.id = $1 AND s.user_id = $2`,
    [id, userId],
  );
  return row ?? null;
}
