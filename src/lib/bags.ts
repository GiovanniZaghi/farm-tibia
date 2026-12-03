/**
 * Bags raras: a bag aparece no loot e, ao abrir, vira um item aleatório da lista.
 * O split só mostra a bag, então o usuário registra qual item veio.
 *
 * `monsters` serve só para destacar a pergunta "teve bag?" nas hunts certas (nomes em minúsculo, como o parser salva).
 * Para adicionar outra bag, é só colocar mais uma entrada aqui.
 */
export interface BagDef {
  id: string;
  name: string; // nome do item no TibiaWiki (para o ícone)
  label: string;
  items: string[];
  monsters: string[];
}

export const BAGS: BagDef[] = [
  {
    id: "soulwar",
    name: "Bag You Desire",
    label: "Soul War",
    items: [
      "Soulcutter",
      "Soulshredder",
      "Soulbiter",
      "Souleater",
      "Soulcrusher",
      "Soulmaimer",
      "Soulbleeder",
      "Soulpiercer",
      "Soultainter",
      "Soulhexer",
      "Soulshell",
      "Soulmantle",
      "Soulstrider",
      "Soulshanks",
      "Soulbastion",
      "Pair of Soulwalkers",
      "Pair of Soulstalkers",
      // Monk
      "Soulkamas",
      "Soulgarb",
      "Soulsoles",
    ],
    monsters: [
      "bony sea devil",
      "brachiodemon",
      "branchy crawler",
      "capricious phantom",
      "cloak of terror",
      "courage leech",
      "distorted phantom",
      "druid's apparition",
      "hazardous phantom",
      "infernal demon",
      "infernal phantom",
      "knight's apparition",
      "many faces",
      "mould phantom",
      "monk's apparition",
      "paladin's apparition",
      "rotten golem",
      "sorcerer's apparition",
      "turbulent elemental",
      "vibrant phantom",
    ],
  },
  {
    id: "primal",
    name: "Primal Bag",
    label: "Primal",
    items: [
      "Arboreal Crown",
      "Arboreal Tome",
      "Charged Arboreal Ring",
      "Arcanomancer Regalia",
      "Arcanomancer Folio",
      "Charged Arcanomancer Sigil",
      "Alicorn Headguard",
      "Alicorn Quiver",
      "Charged Alicorn Ring",
      "Spiritthorn Armor",
      "Spiritthorn Helmet",
      "Charged Spiritthorn Ring",
      // Monk (Ethereal Set)
      "Ethereal Coned Hat",
      "Charged Ethereal Ring",
    ],
    monsters: [
      "emerald tortoise",
      "gore horn",
      "gorerilla",
      "headpecker",
      "hulking prehemoth",
      "mantosaurus",
      "mega dragon",
      "nighthunter",
      "noxious ripptor",
      "sabretooth",
      "shrieking cry-stal",
      "stalking stalk",
      "sulphider",
      "sulphur spouter",
    ],
  },
];

export function bagById(id: string) {
  return BAGS.find((b) => b.id === id);
}

/** Para cada bag: se é provável nessa hunt (pelos monstros) e quantas vieram no loot do split. */
export function bagsForHunt(monsters: string[], items: { name: string; count: number }[]) {
  const m = new Set(monsters.map((x) => x.toLowerCase()));
  return BAGS.map((b) => ({
    id: b.id,
    likely: b.monsters.some((x) => m.has(x)),
    looted: items.find((i) => i.name.toLowerCase() === b.name.toLowerCase())?.count ?? 0,
  }));
}
