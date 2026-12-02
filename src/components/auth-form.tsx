"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertTriangle, Coins, LogIn, UserPlus } from "lucide-react";
import { loginAction, signupAction, type AuthState } from "@/app/auth-actions";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const [state, action, pending] = useActionState<AuthState, FormData>(signup ? signupAction : loginAction, undefined);

  return (
    <div className="mx-auto mt-10 w-full max-w-sm">
      <div className="card overflow-hidden">
        <div className="flex items-center gap-3 bg-primary px-6 py-5 text-onPrimary">
          <Coins className="h-8 w-8 text-alert" />
          <div>
            <h1 className="text-xl font-bold">{signup ? "Criar conta" : "Entrar"}</h1>
            <p className="text-xs opacity-80">
              {signup ? "Seus splits ficam salvos só na sua conta." : "Acesse seus loot splits."}
            </p>
          </div>
        </div>

        <form action={action} className="flex flex-col gap-4 p-6">
          <Field label="Username" name="username" autoComplete="username" defaultValue={state?.username} autoFocus />
          <Field
            label="Senha"
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
          />
          {signup && <Field label="Confirmar senha" name="confirm" type="password" autoComplete="new-password" />}

          {state?.error && (
            <div className="flex items-start gap-2 rounded-md bg-red/10 px-3 py-2 text-sm text-red">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {state.error}
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
          >
            {signup ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {pending ? "Aguarde..." : signup ? "Cadastrar" : "Entrar"}
          </button>

          <p className="text-center text-sm text-onSurface/70">
            {signup ? "Já tem conta? " : "Não tem conta? "}
            <Link
              href={signup ? "/login" : "/cadastro"}
              className="font-bold text-primary hover:underline dark:text-primaryHighlight"
            >
              {signup ? "Entrar" : "Cadastre-se"}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  ...props
}: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      <input
        required
        {...props}
        className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none transition focus:border-primary"
      />
    </label>
  );
}
