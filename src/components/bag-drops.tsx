"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowLeft, Pencil, X } from "lucide-react";
import { addBagDropAction, removeBagDropAction, updateBagDropAction } from "@/app/actions";
import { BAGS, bagById, type BagDef } from "@/lib/bags";
import { gold, kk, parseGold } from "@/lib/format";
import { TibiaIcon } from "./tibia-icon";

type Hint = { id: string; likely: boolean; looted: number };
type Drop = { id: number; bag: string; item: string; value: number; holder: string | null };
type Party = { members: string[]; leader: string | null };

/** O que está aberto na janela: escolhendo o item (sem item) ou digitando valor/quem ficou (com item). */
type Editing = { bag: BagDef; item: string | null; dropId: number | null; value: string; holder: string };

/**
 * "Teve bag?": um botão com o ícone de cada bag rara. Clicando, escolhe o item que saiu e digita por quanto vai vender.
 * O valor entra no lucro da sessão; em PT é dividido igualmente entre todos e quem ficou com o item repassa a parte dos outros.
 */
export function BagDrops({
  sessionId,
  drops,
  hints,
  party,
}: {
  sessionId: number;
  drops: Drop[];
  hints: Hint[];
  party: Party | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = party ? Math.max(party.members.length, 1) : 1;

  // Bags desta hunt primeiro.
  const ordered = [...BAGS].sort((a, b) => score(hints, b.id) - score(hints, a.id));

  function open(e: Editing) {
    setEditing(e);
    setError(null);
    dialog.current?.showModal();
  }

  function save() {
    if (!editing?.item) return;
    const value = parseGold(editing.value);
    if (value == null || value <= 0) {
      setError("Digite o valor de venda: ex. 25kk, 2,5kk, 800k ou 25.000.000");
      return;
    }
    const e = editing;
    const holder = party ? e.holder || party.leader : null;
    start(async () => {
      if (e.dropId) await updateBagDropAction(e.dropId, value, holder);
      else await addBagDropAction(sessionId, e.bag.id, e.item!, value, holder);
      dialog.current?.close();
    });
  }

  const typed = editing ? parseGold(editing.value) : null;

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
              onClick={() => open({ bag, item: null, dropId: null, value: "", holder: party?.leader ?? "" })}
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
          {drops.map((d) => {
            const bag = bagById(d.bag);
            return (
              <li key={d.id} className="flex items-center gap-2 rounded-md bg-green/10 py-1 pl-1 pr-2 text-sm">
                <TibiaIcon name={d.item} kind="item" size={32} />
                <span className="flex flex-col leading-tight">
                  <span className="font-bold">
                    {d.item} · <span className="text-green dark:text-greenHighlight">{kk(d.value)}</span>
                  </span>
                  <span className="text-[11px] text-onSurface/60">
                    {party
                      ? `÷${n} = ${kk(Math.floor(d.value / n))} cada · com ${d.holder ?? "leader"}`
                      : bag?.name ?? d.bag}
                  </span>
                </span>
                {bag && (
                  <button
                    onClick={() =>
                      open({ bag, item: d.item, dropId: d.id, value: gold(d.value), holder: d.holder ?? party?.leader ?? "" })
                    }
                    title="Editar valor"
                    className="ml-1 rounded p-0.5 text-onSurface/50 hover:bg-primary/10 hover:text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                <RemoveDrop id={d.id} />
              </li>
            );
          })}
        </ul>
      )}

      <dialog
        ref={dialog}
        onClose={() => setEditing(null)}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-md bg-surface p-0 text-onSurface shadow-2xl backdrop:bg-black/60"
      >
        {editing && (
          <div className="flex flex-col gap-3 p-4">
            <div className="flex items-center gap-3">
              {editing.item && !editing.dropId && (
                <button
                  onClick={() => setEditing({ ...editing, item: null })}
                  aria-label="Voltar"
                  className="rounded-md p-1.5 hover:bg-onSurface/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
              )}
              <TibiaIcon name={editing.item ?? editing.bag.name} kind="item" size={40} />
              <div className="flex-1">
                <h3 className="text-lg font-bold">{editing.item ?? editing.bag.name}</h3>
                <p className="text-xs text-onSurface/60">
                  {editing.item ? `Saiu da ${editing.bag.name}. Por quanto vai vender?` : "Qual item saiu da bag?"}
                </p>
              </div>
              <button
                onClick={() => dialog.current?.close()}
                aria-label="Fechar"
                className="rounded-md p-1.5 hover:bg-onSurface/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!editing.item ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {editing.bag.items.map((item) => (
                  <button
                    key={item}
                    onClick={() => setEditing({ ...editing, item })}
                    className="flex items-center gap-2 rounded-md border-2 border-transparent bg-background px-2 py-2 text-left text-sm transition hover:border-primary hover:bg-primary/10"
                  >
                    <TibiaIcon name={item} kind="item" size={32} />
                    <span className="font-medium">{item}</span>
                  </button>
                ))}
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
                className="flex flex-col gap-3"
              >
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Valor de venda
                  <input
                    autoFocus
                    inputMode="decimal"
                    value={editing.value}
                    onChange={(e) => {
                      setEditing({ ...editing, value: e.target.value });
                      setError(null);
                    }}
                    placeholder="ex: 25kk"
                    className="rounded-md border border-separator/50 bg-background px-3 py-2 text-lg font-bold outline-none focus:border-primary"
                  />
                  <span className="text-xs font-normal text-onSurface/60">
                    Aceita 25kk, 2,5kk, 800k ou 25.000.000
                    {typed != null && typed > 0 && <> · = {gold(typed)} gp</>}
                  </span>
                </label>

                {party && (
                  <label className="flex flex-col gap-1 text-sm font-medium">
                    Quem ficou com o item?
                    <select
                      value={editing.holder}
                      onChange={(e) => setEditing({ ...editing, holder: e.target.value })}
                      className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary"
                    >
                      {party.members.map((m) => (
                        <option key={m} value={m}>
                          {m}
                          {m === party.leader ? " (leader)" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {typed != null && typed > 0 && (
                  <div className="rounded-md bg-primary/10 px-3 py-2 text-sm">
                    {party ? (
                      <>
                        Dividido por <b>{n}</b>: <b>{gold(Math.floor(typed / n))} gp</b> para cada um.{" "}
                        <b>{editing.holder || party.leader}</b> vende e repassa{" "}
                        <b>{gold(Math.floor(typed / n) * (n - 1))} gp</b> no acerto da PT.
                      </>
                    ) : (
                      <>
                        Soma <b>{kk(typed)}</b> no lucro dessa sessão.
                      </>
                    )}
                  </div>
                )}

                {error && <p className="text-sm text-red">{error}</p>}

                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
                >
                  {pending ? "Salvando..." : editing.dropId ? "Salvar valor" : "Registrar item"}
                </button>
              </form>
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
      onClick={() => {
        if (!confirm("Remover esse item da bag?")) return;
        start(() => removeBagDropAction(id));
      }}
      title="Remover"
      className="rounded p-0.5 text-onSurface/50 hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <X className="h-3.5 w-3.5" />
    </button>
  );
}
