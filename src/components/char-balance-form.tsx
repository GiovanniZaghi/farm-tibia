"use client";

import { useActionState, useState, useTransition } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { addBalanceAction, removeBalanceAction, type BalanceState } from "@/app/actions";
import { gold, parseGold } from "@/lib/format";

/** Registra o balance atual de um char. */
export function BalanceForm({ characters }: { characters: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<BalanceState, FormData>(addBalanceAction, undefined);
  const [value, setValue] = useState("");
  // Controlado: o form é resetado depois de salvar, mas o char escolhido fica.
  const [charId, setCharId] = useState(String(characters[0]?.id ?? ""));
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    // Salvou: limpa o campo para o próximo registro.
    setSeen(state);
    if (state?.ok) setValue("");
  }
  const typed = value.trim() ? parseGold(value) : null;

  if (characters.length === 0) {
    return <p className="text-sm text-onSurface/60">Cadastre um personagem em Personagens para acompanhar o balance.</p>;
  }

  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-xs font-medium">
        Personagem
        <select
          name="character"
          value={charId}
          onChange={(e) => setCharId(e.target.value)}
          className="rounded-md border border-separator/50 bg-background px-2 py-2 text-sm outline-none focus:border-primary"
        >
          {characters.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
        Balance atual
        <input
          name="balance"
          required
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="ex: 45kk ou 45.000.000"
          className="min-w-[160px] rounded-md border border-separator/50 bg-background px-3 py-2 text-sm font-bold outline-none focus:border-primary"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-primary px-4 py-2 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
      >
        {pending ? "Salvando..." : "Salvar balance"}
      </button>
      <div className="w-full text-xs">
        {typed != null && typed >= 0 && !state?.error && <span className="text-onSurface/60">= {gold(typed)} gp</span>}
        {state?.error && <span className="text-red">{state.error}</span>}
        {state?.ok && !value && (
          <span className="inline-flex items-center gap-1 text-green dark:text-greenHighlight">
            <CheckCircle2 className="h-3.5 w-3.5" /> {state.ok}
          </span>
        )}
      </div>
    </form>
  );
}

export function RemoveBalanceButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (confirm("Apagar esse registro de balance?")) start(() => removeBalanceAction(id));
      }}
      title="Apagar registro"
      className="rounded p-0.5 text-onSurface/40 transition hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <Trash2 className="h-3 w-3" />
    </button>
  );
}
