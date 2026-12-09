#!/usr/bin/env node
// Baixa da API do TibiaWiki quais NPCs compram cada item (e por quanto) e a cidade de cada NPC.
// Gera src/data/npc-prices.json, usado pelo site (nada é buscado em tempo de execução).
// Rodar de novo quando sair update:  npm run sync:npc
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const API = "https://tibia.fandom.com/api.php";
const UA = "spliter-tibia/1.0 (loot split tracker; npc price sync)";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "npc-prices.json");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: "json", formatversion: "2", ...params })}`;
  for (let attempt = 1; ; attempt++) {
    const r = await fetch(url, { headers: { "user-agent": UA } });
    if (r.ok) return r.json();
    if (attempt >= 4) throw new Error(`${r.status} em ${url}`);
    await sleep(2000 * attempt);
  }
}

/** Todas as páginas que usam um template (ex.: Infobox Object = itens). */
async function embeddedIn(template) {
  const titles = [];
  let cont = {};
  do {
    const j = await api({ action: "query", list: "embeddedin", eititle: template, einamespace: "0", eilimit: "500", ...cont });
    titles.push(...j.query.embeddedin.map((p) => p.title));
    cont = j.continue ?? null;
    await sleep(250);
  } while (cont);
  return titles;
}

/** Wikitext de várias páginas (50 por requisição). */
async function* contents(titles) {
  for (let i = 0; i < titles.length; i += 50) {
    const j = await api({
      action: "query",
      prop: "revisions",
      rvprop: "content",
      rvslots: "main",
      titles: titles.slice(i, i + 50).join("|"),
    });
    for (const p of j.query.pages) {
      const text = p.revisions?.[0]?.slots?.main?.content;
      if (text) yield { title: p.title, text };
    }
    process.stdout.write(`\r  ${Math.min(i + 50, titles.length)}/${titles.length}`);
    await sleep(300);
  }
  process.stdout.write("\n");
}

function field(text, name) {
  const m = text.match(new RegExp(`^\\s*\\|\\s*${name}\\s*=(.*)$`, "mi"));
  return m ? m[1].trim() : "";
}

/** Tira links [[a|b]], templates simples e comentários. */
function clean(v) {
  return v
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1")
    .replace(/\{\{[^{}]*\}\}/g, "")
    .trim();
}

const num = (v) => {
  const n = Number(String(v).replace(/[,.\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** "H.L.: 115, Nah'Bob, Shanar: 360" -> [["H.L.",115],["Nah'Bob",value],["Shanar",360]] */
function parseSellTo(raw, value) {
  const v = clean(raw);
  if (!v || /^[-?]+$/.test(v)) return [];
  return v
    .split(/,(?!\d{3}\b)|;/) // vírgula separa NPCs, mas não "1,000"
    .map((part) => {
      const [npc, price] = part.split(":").map((s) => s.trim());
      if (!npc || /^[-?]+$/.test(npc)) return null;
      const p = price ? num(price) : value;
      return p > 0 ? [npc, p] : null;
    })
    .filter(Boolean);
}

console.log("Listando itens...");
const itemTitles = await embeddedIn("Template:Infobox Object");
console.log(`  ${itemTitles.length} páginas de item`);

const items = {};
const npcNames = new Set();
for await (const { title, text } of contents(itemTitles)) {
  const value = num(clean(field(text, "npcvalue")));
  const sellTo = parseSellTo(field(text, "sellto"), value);
  if (!sellTo.length) continue;
  const name = clean(field(text, "actualname")) || title;
  sellTo.sort((a, b) => b[1] - a[1]);
  items[name.toLowerCase()] = { name: title, sell: sellTo };
  sellTo.forEach(([n]) => npcNames.add(n));
}
console.log(`  ${Object.keys(items).length} itens compráveis por NPC, ${npcNames.size} NPCs`);

console.log("Buscando cidades dos NPCs...");
// Só vale quem tem página de NPC (o sellto às vezes traz parâmetros de template, tipo "tomes-1").
const npcs = {};
const rename = {}; // nome no sellto -> título da página (redirects)
const names = [...npcNames];
for (let i = 0; i < names.length; i += 50) {
  const j = await api({
    action: "query",
    prop: "revisions",
    rvprop: "content",
    rvslots: "main",
    redirects: "1",
    titles: names.slice(i, i + 50).join("|"),
  });
  const to = Object.fromEntries((j.query.redirects ?? []).map((r) => [r.from, r.to]));
  const norm = Object.fromEntries((j.query.normalized ?? []).map((r) => [r.from, r.to]));
  const pages = Object.fromEntries(j.query.pages.map((p) => [p.title, p.revisions?.[0]?.slots?.main?.content ?? ""]));
  for (const n of names.slice(i, i + 50)) {
    const title = to[norm[n] ?? n] ?? norm[n] ?? n;
    const text = pages[title];
    if (!text || !/\{\{\s*Infobox[ _]NPC/i.test(text)) continue;
    rename[n] = title;
    npcs[title] ??= {
      city: clean(field(text, "city")) || null,
      location: clean(field(text, "location")).slice(0, 140) || null,
    };
  }
  await sleep(300);
}
for (const [key, it] of Object.entries(items)) {
  const best = new Map();
  for (const [n, p] of it.sell) {
    const t = rename[n];
    if (t && p > (best.get(t) ?? 0)) best.set(t, p);
  }
  if (best.size) it.sell = [...best].sort((a, b) => b[1] - a[1]);
  else delete items[key];
}
console.log(`  ${Object.keys(npcs).length} NPCs válidos, ${Object.keys(items).length} itens`);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify({ source: "tibia.fandom.com (TibiaWiki)", generatedAt: new Date().toISOString(), items, npcs }),
);
console.log(`OK: ${OUT}`);
