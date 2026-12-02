import "server-only";
import { createHash } from "node:crypto";
import { getPool, ensureSchema } from "./db";
import { kindOf, parseSplit, type ParsedSplit } from "./parser";

export type SaveResult = { ok: true; id: number } | { ok: false; error: string; id?: number };

function hashOf(text: string) {
  const normalized = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  return createHash("sha256").update(normalized).digest("hex");
}

export async function saveSplit(
  userId: number,
  text: string,
  opts: { notes?: string; myMember?: string | null; characterId?: number | null; characterName?: string | null } = {},
): Promise<SaveResult> {
  let p: ParsedSplit;
  try {
    p = parseSplit(text);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  await ensureSchema();
  const hash = hashOf(text);
  const dup = await getPool().query<{ id: number }>("SELECT id FROM sessions WHERE content_hash = $1 AND user_id = $2", [hash, userId]);
  if (dup.rows[0]) {
    return { ok: false, error: "Esse split já foi salvo antes.", id: dup.rows[0].id };
  }

  const kind = kindOf(p);
  const memberNames = p.members.map((m) => m.name);
  const { rows: chars } = await getPool().query<{ id: number; name: string }>(
    "SELECT id, name FROM characters WHERE user_id = $1",
    [userId],
  );
  const charByName = (n: string | null | undefined) =>
    n ? chars.find((c) => c.name.toLowerCase() === n.trim().toLowerCase()) : undefined;

  let myMember: string | null = null;
  let characterId: number | null = null;
  if (kind === "pt") {
    // Um personagem cadastrado que estava na party também identifica você.
    const registered = memberNames.find((n) => charByName(n));
    if (opts.myMember && memberNames.includes(opts.myMember)) {
      myMember = opts.myMember;
    } else if (registered) {
      myMember = registered;
    } else {
      // Não informado: tenta um char que você já usou antes em outra PT.
      const prev = await getPool().query<{ my_member: string }>(
        `SELECT my_member FROM sessions WHERE user_id = $1 AND my_member = ANY($2::text[])
         ORDER BY id DESC LIMIT 1`,
        [userId, memberNames],
      );
      myMember = prev.rows[0]?.my_member ?? null;
      if (!myMember) {
        // Ou um char com o mesmo nome do seu username.
        const u = await getPool().query<{ username: string }>("SELECT username FROM users WHERE id = $1", [userId]);
        const un = u.rows[0]?.username.toLowerCase();
        myMember = memberNames.find((n) => n.toLowerCase() === un) ?? null;
      }
    }
    characterId = charByName(myMember)?.id ?? (registered ? charByName(registered)?.id ?? null : null);
  } else {
    // Service: o char escolhido no formulário (null = escolheu "sem char").
    // Pela API (não informado): ?char=Nome, ou o único char cadastrado.
    characterId =
      opts.characterId !== undefined
        ? (chars.find((c) => c.id === opts.characterId)?.id ?? null)
        : (charByName(opts.characterName ?? opts.myMember)?.id ?? (chars.length === 1 ? chars[0].id : null));
  }

  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const partySize = Math.max(p.members.length, 1);
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO sessions (started_at, ended_at, duration_min, loot, supplies, balance,
         raw_xp, xp, raw_xp_h, xp_h, damage, damage_h, healing, healing_h,
         loot_type, party_size, extra, notes, raw_text, content_hash, user_id, kind, my_member, character_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
       RETURNING id`,
      [
        p.startedAt, p.endedAt, p.durationMin, p.loot, p.supplies, p.balance,
        p.rawXp, p.xp, p.rawXpH, p.xpH, p.damage, p.damageH, p.healing, p.healingH,
        p.lootType, partySize, JSON.stringify(p.extra), opts.notes?.trim() || null, text, hash, userId, kind, myMember, characterId,
      ],
    );
    const id = rows[0].id;

    for (const m of p.monsters) {
      await client.query("INSERT INTO session_monsters (session_id, name, count) VALUES ($1,$2,$3)", [id, m.name, m.count]);
    }
    for (const i of p.items) {
      await client.query("INSERT INTO session_items (session_id, name, count) VALUES ($1,$2,$3)", [id, i.name, i.count]);
    }
    for (const m of p.members) {
      await client.query(
        `INSERT INTO session_party_members (session_id, name, is_leader, loot, supplies, balance, damage, healing)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
        [id, m.name, m.isLeader, m.loot, m.supplies, m.balance, m.damage, m.healing],
      );
    }
    await client.query("COMMIT");
    return { ok: true, id };
  } catch (e) {
    await client.query("ROLLBACK");
    return { ok: false, error: `Erro ao salvar: ${(e as Error).message}` };
  } finally {
    client.release();
  }
}

