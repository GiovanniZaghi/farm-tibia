import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Crosshair } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getHunts, getItemTotals, parseHunt } from "@/lib/queries";
import { moneyValue, planSale, NPC_DATA_DATE } from "@/lib/npc";
import { gold, kk, titleCase, wikiPage } from "@/lib/format";
import { TibiaIcon } from "@/components/tibia-icon";
import { SalePlanView } from "@/components/sale-plan";
import { PageSkeleton, SectionTitle } from "@/components/ui";

export default function ItensPage({ searchParams }: PageProps<"/itens">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Itens dropados</h1>
      <Suspense fallback={<PageSkeleton />}>
        <ItemGrid searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ItemGrid({ searchParams }: { searchParams: PageProps<"/itens">["searchParams"] }) {
  await connection();
  const user = await requireUser();
  const hunt = parseHunt((await searchParams).hunt);
  const [items, hunts] = await Promise.all([getItemTotals(user.id, { hunt }), getHunts(user.id)]);
  const plan = planSale(items);
  // Item -> NPC escolhido, para mostrar no card.
  const npcOf = new Map(plan.byNpc.flatMap((g) => g.items.map((i) => [i.name, { npc: g.name, price: i.price }] as const)));
  const total = items.reduce((s, i) => s + i.count, 0);

  return (
    <>
      {hunts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-onSurface/60">
            <Crosshair className="h-4 w-4" /> Hunt:
          </span>
          <Link
            href="/itens"
            className={`rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-wide transition ${
              !hunt ? "bg-darkerPrimary text-onPrimary" : "bg-surface hover:bg-primary/10"
            }`}
          >
            Todas
          </Link>
          {hunts.map((h) => (
            <Link
              key={h.key}
              href={`/itens?hunt=${encodeURIComponent(h.key)}`}
              className={`inline-flex items-center gap-1.5 rounded-md py-0.5 pl-0.5 pr-3 text-xs font-bold transition ${
                hunt === h.key ? "bg-darkerPrimary text-onPrimary" : "bg-surface hover:bg-primary/10"
              }`}
            >
              <TibiaIcon name={h.icon} kind="monster" size={28} />
              {h.name}
            </Link>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-sm text-onSurface/60">Nenhum item registrado ainda.</p>
      ) : (
        <>
          <section className="card p-4">
            <SectionTitle>Onde vender — total por NPC</SectionTitle>
            <SalePlanView plan={plan} />
            <p className="mt-3 text-[11px] text-onSurface/50">
              Soma de tudo que caiu{hunt ? " nessa hunt" : ""}, vendendo cada item no NPC que paga mais (preços do TibiaWiki,
              atualizados em {new Date(NPC_DATA_DATE).toLocaleDateString("pt-BR")}).
            </p>
          </section>

          <p className="text-sm text-onSurface/60">
            {items.length} itens diferentes · {total.toLocaleString("pt-BR")} unidades no total
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {items.map((i) => {
              const sell = npcOf.get(i.name);
              return (
                <a
                  key={i.name}
                  href={wikiPage(i.name)}
                  target="_blank"
                  rel="noreferrer"
                  className="card flex flex-col items-center gap-1 p-3 text-center transition hover:-translate-y-0.5"
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-md bg-background">
                    <TibiaIcon name={i.name} kind="item" size={40} />
                  </span>
                  <span className="line-clamp-2 text-xs font-medium">{titleCase(i.name)}</span>
                  <span className="text-lg font-bold text-primary dark:text-primaryHighlight">
                    {i.count.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-[11px] text-onSurface/50">
                    em {i.sessions} sess{i.sessions === 1 ? "ão" : "ões"}
                  </span>
                  {moneyValue(i.name) > 0 ? (
                    <span className="mt-1 w-full rounded bg-alert/15 px-1.5 py-1 text-[11px] leading-tight">
                      moeda
                      <span className="block font-bold">{kk(moneyValue(i.name) * i.count)}</span>
                    </span>
                  ) : sell ? (
                    <span className="mt-1 w-full rounded bg-background px-1.5 py-1 text-[11px] leading-tight">
                      <b>{sell.npc}</b> · {gold(sell.price)} cada
                      <span className="block font-bold text-green dark:text-greenHighlight">{kk(sell.price * i.count)}</span>
                    </span>
                  ) : (
                    <span className="mt-1 w-full rounded bg-background px-1.5 py-1 text-[11px] text-onSurface/50">
                      sem NPC (market)
                    </span>
                  )}
                </a>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
