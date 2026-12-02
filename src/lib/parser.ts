// Parser do "Session data" (Hunting Session Analyser) e do "Party Hunt" do Tibia.

export interface ParsedEntry {
  name: string; // nome normalizado em minúsculas, sem artigo
  count: number;
}

export interface ParsedMember {
  name: string;
  isLeader: boolean;
  loot: number;
  supplies: number;
  balance: number;
  damage: number | null;
  healing: number | null;
}

export interface ParsedSplit {
  startedAt: string | null; // "YYYY-MM-DD HH:MM:SS"
  endedAt: string | null;
  durationMin: number;
  loot: number;
  supplies: number;
  balance: number;
  rawXp: number | null;
  xp: number | null;
  rawXpH: number | null;
  xpH: number | null;
  damage: number | null;
  damageH: number | null;
  healing: number | null;
  healingH: number | null;
  lootType: string | null;
  monsters: ParsedEntry[];
  items: ParsedEntry[];
  members: ParsedMember[];
  extra: Record<string, string>; // qualquer campo desconhecido, guardado p/ o futuro
}

const KNOWN: Record<string, keyof ParsedSplit> = {
  "raw xp gain": "rawXp",
  "xp gain": "xp",
  "raw xp/h": "rawXpH",
  "xp/h": "xpH",
  loot: "loot",
  supplies: "supplies",
  balance: "balance",
  damage: "damage",
  "damage/h": "damageH",
  healing: "healing",
  "healing/h": "healingH",
};

export function parseNumber(v: string): number {
  const clean = v.replace(/[^\d-]/g, "");
  const n = Number(clean);
  return Number.isFinite(n) ? n : 0;
}

