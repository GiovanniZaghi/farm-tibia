"use server";

import { redirect } from "next/navigation";
import { getPool, ensureSchema } from "@/lib/db";
import { endSession, hashPassword, startSession, verifyPassword } from "@/lib/auth";

export type AuthState = { error?: string; username?: string } | undefined;

const USERNAME_RE = /^[\p{L}\p{N} _.\-']{3,30}$/u;

export async function signupAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const username = String(form.get("username") ?? "").trim().replace(/\s+/g, " ");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");

  if (!USERNAME_RE.test(username)) {
    return { error: "Username precisa ter de 3 a 30 caracteres (letras, números, espaço, _ . - ').", username };
  }
  if (password.length < 6) return { error: "A senha precisa ter pelo menos 6 caracteres.", username };
  if (password !== confirm) return { error: "As senhas não conferem.", username };

  await ensureSchema();
  const hash = await hashPassword(password);
  const client = await getPool().connect();
  let userId: number;
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: number }>(
      "INSERT INTO users (username, password_hash) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id",
      [username, hash],
    );
    if (!rows[0]) {
      await client.query("ROLLBACK");
      return { error: "Esse username já está em uso.", username };
    }
    userId = rows[0].id;
    // O primeiro usuário cadastrado herda os splits salvos antes do login existir.
    const { rows: count } = await client.query<{ n: number }>("SELECT COUNT(*)::int AS n FROM users");
    if (count[0].n === 1) {
      await client.query("UPDATE sessions SET user_id = $1 WHERE user_id IS NULL", [userId]);
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }

  await startSession(userId);
  redirect("/");
}

export async function loginAction(_prev: AuthState, form: FormData): Promise<AuthState> {
  const username = String(form.get("username") ?? "").trim().replace(/\s+/g, " ");
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Preencha username e senha.", username };

  await ensureSchema();
  const { rows } = await getPool().query<{ id: number; password_hash: string }>(
    "SELECT id, password_hash FROM users WHERE lower(username) = lower($1)",
    [username],
  );
  const user = rows[0];
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return { error: "Username ou senha incorretos.", username };
  }

  await startSession(user.id);
  redirect("/");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}
