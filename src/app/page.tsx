import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Coins,
  Package,
  Swords,
  TrendingUp,
  FlaskConical,
  Plus,
  UserRound,
  X,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import {
  getBagSummary,
  getCharacterBalances,
  getCharacters,
  getItemTotals,
  getKindCounts,
  getMonsterTotals,
  getSessions,
  getSummary,
  parseId,
  parseKind,
} from "@/lib/queries";
import { HuntCalendar, defaultMonth, parseMonth } from "@/components/hunt-calendar";
import { BAGS } from "@/lib/bags";
import type { FarmKind } from "@/lib/parser";
import { gold, hours, kk, shortDate, titleCase } from "@/lib/format";
import { BalanceChart, type ChartPoint } from "@/components/balance-chart";
import { MarkAllReceivedButton, ReceivedToggle } from "@/components/session-actions";
import { KindBadge, TransferBadge } from "@/components/party-split";
import { CharKindBadge, MonsterButton, PageSkeleton, SectionTitle, StatTile } from "@/components/ui";
import { CharBalances } from "@/components/char-balances";
import { TibiaIcon } from "@/components/tibia-icon";

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

type Query = { tipo?: FarmKind; monstro?: string; char?: number; mes?: string };

function href(q: Query, base = "/") {
  const p = new URLSearchParams();
  if (q.tipo) p.set("tipo", q.tipo);
  if (q.monstro) p.set("monstro", q.monstro);
  if (q.char) p.set("char", String(q.char));
  if (q.mes) p.set("mes", q.mes);
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  await connection();
  const user = await requireUser();
  const sp = await searchParams;
  const monster = typeof sp.monstro === "string" && sp.monstro ? sp.monstro.toLowerCase() : undefined;
  const kind = parseKind(sp.tipo);
  const character = parseId(sp.char);
  const filters = { monster, kind, character };
  // Trocar de filtro volta o calendário para o mês da hunt mais recente.
  const cur: Query = { tipo: kind, monstro: monster, char: character };

  const [summary, counts, monsters, sessions, items, chars, bagSummary, balances] = await Promise.all([
    getSummary(user.id, filters),
    getKindCounts(user.id),
    getMonsterTotals(user.id, { kind, character }),
    getSessions(user.id, filters),
    getItemTotals(user.id, filters),
    getCharacters(user.id),
    getBagSummary(user.id),
    getCharacterBalances(user.id),
  ]);

  if (counts.service + counts.pt === 0) return <EmptyState />;

  const perHour = summary.minutes > 0 ? (summary.share / summary.minutes) * 60 : 0;
  const chart = buildChart([...sessions].reverse()).slice(-40);
  const showPt = kind !== "service" && counts.pt > 0;
  const activeChar = chars.find((c) => c.id === character);
  const month = parseMonth(sp.mes) ?? defaultMonth(sessions);

  const tabs: { key?: FarmKind; label: string; n: number }[] = [
    { key: undefined, label: "Todos", n: counts.service + counts.pt },
    { key: "service", label: "Farm / Service", n: counts.service },
    { key: "pt", label: "Farm / PT", n: counts.pt },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Abas: tipo de farm */}
      <nav className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={href({ ...cur, tipo: t.key, monstro: t.key === "pt" ? undefined : monster })}
            scroll={false}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              kind === t.key ? "bg-primary text-onPrimary shadow" : "bg-surface shadow-sm hover:bg-primary/10"
            }`}
          >
            {t.label} <span className="opacity-70">({t.n})</span>
          </Link>
        ))}
      </nav>

      {/* Filtro por personagem */}
      <nav className="-mt-3 flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 text-xs font-bold uppercase tracking-wide text-onSurface/60">
          <UserRound className="h-3.5 w-3.5" /> Char:
        </span>
        {chars.length > 0 ? (
          <>
            <Link
              href={href({ ...cur, char: undefined })}
              scroll={false}
              className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                !character ? "bg-darkerPrimary text-onPrimary" : "bg-surface shadow-sm hover:bg-primary/10"
              }`}
            >
              Todos
            </Link>
            {chars.map((c) => (
              <Link
                key={c.id}
                href={href({ ...cur, char: character === c.id ? undefined : c.id })}
                scroll={false}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition ${
                  character === c.id ? "bg-darkerPrimary text-onPrimary" : "bg-surface shadow-sm hover:bg-primary/10"
                }`}
              >
                {c.name} <CharKindBadge kind={c.kind} />
                <span className="text-xs opacity-60">{c.sessions}</span>
              </Link>
            ))}
            <Link
              href="/personagens"
              className="rounded-md px-2 py-1 text-xs font-bold uppercase text-primary hover:bg-primary/10 dark:text-primaryHighlight"
            >
              + Char
            </Link>
          </>
        ) : (
          <Link href="/personagens" className="text-sm text-primary hover:underline dark:text-primaryHighlight">
            Cadastre seus personagens para filtrar os splits por char
          </Link>
        )}
      </nav>

      {/* Destaque: quanto falta receber */}
      <section className="flex flex-col gap-4 rounded-md bg-primary p-6 text-onPrimary shadow-lg md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-sm font-medium uppercase tracking-wider opacity-80">
            Lucro para receber
            {activeChar && <> · {activeChar.name}</>}
            {kind && <> · {kind === "pt" ? "Farm/PT" : "Farm/Service"}</>}
            {monster && <> · {titleCase(monster)}</>}
          </div>
          <div className="text-5xl font-bold tracking-tight">{kk(summary.toReceive)}</div>
          <div className="mt-1 text-sm opacity-80">
            {gold(summary.toReceive)} gp em {summary.pendingSessions} split{summary.pendingSessions === 1 ? "" : "s"} pendente
            {summary.pendingSessions === 1 ? "" : "s"} · já recebido {kk(summary.received)}
          </div>
          {showPt && (summary.transferIn > 0 || summary.transferOut > 0) && (
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-onPrimary/15 px-3 py-1.5">
                <ArrowDownLeft className="h-4 w-4" /> PT: te devem <b>{kk(summary.transferIn)}</b>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-onPrimary/15 px-3 py-1.5">
                <ArrowUpRight className="h-4 w-4" /> PT: você deve <b>{kk(summary.transferOut)}</b>
              </span>
            </div>
          )}
        </div>
        <MarkAllReceivedButton disabled={summary.pendingSessions === 0} />
      </section>

      {showPt && summary.ptWithoutChar > 0 && (
        <div className="flex items-center gap-2 rounded-md bg-alert/20 px-4 py-3 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-alert" />
          {summary.ptWithoutChar} split{summary.ptWithoutChar === 1 ? "" : "s"} de PT sem o seu char definido — abra a sessão e
          escolha qual char é você para calcular o acerto.
        </div>
      )}

      {/* Filtro por monstro: botões com ícone (só existem em splits de service) */}
      {kind !== "pt" && monsters.length > 0 && (
        <section>
          <SectionTitle
            right={
              monster && (
                <Link
                  href={href({ ...cur, monstro: undefined })}
                  scroll={false}
                  className="inline-flex items-center gap-1 text-xs font-bold uppercase text-primary dark:text-primaryHighlight"
                >
                  <X className="h-3.5 w-3.5" /> Limpar filtro
                </Link>
              )
            }
          >
            Filtrar por monstro
          </SectionTitle>
          <div className="custom-scroll flex gap-3 overflow-x-auto pb-2">
            {monsters.map((m) => (
              <MonsterButton
                key={m.name}
                name={m.name}
                kills={m.kills}
                share={m.share}
                active={monster === m.name}
                href={href({ ...cur, monstro: monster === m.name ? undefined : m.name })}
              />
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        <StatTile label="Sessões" value={String(summary.sessions)} icon={<Swords className="h-3.5 w-3.5" />} />
        <StatTile label="Horas" value={hours(summary.minutes)} icon={<Clock className="h-3.5 w-3.5" />} />
        <StatTile label="Loot" value={kk(summary.loot)} sub={gold(summary.loot)} icon={<Package className="h-3.5 w-3.5" />} />
        <StatTile label="Supplies" value={kk(summary.supplies)} sub={gold(summary.supplies)} icon={<FlaskConical className="h-3.5 w-3.5" />} />
        <StatTile
          label="Seu lucro"
          value={kk(summary.share)}
          sub={summary.imbues > 0 ? `${gold(summary.share)} · imbui -${kk(summary.imbues)}` : gold(summary.share)}
          tone={summary.share >= 0 ? "green" : "red"}
          icon={<Coins className="h-3.5 w-3.5" />}
        />
        <StatTile label="Lucro/hora" value={kk(perHour)} sub="média do seu lucro" icon={<TrendingUp className="h-3.5 w-3.5" />} />
      </section>

      {chars.length > 0 && (
        <section className="card p-4">
          <SectionTitle>Balance dos personagens</SectionTitle>
          <CharBalances chars={character ? balances.filter((b) => b.id === character) : balances} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-4 lg:col-span-3">
          <SectionTitle>Seu lucro por sessão</SectionTitle>
          <BalanceChart data={chart} />
        </section>
        <section className="card p-4 lg:col-span-2">
          <SectionTitle>Calendário de hunts</SectionTitle>
          <HuntCalendar
            sessions={sessions}
            month={month}
            monthHref={(mes) => href({ ...cur, mes })}
            dayHref={(dia) => {
              const q = new URLSearchParams({ dia });
              if (kind) q.set("tipo", kind);
              if (character) q.set("char", String(character));
              return `/sessoes?${q}`;
            }}
          />
        </section>
      </div>

      {bagSummary.total > 0 && (
        <Link href="/bags" className="card flex flex-wrap items-center gap-4 p-4 transition hover:ring-2 hover:ring-primary/40">
          <span className="flex -space-x-2">
            {BAGS.map((b) => (
              <span key={b.id} className="rounded-full bg-background p-1">
                <TibiaIcon name={b.name} kind="item" size={32} />
              </span>
            ))}
          </span>
          <span className="flex-1">
            <span className="block text-sm font-bold">Bags raras (à parte do lucro das sessões)</span>
            <span className="text-xs text-onSurface/60">
              {bagSummary.total} bag{bagSummary.total === 1 ? "" : "s"}
              {bagSummary.unidentified > 0 && <> · {bagSummary.unidentified} sem item</>}
              {bagSummary.unpriced > 0 && <> · {bagSummary.unpriced} sem valor</>}
            </span>
          </span>
          <span className="text-right">
            <span className="block text-[11px] uppercase tracking-wide text-onSurface/60">Para receber</span>
            <span className="text-2xl font-bold text-green dark:text-greenHighlight">{kk(bagSummary.pending)}</span>
          </span>
        </Link>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className={`card p-4 ${items.length > 0 ? "lg:col-span-3" : "lg:col-span-5"}`}>
          <SectionTitle
            right={
              <Link href="/sessoes" className="text-xs font-bold uppercase text-primary dark:text-primaryHighlight">
                Ver todas
              </Link>
            }
          >
            Sessões recentes
          </SectionTitle>
          <ul className="divide-y divide-separator/30">
            {sessions.slice(0, 10).map((s) => (
              <li key={s.id} className="flex items-center gap-2 rounded-md pr-2 transition hover:bg-primary/5">
                <Link href={`/sessoes/${s.id}`} className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2.5">
                  <div className="flex -space-x-2">
                    {s.kind === "pt" ? (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rare/20 text-xs font-bold text-rare">
                        {s.party_size}
                      </span>
                    ) : (
                      s.monsters.slice(0, 3).map((m) => (
                        <span key={m.name} className="rounded-full bg-background p-0.5">
                          <TibiaIcon name={m.name} kind="monster" size={28} />
                        </span>
                      ))
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate text-sm font-medium">
                      <KindBadge kind={s.kind} />
                      <span className="truncate">
                        {s.kind === "pt"
                          ? s.member_names.join(", ")
                          : s.monsters.slice(0, 2).map((m) => titleCase(m.name)).join(", ") || "Sessão"}
                      </span>
                    </div>
                    <div className="text-xs text-onSurface/60">
                      {shortDate(s.started_at)} · {hours(s.duration_min)}
                      {s.kind === "service" && s.character_name && !character && <> · {s.character_name}</>}
                      {s.kind === "pt" && (
                        <>
                          {" · "}
                          {s.pt_member ? (
                            <>
                              {s.pt_member} gastou {kk(s.pt_supplies)} · <TransferBadge value={s.my_transfer} short />
                            </>
                          ) : (
                            "escolha seu char"
                          )}
                        </>
                      )}
                      {s.bags.length > 0 && (
                        <>
                          {" · "}
                          {s.bags.length} bag{s.bags.length === 1 ? "" : "s"}
                        </>
                      )}
                    </div>
                  </div>
                  <div className={`text-right text-sm font-bold ${s.share < 0 ? "text-red" : ""}`}>{kk(s.share)}</div>
                </Link>
                <ReceivedToggle id={s.id} received={s.received} kind={s.kind} />
              </li>
            ))}
          </ul>
        </section>

        {items.length > 0 && (
          <section className="card p-4 lg:col-span-2">
            <SectionTitle
              right={
                <Link href="/itens" className="text-xs font-bold uppercase text-primary dark:text-primaryHighlight">
                  Ver todos
                </Link>
              }
            >
              Itens mais dropados
            </SectionTitle>
            <ul className="flex flex-col gap-1">
              {items.slice(0, 12).map((i) => (
                <li key={i.name} className="flex items-center gap-3 rounded-md px-2 py-1 hover:bg-primary/5">
                  <TibiaIcon name={i.name} kind="item" size={32} />
                  <span className="flex-1 truncate text-sm">{titleCase(i.name)}</span>
                  <span className="text-sm font-bold">{i.count.toLocaleString("pt-BR")}x</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function buildChart(ordered: Awaited<ReturnType<typeof getSessions>>): ChartPoint[] {
  const out: ChartPoint[] = [];
  for (const s of ordered) {
    const prev = out.length ? out[out.length - 1].cumulative : 0;
    out.push({
      label: `${shortDate(s.started_at)} #${s.id}`,
      share: s.share,
      cumulative: prev + s.share,
      hours: hours(s.duration_min),
    });
  }
  return out;
}

function EmptyState() {
  return (
    <div className="card mx-auto mt-12 flex max-w-lg flex-col items-center gap-4 p-10 text-center">
      <Coins className="h-12 w-12 text-alert" />
      <h1 className="text-2xl font-bold">Nenhum split salvo ainda</h1>
      <p className="text-sm text-onSurface/70">
        Cole o split do Hunting Session Analyser (farm/service) ou do Party Hunt (farm/pt) e eu vou acumulando tudo: loot,
        supplies, balance, horas, monstros e itens — e te digo quantos kk&apos;s você tem pra receber.
      </p>
      <Link
        href="/nova"
        className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow hover:bg-darkerPrimary"
      >
        <Plus className="h-4 w-4" /> Adicionar primeiro split
      </Link>
    </div>
  );
}
