import { ArrowDownRight, ArrowUpRight, Landmark } from "lucide-react";
import type { CharBalance } from "@/lib/queries";
import { gold, kk, shortDate } from "@/lib/format";
import { CharKindBadge } from "./ui";
import { BalanceForm, RemoveBalanceButton } from "./char-balance-form";

/** Balance (banco) de cada char: último valor, variação e a linha do tempo. */
export function CharBalances({ chars }: { chars: CharBalance[] }) {
  const withData = chars.filter((c) => c.history.length > 0);
  const total = withData.reduce((s, c) => s + c.history[c.history.length - 1].balance, 0);

  return (
    <div className="flex flex-col gap-4">
      <BalanceForm characters={chars.map((c) => ({ id: c.id, name: c.name }))} />

      {withData.length === 0 ? (
        <p className="text-sm text-onSurface/60">
          Coloque o balance atual de um char acima. A cada registro novo o site mostra quanto subiu ou desceu.
        </p>
      ) : (
        <>
          {withData.length > 1 && (
            <div className="flex items-center gap-2 text-sm">
              <Landmark className="h-4 w-4 text-onSurface/60" />
              Total nos chars: <b className="text-lg">{kk(total)}</b>
              <span className="text-xs text-onSurface/60">({gold(total)} gp)</span>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {withData.map((c) => (
              <BalanceCard key={c.id} c={c} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function BalanceCard({ c }: { c: CharBalance }) {
  const h = c.history;
  const last = h[h.length - 1];
  const prev = h.length > 1 ? h[h.length - 2] : null;
  const first = h[0];
  const delta = prev ? last.balance - prev.balance : null;
  const sinceFirst = h.length > 2 ? last.balance - first.balance : null;

  return (
    <div className="flex flex-col gap-2 rounded-md bg-background p-3">
      <div className="flex items-center gap-2">
        <span className="truncate font-bold">{c.name}</span>
        <CharKindBadge kind={c.kind} />
        <span className="ml-auto text-[11px] text-onSurface/50">{shortDate(last.recorded_at)}</span>
      </div>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-2xl font-bold">{kk(last.balance)}</div>
          <div className="text-[11px] text-onSurface/60">{gold(last.balance)} gp</div>
        </div>
        {h.length > 1 && <Sparkline points={h} />}
      </div>
      {(delta != null || sinceFirst != null) && (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {delta != null && <Delta value={delta} label="desde o último" />}
          {sinceFirst != null && <Delta value={sinceFirst} label={`desde ${shortDate(first.recorded_at)}`} />}
        </div>
      )}
      <details className="text-xs">
        <summary className="cursor-pointer text-onSurface/60 hover:text-onSurface">
          Histórico ({h.length})
        </summary>
        <ul className="mt-1 flex max-h-40 flex-col gap-0.5 overflow-y-auto custom-scroll">
          {[...h].reverse().map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-surface">
              <span className="text-onSurface/60">{shortDate(r.recorded_at)}</span>
              <b className="ml-auto">{gold(r.balance)}</b>
              <RemoveBalanceButton id={r.id} />
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

function Delta({ value, label }: { value: number; label: string }) {
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 font-bold ${up ? "text-green dark:text-greenHighlight" : "text-red"}`}>
      {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
      {up ? "+" : "-"}
      {kk(Math.abs(value))}
      <span className="font-normal text-onSurface/60">{label}</span>
    </span>
  );
}

/** Linha do balance ao longo dos registros (passe o mouse num ponto para ver o valor). */
function Sparkline({ points }: { points: CharBalance["history"] }) {
  const W = 120;
  const H = 36;
  const P = 4;
  const vals = points.map((p) => p.balance);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(points.length - 1, 1);
  const y = (v: number) => (max === min ? H / 2 : H - P - ((v - min) * (H - 2 * P)) / (max - min));
  const up = vals[vals.length - 1] >= vals[0];
  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className={up ? "text-green dark:text-greenHighlight" : "text-red"}
      role="img"
      aria-label={`Balance de ${kk(vals[0])} para ${kk(vals[vals.length - 1])}`}
    >
      <polyline
        points={points.map((p, i) => `${x(i)},${y(p.balance)}`).join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {points.map((p, i) => (
        <g key={p.id}>
          <circle cx={x(i)} cy={y(p.balance)} r={8} fill="transparent">
            <title>{`${shortDate(p.recorded_at)}: ${gold(p.balance)} gp`}</title>
          </circle>
          {i === points.length - 1 && <circle cx={x(i)} cy={y(p.balance)} r={4} fill="currentColor" />}
        </g>
      ))}
    </svg>
  );
}
