import { titleCase } from "./format";

/**
 * Hunts conhecidas: junta os monstros da mesma hunt sob um nome só.
 * A hunt de uma sessão é decidida pelo monstro com mais kills; se ele não estiver aqui, a hunt leva o nome dele
 * (e dá para renomear no site). Para adicionar uma hunt, é só uma entrada nova.
 */
export interface HuntDef {
  id: string;
  name: string;
  /** Em minúsculo, como vem do analyser. O primeiro vira o ícone. */
  monsters: string[];
}

export const HUNTS: HuntDef[] = [
  { id: "falcons", name: "Falcons", monsters: ["falcon knight", "falcon paladin"] },
  { id: "dragaozinho", name: "Dragãozinho", monsters: ["wardragon", "mega dragon", "dragolisk"] },
  { id: "cobras", name: "Cobras", monsters: ["cobra assassin", "cobra scout", "cobra vizier"] },
  {
    id: "asuras",
    name: "Asuras",
    monsters: [
      "dawnfire asura",
      "midnight asura",
      "frost flower asura",
      "true dawnfire asura",
      "true midnight asura",
      "true frost flower asura",
    ],
  },
  { id: "nagas", name: "Nagas", monsters: ["naga warrior", "naga archer"] },
  { id: "bulltaurs", name: "Bulltaurs", monsters: ["bulltaur brute", "bulltaur alchemist", "bulltaur forgepriest"] },
  { id: "spectres", name: "Spectres", monsters: ["gazer spectre", "ripper spectre", "burster spectre"] },
  { id: "sea-serpents", name: "Sea Serpents", monsters: ["sea serpent", "young sea serpent"] },
];

const BY_MONSTER = new Map(HUNTS.flatMap((h) => h.monsters.map((m) => [m, h] as const)));
const BY_ID = new Map(HUNTS.map((h) => [h.id, h]));

export interface Hunt {
  /** id da hunt conhecida, ou o nome do monstro principal. */
  key: string;
  name: string;
  icon: string;
}

/** Hunt a partir do monstro com mais kills (null em PT, que não traz monstros). */
export function huntFor(topMonster: string | null | undefined, names: Record<string, string> = {}): Hunt | null {
  if (!topMonster) return null;
  const m = topMonster.toLowerCase();
  const def = BY_MONSTER.get(m);
  const key = def?.id ?? m;
  return { key, name: names[key] ?? def?.name ?? titleCase(m), icon: def?.monsters[0] ?? m };
}

/** Monstros que contam como "monstro principal" de uma hunt (para filtrar no SQL). */
export function huntMonsters(key: string): string[] {
  return BY_ID.get(key)?.monsters ?? [key.toLowerCase()];
}

export function huntIcon(key: string) {
  return BY_ID.get(key)?.monsters[0] ?? key;
}
