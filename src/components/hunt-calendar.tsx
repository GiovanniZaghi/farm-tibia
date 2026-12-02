import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { gold, hours, kk } from "@/lib/format";

export interface CalendarSession {
  started_at: string | null;
  share: number;
  duration_min: number;
}

interface Day {
  sessions: number;
  minutes: number;
  share: number;
}

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

/** "2026-12" -> mês seguinte/anterior */
export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function parseMonth(v: unknown): string | undefined {
  return typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : undefined;
}

/** Mês a mostrar: o pedido na URL, senão o da hunt mais recente, senão o mês atual. */
export function defaultMonth(sessions: CalendarSession[]) {
  const latest = sessions.reduce<string | null>(
    (acc, s) => (s.started_at && (!acc || s.started_at > acc) ? s.started_at : acc),
    null,
  );
  if (latest) return latest.slice(0, 7);
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Calendário do mês com os dias em que teve hunt: cor = seu lucro do dia (verde ganhou, vermelho perdeu,
 * mais forte = mais kk). Clicar no dia abre as sessões daquele dia.
 */
export function HuntCalendar({
  sessions,
  month,
  monthHref,
  dayHref,
}: {
  sessions: CalendarSession[];
  month: string;
  monthHref: (month: string) => string;
  dayHref: (day: string) => string;
}) {
  const days = new Map<string, Day>();
  for (const s of sessions) {
    if (!s.started_at?.startsWith(month)) continue;
    const key = s.started_at.slice(0, 10);
    const d = days.get(key) ?? { sessions: 0, minutes: 0, share: 0 };
    d.sessions += 1;
    d.minutes += s.duration_min;
    d.share += s.share;
    days.set(key, d);
  }
  const maxAbs = Math.max(1, ...[...days.values()].map((d) => Math.abs(d.share)));

  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const cells: (number | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7) cells.push(null);

  const rawTitle = first.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const title = rawTitle.charAt(0).toUpperCase() + rawTitle.slice(1);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const total = [...days.values()].reduce(
    (acc, d) => ({ sessions: acc.sessions + d.sessions, minutes: acc.minutes + d.minutes, share: acc.share + d.share }),
    { sessions: 0, minutes: 0, share: 0 },
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Link
          href={monthHref(shiftMonth(month, -1))}
          scroll={false}
          aria-label="Mês anterior"
          className="rounded-md p-1.5 transition hover:bg-primary/10"
        >
          <ChevronLeft className="h-4 w-4" />
        </Link>
        <span className="text-sm font-bold">{title}</span>
        <Link
          href={monthHref(shiftMonth(month, 1))}
          scroll={false}
          aria-label="Próximo mês"
          className="rounded-md p-1.5 transition hover:bg-primary/10"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="pb-1 text-[11px] font-bold uppercase text-onSurface/50">
            {w}
          </div>
        ))}
        {cells.map((n, i) => {
          if (n == null) return <div key={i} />;
          const key = `${month}-${String(n).padStart(2, "0")}`;
          const d = days.get(key);
          const isToday = key === today;
          if (!d) {
            return (
              <div
                key={i}
                className={`flex aspect-square items-start justify-start rounded-md p-1 text-xs text-onSurface/40 ${
                  isToday ? "ring-2 ring-primary/60" : ""
                }`}
              >
                {n}
              </div>
            );
          }
          const alpha = 0.18 + 0.6 * (Math.abs(d.share) / maxAbs);
          const color = d.share < 0 ? "var(--red)" : "var(--green)";
          return (
            <Link
              key={i}
              href={dayHref(key)}
              title={`${n}/${String(m).padStart(2, "0")}: ${d.sessions} hunt${d.sessions === 1 ? "" : "s"} · ${hours(
                d.minutes,
              )} · lucro ${gold(d.share)} gp`}
              style={{ backgroundColor: `rgb(${color} / ${alpha.toFixed(2)})` }}
              className={`flex aspect-square flex-col justify-between rounded-md p-1 text-left transition hover:ring-2 hover:ring-primary ${
                isToday ? "ring-2 ring-primary" : ""
              } ${alpha > 0.5 ? "text-white" : ""}`}
            >
              <span className="flex items-center justify-between text-xs font-bold">
                {n}
                {d.sessions > 1 && (
                  <span className="rounded-full bg-surface/80 px-1 text-[10px] text-onSurface leading-4">{d.sessions}x</span>
                )}
              </span>
              <span className="truncate text-[10px] font-bold leading-tight sm:text-[11px]">{kk(d.share)}</span>
            </Link>
          );
        })}
      </div>

      <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 border-t border-separator/30 pt-2 text-xs text-onSurface/70">
        <span>
          <b>{days.size}</b> dia{days.size === 1 ? "" : "s"} de hunt · <b>{total.sessions}</b> sess
          {total.sessions === 1 ? "ão" : "ões"} · {hours(total.minutes)}
        </span>
        <span>
          Lucro no mês: <b className={total.share < 0 ? "text-red" : "text-green dark:text-greenHighlight"}>{kk(total.share)}</b>
        </span>
      </div>
    </div>
  );
}
