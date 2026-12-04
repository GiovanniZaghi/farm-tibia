import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Backpack, HelpCircle, Tag, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBagSummary, getBags, getCharacters, parseId, type BagRow } from "@/lib/queries";
import { bagById } from "@/lib/bags";
import { gold, kk, shortDate } from "@/lib/format";
import { BagEditButton, BagReceivedToggle, BagRemoveButton } from "@/components/bag-actions";
import { KindBadge } from "@/components/party-split";
import { TibiaIcon } from "@/components/tibia-icon";
import { PageSkeleton, StatTile } from "@/components/ui";

export default function BagsPage({ searchParams }: PageProps<"/bags">) {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Bags</h1>
        <p className="text-sm text-onSurface/60">
          Bags raras registradas nas sessões. Escolha o item e o valor quando vender: esse valor fica separado do lucro da
          sessão. Em PT, sua parte é o valor dividido pelos membros.
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <BagsView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const STATUS = [
  { key: "todas", label: "Todas" },
  { key: "identificar", label: "A identificar" },
  { key: "receber", label: "A receber" },
  { key: "recebidas", label: "Recebidas" },
] as const;

function matches(b: BagRow, status: string) {
  if (status === "identificar") return !b.item || b.value == null;
  if (status === "receber") return b.value != null && !b.received;
  if (status === "recebidas") return b.received;
  return true;
}

async function BagsView({ searchParams }: { searchParams: PageProps<"/bags">["searchParams"] }) {
  await connection();
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUS.some((s) => s.key === sp.status) ? sp.status : "todas";
  const character = parseId(sp.char);
  const [all, summary, chars] = await Promise.all([
    getBags(user.id, { character }),
    getBagSummary(user.id),
    getCharacters(user.id),
  ]);
  const bags = all.filter((b) => matches(b, status));
  const link = (st: string, c = character) => {
    const q = new URLSearchParams();
    if (st !== "todas") q.set("status", st);
    if (c) q.set("char", String(c));
    return q.toString() ? `/bags?${q}` : "/bags";
  };

  if (summary.total === 0) {
    return (
      <div className="card mx-auto mt-8 flex max-w-lg flex-col items-center gap-3 p-10 text-center">
        <Backpack className="h-12 w-12 text-alert" />
        <h2 className="text-xl font-bold">Nenhuma bag registrada</h2>
        <p className="text-sm text-onSurface/70">
          Abra uma sessão e diga quantas bags raras caíram (Bag You Desire, Primal Bag). Elas aparecem aqui para você
          escolher o item e o valor de venda.
        </p>
        <Link href="/sessoes" className="text-sm font-bold text-primary hover:underline dark:text-primaryHighlight">
          Ver sessões
        </Link>
      </div>
    );
  }

  return (
    <>
      <section className="flex flex-col gap-1 rounded-md bg-primary p-6 text-onPrimary shadow-lg">
        <div className="text-sm font-medium uppercase tracking-wider opacity-80">Para receber das bags</div>
        <div className="text-5xl font-bold tracking-tight">{kk(summary.pending)}</div>
        <div className="text-sm opacity-80">
          {gold(summary.pending)} gp · já recebido {kk(summary.received)}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatTile label="Bags" value={String(summary.total)} icon={<Backpack className="h-3.5 w-3.5" />} />
        <StatTile label="Sem item" value={String(summary.unidentified)} icon={<HelpCircle className="h-3.5 w-3.5" />} />
        <StatTile label="Sem valor" value={String(summary.unpriced)} icon={<Tag className="h-3.5 w-3.5" />} />
        <StatTile
          label="Total da sua parte"
          value={kk(summary.pending + summary.received)}
          tone="green"
          icon={<Wallet className="h-3.5 w-3.5" />}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        {STATUS.map((s) => (
          <Link
            key={s.key}
            href={link(s.key)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
              status === s.key ? "bg-primary text-onPrimary shadow" : "bg-surface shadow-sm hover:bg-primary/10"
            }`}
          >
            {s.label} <span className="opacity-70">({all.filter((b) => matches(b, s.key)).length})</span>
          </Link>
        ))}
      </div>
      {chars.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {[{ id: undefined, name: "Todos os chars" }, ...chars].map((c) => (
            <Link
              key={c.id ?? 0}
              href={link(status, c.id)}
              className={`rounded-md px-3 py-1 text-xs font-bold uppercase tracking-wide transition ${
                character === c.id ? "bg-darkerPrimary text-onPrimary" : "bg-surface hover:bg-primary/10"
              }`}
            >
              {c.name}
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {bags.map((b) => (
          <BagCard key={b.id} b={b} />
        ))}
        {bags.length === 0 && <p className="py-10 text-center text-sm text-onSurface/60 md:col-span-2">Nenhuma bag aqui.</p>}
      </div>
    </>
  );
}

function BagCard({ b }: { b: BagRow }) {
  const def = bagById(b.bag);
  const isPt = b.kind === "pt";
  return (
    <div className={`card flex flex-col gap-3 p-4 ${b.received ? "opacity-70" : ""}`}>
      <div className="flex items-start gap-3">
        <span className="rounded-md bg-background p-1.5">
          <TibiaIcon name={b.item ?? def?.name ?? b.bag} kind="item" size={48} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{b.item ?? <span className="text-onSurface/60">Item não escolhido</span>}</div>
          <div className="text-xs text-onSurface/60">{def?.name ?? b.bag}</div>
          <Link
            href={`/sessoes/${b.session_id}`}
            className="mt-1 inline-flex items-center gap-1.5 text-xs text-primary hover:underline dark:text-primaryHighlight"
          >
            Sessão #{b.session_id} · {shortDate(b.started_at)}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-onSurface/60">
            <KindBadge kind={b.kind} />
            {isPt ? `x${b.party_size}` : b.character_name}
          </div>
        </div>
        <BagRemoveButton id={b.id} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-md bg-background px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-onSurface/60">Valor de venda</div>
          <div className="font-bold">{b.value != null ? kk(b.value) : "—"}</div>
        </div>
        <div className="rounded-md bg-background px-3 py-2">
          <div className="text-[11px] uppercase tracking-wide text-onSurface/60">
            Sua parte{isPt ? ` (÷${b.party_size})` : ""}
          </div>
          <div className="font-bold text-green dark:text-greenHighlight">{b.my_part != null ? kk(b.my_part) : "—"}</div>
        </div>
      </div>

      {isPt && b.holder && (
        <p className="text-xs text-onSurface/60">
          Item com <b>{b.holder}</b>
          {b.value != null && <> · repassa {gold(Math.floor(b.value / b.party_size))} gp para cada um</>}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <BagEditButton
          bag={{ id: b.id, bag: b.bag, item: b.item, value: b.value, holder: b.holder, members: b.members, leader: b.leader }}
          label={!b.item ? "Escolher item" : b.value == null ? "Colocar valor" : "Editar"}
        />
        <BagReceivedToggle id={b.id} received={b.received} disabled={b.value == null} />
      </div>
    </div>
  );
}
