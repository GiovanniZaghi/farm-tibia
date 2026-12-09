"use client";

import { useState, useTransition } from "react";
import { Plus, Sparkles, Trash2, X } from "lucide-react";
import { addImbueAction, removeImbueAction } from "@/app/actions";
import { IMBUEMENT_GROUPS, imbueLabel, TIERS, type Tier } from "@/lib/imbuements";
import { gold, kk, parseGold } from "@/lib/format";

const TIER_STYLE: Record<string, string> = {
  basic: "bg-onSurface/10 text-onSurface/80",
  intricate: "bg-primary/15 text-primary dark:text-primaryHighlight",
  powerful: "bg-alert/20 text-[#92400e] dark:text-alert",
};

export interface ImbueRow {
  id: number;
  imbuement: string;
  tier: string;
  qty: number;
  value: number;
}

/** "Fez imbui?": marca os imbuements feitos nessa hunt; o total sai do seu lucro da sessão. */
export function ImbueSection({ sessionId, imbues, isPt }: { sessionId: number; imbues: ImbueRow[]; isPt: boolean }) {
  const [open, setOpen] = useState(false);
  const [imbuement, setImbuement] = useState("vampirism");
  const [tier, setTier] = useState<Tier>("powerful");
  const [qty, setQty] = useState(1);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const each = value.trim() ? parseGold(value) : null;
  const total = imbues.reduce((s, i) => s + i.value, 0);

  function add() {
    if (each == null || each <= 0) {
      setError("Valor inválido: use 250k, 1,2kk ou 250.000.");
      return;
    }
    start(async () => {
      try {
        await addImbueAction(sessionId, imbuement, tier, qty, each * qty);
        setValue("");
        setQty(1);
        setOpen(false);
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {imbues.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {imbues.map((i) => (
            <li key={i.id} className="flex items-center gap-2 rounded-md bg-background py-1.5 pl-2 pr-1 text-sm">
              <Sparkles className="h-4 w-4 text-rare" />
              <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${TIER_STYLE[i.tier] ?? ""}`}>
                {TIERS.find((t) => t.id === i.tier)?.roman}
              </span>
              <span className="font-medium">
                {i.qty > 1 && `${i.qty}x `}
                {imbueLabel(i.imbuement, i.tier)}
              </span>
              <b className="text-red">-{kk(i.value)}</b>
              <RemoveImbue id={i.id} />
            </li>
          ))}
        </ul>
      )}

      {imbues.length > 0 && (
        <p className="text-sm">
          Gasto com imbui nessa hunt: <b className="text-red">-{gold(total)} gp</b>
          <span className="text-onSurface/60"> (já descontado do seu lucro{isPt ? "; a divisão da PT não muda" : ""})</span>
        </p>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => {
            setError(null);
            setOpen(true);
          }}
          className="inline-flex w-fit items-center gap-1.5 rounded-md bg-primary/15 px-3 py-1.5 text-sm font-bold text-primary transition hover:bg-primary/25 dark:text-primaryHighlight"
        >
          <Plus className="h-4 w-4" /> {imbues.length ? "Adicionar outro imbui" : "Sim, fiz imbui"}
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
          className="flex flex-col gap-3 rounded-md bg-background p-3"
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Imbuement
              <select
                value={imbuement}
                onChange={(e) => setImbuement(e.target.value)}
                className="rounded-md border border-separator/50 bg-surface px-2 py-2 text-sm outline-none focus:border-primary"
              >
                {IMBUEMENT_GROUPS.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.items.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.effect})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <div className="flex flex-col gap-1 text-xs font-medium">
              Tier
              <div className="inline-flex rounded-md bg-surface p-0.5">
                {TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTier(t.id)}
                    className={`rounded px-2.5 py-1.5 text-xs font-bold transition ${
                      tier === t.id ? "bg-primary text-onPrimary" : "text-onSurface/60 hover:text-onSurface"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1 text-xs font-medium">
              Qtd. (itens)
              <input
                type="number"
                min={1}
                max={20}
                value={qty}
                onChange={(e) => setQty(Number(e.target.value))}
                className="w-20 rounded-md border border-separator/50 bg-surface px-2 py-2 text-sm outline-none focus:border-primary"
              />
            </label>

            <label className="flex flex-1 flex-col gap-1 text-xs font-medium">
              Valor de cada
              <input
                autoFocus
                inputMode="decimal"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(null);
                }}
                placeholder="ex: 250k (taxa + materiais)"
                className="min-w-[160px] rounded-md border border-separator/50 bg-surface px-2 py-2 text-sm font-bold outline-none focus:border-primary"
              />
            </label>
          </div>

          {each != null && each > 0 && (
            <p className="text-sm">
              {qty > 1 && `${qty} × ${gold(each)} = `}
              <b className="text-red">-{gold(each * qty)} gp</b> no lucro dessa hunt
            </p>
          )}
          {error && <p className="text-sm text-red">{error}</p>}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-primary px-4 py-2 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:opacity-50"
            >
              {pending ? "Salvando..." : "Salvar imbui"}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm text-onSurface/70 hover:bg-onSurface/10"
            >
              <X className="h-4 w-4" /> Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function RemoveImbue({ id }: { id: number }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => removeImbueAction(id))}
      title="Remover imbui"
      className="rounded p-1 text-onSurface/50 transition hover:bg-red/10 hover:text-red disabled:opacity-50"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}
