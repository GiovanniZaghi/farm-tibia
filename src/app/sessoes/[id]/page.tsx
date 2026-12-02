import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getSession } from "@/lib/queries";
import { computeTransfers } from "@/lib/parser";
import { dateTime, gold, hours, kk, titleCase, wikiPage } from "@/lib/format";
import { DeleteSessionButton, ReceivedToggle } from "@/components/session-actions";
import { TibiaIcon } from "@/components/tibia-icon";
import { PageSkeleton, SectionTitle, StatTile } from "@/components/ui";

export default function SessionPage({ params, searchParams }: PageProps<"/sessoes/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SessionDetailView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SessionDetailView({
  params,
  searchParams,
}: {
  params: PageProps<"/sessoes/[id]">["params"];
  searchParams: PageProps<"/sessoes/[id]">["searchParams"];
}) {
  await connection();
  const user = await requireUser();
  const { id } = await params;
  const sp = await searchParams;
  const num = Number(id);
  if (!Number.isInteger(num)) notFound();
  const s = await getSession(user.id, num);
  if (!s) notFound();

  const party = s.members.length > 1 ? computeTransfers(s.members) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/sessoes" className="rounded-md p-1.5 hover:bg-primary/10">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">Sessão #{s.id}</h1>
          <p className="text-sm text-onSurface/60">
            {dateTime(s.started_at)} → {dateTime(s.ended_at)} · {hours(s.duration_min)}
            {s.loot_type && <> · Loot type: {s.loot_type}</>}
          </p>
        </div>
        <ReceivedToggle id={s.id} received={s.received} />
        <DeleteSessionButton id={s.id} redirectTo="/sessoes" />
      </div>

      {sp.novo && (
        <div className="flex items-center gap-2 rounded-md bg-green/15 px-4 py-3 text-sm font-medium text-green dark:text-greenHighlight">
          <CheckCircle2 className="h-5 w-5" /> Split salvo! Já está somado no dashboard.
        </div>
      )}

      {s.notes && <div className="card px-4 py-3 text-sm italic">{s.notes}</div>}

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatTile label={party ? `Sua parte (÷${s.party_size})` : "Sua parte"} value={kk(s.share)} sub={gold(s.share)} tone={s.share >= 0 ? "green" : "red"} />
        <StatTile label="Loot" value={kk(s.loot)} sub={gold(s.loot)} />
        <StatTile label="Supplies" value={kk(s.supplies)} sub={gold(s.supplies)} />
        <StatTile label="Balance" value={kk(s.balance)} sub={gold(s.balance)} />
        <StatTile
          label="Lucro/hora"
          value={kk(s.duration_min ? (s.share / s.duration_min) * 60 : 0)}
          sub={s.xp_h ? `XP/h ${kk(s.xp_h)}` : undefined}
        />
      </section>

      {party && (
        <section className="card p-4">
          <SectionTitle>Party · cada um recebe {gold(party.share)}</SectionTitle>
          <div className="grid gap-4 md:grid-cols-2">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-onSurface/60">
                <tr>
                  <th className="py-1">Jogador</th>
                  <th className="py-1 text-right">Loot</th>
                  <th className="py-1 text-right">Supplies</th>
                  <th className="py-1 text-right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {s.members.map((m) => (
                  <tr key={m.name} className="border-t border-separator/30">
                    <td className="py-1.5 font-medium">
                      {m.name} {m.is_leader && <span className="text-xs text-alert">(leader)</span>}
                    </td>
                    <td className="py-1.5 text-right">{gold(m.loot)}</td>
                    <td className="py-1.5 text-right">{gold(m.supplies)}</td>
                    <td className={`py-1.5 text-right ${m.balance < 0 ? "text-red" : ""}`}>{gold(m.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div>
              <h3 className="mb-2 text-sm font-bold">Transferências</h3>
              <ul className="flex flex-col gap-2 text-sm">
                {party.transfers.map((t, i) => (
                  <li key={i} className="rounded-md bg-background px-3 py-2">
                    <b>{t.from}</b> paga <b>{gold(t.amount)}</b> para <b>{t.to}</b>
                    <code className="mt-1 block text-xs text-onSurface/60">
                      transfer {t.amount} to {t.to}
                    </code>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-4">
          <SectionTitle>Monstros mortos</SectionTitle>
          <ul className="flex flex-col gap-2">
            {s.monsters.map((m) => (
              <li key={m.name}>
                <Link
                  href={`/?monstro=${encodeURIComponent(m.name)}`}
                  className="flex items-center gap-3 rounded-md bg-background px-3 py-2 transition hover:bg-primary/10"
                >
                  <TibiaIcon name={m.name} kind="monster" size={48} />
                  <span className="flex-1 font-medium">{titleCase(m.name)}</span>
                  <span className="text-lg font-bold">{m.count}x</span>
                </Link>
              </li>
            ))}
            {s.monsters.length === 0 && <li className="text-sm text-onSurface/60">Sem dados de monstros.</li>}
          </ul>
          {(s.xp != null || s.damage != null) && (
            <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
              {s.xp != null && <Info label="XP" value={gold(s.xp)} />}
              {s.raw_xp != null && <Info label="Raw XP" value={gold(s.raw_xp)} />}
              {s.damage != null && <Info label="Damage" value={gold(s.damage)} />}
              {s.healing != null && <Info label="Healing" value={gold(s.healing)} />}
            </dl>
          )}
        </section>

        <section className="card p-4 lg:col-span-2">
          <SectionTitle>Itens dropados ({s.items.length})</SectionTitle>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
            {s.items.map((i) => (
              <a
                key={i.name}
                href={wikiPage(i.name)}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-2 rounded-md bg-background px-2 py-1.5 text-sm transition hover:bg-primary/10"
              >
                <TibiaIcon name={i.name} kind="item" size={32} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs">{titleCase(i.name)}</span>
                  <span className="font-bold">{i.count.toLocaleString("pt-BR")}x</span>
                </span>
                <ExternalLink className="h-3 w-3 opacity-0 transition group-hover:opacity-50" />
              </a>
            ))}
          </div>
        </section>
      </div>

      <details className="card p-4">
        <summary className="cursor-pointer text-sm font-bold">Texto original do split</summary>
        <pre className="custom-scroll mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-background p-3 text-xs">{s.raw_text}</pre>
      </details>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-background px-2 py-1">
      <dt className="text-onSurface/60">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
