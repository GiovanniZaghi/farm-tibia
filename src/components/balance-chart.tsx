"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { kk, gold } from "@/lib/format";

export interface ChartPoint {
  label: string;
  share: number;
  cumulative: number;
  hours: string;
}

export function BalanceChart({ data }: { data: ChartPoint[] }) {
  if (data.length === 0) {
    return <p className="py-16 text-center text-sm text-onSurface/60">Sem sessões ainda.</p>;
  }
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap={4}>
        <CartesianGrid vertical={false} stroke="rgb(var(--separator) / 0.25)" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "rgb(var(--onSurface) / 0.6)" }}
          axisLine={{ stroke: "rgb(var(--separator) / 0.5)" }}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v: number) => kk(v)}
          tick={{ fontSize: 11, fill: "rgb(var(--onSurface) / 0.6)" }}
          axisLine={false}
          tickLine={false}
          width={56}
        />
        <Tooltip
          cursor={{ fill: "rgb(var(--primary) / 0.08)" }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0].payload as ChartPoint;
            return (
              <div className="card px-3 py-2 text-xs">
                <div className="mb-1 font-bold">{p.label} · {p.hours}</div>
                <div>
                  Sua parte: <b className={p.share < 0 ? "text-red" : ""}>{gold(p.share)}</b>
                </div>
                <div className="text-onSurface/70">Acumulado: {kk(p.cumulative)}</div>
              </div>
            );
          }}
        />
        <Bar dataKey="share" radius={[4, 4, 0, 0]} maxBarSize={28}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.share < 0 ? "rgb(var(--red))" : "rgb(var(--primary))"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
