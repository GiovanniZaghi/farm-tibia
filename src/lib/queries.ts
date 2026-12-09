import "server-only";
import { query } from "./db";
import type { FarmKind } from "./parser";
import { huntFor, huntMonsters, type Hunt } from "./hunts";

/**
 * Sua parte do lucro: service = balance inteiro; pt = lucro total dividido igualmente.
 * As bags raras ficam de fora: são vendidas depois e contadas à parte (aba Bags).
 */
const PT_SHARE = "(s.balance / GREATEST(s.party_size, 1))";

/** Imbuements marcados na sessão: gasto seu, sai só do seu lucro (a divisão da PT não muda). */
const IMBUE = "(SELECT COALESCE(SUM(si.value), 0) FROM session_imbuements si WHERE si.session_id = s.id)";

/** Seu lucro na sessão = parte do balance - imbuements. */
const SHARE = `(${PT_SHARE} - ${IMBUE})`;

/** De quem é o ponto de vista na PT, em minúsculo: o "seu char" salvo na sessão. */
const DEFAULT_ME = "lower(s.my_member)";

/** Monstro com mais kills da sessão: decide a hunt (PT não traz monstros = NULL). */
const TOP_MONSTER =
  "(SELECT tm.name FROM session_monsters tm WHERE tm.session_id = s.id ORDER BY tm.count DESC, tm.name LIMIT 1)";

/**
 * Ponto de vista da PT. Filtrando por um personagem, os números da PT são os DELE (loot, gasto, acerto);
 * sem filtro, são do "seu char" da sessão.
 */
function viewer(f: Filters, params: unknown[]) {
  if (!f.character) return DEFAULT_ME;
  params.push(f.character);
  return `(SELECT lower(vc.name) FROM characters vc WHERE vc.id = $${params.length})`;
}

/** Linha do char (ponto de vista) na tabela da party. */
function memberCol(col: string, me: string) {
  return `(SELECT pm.${col} FROM session_party_members pm WHERE pm.session_id = s.id AND lower(pm.name) = ${me})`;
}

/**
 * Só PT: quanto o char recebe (+) ou paga (-) para acertar a party.
 * = parte do lucro - o balance que ficou com o char. NULL se não souber qual é o char.
 */
function myTransfer(me: string) {
  return `(SELECT ${PT_SHARE} - pm.balance FROM session_party_members pm
           WHERE pm.session_id = s.id AND lower(pm.name) = ${me})`;
}

/** No resumo, PT conta só o loot/supplies do char (ou a média por pessoa se o char não estiver definido). */
function mine(col: "loot" | "supplies", me: string) {
  return `(CASE WHEN s.kind = 'pt' THEN COALESCE(${memberCol(col, me)}, s.${col} / GREATEST(s.party_size, 1))
          ELSE s.${col} END)`;
}

export type CharKind = "main" | "service";

