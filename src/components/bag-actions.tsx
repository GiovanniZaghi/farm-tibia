"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, CircleDollarSign, Pencil, Trash2, X } from "lucide-react";
import { removeBagDropAction, toggleBagReceivedAction, updateBagAction } from "@/app/actions";
import { bagById } from "@/lib/bags";
import { gold, kk, parseGold } from "@/lib/format";
import { TibiaIcon } from "./tibia-icon";

export interface EditableBag {
  id: number;
  bag: string;
  item: string | null;
  value: number | null;
  holder: string | null;
  members: string[];
  leader: string | null;
}

/** Abre a janela para escolher o item, o valor de venda e (PT) quem ficou com o item. */
export function BagEditButton({ bag: b, label }: { bag: EditableBag; label: string }) {
  const def = bagById(b.bag);
  const dialog = useRef<HTMLDialogElement>(null);
  const [item, setItem] = useState<string | null>(b.item);
  const [value, setValue] = useState(b.value ? gold(b.value) : "");
  const [holder, setHolder] = useState(b.holder ?? b.leader ?? "");
  const [step, setStep] = useState<"item" | "value">(b.item ? "value" : "item");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const isPt = b.members.length > 0;
  const n = Math.max(b.members.length, 1);
  const typed = value.trim() ? parseGold(value) : null;

  if (!def) return null;

  function openDialog() {
    setItem(b.item);
    setValue(b.value ? gold(b.value) : "");
    setHolder(b.holder ?? b.leader ?? "");
    setStep(b.item ? "value" : "item");
    setError(null);
    dialog.current?.showModal();
  }

  function save() {
    if (value.trim() && (typed == null || typed <= 0)) {
      setError("Valor inválido: use 25kk, 2,5kk, 800k ou 25.000.000 (ou deixe em branco para preencher depois).");
      return;
    }
    start(async () => {
      await updateBagAction(b.id, item, typed, isPt ? holder || b.leader : null);
      dialog.current?.close();
    });
  }

  return (
    <>
      <button
        onClick={openDialog}
        className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary"
      >
        <Pencil className="h-3.5 w-3.5" /> {label}
      </button>

      <dialog
        ref={dialog}
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        className="m-auto w-[min(640px,calc(100vw-2rem))] rounded-md bg-surface p-0 text-onSurface shadow-2xl backdrop:bg-black/60"
      >
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            {step === "value" && (
              <button onClick={() => setStep("item")} aria-label="Trocar item" className="rounded-md p-1.5 hover:bg-onSurface/10">
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <TibiaIcon name={(step === "value" && item) || def.name} kind="item" size={40} />
            <div className="flex-1">
              <h3 className="text-lg font-bold">{(step === "value" && item) || def.name}</h3>
              <p className="text-xs text-onSurface/60">
                {step === "item" ? "Qual item saiu da bag?" : `Saiu da ${def.name}. Por quanto vai vender?`}
              </p>
            </div>
            <button onClick={() => dialog.current?.close()} aria-label="Fechar" className="rounded-md p-1.5 hover:bg-onSurface/10">
              <X className="h-5 w-5" />
            </button>
          </div>

          {step === "item" ? (
            <div className="custom-scroll grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {def.items.map((it) => (
                <button
                  key={it}
                  onClick={() => {
                    setItem(it);
                    setStep("value");
                  }}
                  className={`flex items-center gap-2 rounded-md border-2 bg-background px-2 py-2 text-left text-sm transition hover:border-primary hover:bg-primary/10 ${
                    it === item ? "border-primary" : "border-transparent"
                  }`}
                >
                  <TibiaIcon name={it} kind="item" size={32} />
                  <span className="font-medium">{it}</span>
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
                  value={value}
                  onChange={(e) => {
                    setValue(e.target.value);
                    setError(null);
                  }}
                  placeholder="ex: 25kk (pode deixar em branco e preencher quando vender)"
                  className="rounded-md border border-separator/50 bg-background px-3 py-2 text-lg font-bold outline-none focus:border-primary"
                />
                <span className="text-xs font-normal text-onSurface/60">
                  Aceita 25kk, 2,5kk, 800k ou 25.000.000{typed != null && typed > 0 && <> · = {gold(typed)} gp</>}
                </span>
              </label>

              {isPt && (
                <label className="flex flex-col gap-1 text-sm font-medium">
                  Quem ficou com o item?
                  <select
                    value={holder}
                    onChange={(e) => setHolder(e.target.value)}
                    className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary"
                  >
                    {b.members.map((m) => (
                      <option key={m} value={m}>
                        {m}
                        {m === b.leader ? " (leader)" : ""}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {typed != null && typed > 0 && (
                <div className="rounded-md bg-primary/10 px-3 py-2 text-sm">
                  {isPt ? (
                    <>
                      Dividido por <b>{n}</b>: <b>{gold(Math.floor(typed / n))} gp</b> para cada um.{" "}
                      <b>{holder || b.leader}</b> vende e repassa <b>{gold(Math.floor(typed / n) * (n - 1))} gp</b> para os
                      outros.
                    </>
                  ) : (
                    <>
                      Você recebe <b>{kk(typed)}</b> quando vender.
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
                {pending ? "Salvando..." : "Salvar"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}

export function BagReceivedToggle({ id, received, disabled }: { id: number; received: boolean; disabled?: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending || disabled}
      onClick={() => start(() => toggleBagReceivedAction(id, !received))}
      title={disabled ? "Coloque o valor de venda primeiro" : received ? "Marcar como pendente" : "Marcar como recebido"}
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide transition disabled:opacity-40 ${
        received
          ? "bg-green/15 text-green hover:bg-green/25 dark:text-greenHighlight"
          : "bg-alert/20 text-[#92400e] hover:bg-alert/35 dark:text-alert"
      }`}
    >
      {received ? <Check className="h-3.5 w-3.5" /> : <CircleDollarSign className="h-3.5 w-3.5" />}
      {received ? "Recebido" : "A receber"}
    </button>
  );
}

export function BagRemoveButton({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => {
        if (!confirm("Remover essa bag?")) return;
        start(() => removeBagDropAction(id));
      }}
      title="Remover bag"
      className="rounded-md p-1.5 text-onSurface/50 transition hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