export function normalizeName(raw: string): string {
  return raw
    .trim()
    .replace(/^(a|an)\s+/i, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function parseDate(v: string): string | null {
  const m = v.match(/(\d{4}-\d{2}-\d{2}),?\s+(\d{2}:\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : null;
}

function parseDuration(v: string): number {
  const m = v.match(/(\d+):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

function addEntry(list: ParsedEntry[], name: string, count: number) {
  const found = list.find((e) => e.name === name);
  if (found) found.count += count;
  else list.push({ name, count });
}

export function parseSplit(text: string): ParsedSplit {
  const result: ParsedSplit = {
    startedAt: null,
    endedAt: null,
    durationMin: 0,
    loot: 0,
    supplies: 0,
    balance: 0,
    rawXp: null,
    xp: null,
    rawXpH: null,
    xpH: null,
    damage: null,
    damageH: null,
    healing: null,
    healingH: null,
    lootType: null,
    monsters: [],
    items: [],
    members: [],
    extra: {},
  };

  let section: "root" | "monsters" | "items" | "member" = "root";
  let member: ParsedMember | null = null;
  let foundAnything = false;

  for (const rawLine of text.replace(/\r/g, "").split("\n")) {
    if (!rawLine.trim()) continue;
    const indented = /^\s/.test(rawLine);
    const line = rawLine.trim();

    const sessionData = line.match(/^Session data:\s*From\s+(.+?)\s+to\s+(.+)$/i);
    if (sessionData) {
      result.startedAt = parseDate(sessionData[1]);
      result.endedAt = parseDate(sessionData[2]);
      foundAnything = true;
      continue;
    }

    const entry = line.match(/^(\d+)x\s+(.+)$/i);
    if (entry && (section === "monsters" || section === "items")) {
      addEntry(
        section === "monsters" ? result.monsters : result.items,
        normalizeName(entry[2]),
        Number(entry[1]),
      );
      continue;
    }

    const kv = line.match(/^([^:]+):\s*(.*)$/);
    if (kv) {
      const key = kv[1].trim().toLowerCase();
      const value = kv[2].trim();

      if (key === "killed monsters") {
        section = "monsters";
        member = null;
        continue;
      }
      if (key === "looted items") {
        section = "items";
        member = null;
        continue;
      }

      // Campos de um membro da party (linhas indentadas abaixo do nome).
      if (section === "member" && member && indented) {
        if (key === "loot") member.loot = parseNumber(value);
        else if (key === "supplies") member.supplies = parseNumber(value);
        else if (key === "balance") member.balance = parseNumber(value);
        else if (key === "damage") member.damage = parseNumber(value);
        else if (key === "healing") member.healing = parseNumber(value);
        continue;
      }

      section = "root";
      member = null;
      foundAnything = true;

      if (key === "session") {
        result.durationMin = parseDuration(value);
      } else if (key === "loot type") {
        result.lootType = value;
      } else if (KNOWN[key]) {
        (result as unknown as Record<string, number>)[KNOWN[key]] = parseNumber(value);
      } else {
        result.extra[kv[1].trim()] = value;
      }
      continue;
    }

    // Linha sem ":" e sem "Nx" => nome de um jogador da party.
    if (!indented || section !== "monsters") {
      const isLeader = /\(leader\)/i.test(line);
      member = {
        name: line.replace(/\s*\(leader\)\s*/i, "").trim(),
        isLeader,
        loot: 0,
        supplies: 0,
        balance: 0,
        damage: null,
        healing: null,
      };
      result.members.push(member);
      section = "member";
    }
  }

  if (!foundAnything) {
    throw new Error(
      "Não reconheci esse texto. Cole o 'Session data' ou o 'Party Hunt' copiado do analyser do Tibia.",
    );
  }
  return result;
}

export type FarmKind = "service" | "pt";

/** Party Hunt => farm/pt; Hunting Session Analyser => farm/service. */
export function kindOf(p: { members: unknown[] }): FarmKind {
  return p.members.length > 0 ? "pt" : "service";
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

export interface MemberSplit {
  name: string;
  isLeader: boolean;
  loot: number;
  supplies: number; // o que gastou
  balance: number; // loot - supplies
  profit: number; // parte do lucro (lucro total / n)
  keeps: number; // com quanto deve ficar no fim: supplies devolvidos + lucro
  transfer: number; // > 0 recebe, < 0 paga
}

/**
 * Divide a party: cada um recupera o que gastou em supplies e o lucro (balance total) é dividido igualmente.
 * Quem pegou mais loot do que isso transfere a diferença para quem pegou menos.
 */
export function splitParty(
  members: { name: string; balance: number; loot?: number; supplies?: number; isLeader?: boolean; is_leader?: boolean }[],
) {
  const n = members.length;
  const total = members.reduce((s, m) => s + m.balance, 0);
  const base = n ? Math.floor(total / n) : 0;
  const remainder = n ? total - base * n : 0; // gp que sobra da divisão fica com os primeiros (leader primeiro)

  const ordered = [...members].sort((a, b) => Number(!!(b.isLeader ?? b.is_leader)) - Number(!!(a.isLeader ?? a.is_leader)));
  const rows: MemberSplit[] = ordered.map((m, i) => {
    const profit = base + (i < remainder ? 1 : 0);
    const supplies = m.supplies ?? 0;
    return {
      name: m.name,
      isLeader: !!(m.isLeader ?? m.is_leader),
      loot: m.loot ?? 0,
      supplies,
      balance: m.balance,
      profit,
      keeps: supplies + profit,
      transfer: profit - m.balance,
    };
  });

  const payers = rows.filter((r) => r.transfer < 0).map((r) => ({ name: r.name, amount: -r.transfer }));
  const receivers = rows.filter((r) => r.transfer > 0).map((r) => ({ name: r.name, amount: r.transfer }));
  payers.sort((a, b) => b.amount - a.amount);
  receivers.sort((a, b) => b.amount - a.amount);

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < payers.length && j < receivers.length) {
    const amount = Math.min(payers[i].amount, receivers[j].amount);
    if (amount > 0) transfers.push({ from: payers[i].name, to: receivers[j].name, amount });
    payers[i].amount -= amount;
    receivers[j].amount -= amount;
    if (payers[i].amount === 0) i++;
    if (receivers[j].amount === 0) j++;
  }

  return { totalProfit: total, share: base, members: rows, transfers };
}
