import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getSessions } from "@/lib/queries";
import { dateTime, gold, hours, kk, titleCase } from "@/lib/format";
import { DeleteSessionButton, ReceivedToggle } from "@/components/session-actions";
import { TibiaIcon } from "@/components/tibia-icon";
import { PageSkeleton } from "@/components/ui";

export default function SessoesPage({ searchParams }: PageProps<"/sessoes">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Sessões</h1>
      <Suspense fallback={<PageSkeleton />}>
        <SessionsTable searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SessionsTable({ searchParams }: { searchParams: PageProps<"/sessoes">["searchParams"] }) {
  await connection();
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "todas";
  const all = await getSessions(user.id);
  const sessions =
    status === "pendentes" ? all.filter((s) => !s.received) : status === "recebidas" ? all.filter((s) => s.received) : all;

  const tabs = [
    { key: "todas", label: `Todas (${all.length})` },
    { key: "pendentes", label: `A receber (${all.filter((s) => !s.received).length})` },
    { key: "recebidas", label: `Recebidas (${all.filter((s) => s.received).length})` },
  ];

  return (
    <>
      <div className="flex gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.key === "todas" ? "/sessoes" : `/sessoes?status=${t.key}`}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              status === t.key ? "bg-primary text-onPrimary shadow" : "bg-surface hover:bg-primary/10"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="card custom-scroll overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-primary text-left text-xs uppercase tracking-wider text-onPrimary">
            <tr>
              <th className="px-3 py-2.5">Data</th>
              <th className="px-3 py-2.5">Monstros</th>
              <th className="px-3 py-2.5 text-right">Duração</th>
              <th className="px-3 py-2.5 text-right">Loot</th>
              <th className="px-3 py-2.5 text-right">Supplies</th>
              <th className="px-3 py-2.5 text-right">Balance</th>
              <th className="px-3 py-2.5 text-right">Sua parte</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-separator/30">
            {sessions.map((s) => (
              <tr key={s.id} className="transition hover:bg-primary/5">
                <td className="whitespace-nowrap px-3 py-2">
                  <Link href={`/sessoes/${s.id}`} className="font-medium text-primary hover:underline dark:text-primaryHighlight">
                    {dateTime(s.started_at)}
                  </Link>
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {s.monsters.slice(0, 4).map((m) => (
                      <Link key={m.name} href={`/?monstro=${encodeURIComponent(m.name)}`} title={`${m.count}x ${titleCase(m.name)}`}>
                        <TibiaIcon name={m.name} kind="monster" size={28} />
                      </Link>
                    ))}
                    {s.party_size > 1 && <span className="ml-1 text-xs text-onSurface/60">party {s.party_size}</span>}
                  </div>
                </td>
                <td className="px-3 py-2 text-right">{hours(s.duration_min)}</td>
                <td className="px-3 py-2 text-right">{gold(s.loot)}</td>
                <td className="px-3 py-2 text-right">{gold(s.supplies)}</td>
                <td className={`px-3 py-2 text-right ${s.balance < 0 ? "text-red" : ""}`}>{gold(s.balance)}</td>
                <td className={`px-3 py-2 text-right font-bold ${s.share < 0 ? "text-red" : ""}`}>{kk(s.share)}</td>
                <td className="px-3 py-2">
                  <ReceivedToggle id={s.id} received={s.received} />
                </td>
                <td className="px-3 py-2 text-right">
                  <DeleteSessionButton id={s.id} />
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-10 text-center text-onSurface/60">
                  Nenhuma sessão aqui.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
