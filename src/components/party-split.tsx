import { ArrowRight, Crown } from "lucide-react";
import { gold, kk } from "@/lib/format";
import { splitParty } from "@/lib/parser";
import { CopyButton } from "./copy-button";

type Member = Parameters<typeof splitParty>[0][number];

/** O que falar para o banker do jogo para fazer a transferência. */
export function transferMessage(amount: number, to: string) {
  return `hi - transfer - ${amount} - ${to} - yes`;
}

/** Divisão da PT: cada um recupera o que gastou + parte igual do lucro. Sem hooks: serve em server e client. */
export function PartySplit({ members, me, compact }: { members: Member[]; me?: string | null; compact?: boolean }) {
  const r = splitParty(members);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        <Box label="Lucro total da PT" value={gold(r.totalProfit)} tone={r.totalProfit < 0 ? "red" : undefined} />
        <Box label={`Lucro de cada um (÷${members.length})`} value={gold(r.share)} tone={r.share < 0 ? "red" : "green"} />
        <Box
          label="Supplies da PT"
          value={gold(r.members.reduce((s, m) => s + m.supplies, 0))}
        />
      </div>

      <div className="custom-scroll overflow-x-auto">
        <table className={`w-full ${compact ? "min-w-[500px] text-xs" : "min-w-[640px] text-sm"}`}>
          <thead className="text-left text-[11px] uppercase tracking-wider text-onSurface/60">
            <tr>
              <th className="py-1.5 pr-2">Jogador</th>
              <th className="py-1.5 pr-2 text-right">Loot</th>
              <th className="py-1.5 pr-2 text-right">Gastou</th>
              <th className="py-1.5 pr-2 text-right">Lucro</th>
              <th className="py-1.5 pr-2 text-right" title="Supplies devolvidos + parte do lucro">
                Fica com
              </th>
              <th className="py-1.5 text-right">Acerto</th>
            </tr>
          </thead>
          <tbody>
            {r.members.map((m) => {
              const isMe = me === m.name;
              return (
                <tr key={m.name} className={`border-t border-separator/30 ${isMe ? "bg-primary/10" : ""}`}>
                  <td className="py-2 pr-2 font-medium">
                    <span className="flex items-center gap-1.5">
                      {m.isLeader && <Crown className="h-3.5 w-3.5 text-alert" aria-label="Leader" />}
                      {m.name}
                      {isMe && (
                        <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-onPrimary">
                          você
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="py-2 pr-2 text-right">{gold(m.loot)}</td>
                  <td className="py-2 pr-2 text-right">{gold(m.supplies)}</td>
                  <td className={`py-2 pr-2 text-right ${m.profit < 0 ? "text-red" : ""}`}>{gold(m.profit)}</td>
                  <td className="py-2 pr-2 text-right font-bold">{gold(m.keeps)}</td>
                  <td className="py-2 text-right">
                    <TransferBadge value={m.transfer} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {r.transfers.length > 0 ? (
        <div>
          <h3 className="mb-2 text-sm font-bold">Transferências</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {r.transfers.map((t, i) => {
              const msg = transferMessage(t.amount, t.to);
              return (
                <li key={i} className={`rounded-md bg-background px-3 py-2 ${me === t.from ? "ring-2 ring-primary/50" : ""}`}>
                  <span className="flex flex-wrap items-center gap-1.5">
                    <b>{t.from}</b> <ArrowRight className="h-4 w-4 opacity-60" /> <b>{t.to}</b>
                    {me === t.from && (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold uppercase text-onPrimary">
                        você paga
                      </span>
                    )}
                    <span className="ml-auto font-bold">{gold(t.amount)}</span>
                  </span>
                  <span className="mt-1 flex items-center gap-1 rounded bg-surface py-0.5 pl-2 pr-0.5">
                    <code className="min-w-0 flex-1 select-all truncate text-xs" title={`No banco do jogo, ${t.from} fala:`}>
                      {msg}
                    </code>
                    <CopyButton label={`mensagem de transfer para ${t.to}`} text={msg} />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-onSurface/60">Ninguém precisa transferir nada: já está dividido.</p>
      )}
    </div>
  );
}

export function TransferBadge({ value, short, plain }: { value: number | null; short?: boolean; plain?: boolean }) {
  if (value == null) return <span className="text-xs text-onSurface/50">—</span>;
  if (value === 0) return <span className="text-xs text-onSurface/60">ok</span>;
  const fmt = short ? kk : gold;
  if (plain) return <b className="whitespace-nowrap">{value > 0 ? `recebe ${fmt(value)}` : `paga ${fmt(-value)}`}</b>;
  return value > 0 ? (
    <span className="whitespace-nowrap font-bold text-green dark:text-greenHighlight">recebe {fmt(value)}</span>
  ) : (
    <span className="whitespace-nowrap font-bold text-red">paga {fmt(-value)}</span>
  );
}

function Box({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" }) {
  return (
    <div className="rounded-md bg-background px-3 py-2">
      <div className="text-[11px] uppercase tracking-wide text-onSurface/60">{label}</div>
      <div className={`font-bold ${tone === "green" ? "text-green dark:text-greenHighlight" : tone === "red" ? "text-red" : ""}`}>
        {value}
      </div>
    </div>
  );
}

export function KindBadge({ kind }: { kind: "service" | "pt" }) {
  return kind === "pt" ? (
    <span className="rounded bg-rare/20 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rare">farm/pt</span>
  ) : (
    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary dark:text-primaryHighlight">
      farm/service
    </span>
  );
}
