"use client";

import { useTransition } from "react";
import { Pencil } from "lucide-react";
import { renameHuntAction } from "@/app/actions";

/** Renomeia a hunt (ex.: "Wardragon" -> "Dragãozinho"). Vazio volta ao nome padrão. */
export function HuntRenameButton({ huntKey, name }: { huntKey: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      title="Renomear hunt"
      aria-label="Renomear hunt"
      onClick={() => {
        const n = prompt("Nome da hunt (deixe vazio para voltar ao padrão):", name);
        if (n === null || n.trim() === name) return;
        start(() => renameHuntAction(huntKey, n));
      }}
      className="rounded-md p-1 text-onSurface/50 transition hover:bg-primary/10 hover:text-primary disabled:opacity-50 dark:hover:text-primaryHighlight"
    >
      <Pencil className="h-3.5 w-3.5" />
    </button>
  );
}
