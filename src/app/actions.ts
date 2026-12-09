"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseSplit, type ParsedSplit } from "@/lib/parser";
import { saveSplit, type SaveResult } from "@/lib/splits";
import { bagById } from "@/lib/bags";
import { decryptSecret, encryptSecret } from "@/lib/vault";
import { imbuementById, TIERS } from "@/lib/imbuements";
import { parseGold } from "@/lib/format";

export type PreviewResult = { ok: true; data: ParsedSplit } | { ok: false; error: string };
export type { SaveResult };

export async function previewSplitAction(text: string): Promise<PreviewResult> {
  await requireUser();
  try {
    return { ok: true, data: parseSplit(text) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function saveSplitAction(
  text: string,
  notes?: string,
  myMember?: string | null,
  characterId?: number | null,
): Promise<SaveResult> {
  const user = await requireUser();
  // O formulário sempre manda a escolha do char de service (null = sem char); em PT ele vem do char da party.
  const r = await saveSplit(user.id, text, { notes, myMember, characterId: characterId ?? null });
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function toggleReceivedAction(id: number, received: boolean) {
  const user = await requireUser();
  await query(
    `UPDATE sessions SET received = $3, received_at = CASE WHEN $3 THEN now() ELSE NULL END
     WHERE id = $1 AND user_id = $2`,
    [id, user.id, received],
  );
  revalidatePath("/", "layout");
}

export async function markAllReceivedAction() {
  const user = await requireUser();
  await query("UPDATE sessions SET received = TRUE, received_at = now() WHERE NOT received AND user_id = $1", [user.id]);
  revalidatePath("/", "layout");
}

export async function deleteSessionAction(id: number) {
  const user = await requireUser();
  await query("DELETE FROM sessions WHERE id = $1 AND user_id = $2", [id, user.id]);
  revalidatePath("/", "layout");
}

export async function updateNotesAction(id: number, notes: string) {
  const user = await requireUser();
  await query("UPDATE sessions SET notes = $3 WHERE id = $1 AND user_id = $2", [id, user.id, notes.trim() || null]);
  revalidatePath("/", "layout");
}

/** Define qual char da party é você (PT). */
export async function setMyMemberAction(id: number, name: string | null) {
  const user = await requireUser();
  // Se esse char da party for um personagem cadastrado, o split fica vinculado a ele.
  await query(
    `UPDATE sessions SET my_member = $3,
       character_id = (SELECT c.id FROM characters c WHERE c.user_id = $2 AND lower(c.name) = lower($3::text))
     WHERE id = $1 AND user_id = $2 AND kind = 'pt'
       AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM session_party_members p WHERE p.session_id = $1 AND p.name = $3))`,
    [id, user.id, name || null],
  );
  revalidatePath("/", "layout");
}

/** Vincula um split (service) a um dos seus personagens. */
export async function setSessionCharacterAction(id: number, characterId: number | null) {
  const user = await requireUser();
  await query(
    `UPDATE sessions SET character_id = $3
     WHERE id = $1 AND user_id = $2
       AND ($3::int IS NULL OR EXISTS (SELECT 1 FROM characters c WHERE c.id = $3 AND c.user_id = $2))`,
    [id, user.id, characterId],
  );
  revalidatePath("/", "layout");
}

// ---------- Bags raras ----------

// Em PT, quem ficou com o item tem que ser da party; se não vier, fica com o leader.
const HOLDER_SQL = `CASE WHEN s.kind = 'pt' THEN COALESCE(
    (SELECT pm.name FROM session_party_members pm WHERE pm.session_id = s.id AND pm.name = $HOLDER::text),
    (SELECT pm.name FROM session_party_members pm WHERE pm.session_id = s.id ORDER BY pm.is_leader DESC, pm.name LIMIT 1))
  END`;

function cleanValue(value: number | null) {
  return value != null && Number.isFinite(value) && value > 0 ? Math.round(value) : null;
}

/**
 * Na sessão só dizemos quantas bags de cada tipo caíram. Aumentar cria bags "a identificar";
 * diminuir apaga só as que ainda não têm item (as já identificadas se removem na aba Bags).
 */
export async function setBagCountAction(sessionId: number, bagId: string, count: number) {
  const user = await requireUser();
  const bag = bagById(bagId);
  if (!bag || !Number.isInteger(count) || count < 0 || count > 50) return;
  const [s] = await query<{ id: number }>("SELECT id FROM sessions WHERE id = $1 AND user_id = $2", [sessionId, user.id]);
  if (!s) return;
  const rows = await query<{ id: number; item: string | null }>(
    "SELECT id, item FROM session_bags WHERE session_id = $1 AND bag = $2 ORDER BY (item IS NULL), id",
    [sessionId, bag.id],
  );
  if (count > rows.length) {
    await query(
      `INSERT INTO session_bags (session_id, bag, holder)
       SELECT s.id, $2, ${HOLDER_SQL.replace("$HOLDER", "NULL")} FROM sessions s, generate_series(1, $3) WHERE s.id = $1`,
      [sessionId, bag.id, count - rows.length],
    );
  } else if (count < rows.length) {
    const removable = rows.filter((r) => !r.item).slice(-(rows.length - count)).map((r) => r.id);
    if (removable.length) await query("DELETE FROM session_bags WHERE id = ANY($1::int[])", [removable]);
  }
  revalidatePath("/", "layout");
}

/** Aba Bags: qual item saiu, por quanto vai vender e (PT) quem ficou com ele. Tudo opcional, dá para preencher aos poucos. */
export async function updateBagAction(id: number, item: string | null, value: number | null, holder: string | null) {
  const user = await requireUser();
  const [row] = await query<{ bag: string }>(
    "SELECT b.bag FROM session_bags b JOIN sessions s ON s.id = b.session_id WHERE b.id = $1 AND s.user_id = $2",
    [id, user.id],
  );
  const bag = row && bagById(row.bag);
  if (!bag || (item && !bag.items.includes(item))) return;
  await query(
    `UPDATE session_bags b SET item = $3, value = $4, holder = ${HOLDER_SQL.replace("$HOLDER", "$5")}
     FROM sessions s
     WHERE b.id = $1 AND s.id = b.session_id AND s.user_id = $2`,
    [id, user.id, item, cleanValue(value), holder],
  );
  revalidatePath("/", "layout");
}

export async function toggleBagReceivedAction(id: number, received: boolean) {
  const user = await requireUser();
  await query(
    `UPDATE session_bags b SET received = $3, received_at = CASE WHEN $3 THEN now() ELSE NULL END
     FROM sessions s
     WHERE b.id = $1 AND s.id = b.session_id AND s.user_id = $2`,
    [id, user.id, received],
  );
  revalidatePath("/", "layout");
}

export async function removeBagDropAction(dropId: number) {
  const user = await requireUser();
  await query(
    `DELETE FROM session_bags b USING sessions s
     WHERE b.id = $1 AND s.id = b.session_id AND s.user_id = $2`,
    [dropId, user.id],
  );
  revalidatePath("/", "layout");
}

// ---------- Imbuements ----------

/** Marca um imbuement feito na hunt; o valor (total) sai do seu lucro da sessão. */
export async function addImbueAction(sessionId: number, imbuement: string, tier: string, qty: number, value: number) {
  const user = await requireUser();
  if (!imbuementById(imbuement)) throw new Error("Imbuement inválido");
  if (!TIERS.some((t) => t.id === tier)) throw new Error("Tier inválido");
  const q = Math.min(Math.max(Math.trunc(qty) || 1, 1), 20);
  const v = Math.trunc(value);
  if (!(v > 0) || v > 100_000_000_000) throw new Error("Valor inválido");
  await query(
    `INSERT INTO session_imbuements (session_id, imbuement, tier, qty, value)
     SELECT s.id, $3, $4, $5, $6 FROM sessions s WHERE s.id = $1 AND s.user_id = $2`,
    [sessionId, user.id, imbuement, tier, q, v],
  );
  revalidatePath("/", "layout");
}

export async function removeImbueAction(id: number) {
  const user = await requireUser();
  await query(
    `DELETE FROM session_imbuements si USING sessions s
     WHERE si.id = $1 AND si.session_id = s.id AND s.user_id = $2`,
    [id, user.id],
  );
  revalidatePath("/", "layout");
}

// ---------- Balance dos chars ----------

export type BalanceState = { error?: string; ok?: string } | undefined;

/** Registra o balance atual do char (o histórico fica salvo para acompanhar). */
export async function addBalanceAction(_prev: BalanceState, form: FormData): Promise<BalanceState> {
  const user = await requireUser();
  const characterId = Number(form.get("character"));
  const raw = String(form.get("balance") ?? "").trim();
  const balance = parseGold(raw);
  if (!Number.isInteger(characterId)) return { error: "Escolha o personagem." };
  if (balance == null || balance < 0) return { error: "Balance inválido: use 25kk, 2,5kk, 800k ou 25.000.000." };
  const [row] = await query<{ name: string }>(
    `INSERT INTO character_balances (character_id, balance)
     SELECT c.id, $3 FROM characters c WHERE c.id = $1 AND c.user_id = $2
     RETURNING (SELECT name FROM characters WHERE id = $1) AS name`,
    [characterId, user.id, balance],
  );
  if (!row) return { error: "Personagem não encontrado." };
  revalidatePath("/", "layout");
  return { ok: `Balance de ${row.name} salvo.` };
}

export async function removeBalanceAction(id: number) {
  const user = await requireUser();
  await query(
    `DELETE FROM character_balances b USING characters c
     WHERE b.id = $1 AND b.character_id = c.id AND c.user_id = $2`,
    [id, user.id],
  );
  revalidatePath("/", "layout");
}

// ---------- Hunts ----------

/** Dá um nome seu para a hunt (vazio = volta para o nome padrão). */
export async function renameHuntAction(key: string, name: string) {
  const user = await requireUser();
  const k = String(key).trim().toLowerCase().slice(0, 60);
  const n = String(name).trim().replace(/\s+/g, " ").slice(0, 40);
  if (!k) return;
  if (n) {
    await query(
      `INSERT INTO hunt_names (user_id, hunt_key, name) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, hunt_key) DO UPDATE SET name = EXCLUDED.name`,
      [user.id, k, n],
    );
  } else {
    await query("DELETE FROM hunt_names WHERE user_id = $1 AND hunt_key = $2", [user.id, k]);
  }
  revalidatePath("/", "layout");
}

// ---------- Personagens ----------

export type CharacterState = { error?: string; ok?: string; name?: string } | undefined;

// Nomes do Tibia: letras, espaço, apóstrofo e hífen.
const CHAR_RE = /^[\p{L}][\p{L} '\-]{1,29}$/u;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createCharacterAction(_prev: CharacterState, form: FormData): Promise<CharacterState> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const kind = form.get("kind") === "service" ? "service" : "main";
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!CHAR_RE.test(name)) return { error: "Nome inválido: use de 2 a 30 letras (espaço, ' e - também valem).", name };
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) return { error: "E-mail inválido.", name };
  if (password.length > 200) return { error: "Senha muito longa.", name };

  const [created] = await query<{ id: number }>(
    "INSERT INTO characters (user_id, name, kind, email) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING RETURNING id",
    [user.id, name, kind, email || null],
  );
  if (!created) return { error: `Você já tem um personagem chamado ${name}.`, name };
  if (password) {
    try {
      await query("UPDATE characters SET password_enc = $2 WHERE id = $1", [created.id, encryptSecret(password, created.id)]);
    } catch (e) {
      revalidatePath("/", "layout");
      return { error: `${name} cadastrado, mas a senha não foi salva: ${(e as Error).message}` };
    }
  }

  // Splits de PT já salvos em que esse char estava na party passam a ser dele.
  const linked = await query<{ id: number }>(
    `UPDATE sessions s SET character_id = $1, my_member = COALESCE(s.my_member, pm.name)
     FROM session_party_members pm
     WHERE pm.session_id = s.id AND s.user_id = $2 AND s.kind = 'pt' AND s.character_id IS NULL
       AND lower(pm.name) = lower($3)
     RETURNING s.id`,
    [created.id, user.id, name],
  );
  revalidatePath("/", "layout");
  return {
    ok: linked.length
      ? `${name} cadastrado — ${linked.length} split${linked.length === 1 ? "" : "s"} de PT vinculado${linked.length === 1 ? "" : "s"}.`
      : `${name} cadastrado.`,
  };
}

export async function setCharacterKindAction(id: number, kind: "main" | "service") {
  const user = await requireUser();
  await query("UPDATE characters SET kind = $3 WHERE id = $1 AND user_id = $2", [
    id,
    user.id,
    kind === "service" ? "service" : "main",
  ]);
  revalidatePath("/", "layout");
}

export type LoginState = { error?: string; ok?: boolean } | undefined;

/**
 * Salva o login da conta do char. E-mail vazio apaga o e-mail; senha vazia mantém a atual
 * (a não ser que "clear_password" venha marcado).
 */
export async function saveCharacterLoginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const user = await requireUser();
  const id = Number(form.get("id"));
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const clear = form.get("clear_password") === "on";
  if (!Number.isInteger(id)) return { error: "Personagem inválido." };
  if (email && (email.length > 254 || !EMAIL_RE.test(email))) return { error: "E-mail inválido." };
  if (password.length > 200) return { error: "Senha muito longa." };

  let enc: string | null | undefined; // undefined = não mexe
  if (clear) enc = null;
  else if (password) {
    try {
      enc = encryptSecret(password, id);
    } catch (e) {
      return { error: (e as Error).message };
    }
  }

  const updated = await query(
    `UPDATE characters SET email = $3, password_enc = CASE WHEN $4::boolean THEN $5 ELSE password_enc END
     WHERE id = $1 AND user_id = $2 RETURNING id`,
    [id, user.id, email || null, enc !== undefined, enc ?? null],
  );
  if (!updated.length) return { error: "Personagem não encontrado." };
  revalidatePath("/personagens");
  return { ok: true };
}

/** Devolve a senha do char (só do dono) para copiar/mostrar; não vai no HTML da página. */
export async function revealCharacterPasswordAction(id: number): Promise<string | null> {
  const user = await requireUser();
  const [row] = await query<{ password_enc: string | null }>(
    "SELECT password_enc FROM characters WHERE id = $1 AND user_id = $2",
    [id, user.id],
  );
  return row?.password_enc ? decryptSecret(row.password_enc, id) : null;
}

/** Apaga o personagem; os splits continuam salvos, só ficam sem char. */
export async function deleteCharacterAction(id: number) {
  const user = await requireUser();
  await query("DELETE FROM characters WHERE id = $1 AND user_id = $2", [id, user.id]);
  revalidatePath("/", "layout");
}
