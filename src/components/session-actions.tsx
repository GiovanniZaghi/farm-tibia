"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleDollarSign, Trash2, CheckCheck } from "lucide-react";
import { deleteSessionAction, markAllReceivedAction, setMyMemberAction, toggleReceivedAction } from "@/app/actions";

export function ReceivedToggle({ id, received, kind }: { id: number; received: boolean; kind?: "service" | "pt" }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(() => toggleReceivedAction(id, !received));
      }}
      title={received ? "Marcar como pendente" : kind === "pt" ? "Marcar PT como acertada" : "Marcar como recebido"}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide transition disabled:opacity-50 ${
        received
          ? "bg-green/15 text-green hover:bg-green/25 dark:text-greenHighlight"
          : "bg-alert/20 text-[#92400e] hover:bg-alert/35 dark:text-alert"
      }`}
    >
      {received ? <Check className="h-3.5 w-3.5" /> : <CircleDollarSign className="h-3.5 w-3.5" />}
      {kind === "pt" ? (received ? "Acertado" : "Pendente") : received ? "Recebido" : "A receber"}
    </button>
  );
}

export function DeleteSessionButton({ id, redirectTo }: { id: number; redirectTo?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm("Apagar esse split? Não dá pra desfazer.")) return;
        start(async () => {
          await deleteSessionAction(id);
          if (redirectTo) router.push(redirectTo);
        });
      }}
      title="Apagar split"
      className="rounded-md p-1.5 text-onSurface/50 transition hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}

export function MarkAllReceivedButton({ disabled }: { disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending || disabled}
      onClick={() => {
        if (!confirm("Marcar todos os splits pendentes como recebidos?")) return;
        start(() => markAllReceivedAction());
      }}
      className="inline-flex items-center gap-1.5 rounded-md bg-onPrimary/20 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-onPrimary transition hover:bg-onPrimary/30 disabled:opacity-40"
    >
      <CheckCheck className="h-4 w-4" /> Marcar tudo como recebido
    </button>
  );
}

export function MyCharSelect({ id, current, options }: { id: number; current: string | null; options: string[] }) {
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-2 text-xs font-medium">
      Seu char:
      <select
        disabled={pending}
        value={current ?? ""}
        onChange={(e) => {
          const v = e.target.value || null;
          start(() => setMyMemberAction(id, v));
        }}
        className="rounded-md border border-separator/50 bg-background px-2 py-1 text-sm outline-none focus:border-primary disabled:opacity-50"
      >
        <option value="">— escolha —</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}
