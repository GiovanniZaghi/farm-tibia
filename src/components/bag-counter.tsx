"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { setBagCountAction } from "@/app/actions";
import { BAGS } from "@/lib/bags";
import { TibiaIcon } from "./tibia-icon";

type Hint = { id: string; likely: boolean; looted: number };

/**
 * Na sessão só perguntamos quantas bags raras caíram. Item e valor ficam para a aba Bags,
 * porque a bag é aberta/vendida depois e o valor não entra no lucro da sessão.
 */
export function BagCounter({
  sessionId,
  counts,
  identified,
  hints,
}: {
  sessionId: number;
  counts: Record<string, number>;
  /** Quantas de cada bag já têm item escolhido (não dá para baixar o contador abaixo disso aqui). */
  identified: Record<string, number>;
  hints: Hint[];
}) {
  const [pending, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(counts);
  const total = Object.values(optimistic).reduce((a, b) => a + b, 0);

  function change(bagId: string, next: number) {
    start(async () => {
      setOptimistic({ ...optimistic, [bagId]: next });
      await setBagCountAction(sessionId, bagId, next);
    });
  }

  const ordered = [...BAGS].sort((a, b) => score(hints, b.id) - score(hints, a.id));

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-onSurface/70">Quantas bags raras caíram nessa hunt?</p>
      <div className="flex flex-wrap gap-3">
        {ordered.map((bag) => {
          const n = optimistic[bag.id] ?? 0;
          const min = identified[bag.id] ?? 0;
          const h = hints.find((x) => x.id === bag.id);
          const highlight = n === 0 && (h?.likely || (h?.looted ?? 0) > 0);
          return (
            <div
              key={bag.id}
              className={`flex items-center gap-3 rounded-md border-2 px-3 py-2 transition ${
                n > 0 ? "border-green/60 bg-green/10" : highlight ? "border-alert bg-alert/10" : "border-separator/40 bg-background"
              }`}
            >
              <span className={`rounded-md bg-surface p-1 ${highlight ? "animate-pulse" : ""}`}>
                <TibiaIcon name={bag.name} kind="item" size={40} />
              </span>
              <span className="flex min-w-[120px] flex-col leading-tight">
                <span className="text-sm font-bold">{bag.name}</span>
                <span className="text-xs text-onSurface/60">
                  {(h?.looted ?? 0) > 0 && n < (h?.looted ?? 0)
                    ? `Veio ${h?.looted} no loot do split`
                    : `Bag da ${bag.label}`}
                </span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={pending || n <= min}
                  onClick={() => change(bag.id, n - 1)}
                  title={n <= min && min > 0 ? "Já identificada: remova pela aba Bags" : "Menos uma"}
                  className="rounded-md bg-surface p-1.5 transition hover:bg-primary/15 disabled:opacity-30"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-lg font-bold">{n}</span>
                <button
                  disabled={pending}
                  onClick={() => change(bag.id, n + 1)}
                  title="Mais uma"
                  className="rounded-md bg-surface p-1.5 transition hover:bg-primary/15 disabled:opacity-30"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {total > 0 && (
        <p className="text-xs text-onSurface/60">
          {total} bag{total === 1 ? "" : "s"} registrada{total === 1 ? "" : "s"}. Escolha o item e o valor de venda depois na aba{" "}
          <Link href="/bags" className="font-bold text-primary hover:underline dark:text-primaryHighlight">
            Bags
          </Link>{" "}
          — o valor fica separado do lucro da sessão.
        </p>
      )}
    </div>
  );
}

function score(hints: Hint[], id: string) {
  const h = hints.find((x) => x.id === id);
  return (h?.looted ? 2 : 0) + (h?.likely ? 1 : 0);
}
