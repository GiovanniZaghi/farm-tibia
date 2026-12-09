/** Imbuements do Tibia, agrupados como na janela do jogo. */
export const IMBUEMENT_GROUPS: { label: string; items: { id: string; name: string; effect: string }[] }[] = [
  {
    label: "Leech e crítico",
    items: [
      { id: "vampirism", name: "Vampirism", effect: "life leech" },
      { id: "void", name: "Void", effect: "mana leech" },
      { id: "strike", name: "Strike", effect: "crítico" },
    ],
  },
  {
    label: "Dano elemental",
    items: [
      { id: "scorch", name: "Scorch", effect: "dano de fogo" },
      { id: "venom", name: "Venom", effect: "dano de terra" },
      { id: "frost", name: "Frost", effect: "dano de gelo" },
      { id: "electrify", name: "Electrify", effect: "dano de energia" },
      { id: "reap", name: "Reap", effect: "dano de morte" },
    ],
  },
  {
    label: "Proteção",
    items: [
      { id: "dragon-hide", name: "Dragon Hide", effect: "proteção fogo" },
      { id: "snake-skin", name: "Snake Skin", effect: "proteção terra" },
      { id: "quara-scale", name: "Quara Scale", effect: "proteção gelo" },
      { id: "cloud-fabric", name: "Cloud Fabric", effect: "proteção energia" },
      { id: "lich-shroud", name: "Lich Shroud", effect: "proteção morte" },
      { id: "demon-presence", name: "Demon Presence", effect: "proteção holy" },
    ],
  },
  {
    label: "Skill",
    items: [
      { id: "epiphany", name: "Epiphany", effect: "magic level" },
      { id: "precision", name: "Precision", effect: "distance" },
      { id: "slash", name: "Slash", effect: "sword" },
      { id: "chop", name: "Chop", effect: "axe" },
      { id: "bash", name: "Bash", effect: "club" },
      { id: "punch", name: "Punch", effect: "fist (monk)" },
      { id: "blockade", name: "Blockade", effect: "shielding" },
    ],
  },
  {
    label: "Outros",
    items: [
      { id: "swiftness", name: "Swiftness", effect: "speed" },
      { id: "featherweight", name: "Featherweight", effect: "capacidade" },
      { id: "vibrancy", name: "Vibrancy", effect: "remove paralyze" },
    ],
  },
];

export const IMBUEMENTS = IMBUEMENT_GROUPS.flatMap((g) => g.items);
export const imbuementById = (id: string) => IMBUEMENTS.find((i) => i.id === id);

export const TIERS = [
  { id: "basic", label: "Basic", roman: "I" },
  { id: "intricate", label: "Intricate", roman: "II" },
  { id: "powerful", label: "Powerful", roman: "III" },
] as const;
export type Tier = (typeof TIERS)[number]["id"];

export function imbueLabel(id: string, tier: string) {
  const t = TIERS.find((x) => x.id === tier);
  return `${t?.label ?? tier} ${imbuementById(id)?.name ?? id}`;
}
