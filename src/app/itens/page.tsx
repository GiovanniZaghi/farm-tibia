import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getItemTotals } from "@/lib/queries";
import { titleCase, wikiPage } from "@/lib/format";
import { TibiaIcon } from "@/components/tibia-icon";
import { PageSkeleton } from "@/components/ui";

export default function ItensPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Itens dropados</h1>
      <Suspense fallback={<PageSkeleton />}>
        <ItemGrid />
      </Suspense>
    </div>
  );
}

async function ItemGrid() {
  await connection();
  const user = await requireUser();
  const items = await getItemTotals(user.id);
  if (items.length === 0) return <p className="text-sm text-onSurface/60">Nenhum item registrado ainda.</p>;
  const total = items.reduce((s, i) => s + i.count, 0);

  return (
    <>
      <p className="text-sm text-onSurface/60">
        {items.length} itens diferentes · {total.toLocaleString("pt-BR")} unidades no total
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {items.map((i) => (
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
            <span className="text-lg font-bold text-primary dark:text-primaryHighlight">{i.count.toLocaleString("pt-BR")}</span>
            <span className="text-[11px] text-onSurface/50">
              em {i.sessions} sess{i.sessions === 1 ? "ão" : "ões"}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
