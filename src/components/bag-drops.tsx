"use client";

import { useRef, useState, useTransition } from "react";
import { Sparkles, X } from "lucide-react";
import { addBagDropAction, removeBagDropAction } from "@/app/actions";
import { BAGS, bagById, type BagDef } from "@/lib/bags";
import { TibiaIcon } from "./tibia-icon";

type Hint = { id: string; likely: boolean; looted: number };

/**
 * "Teve bag?": um botão com o ícone de cada bag rara. Clicando, abre a lista de itens da bag para escolher qual saiu.
 * Destaca as bags que fazem sentido para essa hunt (pelos monstros) ou que já vieram no loot do split.
 */
export function BagDrops({
  sessionId,
  drops,
  hints,
}: {
  sessionId: number;
  drops: { id: number; bag: string; item: string }[];
  hints: Hint[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState<BagDef | null>(null);
  const [pending, start] = useTransition();

  // Bags desta hunt primeiro.
  const ordered = [...BAGS].sort((a, b) => score(hints, b.id) - score(hints, a.id));

  function openBag(bag: BagDef) {
    setOpen(bag);
    dialog.current?.showModal();
  }

  function pick(item: string) {
    if (!open) return;
    const bag = open;
    start(async () => {
      await addBagDropAction(sessionId, bag.id, item);
      dialog.current?.close();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {ordered.map((bag) => {
          const h = hints.find((x) => x.id === bag.id);
          const got = drops.filter((d) => d.bag === bag.id).length;
          const pendingBags = Math.max((h?.looted ?? 0) - got, 0);
          const highlight = (h?.likely || pendingBags > 0) && got === 0;
          return (
            <button
              key={bag.id}
              onClick={() => openBag(bag)}
              className={`group flex items-center gap-3 rounded-md border-2 px-3 py-2 text-left transition hover:border-primary hover:bg-primary/10 ${
                highlight ? "border-alert bg-alert/10" : "border-separator/40 bg-background"
              }`}
            >
              <span className={`relative rounded-md bg-surface p-1 ${highlight ? "animate-pulse" : ""}`}>
                <TibiaIcon name={bag.name} kind="item" size={40} />
                {got > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 rounded-full bg-green px-1.5 text-[10px] font-bold text-white">
                    {got}
                  </span>
                )}
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-bold">{bag.name}</span>
                <span className="text-xs text-onSurface/60">
                  {pendingBags > 0
                    ? `Veio ${h?.looted} no loot! Qual item saiu?`
                    : got > 0
                      ? "Registrar outra"
                      : `Teve bag da ${bag.label}?`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {drops.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {drops.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-md bg-green/10 py-1 pl-1 pr-2 text-sm">
              <TibiaIcon name={d.item} kind="item" size={32} />
              <span className="flex flex-col leading-tight">
                <span className="font-bold">{d.item}</span>
                <span className="text-[11px] text-onSurface/60">{bagById(d.bag)?.name ?? d.bag}</span>
              </span>
              <RemoveDrop id={d.id} />
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialog}
        onClose={() => setOpen(null)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-md bg-surface p-0 text-onSurface shadow-2xl backdrop:bg-black/60"
      >
        {open && (
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
              <TibiaIcon name={open.name} kind="item" size={40} />
              <div className="flex-1">
                <h3 className="text-lg font-bold">{open.name}</h3>
                <p className="text-xs text-onSurface/60">Qual item saiu da bag?</p>
              </div>
              <button
                onClick={() => dialog.current?.close()}
                aria-label="Fechar"
                className="rounded-md p-1.5 hover:bg-onSurface/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {open.items.map((item) => (
                <button
                  key={item}
                  disabled={pending}
                  onClick={() => pick(item)}
                  className="flex items-center gap-2 rounded-md border-2 border-transparent bg-background px-2 py-2 text-left text-sm transition hover:border-primary hover:bg-primary/10 disabled:opacity-50"
                >
                  <TibiaIcon name={item} kind="item" size={32} />
                  <span className="font-medium">{item}</span>
                </button>
              ))}
            </div>
            {pending && (
              <p className="flex items-center gap-1.5 text-xs text-onSurface/60">
                <Sparkles className="h-3.5 w-3.5" /> Salvando...
              </p>
            )}
          </div>
        )}
      </dialog>
    </div>
  );
}

function score(hints: Hint[], id: string) {
  const h = hints.find((x) => x.id === id);
  return (h?.looted ? 2 : 0) + (h?.likely ? 1 : 0);
}

function RemoveDrop({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(() => removeBagDropAction(id))}
      title="Remover"
      className="ml-1 rounded p-0.5 text-onSurface/50 hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <X className="h-3.5 w-3.5" />
    </button>
  );
}
