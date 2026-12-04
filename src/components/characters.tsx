"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Pencil,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import {
  createCharacterAction,
  deleteCharacterAction,
  revealCharacterPasswordAction,
  saveCharacterLoginAction,
  setCharacterKindAction,
  setSessionCharacterAction,
  type CharacterState,
  type LoginState,
} from "@/app/actions";

type Kind = "main" | "service";

export function CharacterForm() {
  const [state, action, pending] = useActionState<CharacterState, FormData>(createCharacterAction, undefined);

  return (
    <form action={action} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Nome do char
        <input
          // Remonta depois de salvar para limpar o campo.
          key={state?.ok}
          name="name"
          required
          maxLength={30}
          defaultValue={state?.error ? state.name : ""}
          placeholder="ex: Court Jester Sabas"
          className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary"
        />
      </label>

      <fieldset className="flex flex-col gap-1 text-sm font-medium">
        <legend className="mb-1">Tipo</legend>
        <div className="grid grid-cols-2 gap-2">
          <KindOption value="main" label="Main" hint="seu char principal" defaultChecked />
          <KindOption value="service" label="Service" hint="char de serviço" />
        </div>
      </fieldset>

      <fieldset key={`login-${state?.ok}`} className="flex flex-col gap-2 text-sm font-medium">
        <legend className="mb-1">
          Login da conta <span className="font-normal text-onSurface/60">(opcional, para copiar ao trocar de char)</span>
        </legend>
        <LoginInputs />
      </fieldset>

      {state?.error && (
        <div className="flex items-start gap-2 rounded-md bg-red/10 px-3 py-2 text-sm text-red">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error}
        </div>
      )}
      {state?.ok && (
        <div className="flex items-start gap-2 rounded-md bg-green/15 px-3 py-2 text-sm text-green dark:text-greenHighlight">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {state.ok}
        </div>
      )}

      <button
        type="submit"
        disabled={pending}
        className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
      >
        <UserPlus className="h-4 w-4" /> {pending ? "Salvando..." : "Cadastrar personagem"}
      </button>
    </form>
  );
}

const inputCls =
  "w-full rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary";

