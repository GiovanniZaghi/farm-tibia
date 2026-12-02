"use client";

import { useActionState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, Trash2, UserPlus } from "lucide-react";
import {
  createCharacterAction,
  deleteCharacterAction,
  setCharacterKindAction,
  setSessionCharacterAction,
  type CharacterState,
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
