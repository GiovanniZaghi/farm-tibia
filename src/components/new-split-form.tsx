"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Save, ClipboardPaste, AlertTriangle } from "lucide-react";
import { previewSplitAction, saveSplitAction } from "@/app/actions";
import type { ParsedSplit } from "@/lib/parser";
import { computeTransfers } from "@/lib/parser";
import { dateTime, gold, hours, kk, titleCase } from "@/lib/format";
import { TibiaIcon } from "./tibia-icon";

export function NewSplitForm() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<ParsedSplit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dupId, setDupId] = useState<number | null>(null);
  const [saving, startSave] = useTransition();

  function changeText(value: string) {
    setText(value);
    setDupId(null);
    if (!value.trim()) {
      setPreview(null);
      setError(null);
    }
  }

  useEffect(() => {
    if (!text.trim()) return;
    const t = setTimeout(async () => {
      const r = await previewSplitAction(text);
      if (r.ok) {
        setPreview(r.data);
        setError(null);
      } else {
        setPreview(null);
        setError(r.error);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [text]);

  async function paste() {
    try {
      changeText(await navigator.clipboard.readText());
    } catch {
      setError("O navegador bloqueou a leitura do clipboard — cole com Ctrl+V.");
    }
  }

  function save() {
    startSave(async () => {
      const r = await saveSplitAction(text, notes);
      if (r.ok) {
        router.push(`/sessoes/${r.id}?novo=1`);
      } else {
        setError(r.error);
        if (r.id) setDupId(r.id);
      }
    });
  }

  const party = preview && preview.members.length > 1 ? computeTransfers(preview.members) : null;
  const myShare = preview ? (party ? party.share : preview.balance) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Cole o loot split</h2>
          <button
            onClick={paste}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-bold uppercase tracking-wide text-primary transition hover:bg-primary/10 dark:text-primaryHighlight"
          >
            <ClipboardPaste className="h-4 w-4" /> Colar
          </button>
        </div>
        <p className="text-xs text-onSurface/60">
          No Tibia: Hunting Session Analyser (ou Party Hunt Analyser) → botão de copiar → cole aqui.
        </p>
        <textarea
          value={text}
          onChange={(e) => changeText(e.target.value)}
          placeholder={"Session data: From 2026-11-26, 10:50:33 to 2026-11-26, 12:07:49\nSession: 01:17h\n..."}
          className="custom-scroll h-96 w-full resize-y rounded-md border border-separator/50 bg-background p-3 font-mono text-xs outline-none transition focus:border-primary"
        />
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Anotação (opcional) — ex: hunt de falcon com o time"
          className="rounded-md border border-separator/50 bg-background px-3 py-2 text-sm outline-none focus:border-primary"
        />
        {error && (
          <div className="flex items-start gap-2 rounded-md bg-red/10 px-3 py-2 text-sm text-red">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {error}{" "}
              {dupId && (
                <Link className="font-bold underline" href={`/sessoes/${dupId}`}>
                  Ver split salvo
                </Link>
              )}
            </span>
          </div>
        )}
        <button
          onClick={save}
          disabled={!preview || saving}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold uppercase tracking-wide text-onPrimary shadow transition hover:bg-darkerPrimary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Save className="h-4 w-4" /> {saving ? "Salvando..." : "Salvar split"}
        </button>
      </div>

      <div className="card p-4">
        <h2 className="mb-3 text-lg font-bold">Pré-visualização</h2>
        {!preview ? (
          <p className="py-20 text-center text-sm text-onSurface/50">Cole um split para ver o resumo.</p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-md bg-primary p-4 text-onPrimary">
              <div className="text-xs uppercase tracking-wider opacity-80">
                {party ? `Sua parte (party de ${preview.members.length})` : "Balance da sessão"}
              </div>
              <div className="text-3xl font-bold">{kk(myShare)}</div>
              <div className="text-xs opacity-80">{gold(myShare)} gp</div>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              <Stat label="Início" value={dateTime(preview.startedAt)} />
              <Stat label="Duração" value={hours(preview.durationMin)} />
              <Stat label="Loot" value={gold(preview.loot)} />
              <Stat label="Supplies" value={gold(preview.supplies)} />
              <Stat label="Balance" value={gold(preview.balance)} />
              {preview.xp != null && <Stat label="XP" value={kk(preview.xp)} />}
            </dl>

            {party && party.transfers.length > 0 && (
              <div>
                <h3 className="mb-1 text-sm font-bold">Transferências</h3>
                <ul className="text-sm">
                  {party.transfers.map((t, i) => (
                    <li key={i}>
                      <b>{t.from}</b> → <b>{t.to}</b>: {gold(t.amount)}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {preview.monsters.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-bold">Monstros</h3>
                <div className="flex flex-wrap gap-2">
                  {preview.monsters.map((m) => (
                    <span key={m.name} className="flex items-center gap-2 rounded-md bg-background px-2 py-1 text-sm">
                      <TibiaIcon name={m.name} kind="monster" size={32} />
                      {m.count}x {titleCase(m.name)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {preview.items.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-bold">Itens ({preview.items.length})</h3>
                <div className="custom-scroll grid max-h-64 grid-cols-2 gap-1 overflow-y-auto pr-1 text-xs sm:grid-cols-3">
                  {preview.items.map((i) => (
                    <span key={i.name} className="flex items-center gap-1.5 rounded bg-background px-1.5 py-1">
                      <TibiaIcon name={i.name} kind="item" size={24} />
                      <span className="truncate">
                        {i.count}x {titleCase(i.name)}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-background px-3 py-2">
      <dt className="text-[11px] uppercase tracking-wide text-onSurface/60">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}
