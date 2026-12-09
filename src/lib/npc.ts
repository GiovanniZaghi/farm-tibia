import "server-only";
import data from "@/data/npc-prices.json";

/** Gerado por `npm run sync:npc` (TibiaWiki): item -> NPCs que compram, do maior preço para o menor. */
const ITEMS = data.items as unknown as Record<string, { name: string; sell: [string, number][] }>;
const NPCS = data.npcs as Record<string, { city: string | null; location: string | null }>;
export const NPC_DATA_DATE = data.generatedAt;

/** Moedas não se vendem: já são dinheiro. */
const MONEY: Record<string, number> = { "gold coin": 1, "platinum coin": 100, "crystal coin": 10_000 };

export function moneyValue(item: string) {
  return MONEY[item.toLowerCase()] ?? 0;
}

/** Página do NPC no TibiaWiki (o nome já vem como no wiki, com maiúsculas tipo "Nah'Bob"). */
export function npcWikiUrl(name: string) {
  return `https://tibia.fandom.com/wiki/${encodeURIComponent(name.replace(/ /g, "_"))}`;
}

// Quantos itens cada NPC compra: em empate, prefere o NPC que compra de tudo (Yasir, Rashid...).
const POPULARITY = new Map<string, number>();
for (const it of Object.values(ITEMS)) for (const [n] of it.sell) POPULARITY.set(n, (POPULARITY.get(n) ?? 0) + 1);

export interface NpcInfo {
  name: string;
  city: string | null;
  location: string | null;
}

export function npcInfo(name: string): NpcInfo {
  return { name, city: NPCS[name]?.city ?? null, location: NPCS[name]?.location ?? null };
}

export interface SaleLine {
  name: string;
  count: number;
  price: number;
  total: number;
  /** Outros NPCs que pagam o mesmo preço. */
  alsoAt: string[];
}

export interface SalePlan {
  byNpc: (NpcInfo & { total: number; items: SaleLine[] })[];
  /** Sem NPC que compre: vende no market (ou é supply que sobrou). */
  noNpc: { name: string; count: number }[];
  money: number;
  npcTotal: number;
}

/**
 * Para cada item, o NPC que paga mais. Quando vários pagam o mesmo, junta tudo no NPC que já leva mais
 * valor dessa lista (menos viagens) e, empatando, no NPC que compra mais coisas no jogo.
 */
export function planSale(items: { name: string; count: number }[]): SalePlan {
  const lines: { name: string; count: number; price: number; best: string[] }[] = [];
  const noNpc: SalePlan["noNpc"] = [];
  let money = 0;

  for (const it of items) {
    const key = it.name.toLowerCase();
    if (MONEY[key]) {
      money += MONEY[key] * it.count;
      continue;
    }
    const offer = ITEMS[key];
    if (!offer?.sell.length) {
      noNpc.push(it);
      continue;
    }
    const price = offer.sell[0][1];
    lines.push({ ...it, price, best: offer.sell.filter(([, p]) => p === price).map(([n]) => n) });
  }

  const weight = new Map<string, number>();
  for (const l of lines) for (const n of l.best) weight.set(n, (weight.get(n) ?? 0) + l.price * l.count);
  const score = (n: string) => [weight.get(n) ?? 0, POPULARITY.get(n) ?? 0];

  const groups = new Map<string, SaleLine[]>();
  for (const l of lines) {
    const npc = [...l.best].sort((a, b) => {
      const [wa, pa] = score(a);
      const [wb, pb] = score(b);
      return wb - wa || pb - pa || a.localeCompare(b);
    })[0];
    const arr = groups.get(npc) ?? [];
    arr.push({ name: l.name, count: l.count, price: l.price, total: l.price * l.count, alsoAt: l.best.filter((n) => n !== npc) });
    groups.set(npc, arr);
  }

  const byNpc = [...groups]
    .map(([n, its]) => ({
      ...npcInfo(n),
      items: its.sort((a, b) => b.total - a.total),
      total: its.reduce((s, i) => s + i.total, 0),
    }))
    .sort((a, b) => b.total - a.total);

  return { byNpc, noNpc, money, npcTotal: byNpc.reduce((s, g) => s + g.total, 0) };
}
