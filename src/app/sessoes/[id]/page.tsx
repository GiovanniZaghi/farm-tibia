import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CheckCircle2, ExternalLink, UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCharacters, getHuntNames, getSession } from "@/lib/queries";
import { huntFor } from "@/lib/hunts";
import { planSale } from "@/lib/npc";
import { HuntRenameButton } from "@/components/hunt-rename";
import { SalePlanView } from "@/components/sale-plan";
import { ImbueSection } from "@/components/imbue-section";
import { SessionCharacterSelect } from "@/components/characters";
import { BagCounter } from "@/components/bag-counter";
import { bagsForHunt } from "@/lib/bags";
import { dateTime, gold, hours, kk, titleCase, wikiPage } from "@/lib/format";
import { DeleteSessionButton, MyCharSelect, ReceivedToggle } from "@/components/session-actions";
import { KindBadge, PartySplit, TransferBadge } from "@/components/party-split";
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
  const [s, chars, huntNames] = await Promise.all([getSession(user.id, num), getCharacters(user.id), getHuntNames(user.id)]);
  if (!s) notFound();
  const hunt = huntFor(s.monsters[0]?.name, huntNames);
  const sale = s.items.length ? planSale(s.items) : null;

  const isPt = s.kind === "pt";
  const bagCounts: Record<string, number> = {};
  const bagIdentified: Record<string, number> = {};
  for (const b of s.bags) {
    bagCounts[b.bag] = (bagCounts[b.bag] ?? 0) + 1;
    if (b.item) bagIdentified[b.bag] = (bagIdentified[b.bag] ?? 0) + 1;
  }
  const myCharsInParty = s.members
    .filter((m) => chars.some((c) => c.name.toLowerCase() === m.name.toLowerCase()))
    .map((m) => m.name);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/sessoes" className="rounded-md p-1.5 hover:bg-primary/10">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">
            {hunt && (
              <Link href={`/sessoes?hunt=${encodeURIComponent(hunt.key)}`} title="Ver todas as sessões dessa hunt">
                <TibiaIcon name={hunt.icon} kind="monster" size={40} />
              </Link>
            )}
            {hunt ? hunt.name : `Sessão #${s.id}`} <KindBadge kind={s.kind} />
            {hunt && (
              <>
                <HuntRenameButton huntKey={hunt.key} name={hunt.name} />
                <span className="text-sm font-normal text-onSurface/50">#{s.id}</span>
              </>
            )}
          </h1>
          <p className="text-sm text-onSurface/60">
            {dateTime(s.started_at)} → {dateTime(s.ended_at)} · {hours(s.duration_min)}
            {s.loot_type && <> · Loot type: {s.loot_type}</>}
          </p>
        </div>
        <ReceivedToggle id={s.id} received={s.received} kind={s.kind} />
        <DeleteSessionButton id={s.id} redirectTo="/sessoes" />
      </div>

      {sp.novo && (
        <div className="flex items-center gap-2 rounded-md bg-green/15 px-4 py-3 text-sm font-medium text-green dark:text-greenHighlight">
          <CheckCircle2 className="h-5 w-5" /> Split salvo! Já está somado no dashboard.
        </div>
      )}

      <div className="card flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
        <UserRound className="h-4 w-4 text-onSurface/60" />
        {isPt ? (
          myCharsInParty.length > 0 ? (
            <span>
              Seus personagens nessa party: <b>{myCharsInParty.join(", ")}</b>
              <span className="text-onSurface/60"> (cada um vê o próprio acerto filtrando o dashboard pelo char)</span>
            </span>
          ) : (
            <span className="text-onSurface/70">
              Sem personagem vinculado — escolha seu char na divisão da PT abaixo
              {chars.length === 0 ? " e cadastre-o em " : " (precisa estar cadastrado em "}
              <Link href="/personagens" className="font-bold text-primary hover:underline dark:text-primaryHighlight">
                Personagens
              </Link>
              {chars.length === 0 ? "." : ")."}
            </span>
          )
        ) : chars.length > 0 ? (
          <SessionCharacterSelect id={s.id} current={s.character_id} characters={chars.map(({ id, name, kind }) => ({ id, name, kind }))} />
        ) : (
          <span className="text-onSurface/70">
            <Link href="/personagens" className="font-bold text-primary hover:underline dark:text-primaryHighlight">
              Cadastre seus personagens
            </Link>{" "}
            para vincular esse split a um char.
          </span>
        )}
      </div>

      {s.notes && <div className="card px-4 py-3 text-sm italic">{s.notes}</div>}

      <section className="card p-4">
        <SectionTitle>Bags raras</SectionTitle>
        <BagCounter
          sessionId={s.id}
          counts={bagCounts}
          identified={bagIdentified}
          hints={bagsForHunt(
            s.monsters.map((m) => m.name),
            s.items,
          )}
        />
      </section>

      <section className="card p-4">
        <SectionTitle>Fez imbui?</SectionTitle>
        <ImbueSection sessionId={s.id} imbues={s.imbuements} isPt={isPt} />
      </section>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <StatTile
          label={isPt ? `Seu lucro (÷${s.party_size})` : "Seu lucro"}
          value={kk(s.share)}
          sub={s.imbue_cost > 0 ? `${gold(s.share)} · imbui -${kk(s.imbue_cost)}` : gold(s.share)}
          tone={s.share >= 0 ? "green" : "red"}
        />
        {isPt ? (
          <div className="card flex flex-col gap-1 p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-onSurface/60">Seu acerto</div>
            <div className="text-2xl">
              <TransferBadge value={s.my_transfer} short />
            </div>
            <div className="text-xs text-onSurface/60">
              {s.my_member ? `como ${s.my_member}` : "escolha seu char abaixo"}
            </div>
          </div>
        ) : (
          <StatTile label="Balance" value={kk(s.balance)} sub={gold(s.balance)} />
        )}
        <StatTile label={isPt ? "Loot da PT" : "Loot"} value={kk(s.loot)} sub={gold(s.loot)} />
        <StatTile label={isPt ? "Supplies da PT" : "Supplies"} value={kk(s.supplies)} sub={gold(s.supplies)} />
        <StatTile
          label="Lucro/hora"
          value={kk(s.duration_min ? (s.share / s.duration_min) * 60 : 0)}
          sub={s.xp_h ? `XP/h ${kk(s.xp_h)}` : undefined}
        />
      </section>

      {isPt && (
        <section className="card p-4">
          <SectionTitle right={<MyCharSelect id={s.id} current={s.my_member} options={s.members.map((m) => m.name)} />}>
            Divisão da PT
          </SectionTitle>
          <p className="mb-3 text-xs text-onSurface/60">
            Cada um recupera o que gastou em supplies e o lucro é dividido igualmente. Quem ficou com mais loot do que isso
            transfere a diferença.
          </p>
          <PartySplit members={s.members} me={s.my_member} />
        </section>
      )}

      {sale && (
        <section className="card p-4">
          <SectionTitle>Onde vender o loot</SectionTitle>
          <SalePlanView plan={sale} />
          <p className="mt-3 text-[11px] text-onSurface/50">
            Preço de NPC do TibiaWiki. Itens raros às vezes valem mais no market. Passe o mouse num item para ver outros NPCs
            que pagam o mesmo.
          </p>
        </section>
      )}

      {(s.monsters.length > 0 || s.items.length > 0) && (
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
      )}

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
