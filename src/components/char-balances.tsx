import Link from "next/link";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Landmark } from "lucide-react";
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
          Coloque o balance atual de um char acima. Depois, cada sessão (ou bag) do char que você marcar como recebida
          soma o seu lucro aqui; quando conferir no jogo, salve o balance de novo para ver se bate.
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
  const delta = prev ? last.balance - prev.balance : null;
  const lastCheck = [...h].reverse().find((e) => e.kind === "manual");
  // Recebidos depois da última conferência no jogo.
  const since = lastCheck ? h.slice(h.indexOf(lastCheck) + 1) : h;
  const pendingSum = since.reduce((s, e) => s + e.amount, 0);

  return (
    <div className="flex flex-col gap-2 rounded-md bg-background p-3">
      <div className="flex items-center gap-2">
        <span className="truncate font-bold">{c.name}</span>
        <CharKindBadge kind={c.kind} />
        <span className="ml-auto text-[11px] text-onSurface/50">{shortDate(last.at)}</span>
      </div>
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-bold uppercase tracking-wide text-onSurface/50">
            {last.kind === "manual" ? "Balance conferido" : "Balance esperado"}
          </div>
          <div className="text-2xl font-bold">{kk(last.balance)}</div>
          <div className="text-[11px] text-onSurface/60">{gold(last.balance)} gp</div>
        </div>
        {h.length > 1 && <Sparkline points={h} />}
      </div>

      <div className="flex flex-col gap-1 text-xs">
        {delta != null && last.kind !== "manual" && <Delta value={delta} label="do último recebido" />}
        {since.length > 0 && lastCheck && (
          <span className="text-onSurface/70">
            +{kk(pendingSum)} recebido em {since.length} registro{since.length === 1 ? "" : "s"} desde a conferência de{" "}
            {shortDate(lastCheck.at)}. Confira no jogo e salve o balance para ver se bate.
          </span>
        )}
        {!lastCheck && (
          <span className="text-onSurface/70">Salve o balance atual do jogo para o extrato partir do valor certo.</span>
        )}
        {last.kind === "manual" && last.diff != null && <CheckResult diff={last.diff} />}
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer text-onSurface/60 hover:text-onSurface">Extrato ({h.length})</summary>
        <ul className="custom-scroll mt-1 flex max-h-56 flex-col gap-0.5 overflow-y-auto">
          {[...h].reverse().map((e) => (
            <li key={e.key} className="flex items-center gap-2 rounded px-1 py-0.5 hover:bg-surface">
              <span className="w-10 shrink-0 text-onSurface/60">{shortDate(e.at)}</span>
              {e.kind === "manual" ? (
                <>
                  <span className="min-w-0 flex-1 truncate">
                    Conferido{e.diff != null && e.diff !== 0 && (
                      <span className={e.diff > 0 ? "text-green dark:text-greenHighlight" : "text-red"}>
                        {" "}
                        ({e.diff > 0 ? "+" : "-"}
                        {kk(Math.abs(e.diff))})
                      </span>
                    )}
                    {e.diff === 0 && <span className="text-green dark:text-greenHighlight"> ✓</span>}
                  </span>
                  <b>{gold(e.balance)}</b>
                  <RemoveBalanceButton id={e.id} />
                </>
              ) : (
                <>
                  <Link href={`/sessoes/${e.session_id}`} className="min-w-0 flex-1 truncate hover:underline">
                    {e.kind === "bag" ? "Bag" : "Sessão"} #{e.session_id}
                    {e.label && <span className="text-onSurface/60"> · {e.label}</span>}
                  </Link>
                  <b className={e.amount >= 0 ? "text-green dark:text-greenHighlight" : "text-red"}>
                    {e.amount >= 0 ? "+" : "-"}
                    {kk(Math.abs(e.amount))}
                  </b>
                  <span className="w-[18px]" />
                </>
              )}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** Resultado da conferência: o balance do jogo bate com o esperado? */
function CheckResult({ diff }: { diff: number }) {
  if (diff === 0)
    return (
      <span className="inline-flex items-center gap-1 font-bold text-green dark:text-greenHighlight">
        <CheckCircle2 className="h-3.5 w-3.5" /> Bate com o esperado
      </span>
    );
  return (
    <span className={`inline-flex items-center gap-1 font-bold ${diff > 0 ? "text-green dark:text-greenHighlight" : "text-red"}`}>
      <AlertTriangle className="h-3.5 w-3.5" />
      {diff > 0 ? "+" : "-"}
      {kk(Math.abs(diff))} {diff > 0 ? "a mais" : "a menos"} que o esperado
      <span className="font-normal text-onSurface/60">({diff > 0 ? "+" : "-"}{gold(Math.abs(diff))} gp)</span>
    </span>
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
        <g key={p.key}>
          <circle cx={x(i)} cy={y(p.balance)} r={8} fill="transparent">
            <title>{`${shortDate(p.at)}: ${gold(p.balance)} gp`}</title>
          </circle>
          {i === points.length - 1 && <circle cx={x(i)} cy={y(p.balance)} r={4} fill="currentColor" />}
        </g>
      ))}
    </svg>
  );
}
