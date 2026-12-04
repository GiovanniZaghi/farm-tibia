import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CalendarDays, UserRound, X } from "lucide-react";
import { bagById } from "@/lib/bags";
import { requireUser } from "@/lib/auth";
import { getCharacters, getSessions, parseDay, parseId, parseKind } from "@/lib/queries";
import { KindBadge, TransferBadge } from "@/components/party-split";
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
  const kind = parseKind(sp.tipo);
  const character = parseId(sp.char);
  const day = parseDay(sp.dia);
  const [all, chars] = await Promise.all([getSessions(user.id, { kind, character, day }), getCharacters(user.id)]);
  const link = (st: string, k: string | undefined, c = character, d = day) => {
    const q = new URLSearchParams();
    if (st !== "todas") q.set("status", st);
    if (k) q.set("tipo", k);
    if (c) q.set("char", String(c));
    if (d) q.set("dia", d);
    return q.toString() ? `/sessoes?${q}` : "/sessoes";
  };
  const activeChar = chars.find((c) => c.id === character);
  const kinds = [
    { key: undefined, label: "Todos os tipos" },
    { key: "service", label: "Farm / Service" },
    { key: "pt", label: "Farm / PT" },
  ];
  const sessions =
    status === "pendentes" ? all.filter((s) => !s.received) : status === "recebidas" ? all.filter((s) => s.received) : all;

  const tabs = [
    { key: "todas", label: `Todas (${all.length})` },
    { key: "pendentes", label: `A receber (${all.filter((s) => !s.received).length})` },
    { key: "recebidas", label: `Recebidas (${all.filter((s) => s.received).length})` },
  ];

  return (
    <>
      {(day || activeChar) && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {day && (
            <Link
              href={link(status, kind, character, undefined)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 font-medium hover:bg-primary/25"
            >
              <CalendarDays className="h-4 w-4" /> Dia {dateTime(`${day} 00:00`).slice(0, 10)} <X className="h-3.5 w-3.5" />
            </Link>
          )}
          {activeChar && (
            <Link
              href={link(status, kind, undefined, day)}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 font-medium hover:bg-primary/25"
            >
              <UserRound className="h-4 w-4" /> {activeChar.name} <X className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
      {chars.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[{ id: undefined, name: "Todos os chars" }, ...chars].map((c) => (
            <Link
              key={c.id ?? 0}
              href={link(status, kind, c.id, day)}
              className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wide transition ${
                character === c.id ? "bg-darkerPrimary text-onPrimary" : "bg-surface hover:bg-primary/10"
              }`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {kinds.map((k) => (
          <Link
            key={k.label}
            href={link(status, k.key)}
            className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wide transition ${
              kind === k.key ? "bg-darkerPrimary text-onPrimary" : "bg-surface hover:bg-primary/10"
            }`}
          >
            {k.label}
          </Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={link(t.key, kind)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              status === t.key ? "bg-primary text-onPrimary shadow" : "bg-surface hover:bg-primary/10"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="card custom-scroll overflow-x-auto">
        <table className="w-full min-w-[1060px] text-sm">
          <thead className="bg-primary text-left text-xs uppercase tracking-wider text-onPrimary">
            <tr>
              <th className="px-3 py-2.5">Data</th>
              <th className="px-3 py-2.5">Tipo</th>
              <th className="px-3 py-2.5">Char</th>
              <th className="px-3 py-2.5">Monstros / Party</th>
              <th className="px-3 py-2.5 text-right">Duração</th>
              <th className="px-3 py-2.5 text-right">Loot</th>
              <th className="px-3 py-2.5 text-right">Supplies</th>
              <th className="px-3 py-2.5 text-right">Balance</th>
              <th className="px-3 py-2.5 text-right">Seu lucro</th>
              <th className="px-3 py-2.5 text-right">Acerto PT</th>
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
                  <KindBadge kind={s.kind} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-xs">
                  {s.character_id ? (
                    <Link href={link(status, kind, s.character_id, day)} className="hover:underline">
                      {s.character_name}
                    </Link>
                  ) : (
                    <span className="text-onSurface/40">—</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {s.kind === "pt" && (
                      <span className="flex max-w-[240px] flex-col text-xs">
                        <span className="truncate">{s.member_names.join(", ")}</span>
                        {s.pt_member && (
                          <span className="text-onSurface/60">
                            {s.pt_member}: loot {kk(s.pt_loot)} · gastou {kk(s.pt_supplies)}
                          </span>
                        )}
                      </span>
                    )}
                    {s.monsters.slice(0, 4).map((m) => (
                      <Link key={m.name} href={`/?monstro=${encodeURIComponent(m.name)}`} title={`${m.count}x ${titleCase(m.name)}`}>
                        <TibiaIcon name={m.name} kind="monster" size={28} />
                      </Link>
                    ))}
                    {s.bags.map((b, i) => {
                      const name = b.item ?? bagById(b.bag)?.name ?? b.bag;
                      return (
                        <Link key={i} href="/bags" title={`Bag: ${name}`} className="rounded bg-green/15 p-0.5">
                          <TibiaIcon name={name} kind="item" size={24} />
                        </Link>
                      );
                    })}
                  </div>
                </td>
                <td className="px-3 py-2 text-right">{hours(s.duration_min)}</td>
                <td className="px-3 py-2 text-right">{gold(s.loot)}</td>
                <td className="px-3 py-2 text-right">{gold(s.supplies)}</td>
                <td className={`px-3 py-2 text-right ${s.balance < 0 ? "text-red" : ""}`}>{gold(s.balance)}</td>
                <td className={`px-3 py-2 text-right font-bold ${s.share < 0 ? "text-red" : ""}`}>{kk(s.share)}</td>
                <td className="px-3 py-2 text-right text-xs">
                  {s.kind === "pt" ? <TransferBadge value={s.my_transfer} short /> : ""}
                </td>
                <td className="px-3 py-2">
                  <ReceivedToggle id={s.id} received={s.received} kind={s.kind} />
                </td>
                <td className="px-3 py-2 text-right">
                  <DeleteSessionButton id={s.id} />
                </td>
              </tr>
            ))}
            {sessions.length === 0 && (
              <tr>
                <td colSpan={12} className="px-3 py-10 text-center text-onSurface/60">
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
