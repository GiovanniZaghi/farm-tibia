import { Coins, MapPin, Store } from "lucide-react";
import { npcWikiUrl, type SalePlan } from "@/lib/npc";
import { gold, kk, titleCase } from "@/lib/format";
import { TibiaIcon } from "./tibia-icon";

/** Onde vender cada item do loot: um card por NPC com o total que ele paga. */
export function SalePlanView({ plan, compact = false }: { plan: SalePlan; compact?: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3 text-sm">
        <span className="inline-flex items-center gap-2 rounded-md bg-primary/10 px-3 py-2">
          <Store className="h-4 w-4 text-primary dark:text-primaryHighlight" />
          Vendendo nos NPCs: <b className="text-base">{kk(plan.npcTotal)}</b>
          <span className="text-xs text-onSurface/60">({gold(plan.npcTotal)} gp)</span>
        </span>
        {plan.money > 0 && (
          <span className="inline-flex items-center gap-2 rounded-md bg-alert/15 px-3 py-2">
            <Coins className="h-4 w-4 text-alert" />
            Moedas: <b className="text-base">{kk(plan.money)}</b>
          </span>
        )}
        <span className="inline-flex items-center gap-2 rounded-md bg-background px-3 py-2">
          {plan.byNpc.length} NPC{plan.byNpc.length === 1 ? "" : "s"}
        </span>
      </div>

      <div className={`grid gap-3 ${compact ? "sm:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-2 xl:grid-cols-3"}`}>
        {plan.byNpc.map((g) => (
          <div key={g.name} className="flex flex-col rounded-md bg-background">
            <div className="flex items-start gap-2 border-b border-separator/30 px-3 py-2">
              <div className="min-w-0 flex-1">
                <a
                  href={npcWikiUrl(g.name)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-primary hover:underline dark:text-primaryHighlight"
                >
                  {g.name}
                </a>
                {(g.city || g.location) && (
                  <div className="flex items-start gap-1 text-xs text-onSurface/60" title={g.location ?? undefined}>
                    <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
                    <span className="line-clamp-2">{g.location ?? g.city}</span>
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-lg font-bold text-green dark:text-greenHighlight">{kk(g.total)}</div>
                <div className="text-[11px] text-onSurface/50">{g.items.length} ite{g.items.length === 1 ? "m" : "ns"}</div>
              </div>
            </div>
            {!compact && (
              <ul className="flex flex-col gap-0.5 p-2">
                {g.items.map((i) => (
                  <li
                    key={i.name}
                    className="flex items-center gap-2 rounded px-1 py-0.5 text-xs"
                    title={i.alsoAt.length ? `Também paga ${gold(i.price)}: ${i.alsoAt.join(", ")}` : undefined}
                  >
                    <TibiaIcon name={i.name} kind="item" size={24} />
                    <span className="min-w-0 flex-1 truncate">
                      {i.count.toLocaleString("pt-BR")}x {titleCase(i.name)}
                      <span className="text-onSurface/50"> · {gold(i.price)}</span>
                    </span>
                    <b>{kk(i.total)}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>

      {plan.noNpc.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-bold uppercase tracking-wide text-onSurface/60">
            Nenhum NPC compra (market, ou supply que sobrou)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {plan.noNpc.map((i) => (
              <span key={i.name} className="inline-flex items-center gap-1 rounded bg-background py-0.5 pl-0.5 pr-2 text-xs">
                <TibiaIcon name={i.name} kind="item" size={20} />
                {i.count.toLocaleString("pt-BR")}x {titleCase(i.name)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
