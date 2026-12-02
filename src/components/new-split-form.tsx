"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Save, ClipboardPaste, AlertTriangle } from "lucide-react";
import { previewSplitAction, saveSplitAction } from "@/app/actions";
import type { ParsedSplit } from "@/lib/parser";
import { kindOf, splitParty } from "@/lib/parser";
import { dateTime, gold, hours, kk, titleCase } from "@/lib/format";
import { TibiaIcon } from "./tibia-icon";
import { KindBadge, PartySplit, TransferBadge } from "./party-split";

type Character = { id: number; name: string; kind: "main" | "service" };

export function NewSplitForm({
  myChars,
  username,
  characters,
  lastServiceChar,
}: {
  myChars: string[];
  username: string;
  characters: Character[];
  lastServiceChar: number | null;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [preview, setPreview] = useState<ParsedSplit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dupId, setDupId] = useState<number | null>(null);
  const [saving, startSave] = useTransition();
  const [chosenChar, setChosenChar] = useState<string | null>(null);
  // Service: char escolhido; "" = sem char; null = ainda não mexeu (usa o padrão).
  const [serviceChar, setServiceChar] = useState<string | null>(null);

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
      const r = await saveSplitAction(text, notes, me, kind === "service" ? serviceCharId : null);
      if (r.ok) {
        router.push(`/sessoes/${r.id}?novo=1`);
      } else {
        setError(r.error);
        if (r.id) setDupId(r.id);
      }
    });
  }

  const kind = preview ? kindOf(preview) : null;
  const names = preview?.members.map((m) => m.name) ?? [];
  // Seu char: o que você escolheu; senão um que você já usou antes; senão o que bate com seu username.
  const registered = (n: string | null) =>
    n ? characters.find((c) => c.name.toLowerCase() === n.toLowerCase()) ?? null : null;
  const guess =
    myChars.find((c) => names.includes(c)) ??
    names.find((n) => registered(n)) ??
    names.find((n) => n.toLowerCase() === username.toLowerCase()) ??
    null;
  const me = chosenChar && names.includes(chosenChar) ? chosenChar : guess;
  const meChar = registered(me);
  const defaultServiceChar =
    characters.find((c) => c.id === lastServiceChar)?.id ?? (characters.length === 1 ? characters[0].id : null);
  const serviceCharId = serviceChar === null ? defaultServiceChar : serviceChar ? Number(serviceChar) : null;
  const party = kind === "pt" && preview ? splitParty(preview.members) : null;
  const myRow = party?.members.find((m) => m.name === me) ?? null;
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
            <div className="flex items-center gap-2">
              {kind && <KindBadge kind={kind} />}
              <span className="text-xs text-onSurface/60">
                {kind === "pt" ? `Party Hunt com ${preview.members.length} jogadores` : "Hunting Session Analyser"}
              </span>
            </div>

            <div className="rounded-md bg-primary p-4 text-onPrimary">
              <div className="text-xs uppercase tracking-wider opacity-80">
                {party ? "Seu lucro na PT" : "Balance da sessão"}
              </div>
              <div className="text-3xl font-bold">{kk(myShare)}</div>
              <div className="text-xs opacity-80">{gold(myShare)} gp</div>
              {myRow && (
                <div className="mt-2 rounded bg-onPrimary/15 px-2 py-1 text-sm">
                  Acerto do {myRow.name}: <TransferBadge value={myRow.transfer} plain />
                </div>
              )}
            </div>

            {kind === "service" && (
              <label className="flex flex-col gap-1 text-sm font-medium">
                Personagem que fez essa hunt
                {characters.length > 0 ? (
                  <select
                    value={serviceCharId ?? ""}
                    onChange={(e) => setServiceChar(e.target.value)}
                    className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary"
                  >
                    <option value="">— sem char —</option>
                    {characters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.kind})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs font-normal text-onSurface/60">
                    <Link href="/personagens" className="font-bold text-primary hover:underline dark:text-primaryHighlight">
                      Cadastre seus personagens
                    </Link>{" "}
                    para vincular os splits a cada char.
                  </span>
                )}
              </label>
            )}

            {party && (
              <label className="flex flex-col gap-1 text-sm font-medium">
                <span>
                  Qual desses chars é você?
                  {meChar && (
                    <span className="ml-2 text-xs font-normal text-onSurface/60">
                      vincula ao personagem <b>{meChar.name}</b> ({meChar.kind})
                    </span>
                  )}
                </span>
                <select
                  value={me ?? ""}
                  onChange={(e) => setChosenChar(e.target.value || null)}
                  className="rounded-md border border-separator/50 bg-background px-3 py-2 font-normal outline-none focus:border-primary"
                >
                  <option value="">— escolha seu char —</option>
                  {names.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
              <Stat label="Início" value={dateTime(preview.startedAt)} />
              <Stat label="Duração" value={hours(preview.durationMin)} />
              {!party && (
                <>
                  <Stat label="Loot" value={gold(preview.loot)} />
                  <Stat label="Supplies" value={gold(preview.supplies)} />
                  <Stat label="Balance" value={gold(preview.balance)} />
                </>
              )}
              {preview.xp != null && <Stat label="XP" value={kk(preview.xp)} />}
            </dl>

            {party && preview && <PartySplit members={preview.members} me={me} compact />}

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
