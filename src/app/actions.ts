"use server";

import { revalidatePath } from "next/cache";
import { query } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { parseSplit, type ParsedSplit } from "@/lib/parser";
import { saveSplit, type SaveResult } from "@/lib/splits";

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

export async function saveSplitAction(text: string, notes?: string, myMember?: string | null): Promise<SaveResult> {
  const user = await requireUser();
  const r = await saveSplit(user.id, text, { notes, myMember });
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
  await query(
    `UPDATE sessions SET my_member = $3
     WHERE id = $1 AND user_id = $2 AND kind = 'pt'
       AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM session_party_members p WHERE p.session_id = $1 AND p.name = $3))`,
    [id, user.id, name || null],
  );
  revalidatePath("/", "layout");
}
