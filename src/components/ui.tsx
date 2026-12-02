import Link from "next/link";
import type { ReactNode } from "react";
import { TibiaIcon } from "./tibia-icon";
import { kk, titleCase } from "@/lib/format";

export function StatTile({
  label,
  value,
  sub,
  icon,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  icon?: ReactNode;
  tone?: "green" | "red";
}) {
  return (
    <div className="card flex flex-col gap-1 p-4">
      <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-onSurface/60">
        {icon}
        {label}
      </div>
      <div
        className={`text-2xl font-bold ${
          tone === "green" ? "text-green dark:text-greenHighlight" : tone === "red" ? "text-red" : ""
        }`}
      >
        {value}
      </div>
      {sub && <div className="text-xs text-onSurface/60">{sub}</div>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-base font-bold tracking-wide">{children}</h2>
      {right}
    </div>
  );
}

export function MonsterButton({
  name,
  kills,
  share,
  active,
  href,
}: {
  name: string;
  kills: number;
  share?: number;
  active?: boolean;
  href: string;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      className={`group flex min-w-[150px] items-center gap-3 rounded-md border-2 px-3 py-2 transition ${
        active
          ? "border-primary bg-primary/15"
          : "border-transparent bg-surface shadow hover:border-primary/60 hover:bg-primary/5"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-md bg-background">
        <TibiaIcon name={name} kind="monster" size={44} />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-bold">{titleCase(name)}</span>
        <span className="text-xs text-onSurface/60">{kills.toLocaleString("pt-BR")} kills</span>
        {share != null && <span className="text-xs font-medium text-primary dark:text-primaryHighlight">{kk(share)}</span>}
      </span>
    </Link>
  );
}

/** Tipo do personagem: main (amarelo) ou service (azul/roxo). */
export function CharKindBadge({ kind }: { kind: "main" | "service" }) {
  return kind === "main" ? (
    <span className="rounded bg-alert/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#92400e] dark:text-alert">
      main
    </span>
  ) : (
    <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary dark:text-primaryHighlight">
      service
    </span>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-onSurface/10 ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <Skeleton className="h-32" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
