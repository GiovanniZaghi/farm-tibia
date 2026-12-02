import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getMonsterTotals } from "@/lib/queries";
import { hours, kk, titleCase, wikiPage } from "@/lib/format";
import { TibiaIcon } from "@/components/tibia-icon";
import { PageSkeleton } from "@/components/ui";

export default function MonstrosPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Monstros</h1>
        <p className="text-sm text-onSurface/60">Clique num monstro para ver o dashboard só das hunts em que ele apareceu.</p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <MonsterGrid />
      </Suspense>
    </div>
  );
}

async function MonsterGrid() {
  await connection();
  const user = await requireUser();
  const monsters = await getMonsterTotals(user.id);
  if (monsters.length === 0) return <p className="text-sm text-onSurface/60">Nenhum monstro registrado ainda.</p>;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
      {monsters.map((m) => (
        <div key={m.name} className="card flex flex-col items-center gap-2 p-4 text-center transition hover:-translate-y-0.5">
          <Link href={`/?monstro=${encodeURIComponent(m.name)}`} className="flex flex-col items-center gap-2">
            <span className="flex h-20 w-20 items-center justify-center rounded-md bg-background">
              <TibiaIcon name={m.name} kind="monster" size={64} />
            </span>
            <span className="font-bold">{titleCase(m.name)}</span>
          </Link>
          <div className="text-2xl font-bold text-primary dark:text-primaryHighlight">{m.kills.toLocaleString("pt-BR")}</div>
          <div className="text-xs text-onSurface/60">
            kills em {m.sessions} sess{m.sessions === 1 ? "ão" : "ões"} · {hours(m.minutes)}
          </div>
          <div className="text-xs">
            Lucro nessas hunts: <b>{kk(m.share)}</b>
          </div>
          <a href={wikiPage(m.name)} target="_blank" rel="noreferrer" className="text-[11px] text-onSurface/50 hover:underline">
            TibiaWiki ↗
          </a>
        </div>
      ))}
    </div>
  );
}
