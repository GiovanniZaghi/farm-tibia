import "server-only";
import { createHash } from "node:crypto";
import { pool, ensureSchema } from "./db";
import { parseSplit, type ParsedSplit } from "./parser";

export type SaveResult = { ok: true; id: number } | { ok: false; error: string; id?: number };

function hashOf(text: string) {
  const normalized = text.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  return createHash("sha256").update(normalized).digest("hex");
}

export async function saveSplit(userId: number, text: string, notes?: string): Promise<SaveResult> {
  let p: ParsedSplit;
  try {
    p = parseSplit(text);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  await ensureSchema();
  const hash = hashOf(text);
  const dup = await pool.query<{ id: number }>("SELECT id FROM sessions WHERE content_hash = $1 AND user_id = $2", [hash, userId]);
  if (dup.rows[0]) {
    return { ok: false, error: "Esse split já foi salvo antes.", id: dup.rows[0].id };
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const partySize = Math.max(p.members.length, 1);
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO sessions (started_at, ended_at, duration_min, loot, supplies, balance,
         raw_xp, xp, raw_xp_h, xp_h, damage, damage_h, healing, healing_h,
         loot_type, party_size, extra, notes, raw_text, content_hash, user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       RETURNING id`,
      [
        p.startedAt, p.endedAt, p.durationMin, p.loot, p.supplies, p.balance,
        p.rawXp, p.xp, p.rawXpH, p.xpH, p.damage, p.damageH, p.healing, p.healingH,
        p.lootType, partySize, JSON.stringify(p.extra), notes?.trim() || null, text, hash, userId,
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

