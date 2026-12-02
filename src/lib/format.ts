const nf = new Intl.NumberFormat("pt-BR");

export function gold(n: number | null | undefined): string {
  return nf.format(Math.round(n ?? 0));
}

/** 2853159 -> "2,85kk"; 45300 -> "45,3k" */
export function kk(n: number | null | undefined): string {
  const v = n ?? 0;
  const abs = Math.abs(v);
  if (abs >= 1_000_000) {
    return `${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}kk`;
  }
  if (abs >= 1_000) {
    return `${(v / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}k`;
  }
  return nf.format(v);
}

/**
 * Valor digitado em gold: "25kk", "2,5kk", "300k", "25.000.000", "25000000" -> número. null se não der para ler.
 */
export function parseGold(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s|gp|gold/g, "");
  const m = s.match(/^(\d[\d.,]*)(kk|k)?$/);
  if (!m) return null;
  const [, num, unit] = m;
  let n: number;
  if (unit) {
    // Com sufixo, vírgula ou ponto é decimal: "2,5kk" / "2.5kk".
    n = Number(num.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
    n *= unit === "kk" ? 1_000_000 : 1_000;
  } else {
    // Sem sufixo, ponto e vírgula são separadores de milhar.
    n = Number(num.replace(/[.,]/g, ""));
  }
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

export function hours(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return `${h}h${String(m).padStart(2, "0")}`;
}

/** "2026-11-26 10:50:33" -> "26/11/2026 10:50" */
export function dateTime(s: string | null): string {
  if (!s) return "—";
  const m = s.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : s;
}

export function shortDate(s: string | null): string {
  if (!s) return "—";
  const m = s.match(/\d{4}-(\d{2})-(\d{2})/);
  return m ? `${m[2]}/${m[1]}` : s;
}

const LOWER = new Set(["of", "the", "and", "in", "on", "to", "a", "an", "from", "with"]);

/** "flask of demonic blood" -> "Flask of Demonic Blood" */
export function titleCase(name: string): string {
  return name
    .split(" ")
    .map((w, i) => (i > 0 && LOWER.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function wikiFile(name: string) {
  return `${titleCase(name).replace(/ /g, "_")}.gif`;
}

/** Imagem de item do tibiatrade.gg (mesmo nome de arquivo do wiki). Só tem itens, não criaturas. */
export function tibiaTradeImage(name: string): string {
  return `https://tibiatrade.gg/images/item/${encodeURIComponent(wikiFile(name))}`;
}

/**
 * Imagem do TibiaWiki pelo fandom.com (o navegador segue o redirect até a imagem real).
 * Não use o link direto da CDN (static.wikia.nocookie.net): sem o redirect ela devolve uma imagem genérica
 * de "não encontrado" que carrega com sucesso e impede o fallback.
 */
export function wikiImage(name: string): string {
  return `https://tibia.fandom.com/wiki/Special:FilePath/${encodeURIComponent(wikiFile(name))}`;
}

export function wikiPage(name: string): string {
  return `https://tibia.fandom.com/wiki/${encodeURIComponent(titleCase(name).replace(/ /g, "_"))}`;
}

/** Imagem de criatura do site oficial (fallback). */
export function tibiaLibraryImage(name: string): string {
  return `https://static.tibia.com/images/library/${name.replace(/[^a-z]/gi, "").toLowerCase()}.gif`;
}