/** E-mail + senha da conta do char. autoComplete evita que o navegador ache que é o login do site. */
function LoginInputs({ email, passwordHint }: { email?: string | null; passwordHint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <>
      <input
        name="email"
        type="email"
        maxLength={254}
        defaultValue={email ?? ""}
        autoComplete="off"
        placeholder="e-mail da conta"
        className={inputCls}
      />
      <div className="relative">
        <input
          name="password"
          type={show ? "text" : "password"}
          maxLength={200}
          autoComplete="new-password"
          placeholder={passwordHint ?? "senha da conta"}
          className={`${inputCls} pr-10`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Esconder senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-onSurface/50 hover:text-onSurface"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </>
  );
}

/** Copia para a área de transferência (funciona também fora de HTTPS, via textarea). */
async function copyToClipboard(text: string | Promise<string>) {
  if (navigator.clipboard && window.isSecureContext) {
    // ClipboardItem com Promise mantém o "gesto do usuário" no Safari enquanto a senha vem do servidor.
    if (typeof ClipboardItem !== "undefined" && typeof text !== "string") {
      try {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": text.then((t) => new Blob([t], { type: "text/plain" })) }),
        ]);
        return;
      } catch {}
    }
    await navigator.clipboard.writeText(await text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = await text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

function CopyButton({ label, getText }: { label: string; getText: () => string | Promise<string> }) {
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <button
      type="button"
      title={`Copiar ${label}`}
      aria-label={`Copiar ${label}`}
      onClick={async () => {
        clearTimeout(timer.current);
        try {
          await copyToClipboard(getText());
          setState("ok");
        } catch {
          setState("error");
        }
        timer.current = setTimeout(() => setState("idle"), 1500);
      }}
      className={`rounded-md p-1.5 transition ${
        state === "ok"
          ? "bg-green/15 text-green dark:text-greenHighlight"
          : state === "error"
            ? "bg-red/10 text-red"
            : "text-onSurface/60 hover:bg-primary/10 hover:text-primary dark:hover:text-primaryHighlight"
      }`}
    >
      {state === "ok" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

/** E-mail e senha do char com botões de copiar; a senha só vem do servidor quando você pede. */
export function CharacterLogin({
  id,
  name,
  email,
  hasPassword,
}: {
  id: number;
  name: string;
  email: string | null;
  hasPassword: boolean;
}) {
  const [revealed, setRevealed] = useState<string | null>(null);
  const [show, setShow] = useState(false);
  const [loading, start] = useTransition();

  async function fetchPassword() {
    if (revealed != null) return revealed;
    const p = await revealCharacterPasswordAction(id);
    if (p == null) throw new Error("Senha indisponível");
    setRevealed(p);
    return p;
  }

  return (
    <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-background px-3 py-1.5 text-sm sm:ml-[52px] sm:w-[calc(100%-52px)]">
      {email || hasPassword ? (
        <>
          {email && (
            <span className="flex min-w-0 items-center gap-1">
              <Mail className="h-4 w-4 shrink-0 text-onSurface/50" />
              <span className="truncate font-mono text-xs">{email}</span>
              <CopyButton label="e-mail" getText={() => email} />
            </span>
          )}
          {hasPassword && (
            <span className="flex items-center gap-1">
              <KeyRound className="h-4 w-4 shrink-0 text-onSurface/50" />
              <span className="font-mono text-xs">{show && revealed != null ? revealed : "••••••••"}</span>
              <button
                type="button"
                disabled={loading}
                title={show ? "Esconder senha" : "Mostrar senha"}
                aria-label={show ? "Esconder senha" : "Mostrar senha"}
                onClick={() => {
                  if (show) return setShow(false);
                  start(async () => {
                    try {
                      await fetchPassword();
                      setShow(true);
                    } catch {
                      alert("Não deu para ler a senha (a CREDENTIALS_KEY mudou?). Salve a senha de novo.");
                    }
                  });
                }}
                className="rounded-md p-1.5 text-onSurface/60 transition hover:bg-primary/10 disabled:opacity-50"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <CopyButton label="senha" getText={() => (revealed != null ? revealed : fetchPassword())} />
            </span>
          )}
        </>
      ) : (
        <span className="text-xs text-onSurface/50">Sem login salvo</span>
      )}
      <span className="ml-auto">
        <CharacterLoginEdit id={id} name={name} email={email} hasPassword={hasPassword} onSaved={() => setRevealed(null)} />
      </span>
    </div>
  );
}

function CharacterLoginEdit({
  id,
  name,
  email,
  hasPassword,
  onSaved,
}: {
  id: number;
  name: string;
  email: string | null;
  hasPassword: boolean;
  onSaved: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [formKey, setFormKey] = useState(0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFormKey((k) => k + 1); // limpa o formulário a cada abertura
          dialog.current?.showModal();
        }}
        title="Editar login"
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold uppercase tracking-wide text-primary hover:bg-primary/10 dark:text-primaryHighlight"
      >
        <Pencil className="h-3.5 w-3.5" /> {email || hasPassword ? "Editar" : "Salvar login"}
      </button>
      <dialog
        ref={dialog}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-md bg-surface p-0 text-onSurface shadow-2xl backdrop:bg-black/60"
      >
        <LoginForm
          key={formKey}
          id={id}
          name={name}
          email={email}
          hasPassword={hasPassword}
          close={() => dialog.current?.close()}
          onSaved={onSaved}
        />
      </dialog>
    </>
  );
}

function LoginForm({
  id,
  name,
  email,
  hasPassword,
  close,
  onSaved,
}: {
  id: number;
  name: string;
  email: string | null;
  hasPassword: boolean;
  close: () => void;
  onSaved: () => void;
}) {
  const [state, action, pending] = useActionState<LoginState, FormData>(async (prev, form) => {
    const r = await saveCharacterLoginAction(prev, form);
    if (r?.ok) {
      onSaved();
      close();
    }
    return r;
  }, undefined);

  return (
        <form action={action} className="flex flex-col gap-3 p-4 text-sm">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary dark:text-primaryHighlight" />
            <h3 className="flex-1 text-lg font-bold">Login de {name}</h3>
            <button
              type="button"
              onClick={close}
              aria-label="Fechar"
              className="rounded-md p-1.5 hover:bg-onSurface/10"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <input type="hidden" name="id" value={id} />
          <LoginInputs email={email} passwordHint={hasPassword ? "nova senha (vazio = manter a atual)" : undefined} />
          {hasPassword && (
            <label className="flex items-center gap-2 text-xs text-onSurface/70">
              <input type="checkbox" name="clear_password" className="accent-[rgb(var(--red))]" /> Apagar a senha salva
            </label>
          )}
          <p className="text-xs text-onSurface/60">A senha fica criptografada no banco e só aparece quando você pede.</p>
          {state?.error && <p className="text-red">{state.error}</p>}
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
          >
            {pending ? "Salvando..." : "Salvar"}
          </button>
        </form>
  );
}

function KindOption({ value, label, hint, defaultChecked }: { value: Kind; label: string; hint: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-md border-2 border-separator/40 bg-background px-3 py-2 transition has-[:checked]:border-primary has-[:checked]:bg-primary/10">
      <input type="radio" name="kind" value={value} defaultChecked={defaultChecked} className="accent-[rgb(var(--primary))]" />
      <span className="flex flex-col leading-tight">
        <span className="font-bold">{label}</span>
        <span className="text-xs font-normal text-onSurface/60">{hint}</span>
      </span>
    </label>
  );
}

export function CharacterKindToggle({ id, kind }: { id: number; kind: Kind }) {
  const [pending, start] = useTransition();
  return (
    <div className={`inline-flex rounded-md bg-background p-0.5 text-[11px] font-bold uppercase ${pending ? "opacity-50" : ""}`}>
      {(["main", "service"] as const).map((k) => (
        <button
          key={k}
          disabled={pending || k === kind}
          onClick={() => start(() => setCharacterKindAction(id, k))}
          className={`rounded px-2 py-1 tracking-wide transition ${
            k === kind ? "bg-primary text-onPrimary" : "text-onSurface/60 hover:text-onSurface"
          }`}
        >
          {k}
        </button>
      ))}
    </div>
  );
}

export function DeleteCharacterButton({ id, name }: { id: number; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!confirm(`Apagar o personagem ${name}? Os splits continuam salvos, só ficam sem char.`)) return;
        start(() => deleteCharacterAction(id));
      }}
      title="Apagar personagem"
      className="rounded-md p-1.5 text-onSurface/50 transition hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

/** Troca o personagem de um split de service. */
export function SessionCharacterSelect({
  id,
  current,
  characters,
}: {
  id: number;
  current: number | null;
  characters: { id: number; name: string; kind: Kind }[];
}) {
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-xs font-medium">
      Personagem:
      <select
        disabled={pending}
        value={current ?? ""}
        onChange={(e) => {
          const v = e.target.value ? Number(e.target.value) : null;
          start(() => setSessionCharacterAction(id, v));
        }}
        className="rounded-md border border-separator/50 bg-background px-2 py-1 text-sm outline-none focus:border-primary disabled:opacity-50"
      >
        <option value="">— sem char —</option>
        {characters.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.kind})
          </option>
        ))}
      </select>
    </label>
  );
}