export interface Filters {
  monster?: string;
  kind?: FarmKind;
  character?: number;
  /** "YYYY-MM-DD" (data do jogo) */
  day?: string;
  /** chave da hunt (ver src/lib/hunts.ts) */
  hunt?: string;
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
    // Splits do char: os vinculados a ele + toda PT em que ele estava na party.
    params.push(f.character);
    const p = `$${params.length}`;
    sql += ` AND (s.character_id = ${p} OR (s.kind = 'pt' AND EXISTS (
              SELECT 1 FROM session_party_members fpm JOIN characters fc ON lower(fc.name) = lower(fpm.name)
              WHERE fpm.session_id = s.id AND fc.id = ${p} AND fc.user_id = s.user_id)))`;
  }
  if (f.day) {
    params.push(f.day);
    sql += ` AND s.started_at::date = $${params.length}::date`;
  }
  if (f.hunt) {
    params.push(huntMonsters(f.hunt));
    sql += ` AND ${TOP_MONSTER} = ANY($${params.length}::text[])`;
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

export function parseHunt(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() && v.length <= 60 ? v.trim().toLowerCase() : undefined;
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
  imbues: number; // gasto com imbuements (já descontado do share)
}

export async function getSummary(userId: number, f: Filters = {}): Promise<Summary> {
  const params: unknown[] = [];
  const me = viewer(f, params);
  const transfer = myTransfer(me);
  const [row] = await query<Summary>(
    `SELECT
       COUNT(*)::int                                                    AS sessions,
       COALESCE(SUM(s.duration_min), 0)::int                            AS minutes,
       COALESCE(SUM(${mine("loot", me)}), 0)                            AS loot,
       COALESCE(SUM(${mine("supplies", me)}), 0)                        AS supplies,
       COALESCE(SUM(s.balance), 0)                                      AS balance,
       COALESCE(SUM(${SHARE}), 0)                                       AS share,
       COALESCE(SUM(${SHARE}) FILTER (WHERE NOT s.received), 0)         AS "toReceive",
       COALESCE(SUM(${SHARE}) FILTER (WHERE s.received), 0)             AS received,
       COUNT(*) FILTER (WHERE NOT s.received)::int                      AS "pendingSessions",
       COALESCE(SUM(GREATEST(${transfer}, 0)) FILTER (WHERE NOT s.received AND s.kind = 'pt'), 0)  AS "transferIn",
       COALESCE(SUM(GREATEST(-${transfer}, 0)) FILTER (WHERE NOT s.received AND s.kind = 'pt'), 0) AS "transferOut",
       COUNT(*) FILTER (WHERE s.kind = 'pt' AND ${transfer} IS NULL)::int AS "ptWithoutChar",
       COALESCE(SUM(${IMBUE}), 0)                                      AS imbues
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
  top_monster: string | null;
  /** soma dos imbuements marcados na sessão (já descontada do share) */
  imbue_cost: number;
}

export interface SessionListRow extends SessionRow {
  /** PT: o char do ponto de vista (o filtrado, ou o "seu char") e o loot/gasto dele. */
  pt_member: string | null;
  pt_loot: number | null;
  pt_supplies: number | null;
  bags: { bag: string; item: string | null; value: number | null }[];
}

export async function getSessions(userId: number, f: Filters & { limit?: number } = {}) {
  const params: unknown[] = [];
  const me = viewer(f, params);
  const w = where(userId, f, params);
  let limit = "";
  if (f.limit) {
    params.push(f.limit);
    limit = `LIMIT $${params.length}`;
  }
  return query<SessionListRow>(
    `SELECT s.id, s.started_at, s.ended_at, s.duration_min, s.loot, s.supplies, s.balance,
            ${SHARE} AS share, ${IMBUE} AS imbue_cost, s.party_size, s.received, s.xp, s.kind, s.my_member,
            ${myTransfer(me)} AS my_transfer, s.character_id, ${TOP_MONSTER} AS top_monster,
            ${memberCol("name", me)} AS pt_member,
            ${memberCol("loot", me)} AS pt_loot,
            ${memberCol("supplies", me)} AS pt_supplies,
            COALESCE((SELECT json_agg(json_build_object('bag', b.bag, 'item', b.item, 'value', b.value) ORDER BY b.id)
                      FROM session_bags b WHERE b.session_id = s.id), '[]') AS bags,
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

/** Nomes que você deu às hunts. */
export async function getHuntNames(userId: number): Promise<Record<string, string>> {
  const rows = await query<{ hunt_key: string; name: string }>(
    "SELECT hunt_key, name FROM hunt_names WHERE user_id = $1",
    [userId],
  );
  return Object.fromEntries(rows.map((r) => [r.hunt_key, r.name]));
}

export interface HuntTotal extends Hunt {
  sessions: number;
  minutes: number;
  share: number;
  last: string | null;
}

/** Suas hunts (agrupadas pelo monstro principal), da mais feita para a menos feita. */
export async function getHunts(userId: number, f: Pick<Filters, "kind" | "character"> = {}) {
  const params: unknown[] = [];
  const w = where(userId, f, params);
  const [rows, names] = await Promise.all([
    query<{ top: string; sessions: number; minutes: number; share: number; last: string | null }>(
      `SELECT t.top, COUNT(*)::int AS sessions, COALESCE(SUM(t.duration_min), 0)::int AS minutes,
              COALESCE(SUM(t.share), 0) AS share, MAX(t.started_at) AS last
       FROM (SELECT ${TOP_MONSTER} AS top, s.duration_min, ${SHARE} AS share, s.started_at
             FROM sessions s WHERE ${w}) t
       WHERE t.top IS NOT NULL
       GROUP BY t.top`,
      params,
    ),
    getHuntNames(userId),
  ]);
  const byKey = new Map<string, HuntTotal>();
  for (const r of rows) {
    const h = huntFor(r.top, names)!;
    const cur = byKey.get(h.key) ?? { ...h, sessions: 0, minutes: 0, share: 0, last: null };
    cur.sessions += r.sessions;
    cur.minutes += r.minutes;
    cur.share += Number(r.share);
    if (r.last && (!cur.last || r.last > cur.last)) cur.last = r.last;
    byKey.set(h.key, cur);
  }
  return [...byKey.values()].sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name));
}

export interface SessionDetail extends Omit<SessionRow, "monsters" | "member_names"> {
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
  bags: { id: number; bag: string; item: string | null; value: number | null; holder: string | null }[];
  imbuements: { id: number; imbuement: string; tier: string; qty: number; value: number }[];
}

export async function getSession(userId: number, id: number): Promise<SessionDetail | null> {
  const [row] = await query<SessionDetail>(
    `SELECT s.*, ${SHARE} AS share, ${IMBUE} AS imbue_cost, ${myTransfer(DEFAULT_ME)} AS my_transfer,
       COALESCE((SELECT json_agg(json_build_object('id', si.id, 'imbuement', si.imbuement, 'tier', si.tier, 'qty', si.qty, 'value', si.value) ORDER BY si.id)
                 FROM session_imbuements si WHERE si.session_id = s.id), '[]') AS imbuements,
       COALESCE((SELECT json_agg(json_build_object('id', b.id, 'bag', b.bag, 'item', b.item, 'value', b.value, 'holder', b.holder) ORDER BY b.id)
                 FROM session_bags b WHERE b.session_id = s.id), '[]') AS bags,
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
  email: string | null;
  has_password: boolean;
}

/** Seus personagens com o total acumulado de cada um. */
export async function getCharacters(userId: number) {
  return query<Character>(
    `SELECT c.id, c.name, c.kind, c.email, (c.password_enc IS NOT NULL) AS has_password,
            COUNT(s.id)::int                      AS sessions,
            COALESCE(SUM(s.duration_min), 0)::int AS minutes,
            COALESCE(SUM(${SHARE}), 0)            AS share,
            MAX(s.started_at)                     AS last_hunt
     FROM characters c
     LEFT JOIN sessions s ON s.user_id = c.user_id AND (s.character_id = c.id OR (s.kind = 'pt' AND EXISTS (
       SELECT 1 FROM session_party_members pm WHERE pm.session_id = s.id AND lower(pm.name) = lower(c.name))))
     WHERE c.user_id = $1
     GROUP BY c.id
     ORDER BY (c.kind = 'main') DESC, lower(c.name)`,
    [userId],
  );
}

export interface BagRow {
  id: number;
  bag: string;
  item: string | null;
  value: number | null;
  holder: string | null;
  received: boolean;
  session_id: number;
  started_at: string | null;
  kind: FarmKind;
  party_size: number;
  members: string[];
  leader: string | null;
  my_member: string | null;
  character_name: string | null;
  /** Sua parte: valor ÷ membros da PT (service = valor inteiro). */
  my_part: number | null;
}

/** Todas as bags raras registradas, com a sessão de onde vieram. Valor fica separado do lucro da sessão. */
export async function getBags(userId: number, f: Filters = {}) {
  const params: unknown[] = [];
  return query<BagRow>(
    `SELECT b.id, b.bag, b.item, b.value, b.holder, b.received,
            s.id AS session_id, s.started_at, s.kind, s.party_size, s.my_member,
            (SELECT c.name FROM characters c WHERE c.id = s.character_id) AS character_name,
            COALESCE((SELECT json_agg(pm.name ORDER BY pm.is_leader DESC, pm.name)
                      FROM session_party_members pm WHERE pm.session_id = s.id), '[]') AS members,
            (SELECT pm.name FROM session_party_members pm WHERE pm.session_id = s.id AND pm.is_leader LIMIT 1) AS leader,
            b.value / GREATEST(s.party_size, 1) AS my_part
     FROM session_bags b JOIN sessions s ON s.id = b.session_id
     WHERE ${where(userId, f, params)}
     ORDER BY s.started_at DESC NULLS LAST, b.id DESC`,
    params,
  );
}

/** Resumo das bags para o dashboard / cabeçalho da aba. */
export async function getBagSummary(userId: number) {
  const [row] = await query<{ total: number; unidentified: number; unpriced: number; pending: number; received: number }>(
    `SELECT COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE b.item IS NULL)::int AS unidentified,
            COUNT(*) FILTER (WHERE b.value IS NULL)::int AS unpriced,
            COALESCE(SUM(b.value / GREATEST(s.party_size, 1)) FILTER (WHERE NOT b.received), 0)::bigint AS pending,
            COALESCE(SUM(b.value / GREATEST(s.party_size, 1)) FILTER (WHERE b.received), 0)::bigint AS received
     FROM session_bags b JOIN sessions s ON s.id = b.session_id
     WHERE s.user_id = $1`,
    [userId],
  );
  return row;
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

export interface BalanceEntry {
  key: string;
  /** manual = balance que você conferiu no jogo; session/bag = recebido (soma no balance). */
  kind: "manual" | "session" | "bag";
  id: number;
  /** manual: o balance digitado; session/bag: quanto entrou. */
  amount: number;
  /** Balance depois desse registro. */
  balance: number;
  at: string;
  session_id: number | null;
  label: string | null;
  /** manual: diferença entre o que você digitou e o esperado (null no primeiro registro). */
  diff: number | null;
}

export interface CharBalance {
  id: number;
  name: string;
  kind: CharKind;
  /** Do mais antigo para o mais novo (os 40 últimos). */
  history: BalanceEntry[];
}

/**
 * Balance de cada char como um extrato: o balance que você confere no jogo (manual) + o que entra quando você marca
 * uma sessão ou bag como recebida (seu lucro / sua parte, a partir da data em que marcou).
 * Calculado na hora: desmarcar, adicionar imbui ou trocar o char da sessão já muda o extrato.
 */
export async function getCharacterBalances(userId: number): Promise<CharBalance[]> {
  const [chars, rows, names] = await Promise.all([
    query<{ id: number; name: string; kind: CharKind }>(
      "SELECT id, name, kind FROM characters WHERE user_id = $1 ORDER BY (kind = 'main') DESC, lower(name)",
      [userId],
    ),
    query<{ char_id: number; kind: BalanceEntry["kind"]; id: number; amount: number; at: string; session_id: number | null; label: string | null }>(
      `SELECT e.char_id, e.kind, e.id, e.amount, e.at::text AS at, e.session_id, e.label FROM (
         SELECT b.character_id AS char_id, 'manual' AS kind, b.id, b.balance AS amount, b.recorded_at AS at,
                NULL::int AS session_id, NULL::text AS label
         FROM character_balances b JOIN characters c ON c.id = b.character_id
         WHERE c.user_id = $1
         UNION ALL
         SELECT s.character_id, 'session', s.id, ${SHARE}, s.received_at, s.id, ${TOP_MONSTER}
         FROM sessions s
         WHERE s.user_id = $1 AND s.received AND s.received_at IS NOT NULL AND s.character_id IS NOT NULL
         UNION ALL
         SELECT s.character_id, 'bag', b.id, b.value / GREATEST(s.party_size, 1), b.received_at, s.id, COALESCE(b.item, b.bag)
         FROM session_bags b JOIN sessions s ON s.id = b.session_id
         WHERE s.user_id = $1 AND b.received AND b.received_at IS NOT NULL AND b.value IS NOT NULL
           AND s.character_id IS NOT NULL
       ) e
       ORDER BY e.at, (e.kind = 'manual'), e.id`,
      [userId],
    ),
    getHuntNames(userId),
  ]);

  const byChar = new Map<number, BalanceEntry[]>();
  const running = new Map<number, number | null>();
  for (const r of rows) {
    const list = byChar.get(r.char_id) ?? [];
    const before = running.get(r.char_id) ?? null;
    let balance: number;
    let diff: number | null = null;
    let label = r.label;
    if (r.kind === "manual") {
      balance = Number(r.amount);
      diff = before == null ? null : balance - before;
    } else {
      balance = (before ?? 0) + Number(r.amount);
      if (r.kind === "session") label = huntFor(r.label, names)?.name ?? null;
    }
    running.set(r.char_id, balance);
    list.push({ ...r, amount: Number(r.amount), key: `${r.kind}-${r.id}`, balance, diff, label });
    byChar.set(r.char_id, list);
  }
  return chars.map((c) => ({ ...c, history: (byChar.get(c.id) ?? []).slice(-40) }));
}
