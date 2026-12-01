import type {
  ClassDefinition,
  CraftingMaterialId,
  CraftingMaterialMeta,
  CraftingRecipe,
  EnchantmentAffixId,
  HeroClassId,
  Item,
  ItemEnchantment,
  ItemRarity,
  ItemSlot,
  PlayerEntity,
  PotionKind,
} from './types.ts';

export const HERO_CLASSES: Record<HeroClassId, ClassDefinition> = {
  knight: {
    id: 'knight',
    name: 'Caballero',
    role: 'Vanguardia · Alta Energía y Acero',
    description:
      'Guerrero de armadura pesada con enorme reserva de Energía para encadenar golpes físicos. Sus juramentos y técnicas marciales también se conjuran por voz.',
    baseAttributes: { str: 9, agi: 5, int: 3, vit: 9 },
    baseHp: 170,
    baseMp: 85,
    mpRegen: 1.1,
    baseEnergy: 140,
    energyRegen: 22,
    baseSpeed: 134,
    primaryColor: '#3b82f6',
    accentColor: '#93c5fd',
    basicAttack: {
      name: 'Estocada de Acero',
      energyCost: 15,
      cooldown: 0.36,
      powerScale: 1.15,
      range: 56,
      description: 'Tajo físico potente en arco frontal. Gasta Energía, no Maná.',
    },
  },
  vanguard: {
    id: 'vanguard',
    name: 'Caballero Pesado',
    role: 'Tanque · Alta Defensa y Control de Agro',
    description:
      'Bastión acorazado de escudo torre y martillo. Posee la mayor Vida, +25% Armadura pasiva, mitigación de daño y técnicas de provocación que atraen el agro enemigo y reflejan golpes.',
    baseAttributes: { str: 7, agi: 3, int: 3, vit: 14 },
    baseHp: 240,
    baseMp: 95,
    mpRegen: 0.9,
    baseEnergy: 135,
    energyRegen: 20,
    baseSpeed: 120,
    primaryColor: '#475569',
    accentColor: '#fbbf24',
    basicAttack: {
      name: 'Golpe de Escudo',
      energyCost: 14,
      cooldown: 0.44,
      powerScale: 0.96,
      range: 55,
      description: 'Impacto pesado de escudo y maza. Escala con Armadura y genera agro en los enemigos golpeados.',
    },
  },
  mage: {
    id: 'mage',
    name: 'Mago',
    role: 'Archimago · Maná Alto / Energía Baja',
    description:
      'Maestro de los elementos y la gravedad. Posee muy poca Energía para golpes físicos con su báculo, por lo que depende de su gran reserva de Maná y maestría vocal.',
    baseAttributes: { str: 2, agi: 4, int: 11, vit: 5 },
    baseHp: 108,
    baseMp: 180,
    mpRegen: 2.6,
    baseEnergy: 40,
    energyRegen: 8,
    baseSpeed: 128,
    primaryColor: '#ef4444',
    accentColor: '#fbbf24',
    basicAttack: {
      name: 'Orbe Arcano',
      energyCost: 6,
      cooldown: 0.44,
      powerScale: 0.72,
      range: 260,
      description: 'Dispara un proyectil arcano en línea recta hacia la mira a distancia. Gasta poca Energía.',
    },
  },
  healer: {
    id: 'healer',
    name: 'Sanador',
    role: 'Clérigo · Soporte y Luz / Energía Baja',
    description:
      'Canalizador de milagros sagrados, escudos y resurrección. Su Energía física es limitada, dependiendo de sus cánticos y Maná para sostener al equipo.',
    baseAttributes: { str: 3, agi: 4, int: 9, vit: 7 },
    baseHp: 132,
    baseMp: 165,
    mpRegen: 2.2,
    baseEnergy: 48,
    energyRegen: 9.5,
    baseSpeed: 130,
    primaryColor: '#10b981',
    accentColor: '#fde68a',
    basicAttack: {
      name: 'Destello Sagrado',
      energyCost: 6,
      cooldown: 0.44,
      powerScale: 0.68,
      range: 250,
      description: 'Dispara un haz de luz sagrada hacia la mira a distancia. Gasta poca Energía.',
    },
  },
};

export const RARITY_COLORS: Record<ItemRarity, string> = {
  common: '#9ca3af',
  magic: '#3b82f6',
  rare: '#facc15',
  epic: '#c084fc',
  legendary: '#f97316',
  relic: '#ef4444',
};

export const RARITY_LABELS: Record<ItemRarity, string> = {
  common: 'Común',
  magic: 'Mágico',
  rare: 'Raro',
  epic: 'Épico',
  legendary: 'Legendario',
  relic: 'Reliquia Ancestral',
};

export const RARITY_ENCHANT_SLOTS: Record<ItemRarity, number> = {
  common: 0,
  magic: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  relic: 5,
};

interface ClassItemTemplate {
  name: string;
  slot: ItemSlot;
  classRestriction: HeroClassId | 'all';
}

// Rich Diablo / Torchlight inspired class catalog (54 distinct item bases)
export const CLASS_ITEM_TEMPLATES: ClassItemTemplate[] = [
  // Caballero - Armas
  { name: 'Espada Bastarda', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Mandoble de Sangre', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Martillo del Juicio', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Alabarda Imperial', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Hacha Dracónica', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Colmillo de Hierro', slot: 'weapon', classRestriction: 'knight' },
  { name: 'Hoja del Baluarte', slot: 'weapon', classRestriction: 'knight' },
  // Caballero - Armaduras
  { name: 'Coraza de Placas', slot: 'armor', classRestriction: 'knight' },
  { name: 'Armadura del León', slot: 'armor', classRestriction: 'knight' },
  { name: 'Peto de Obsidiana', slot: 'armor', classRestriction: 'knight' },
  { name: 'Égida del Conquistador', slot: 'armor', classRestriction: 'knight' },
  { name: 'Cota del Templario', slot: 'armor', classRestriction: 'knight' },
  { name: 'Coraza de Titanio', slot: 'armor', classRestriction: 'knight' },
  // Caballero - Anillos
  { name: 'Sello del Bastión', slot: 'ring', classRestriction: 'knight' },
  { name: 'Anillo de Cólera', slot: 'ring', classRestriction: 'knight' },
  { name: 'Sortija de Vanguardia', slot: 'ring', classRestriction: 'knight' },
  { name: 'Medallón del Juramento', slot: 'ring', classRestriction: 'knight' },
  { name: 'Blasón de Acero Vivo', slot: 'ring', classRestriction: 'knight' },
  // Caballero - Escudos, Cascos, Botas y Amuletos
  { name: 'Escudo del León Dorado', slot: 'shield', classRestriction: 'knight' },
  { name: 'Pavés de Acero Templado', slot: 'shield', classRestriction: 'knight' },
  { name: 'Yelmo Visor del Campeón', slot: 'helmet', classRestriction: 'knight' },
  { name: 'Almete del Templario', slot: 'helmet', classRestriction: 'knight' },
  { name: 'Grebas de Marcha Real', slot: 'boots', classRestriction: 'knight' },
  { name: 'Botas del Juramento', slot: 'boots', classRestriction: 'knight' },
  { name: 'Amuleto del Bastión', slot: 'amulet', classRestriction: 'knight' },
  { name: 'Colgante de Valor', slot: 'amulet', classRestriction: 'knight' },

  // Caballero Pesado - Armas y Mazas de Bastión
  { name: 'Martillo del Baluarte', slot: 'weapon', classRestriction: 'vanguard' },
  { name: 'Maza Rompemurallas', slot: 'weapon', classRestriction: 'vanguard' },
  { name: 'Mayal de Granito', slot: 'weapon', classRestriction: 'vanguard' },
  { name: 'Alabarda de Fortaleza', slot: 'weapon', classRestriction: 'vanguard' },
  { name: 'Lucero del Alba Real', slot: 'weapon', classRestriction: 'vanguard' },
  { name: 'Maza del Coloso', slot: 'weapon', classRestriction: 'vanguard' },
  // Caballero Pesado - Corazas
  { name: 'Coraza del Acorazado', slot: 'armor', classRestriction: 'vanguard' },
  { name: 'Armadura de Roca Eterna', slot: 'armor', classRestriction: 'vanguard' },
  { name: 'Bastión de Acero Negro', slot: 'armor', classRestriction: 'vanguard' },
  { name: 'Peto del Guardián Real', slot: 'armor', classRestriction: 'vanguard' },
  { name: 'Placas del Coloso', slot: 'armor', classRestriction: 'vanguard' },
  { name: 'Coraza de Égida Férrea', slot: 'armor', classRestriction: 'vanguard' },
  // Caballero Pesado - Anillos, Escudos Torre, Cascos, Botas y Amuletos
  { name: 'Sello de Provocación', slot: 'ring', classRestriction: 'vanguard' },
  { name: 'Anillo de Espinas Vivas', slot: 'ring', classRestriction: 'vanguard' },
  { name: 'Sortija de la Muralla', slot: 'ring', classRestriction: 'vanguard' },
  { name: 'Blasón del Inmortal', slot: 'ring', classRestriction: 'vanguard' },
  { name: 'Escudo Torre del Coloso', slot: 'shield', classRestriction: 'vanguard' },
  { name: 'Baluarte de Granito', slot: 'shield', classRestriction: 'vanguard' },
  { name: 'Gran Yelmo de Égida', slot: 'helmet', classRestriction: 'vanguard' },
  { name: 'Celada Acorazada', slot: 'helmet', classRestriction: 'vanguard' },
  { name: 'Escarpes de Hierro Vivo', slot: 'boots', classRestriction: 'vanguard' },
  { name: 'Botas del Titan', slot: 'boots', classRestriction: 'vanguard' },
  { name: 'Medallón de Égida Férrea', slot: 'amulet', classRestriction: 'vanguard' },
  { name: 'Talismán del Bastión', slot: 'amulet', classRestriction: 'vanguard' },

  // Mago - Armas
  { name: 'Báculo de Escarcha', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Vara del Cataclismo', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Cetro de Éter Puro', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Orbe de Singularidad', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Báculo del Fénix', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Cayado Astral', slot: 'weapon', classRestriction: 'mage' },
  { name: 'Vara del Vacío', slot: 'weapon', classRestriction: 'mage' },
  // Mago - Armaduras
  { name: 'Túnica del Archimago', slot: 'armor', classRestriction: 'mage' },
  { name: 'Manto de Tormenta', slot: 'armor', classRestriction: 'mage' },
  { name: 'Vestidura de Cenizas', slot: 'armor', classRestriction: 'mage' },
  { name: 'Ropaje del Nexo', slot: 'armor', classRestriction: 'mage' },
  { name: 'Toga Astral', slot: 'armor', classRestriction: 'mage' },
  { name: 'Manto Abisal', slot: 'armor', classRestriction: 'mage' },
  // Mago - Anillos, Grimorios Escudo, Sombreros, Botas y Amuletos
  { name: 'Anillo de Maná Puro', slot: 'ring', classRestriction: 'mage' },
  { name: 'Sello del Meteoro', slot: 'ring', classRestriction: 'mage' },
  { name: 'Prisma de Éter', slot: 'ring', classRestriction: 'mage' },
  { name: 'Sortija Cronomántica', slot: 'ring', classRestriction: 'mage' },
  { name: 'Ojo de la Tormenta', slot: 'ring', classRestriction: 'mage' },
  { name: 'Orbe Barrera Arcano', slot: 'shield', classRestriction: 'mage' },
  { name: 'Tomo Escudo del Nexo', slot: 'shield', classRestriction: 'mage' },
  { name: 'Sombrero del Archimago', slot: 'helmet', classRestriction: 'mage' },
  { name: 'Capucha Astral Rúnica', slot: 'helmet', classRestriction: 'mage' },
  { name: 'Botas de Paso Etéreo', slot: 'boots', classRestriction: 'mage' },
  { name: 'Calzado del Viento', slot: 'boots', classRestriction: 'mage' },
  { name: 'Amuleto de Singularidad', slot: 'amulet', classRestriction: 'mage' },
  { name: 'Colgante Cronomántico', slot: 'amulet', classRestriction: 'mage' },

  // Sanador - Armas
  { name: 'Maza Ceremonial', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Cetro de Aurora', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Báculo del Serafín', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Martillo Sagrado', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Incensario Solar', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Cayado de Vida', slot: 'weapon', classRestriction: 'healer' },
  { name: 'Vara Celestial', slot: 'weapon', classRestriction: 'healer' },
  // Sanador - Armaduras
  { name: 'Vestidura de Luz', slot: 'armor', classRestriction: 'healer' },
  { name: 'Manto de los Serafines', slot: 'armor', classRestriction: 'healer' },
  { name: 'Cota Sacra', slot: 'armor', classRestriction: 'healer' },
  { name: 'Ropaje del Santuario', slot: 'armor', classRestriction: 'healer' },
  { name: 'Túnica de Pureza', slot: 'armor', classRestriction: 'healer' },
  { name: 'Armadura del Alba', slot: 'armor', classRestriction: 'healer' },
  // Sanador - Anillos, Escudos Sagrados, Tiaras, Botas y Amuletos
  { name: 'Anillo de Gracia', slot: 'ring', classRestriction: 'healer' },
  { name: 'Sello del Santuario', slot: 'ring', classRestriction: 'healer' },
  { name: 'Lágrima de Aurora', slot: 'ring', classRestriction: 'healer' },
  { name: 'Sortija de Renovación', slot: 'ring', classRestriction: 'healer' },
  { name: 'Broquel del Serafín', slot: 'shield', classRestriction: 'healer' },
  { name: 'Égida Solar Sagrada', slot: 'shield', classRestriction: 'healer' },
  { name: 'Capucha del Alba', slot: 'helmet', classRestriction: 'healer' },
  { name: 'Diadema Celestial', slot: 'helmet', classRestriction: 'healer' },
  { name: 'Botas del Peregrino', slot: 'boots', classRestriction: 'healer' },
  { name: 'Grebas de Aurora', slot: 'boots', classRestriction: 'healer' },
  { name: 'Amuleto de Misericordia', slot: 'amulet', classRestriction: 'healer' },
  { name: 'Relicario de Vida', slot: 'amulet', classRestriction: 'healer' },

  // Nuevos espacios (Hombreras, Guantes, Cinturón, Pantalones) por clase
  // Caballero
  { name: 'Hombreras del León', slot: 'shoulders', classRestriction: 'knight' },
  { name: 'Espaldares Templarios', slot: 'shoulders', classRestriction: 'knight' },
  { name: 'Guanteletes de Acero', slot: 'gloves', classRestriction: 'knight' },
  { name: 'Manoplas del Campeón', slot: 'gloves', classRestriction: 'knight' },
  { name: 'Fajín del Juramento', slot: 'belt', classRestriction: 'knight' },
  { name: 'Cinturón de Placas', slot: 'belt', classRestriction: 'knight' },
  { name: 'Quijotes de Guerra', slot: 'pants', classRestriction: 'knight' },
  { name: 'Musleras Imperiales', slot: 'pants', classRestriction: 'knight' },
  // Caballero Pesado
  { name: 'Hombreras del Coloso', slot: 'shoulders', classRestriction: 'vanguard' },
  { name: 'Guardahombros de Égida', slot: 'shoulders', classRestriction: 'vanguard' },
  { name: 'Guanteletes del Bastión', slot: 'gloves', classRestriction: 'vanguard' },
  { name: 'Manoplas de Granito', slot: 'gloves', classRestriction: 'vanguard' },
  { name: 'Cinto de Hierro Vivo', slot: 'belt', classRestriction: 'vanguard' },
  { name: 'Faja del Acorazado', slot: 'belt', classRestriction: 'vanguard' },
  { name: 'Grebas Pesadas de Roca', slot: 'pants', classRestriction: 'vanguard' },
  { name: 'Quijotes del Titán', slot: 'pants', classRestriction: 'vanguard' },
  // Mago
  { name: 'Manto de Hombros Astral', slot: 'shoulders', classRestriction: 'mage' },
  { name: 'Hombreras del Nexo', slot: 'shoulders', classRestriction: 'mage' },
  { name: 'Guantes de Éter Puro', slot: 'gloves', classRestriction: 'mage' },
  { name: 'Mitones Cronománticos', slot: 'gloves', classRestriction: 'mage' },
  { name: 'Cíngulo de Tormenta', slot: 'belt', classRestriction: 'mage' },
  { name: 'Faja de Runas Vivas', slot: 'belt', classRestriction: 'mage' },
  { name: 'Calzas del Archimago', slot: 'pants', classRestriction: 'mage' },
  { name: 'Pantalones Astrales', slot: 'pants', classRestriction: 'mage' },
  // Sanador
  { name: 'Hombreras del Serafín', slot: 'shoulders', classRestriction: 'healer' },
  { name: 'Estola de Aurora', slot: 'shoulders', classRestriction: 'healer' },
  { name: 'Guantes de Gracia', slot: 'gloves', classRestriction: 'healer' },
  { name: 'Brazales del Santuario', slot: 'gloves', classRestriction: 'healer' },
  { name: 'Cíngulo Solar Sagrado', slot: 'belt', classRestriction: 'healer' },
  { name: 'Cinturón de Luz Pura', slot: 'belt', classRestriction: 'healer' },
  { name: 'Calzas del Peregrino', slot: 'pants', classRestriction: 'healer' },
  { name: 'Pantalones de Renovación', slot: 'pants', classRestriction: 'healer' },
];

const RARITY_PREFIXES: Record<ItemRarity, string[]> = {
  common: ['Simple', 'De Hierro', 'Firme', 'De Aprendiz'],
  magic: ['Rúnico', 'Templado', 'Brillante', 'Vigoroso'],
  rare: ['Maestro', 'Certero', 'Imponente', 'Del Campeón'],
  epic: ['Arcano', 'Sombrío', 'Sagrado', 'Devastador'],
  legendary: ['Infernal', 'Del Cataclismo', 'Sobrenatural', 'Inmortal'],
  relic: ['Ancestral', 'Primordial', 'Del Rey Caído', 'Divino'],
};

const RARITY_MULT: Record<ItemRarity, number> = {
  common: 1.1,
  magic: 1.2,
  rare: 1.35,
  epic: 1.55,
  legendary: 1.8,
  relic: 2.1,
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildEnchantmentAffix(
  affixId: EnchantmentAffixId,
  level: number,
  rarity: ItemRarity,
  enchantBonusMult: number
): ItemEnchantment {
  const rScale = RARITY_MULT[rarity] * enchantBonusMult;
  const lvScale = Math.max(1, (1 + Math.pow(level, 0.76) * 0.72) * rScale);

  switch (affixId) {
    case 'colossus': {
      const vit = Math.max(1, Math.round(lvScale * 0.34));
      const hp = Math.max(12, Math.round(lvScale * 7.2));
      return { id: affixId, label: `+${vit} VIT, +${hp} Vida`, bonusVit: vit, bonusHp: hp };
    }
    case 'fury': {
      const str = Math.max(1, Math.round(lvScale * 0.38));
      const pow = Math.max(2, Math.round(lvScale * 0.95));
      return { id: affixId, label: `+${str} FUE, +${pow} Poder`, bonusStr: str, bonusPower: pow };
    }
    case 'arcane': {
      const int = Math.max(1, Math.round(lvScale * 0.38));
      const mp = Math.max(10, Math.round(lvScale * 5.2));
      return { id: affixId, label: `+${int} INT, +${mp} Maná`, bonusInt: int, bonusMp: mp };
    }
    case 'swift': {
      const agi = Math.max(1, Math.round(lvScale * 0.34));
      const spd = Math.max(3, Math.min(22, Math.round(3 + rScale * 4)));
      return { id: affixId, label: `+${agi} AGI, +${spd} Vel`, bonusAgi: agi, speedBonus: spd };
    }
    case 'vampiric': {
      const pct = Math.max(1, Math.min(9, Math.round(1 + rScale * 1.7)));
      return { id: affixId, label: `+${pct}% Robo de Vida`, lifeStealPct: pct };
    }
    case 'thorns': {
      const armor = Math.max(2, Math.round(lvScale * 0.92));
      const vit = Math.max(1, Math.round(lvScale * 0.24));
      return { id: affixId, label: `+${armor} Armadura, +${vit} VIT`, bonusArmor: armor, bonusVit: vit };
    }
    case 'deadly': {
      const crit = Math.max(1, Math.min(11, Math.round(1.5 + rScale * 2)));
      const pow = Math.max(2, Math.round(lvScale * 0.78));
      return { id: affixId, label: `+${crit}% Crítico, +${pow} Poder`, critPct: crit, bonusPower: pow };
    }
    case 'eternal': {
      const all = Math.max(1, Math.round(lvScale * 0.28));
      return {
        id: affixId,
        label: `+${all} Todas las Stats`,
        bonusStr: all,
        bonusAgi: all,
        bonusInt: all,
        bonusVit: all,
      };
    }
  }
}

const AFFIX_POOL_BY_CLASS: Record<HeroClassId | 'all', EnchantmentAffixId[]> = {
  knight: ['fury', 'colossus', 'thorns', 'vampiric', 'deadly', 'swift', 'eternal'],
  vanguard: ['colossus', 'thorns', 'eternal', 'fury', 'vampiric', 'deadly'],
  mage: ['arcane', 'deadly', 'swift', 'vampiric', 'colossus', 'eternal'],
  healer: ['arcane', 'colossus', 'thorns', 'swift', 'eternal', 'vampiric'],
  all: ['fury', 'arcane', 'colossus', 'swift', 'deadly', 'thorns', 'vampiric', 'eternal'],
};

/**
 * Balanced RPG loot rarity curve (Lv. 1–2000+ unlimited):
 * - Regular mobs: Common 65%, Magic/Uncommon 23%, Rare 9%, Epic 2.5%, Legendary 0.5%.
 * - Bosses & Dungeon Bosses receive higher rare/epic/legendary odds; Relic unlocks on high-end bosses (Lv. 1000+ / Rey Demonio).
 */
export function rollMobDropRarity(
  mobLevel: number,
  isBoss: boolean,
  isDungeonBoss = false,
  rng: () => number = Math.random
): ItemRarity {
  const canRelic = mobLevel >= 1000;
  const roll = rng();

  if (isDungeonBoss) {
    if (canRelic && roll < 0.16) return 'relic';
    if (roll < 0.36) return 'legendary';
    if (roll < 0.72) return 'epic';
    return 'rare';
  }

  if (isBoss) {
    if (canRelic && roll < 0.1) return 'relic';
    if (roll < 0.24) return 'legendary';
    if (roll < 0.56) return 'epic';
    if (roll < 0.88) return 'rare';
    return 'magic';
  }

  // Regular mobs: Common 70%, Magic/Uncommon 20%, Rare 7%, Epic 2.5%, Legendary 0.5%
  // Keeps top Relic/Legendary recipes Blacksmith-exclusive while rewarding exploration.
  if (roll < 0.005) return 'legendary';
  if (roll < 0.03) return 'epic';
  if (roll < 0.1) return 'rare';
  if (roll < 0.3) return 'magic';
  return 'common';
}

export const INVENTORY_GRID_COLS = 10;
export const INVENTORY_GRID_ROWS = 6;
export const MAX_INVENTORY_SPACE = INVENTORY_GRID_COLS * INVENTORY_GRID_ROWS;

export function getItemGridDimensions(
  item: Pick<Item, 'slot' | 'name' | 'itemKind' | 'gridW' | 'gridH'>
): { w: number; h: number } {
  if (item.itemKind === 'potion') {
    return { w: 1, h: 1 };
  }
  if (item.gridW && item.gridH) {
    return { w: item.gridW, h: item.gridH };
  }
  if (
    item.slot === 'ring' ||
    item.slot === 'ring2' ||
    item.slot === 'amulet' ||
    item.slot === 'helmet' ||
    item.slot === 'shoulders' ||
    item.slot === 'gloves' ||
    item.slot === 'belt'
  ) {
    return { w: 1, h: 1 };
  }
  if (item.slot === 'armor' || item.slot === 'shield') {
    return { w: 2, h: 2 };
  }
  if (item.slot === 'boots' || item.slot === 'pants') {
    return { w: 1, h: 2 };
  }
  if (
    /(mandoble|martillo|alabarda|hacha|báculo|baculo|cayado|mayal|lucero|rompemurallas|coloso)/i.test(
      item.name
    )
  ) {
    return { w: 1, h: 3 };
  }
  return { w: 1, h: 2 };
}

export function getItemSpaceSpec(
  slot: ItemSlot,
  name = '',
  itemKind?: 'equipment' | 'potion'
): { spaceCost: number; gridSize: string; gridW: number; gridH: number } {
  const { w, h } = getItemGridDimensions({ slot, name, itemKind });
  return { spaceCost: w * h, gridSize: `${w}×${h}`, gridW: w, gridH: h };
}

export function getItemSpaceCost(
  item: Pick<Item, 'slot' | 'name' | 'spaceCost' | 'itemKind' | 'gridW' | 'gridH'>
): number {
  const dims = getItemGridDimensions(item);
  return item.spaceCost ?? dims.w * dims.h;
}

export function getUsedInventorySpace(inventory: Item[]): number {
  let sum = 0;
  for (const it of inventory) {
    sum += getItemSpaceCost(it);
  }
  return sum;
}

export function canPlaceInGrid(
  inventory: Item[],
  w: number,
  h: number,
  gx: number,
  gy: number,
  ignoreItemId?: string
): boolean {
  if (gx < 0 || gy < 0 || gx + w > INVENTORY_GRID_COLS || gy + h > INVENTORY_GRID_ROWS) {
    return false;
  }
  for (const other of inventory) {
    if (ignoreItemId && other.id === ignoreItemId) continue;
    if (other.gridX === undefined || other.gridY === undefined) continue;
    const od = getItemGridDimensions(other);
    const ox = other.gridX;
    const oy = other.gridY;
    const overlaps = gx < ox + od.w && gx + w > ox && gy < oy + od.h && gy + h > oy;
    if (overlaps) return false;
  }
  return true;
}

export function findFreeGridCell(
  inventory: Item[],
  w: number,
  h: number,
  ignoreItemId?: string
): { x: number; y: number } | null {
  for (let y = 0; y <= INVENTORY_GRID_ROWS - h; y++) {
    for (let x = 0; x <= INVENTORY_GRID_COLS - w; x++) {
      if (canPlaceInGrid(inventory, w, h, x, y, ignoreItemId)) {
        return { x, y };
      }
    }
  }
  return null;
}

export function createPotionGridItem(
  kind: PotionKind,
  quantity: number,
  gridX: number,
  gridY: number
): Item {
  const meta = POTION_META[kind];
  return {
    id: `pot_${kind}`,
    name: meta.name,
    slot: 'ring',
    rarity: kind === 'hp' ? 'relic' : kind === 'mp' ? 'magic' : kind === 'escape' ? 'epic' : 'rare',
    level: 1,
    classRestriction: 'all',
    stats: {},
    powerBonus: 0,
    armorBonus: 0,
    description: meta.description,
    spaceCost: 1,
    gridSize: '1×1',
    itemKind: 'potion',
    potionKind: kind,
    quantity,
    gridX,
    gridY,
    gridW: 1,
    gridH: 1,
  };
}

export function ensureInventoryGridLayout(player: PlayerEntity): void {
  const placed: Item[] = [];
  const needsPlace: Item[] = [];
  for (const it of player.inventory) {
    const dims = getItemGridDimensions(it);
    it.gridW = dims.w;
    it.gridH = dims.h;
    it.spaceCost = dims.w * dims.h;
    it.gridSize = `${dims.w}×${dims.h}`;
    if (
      typeof it.gridX === 'number' &&
      typeof it.gridY === 'number' &&
      canPlaceInGrid(placed, dims.w, dims.h, it.gridX, it.gridY)
    ) {
      placed.push(it);
    } else {
      needsPlace.push(it);
    }
  }
  for (const it of needsPlace) {
    const dims = getItemGridDimensions(it);
    const cell = findFreeGridCell(placed, dims.w, dims.h);
    if (cell) {
      it.gridX = cell.x;
      it.gridY = cell.y;
      placed.push(it);
    }
  }
}

export function syncPotionsToGrid(player: PlayerEntity): void {
  ensureInventoryGridLayout(player);
  const kinds: { kind: PotionKind; count: number }[] = [
    { kind: 'hp', count: Math.max(0, Math.floor(player.hpPotions)) },
    { kind: 'mp', count: Math.max(0, Math.floor(player.mpPotions)) },
    { kind: 'energy', count: Math.max(0, Math.floor(player.energyPotions)) },
    { kind: 'escape', count: Math.max(0, Math.floor(player.escapeScrolls ?? 0)) },
  ];

  for (const { kind, count } of kinds) {
    const idx = player.inventory.findIndex(
      (it) => it.itemKind === 'potion' && it.potionKind === kind
    );
    if (count <= 0) {
      if (idx !== -1) player.inventory.splice(idx, 1);
      continue;
    }
    if (idx !== -1) {
      player.inventory[idx].quantity = count;
      player.inventory[idx].gridW = 1;
      player.inventory[idx].gridH = 1;
      player.inventory[idx].spaceCost = 1;
      player.inventory[idx].gridSize = '1×1';
      if (
        player.inventory[idx].gridX === undefined ||
        player.inventory[idx].gridY === undefined
      ) {
        const cell = findFreeGridCell(player.inventory, 1, 1, player.inventory[idx].id);
        if (cell) {
          player.inventory[idx].gridX = cell.x;
          player.inventory[idx].gridY = cell.y;
        }
      }
    } else {
      const cell = findFreeGridCell(player.inventory, 1, 1);
      if (cell) {
        player.inventory.push(createPotionGridItem(kind, count, cell.x, cell.y));
      }
    }
  }
}

export function addEquipmentToGrid(player: PlayerEntity, item: Item): boolean {
  ensureInventoryGridLayout(player);
  const dims = getItemGridDimensions(item);
  const cell = findFreeGridCell(player.inventory, dims.w, dims.h);
  if (!cell) return false;
  player.inventory.push({
    ...item,
    itemKind: 'equipment',
    gridX: cell.x,
    gridY: cell.y,
    gridW: dims.w,
    gridH: dims.h,
    spaceCost: dims.w * dims.h,
    gridSize: `${dims.w}×${dims.h}`,
  });
  return true;
}

export function reconcilePotionCountsFromGrid(player: PlayerEntity): void {
  let hp = 0;
  let mp = 0;
  let energy = 0;
  let escape = 0;
  for (const it of player.inventory) {
    if (it.itemKind === 'potion') {
      const qty = Math.max(0, it.quantity ?? 1);
      if (it.potionKind === 'hp') hp += qty;
      else if (it.potionKind === 'mp') mp += qty;
      else if (it.potionKind === 'energy') energy += qty;
      else if (it.potionKind === 'escape') escape += qty;
    }
  }
  player.hpPotions = hp;
  player.mpPotions = mp;
  player.energyPotions = energy;
  player.escapeScrolls = escape;
}

export function generateProceduralItem(
  level: number,
  forceRarity?: ItemRarity,
  options?: {
    classRestriction?: HeroClassId | 'all';
    slot?: ItemSlot;
    enchantChance?: number;
    minEnchantLevel?: number;
    rng?: () => number;
  }
): Item {
  const rng = options?.rng ?? Math.random;
  const lv = Math.max(1, Math.round(level));

  const rarity: ItemRarity =
    forceRarity ?? rollMobDropRarity(lv, false, false, rng);

  const classRestriction: HeroClassId | 'all' =
    options?.classRestriction ??
    (['knight', 'vanguard', 'mage', 'healer'] as const)[Math.floor(rng() * 4)];

  let pool = CLASS_ITEM_TEMPLATES.filter(
    (t) =>
      (classRestriction === 'all' || t.classRestriction === classRestriction) &&
      (!options?.slot || t.slot === options.slot)
  );
  if (pool.length === 0) {
    pool = CLASS_ITEM_TEMPLATES.filter((t) => !options?.slot || t.slot === options.slot);
  }
  if (pool.length === 0) {
    pool = CLASS_ITEM_TEMPLATES;
  }

  const chosen = pool[Math.floor(rng() * pool.length)];
  const slot = options?.slot ?? chosen.slot;
  const rMult = RARITY_MULT[rarity];

  // Chance to be Over-Enchanted (+1 to +5) on top of rarity affixes
  const enchantChance = options?.enchantChance ?? (rarity === 'common' ? 0.08 : 0.28);
  let enchantLevel = options?.minEnchantLevel ?? 0;
  if (enchantLevel === 0 && rng() < enchantChance) {
    const eRoll = rng();
    enchantLevel =
      eRoll > 0.94 ? 5 : eRoll > 0.84 ? 4 : eRoll > 0.68 ? 3 : eRoll > 0.42 ? 2 : 1;
  }
  const enchantMult = 1 + enchantLevel * 0.08;
  // Controlled polynomial scaling so Lv.30 geared players cannot steamroll Lv.100+ enemies
  const polyBase = 1.4 + Math.pow(lv, 0.78) * 0.72;
  const scaled = Math.max(1, Math.round(polyBase * rMult * enchantMult));

  const prefixList = RARITY_PREFIXES[rarity];
  const prefix = prefixList[Math.floor(rng() * prefixList.length)];

  // Base primary class stats
  const stats: Item['stats'] = {};
  const primaryStat: keyof typeof stats =
    chosen.classRestriction === 'knight'
      ? 'str'
      : chosen.classRestriction === 'mage'
      ? 'int'
      : 'vit';
  const secondaryStat: keyof typeof stats =
    chosen.classRestriction === 'knight'
      ? 'vit'
      : chosen.classRestriction === 'vanguard'
      ? 'str'
      : chosen.classRestriction === 'mage'
      ? 'agi'
      : 'int';

  const slotStatFactor =
    slot === 'weapon' || slot === 'armor'
      ? 0.68
      : slot === 'shield' || slot === 'helmet'
      ? 0.54
      : 0.44;
  stats[primaryStat] = Math.max(1, Math.round(scaled * slotStatFactor));
  if (rarity !== 'common') {
    stats[secondaryStat] = Math.max(1, Math.round(scaled * slotStatFactor * 0.52));
  }

  // Rarity-scaled Diablo/Torchlight enchantment affixes
  const affixCount = RARITY_ENCHANT_SLOTS[rarity];
  const availableAffixes = [...AFFIX_POOL_BY_CLASS[chosen.classRestriction]];
  const enchantments: ItemEnchantment[] = [];
  for (let i = 0; i < affixCount && availableAffixes.length > 0; i++) {
    const idx = Math.floor(rng() * availableAffixes.length);
    const affixId = availableAffixes.splice(idx, 1)[0];
    enchantments.push(buildEnchantmentAffix(affixId, lv, rarity, enchantMult));
  }

  const tankArmorMult = chosen.classRestriction === 'vanguard' ? 1.25 : 1;
  const powerBonus =
    slot === 'weapon'
      ? Math.round(4 + scaled * (chosen.classRestriction === 'vanguard' ? 2.4 : 2.9))
      : slot === 'amulet'
      ? Math.round(2 + scaled * 1.35)
      : slot === 'ring' || slot === 'ring2'
      ? Math.round(1 + scaled * 1.15)
      : slot === 'gloves'
      ? Math.round(1 + scaled * 1.05)
      : slot === 'shield' && chosen.classRestriction === 'mage'
      ? Math.round(1 + scaled * 1.1)
      : 0;
  const armorBonus =
    slot === 'armor'
      ? Math.round((4 + scaled * 1.8) * tankArmorMult)
      : slot === 'shield'
      ? Math.round((3 + scaled * 1.55) * tankArmorMult)
      : slot === 'pants'
      ? Math.round((3 + scaled * 1.25) * tankArmorMult)
      : slot === 'helmet' || slot === 'shoulders'
      ? Math.round((2 + scaled * 1.0) * tankArmorMult)
      : slot === 'boots' || slot === 'belt'
      ? Math.round((2 + scaled * 0.85) * tankArmorMult)
      : slot === 'gloves'
      ? Math.round((1 + scaled * 0.72) * tankArmorMult)
      : slot === 'ring' || slot === 'ring2'
      ? Math.round(scaled * 0.62 * tankArmorMult)
      : slot === 'weapon' && chosen.classRestriction === 'vanguard'
      ? Math.round(scaled * 0.78)
      : 0;

  const statParts: string[] = [`Req. Nv.${lv}`];
  if (powerBonus > 0) statParts.push(`+${powerBonus} Poder`);
  if (armorBonus > 0) statParts.push(`+${armorBonus} Arm`);
  if (stats.str) statParts.push(`+${stats.str} FUE`);
  if (stats.agi) statParts.push(`+${stats.agi} AGI`);
  if (stats.int) statParts.push(`+${stats.int} INT`);
  if (stats.vit) statParts.push(`+${stats.vit} VIT`);

  const displayName =
    enchantLevel > 0
      ? `${chosen.name} ${prefix} +${enchantLevel}`
      : `${chosen.name} ${prefix}`;

  const spaceSpec = getItemSpaceSpec(slot, displayName, 'equipment');

  return ensureItemDurability({
    id: `itm_${Math.floor(rng() * 1e9).toString(36)}_${lv}`,
    name: displayName,
    slot,
    rarity,
    level: lv,
    requiredLevel: lv,
    classRestriction: chosen.classRestriction,
    enchantLevel,
    enchantments,
    stats,
    powerBonus,
    armorBonus,
    description: statParts.join(' · '),
    spaceCost: spaceSpec.spaceCost,
    gridSize: spaceSpec.gridSize,
    gridW: spaceSpec.gridW,
    gridH: spaceSpec.gridH,
    itemKind: 'equipment',
  });
}

export function getItemPowerScore(item: Item | null): number {
  if (!item) return 0;
  const attrSum =
    (item.stats.str ?? 0) +
    (item.stats.agi ?? 0) +
    (item.stats.int ?? 0) +
    (item.stats.vit ?? 0);
  let enchScore = (item.enchantLevel ?? 0) * 18;
  for (const enc of item.enchantments ?? []) {
    enchScore +=
      (enc.bonusPower ?? 0) * 2 +
      (enc.bonusArmor ?? 0) * 1.8 +
      ((enc.bonusStr ?? 0) +
        (enc.bonusAgi ?? 0) +
        (enc.bonusInt ?? 0) +
        (enc.bonusVit ?? 0)) *
        3.2 +
      (enc.critPct ?? 0) * 8 +
      (enc.lifeStealPct ?? 0) * 9 +
      (enc.bonusHp ?? 0) * 0.25 +
      (enc.bonusMp ?? 0) * 0.35;
  }
  return Math.round(item.powerBonus * 2 + item.armorBonus * 1.8 + attrSum * 3 + enchScore);
}

export function getItemGoldPrice(item: Item): { gold: number; etherCoins: number } {
  const rMult = RARITY_MULT[item.rarity];
  const eMult = 1 + (item.enchantLevel ?? 0) * 0.28;
  const gold = Math.max(15, Math.round(item.level * 15 * rMult * eMult));
  const etherCoins =
    item.rarity === 'relic' ? 12 : item.rarity === 'legendary' ? 5 : item.rarity === 'epic' ? 1 : 0;
  return { gold, etherCoins };
}

export function getItemSellGold(item: Item): number {
  const { gold, etherCoins } = getItemGoldPrice(item);
  return Math.max(5, Math.round(gold * 0.3 + etherCoins * 15));
}

export function isHeavyShieldItem(
  item: Pick<Item, 'slot' | 'name' | 'classRestriction' | 'isHeavyShield'>
): boolean {
  if (item.slot !== 'shield') return false;
  if (typeof item.isHeavyShield === 'boolean') return item.isHeavyShield;
  if (item.classRestriction === 'vanguard') return true;
  return /(torre|baluarte|coloso|granito|férrea|ferrea|pavés|paves)/i.test(item.name);
}

const DURABILITY_RARITY_MULT: Record<ItemRarity, number> = {
  common: 1.0,
  magic: 1.2,
  rare: 1.45,
  epic: 1.75,
  legendary: 2.1,
  relic: 2.5,
};

export function computeItemMaxDurability(
  item: Pick<Item, 'slot' | 'level' | 'rarity' | 'name' | 'classRestriction' | 'isHeavyShield' | 'itemKind'>
): number {
  if (item.itemKind === 'potion') return 1;
  const lv = Math.max(1, Math.min(2500, Math.round(item.level || 1)));
  const rMult = DURABILITY_RARITY_MULT[item.rarity ?? 'common'] ?? 1;
  const heavyShield = isHeavyShieldItem(item);
  let base = 95 + lv * 3.5;
  if (item.slot === 'shield') {
    base = heavyShield ? 200 + lv * 8.2 : 92 + lv * 3.8;
  } else if (item.slot === 'weapon') {
    base = 100 + lv * 4.2;
  } else if (item.slot === 'armor' || item.slot === 'pants') {
    base = 115 + lv * 4.2;
  } else if (item.slot === 'ring' || item.slot === 'ring2' || item.slot === 'amulet') {
    base = 110 + lv * 3.0;
  }
  return Math.max(60, Math.round(base * rMult));
}

export function ensureItemDurability(item: Item): Item {
  if (item.itemKind === 'potion') return item;
  const heavy = item.slot === 'shield' ? isHeavyShieldItem(item) : undefined;
  const maxDur =
    typeof item.maxDurability === 'number' && Number.isFinite(item.maxDurability) && item.maxDurability >= 20
      ? Math.round(item.maxDurability)
      : computeItemMaxDurability({ ...item, isHeavyShield: heavy });
  const dur =
    typeof item.durability === 'number' && Number.isFinite(item.durability)
      ? Math.max(0, Math.min(maxDur, Math.round(item.durability)))
      : maxDur;
  return {
    ...item,
    maxDurability: maxDur,
    durability: dur,
    ...(item.slot === 'shield' ? { isHeavyShield: heavy } : {}),
  };
}

export function getItemRepairCost(item: Item): number {
  if (item.itemKind === 'potion') return 0;
  const norm = ensureItemDurability(item);
  const maxDur = norm.maxDurability ?? 100;
  const curDur = norm.durability ?? maxDur;
  if (curDur >= maxDur) return 0;
  const missingRatio = (maxDur - curDur) / Math.max(1, maxDur);
  const { gold } = getItemGoldPrice(norm);
  // 0% -> 100% repair costs ~18% of base gold value, always far cheaper than replacing
  return Math.max(4, Math.round(gold * 0.18 * missingRatio));
}

export function getPlayerTotalRepairCost(player: PlayerEntity): number {
  let total = 0;
  const slots: ItemSlot[] = [
    'weapon',
    'shield',
    'helmet',
    'shoulders',
    'armor',
    'gloves',
    'belt',
    'pants',
    'boots',
    'ring',
    'ring2',
    'amulet',
  ];
  for (const s of slots) {
    const it = player.equipment[s];
    if (it) total += getItemRepairCost(it);
  }
  for (const it of player.inventory) {
    if (it.itemKind !== 'potion') {
      total += getItemRepairCost(it);
    }
  }
  return total;
}

export function getEnchantCost(item: Item): { gold: number; etherCoins: number } {
  const cur = item.enchantLevel ?? 0;
  const next = cur + 1;
  return {
    gold: Math.round((85 + Math.pow(item.level, 0.95) * 16) * next * RARITY_MULT[item.rarity] * 0.7),
    etherCoins: next >= 3 ? next - 1 : 0,
  };
}

export function applyUpgradeEnchantToItem(item: Item): Item {
  const nextLevel = Math.min(5, (item.enchantLevel ?? 0) + 1);
  const scale = 1.15;
  const nextStats: Item['stats'] = {};
  if (item.stats.str) nextStats.str = Math.round(item.stats.str * scale) + 1;
  if (item.stats.agi) nextStats.agi = Math.round(item.stats.agi * scale) + 1;
  if (item.stats.int) nextStats.int = Math.round(item.stats.int * scale) + 1;
  if (item.stats.vit) nextStats.vit = Math.round(item.stats.vit * scale) + 1;

  const nextPower = item.powerBonus > 0 ? Math.round(item.powerBonus * scale) + 2 : 0;
  const nextArmor = item.armorBonus > 0 ? Math.round(item.armorBonus * scale) + 2 : 0;

  const baseName = item.name.replace(/\s+\+\d+$/, '');
  const nextEnch = [...(item.enchantments ?? [])];
  // Guarantee at least 1 enchantment affix when enchanting even a Common item!
  if (nextEnch.length === 0) {
    nextEnch.push(
      buildEnchantmentAffix(
        item.classRestriction === 'mage'
          ? 'arcane'
          : item.classRestriction === 'healer' || item.classRestriction === 'vanguard'
          ? 'colossus'
          : 'fury',
        item.level,
        item.rarity,
        1 + nextLevel * 0.14
      )
    );
  } else {
    // Boost first affix numbers
    const first = { ...nextEnch[0] };
    if (first.bonusPower) first.bonusPower = Math.round(first.bonusPower * scale) + 1;
    if (first.bonusArmor) first.bonusArmor = Math.round(first.bonusArmor * scale) + 1;
    if (first.bonusHp) first.bonusHp = Math.round(first.bonusHp * scale) + 6;
    if (first.bonusMp) first.bonusMp = Math.round(first.bonusMp * scale) + 5;
    if (first.bonusStr) first.bonusStr = Math.round(first.bonusStr * scale) + 1;
    if (first.bonusAgi) first.bonusAgi = Math.round(first.bonusAgi * scale) + 1;
    if (first.bonusInt) first.bonusInt = Math.round(first.bonusInt * scale) + 1;
    if (first.bonusVit) first.bonusVit = Math.round(first.bonusVit * scale) + 1;
    first.label = first.label.replace(/\+(\d+)/g, (_, n) => `+${Math.max(Number(n) + 1, Math.round(Number(n) * scale))}`);
    nextEnch[0] = first;
  }

  const statParts: string[] = [`Nv.${item.level}`];
  if (nextPower > 0) statParts.push(`+${nextPower} Poder`);
  if (nextArmor > 0) statParts.push(`+${nextArmor} Arm`);
  if (nextStats.str) statParts.push(`+${nextStats.str} FUE`);
  if (nextStats.agi) statParts.push(`+${nextStats.agi} AGI`);
  if (nextStats.int) statParts.push(`+${nextStats.int} INT`);
  if (nextStats.vit) statParts.push(`+${nextStats.vit} VIT`);

  return {
    ...item,
    name: `${baseName} +${nextLevel}`,
    enchantLevel: nextLevel,
    enchantments: nextEnch,
    stats: nextStats,
    powerBonus: nextPower,
    armorBonus: nextArmor,
    description: statParts.join(' · '),
  };
}

const CITY_TIER_BY_NPC: Record<string, number> = {
  npc_armorer_alba: 1,
  npc_armorer_bruma: 2,
  npc_armorer_ceniza: 3,
  npc_armorer_crepusculo: 4,
  npc_armorer_escarcha: 5,
  npc_armorer_carmesi: 6,
  npc_armorer_vanguardia: 7,
};

export interface BlacksmithForgeInfo {
  forgeLevel: number;
  cityName: string;
  recipeLevelRange: string;
}

const FORGE_META_BY_TIER: Record<number, BlacksmithForgeInfo> = {
  1: { forgeLevel: 1, cityName: 'Aldea del Alba', recipeLevelRange: 'Nv. 1 – 15' },
  2: { forgeLevel: 2, cityName: 'Villa de Bruma Verde', recipeLevelRange: 'Nv. 16 – 75' },
  3: { forgeLevel: 3, cityName: 'Bastión de Ceniza', recipeLevelRange: 'Nv. 76 – 200' },
  4: { forgeLevel: 4, cityName: 'Ciudadela del Crepúsculo', recipeLevelRange: 'Nv. 201 – 500' },
  5: { forgeLevel: 5, cityName: 'Puerto Escarcha', recipeLevelRange: 'Nv. 501 – 1000' },
  6: { forgeLevel: 6, cityName: 'Fuerte Carmesí', recipeLevelRange: 'Nv. 1001 – 1500' },
  7: { forgeLevel: 7, cityName: 'Campamento del Umbral', recipeLevelRange: 'Nv. 1501 – 2000+' },
};

export function getBlacksmithForgeInfo(npcId: string): BlacksmithForgeInfo {
  const tier = CITY_TIER_BY_NPC[npcId] ?? 1;
  return FORGE_META_BY_TIER[tier] ?? FORGE_META_BY_TIER[1];
}

/**
 * Deterministic rotating Safe-City Armorer stock across all equippable slots
 * so Client UI & Server validation agree 100% on indices.
 */
export function getArmorerShopStock(npcId: string, playerLevel: number): Item[] {
  const tier = CITY_TIER_BY_NPC[npcId] ?? 1;
  const lvBand = Math.max(1, Math.floor(playerLevel / 5) * 5 + 1);
  let seed = tier * 9973 + lvBand * 131;
  for (let i = 0; i < npcId.length; i++) {
    seed = (seed * 31 + npcId.charCodeAt(i)) >>> 0;
  }
  const rng = mulberry32(seed);

  const cityBaseMinLv = [1, 20, 80, 200, 500, 1000, 1500][tier - 1] ?? 1;
  const itemLevel = Math.max(cityBaseMinLv, Math.max(1, Math.round(playerLevel)));

  const rollShopRarity = (): ItemRarity => {
    const r = rng();
    if (tier >= 6 && itemLevel >= 1200 && r < 0.08) return 'relic';
    if (tier >= 4 && itemLevel >= 200 && r < 0.2) return 'legendary';
    if (tier >= 2 && itemLevel >= 40 && r < 0.44) return 'epic';
    if (r < 0.72) return 'rare';
    if (r < 0.92) return 'magic';
    return 'common';
  };

  const stock: Item[] = [];
  const classes: HeroClassId[] = ['knight', 'vanguard', 'mage', 'healer'];
  const slots: ItemSlot[] = [
    'weapon',
    'shield',
    'helmet',
    'shoulders',
    'armor',
    'gloves',
    'belt',
    'pants',
    'boots',
    'ring',
    'amulet',
  ];
  for (const cls of classes) {
    for (const slot of slots) {
      stock.push(
        generateProceduralItem(itemLevel, rollShopRarity(), {
          classRestriction: cls,
          slot,
          enchantChance: 0.45,
          rng,
        })
      );
    }
  }
  return stock;
}

export const POTION_META: Record<
  PotionKind,
  { kind: PotionKind; name: string; shortLabel: string; goldCost: number; color: string; description: string }
> = {
  hp: {
    kind: 'hp',
    name: 'Poción de Vida',
    shortLabel: 'Vida',
    goldCost: 25,
    color: '#ef4444',
    description: 'Restaura el 50% de tu Vida máxima al instante. Asígnala a la barra rápida [1–9].',
  },
  mp: {
    kind: 'mp',
    name: 'Poción de Maná',
    shortLabel: 'Maná',
    goldCost: 25,
    color: '#3b82f6',
    description: 'Restaura el 50% de tu Maná máximo para seguir conjurando. Asígnala a la barra rápida [1–9].',
  },
  energy: {
    kind: 'energy',
    name: 'Poción de Energía',
    shortLabel: 'Energía',
    goldCost: 20,
    color: '#f59e0b',
    description: 'Restaura el 65% de tu Energía máxima para ataques y saltos. Asígnala a la barra rápida [1–9].',
  },
  escape: {
    kind: 'escape',
    name: 'Piedra de Retorno',
    shortLabel: 'Retorno',
    goldCost: 65,
    color: '#a855f7',
    description:
      'Te teletransporta fuera de cualquier mazmorra sin cerrarla; podrás volver a entrar cuando quieras.',
  },
};

export const CRAFTING_MATERIALS: Record<CraftingMaterialId, CraftingMaterialMeta> = {
  herb_medicinal: {
    id: 'herb_medicinal',
    name: 'Hierba Medicinal',
    category: 'herb',
    sourceLabel: 'Praderas y Bosques',
    color: '#22c55e',
    description: 'Planta curativa silvestre de pétalos carmesí. Base para pociones de Vida y misiones de inicio.',
  },
  herb_mana: {
    id: 'herb_mana',
    name: 'Salvia Arcana',
    category: 'herb',
    sourceLabel: 'Bosques y Ruinas',
    color: '#38bdf8',
    description: 'Hierba luminiscente saturada de éter natural. Ingrediente para pociones de Maná.',
  },
  herb_vigor: {
    id: 'herb_vigor',
    name: 'Flor de Vigor',
    category: 'herb',
    sourceLabel: 'Praderas y Colinas',
    color: '#fbbf24',
    description: 'Raíz dorada que revitaliza la resistencia física. Se usa en pociones de Energía.',
  },
  wolf_fang: {
    id: 'wolf_fang',
    name: 'Colmillo de Lobo',
    category: 'monster',
    sourceLabel: 'Lobo Salvaje',
    color: '#e2e8f0',
    description: 'Colmillo afilado obtenido de lobos de pradera y bosque. Muy apreciado en el Gremio.',
  },
  wolf_pelt: {
    id: 'wolf_pelt',
    name: 'Piel de Lobo',
    category: 'monster',
    sourceLabel: 'Lobo Salvaje',
    color: '#94a3b8',
    description: 'Cuero resistente ideal para reforzar armaduras de explorador y vanguardia.',
  },
  goblin_claw: {
    id: 'goblin_claw',
    name: 'Garra de Goblin',
    category: 'monster',
    sourceLabel: 'Saquedor Goblin',
    color: '#4ade80',
    description: 'Trofeo dentado de saqueadores goblin. Sirve para templar armas rápidas.',
  },
  cursed_bone: {
    id: 'cursed_bone',
    name: 'Hueso Maldito',
    category: 'monster',
    sourceLabel: 'Arquero Óseo',
    color: '#cbd5e1',
    description: 'Fragmento óseo impregnado de magia sombría. Útil para anillos y talismanes.',
  },
  golem_core: {
    id: 'golem_core',
    name: 'Núcleo de Gólem',
    category: 'monster',
    sourceLabel: 'Gólem de Ceniza',
    color: '#f97316',
    description: 'Corazón mineral incandescente de los gólems. Forja armaduras de altísima defensa.',
  },
  necromancer_dust: {
    id: 'necromancer_dust',
    name: 'Polvo Necrótico',
    category: 'monster',
    sourceLabel: 'Nigromante',
    color: '#c084fc',
    description: 'Esencia oscura condensada de hechiceros caídos. Potencia artefactos arcanos.',
  },
  warden_horn: {
    id: 'warden_horn',
    name: 'Cuerno Abisal',
    category: 'monster',
    sourceLabel: 'Guardián Abisal',
    color: '#fb7185',
    description: 'Cuerno titánico de un jefe regional. Material indispensable para armas legendarias.',
  },
  demon_heart: {
    id: 'demon_heart',
    name: 'Corazón Demoníaco',
    category: 'monster',
    sourceLabel: 'Rey Demonio',
    color: '#dc2626',
    description: 'Núcleo ardiente del Rey Demonio. Permite forjar reliquias míticas supremas.',
  },
  raven_feather: {
    id: 'raven_feather',
    name: 'Pluma de Cuervo Umbrío',
    category: 'monster',
    sourceLabel: 'Cuervo Sombrío',
    color: '#6366f1',
    description: 'Pluma aérea ligera imbuida de viento nocturno. Útil para amuletos y filos veloces.',
  },
  gargoyle_shard: {
    id: 'gargoyle_shard',
    name: 'Esquirla de Gárgola',
    category: 'monster',
    sourceLabel: 'Gárgola Alada',
    color: '#64748b',
    description: 'Fragmento pétreo alado de gárgolas de ruinas. Refuerza armaduras aéreas y escudos.',
  },
  dragon_scale: {
    id: 'dragon_scale',
    name: 'Escama de Dragón',
    category: 'monster',
    sourceLabel: 'Guiverno / Dragón',
    color: '#f59e0b',
    description: 'Escama dracónica casi indestructible forjada en fuego elemental.',
  },
};

export const CRAFTING_RECIPES: CraftingRecipe[] = [
  {
    id: 'craft_hp_potion',
    name: 'Destilar Pociones de Vida (x2)',
    category: 'alchemy',
    description: 'Prepara 2 Pociones de Vida con hierbas medicinales frescas.',
    goldCost: 5,
    ingredients: [{ materialId: 'herb_medicinal', count: 2 }],
    rewardPotions: { hp: 2 },
  },
  {
    id: 'craft_mp_potion',
    name: 'Destilar Pociones de Maná (x2)',
    category: 'alchemy',
    description: 'Infusión arcana que otorga 2 Pociones de Maná.',
    goldCost: 5,
    ingredients: [{ materialId: 'herb_mana', count: 2 }],
    rewardPotions: { mp: 2 },
  },
  {
    id: 'craft_energy_potion',
    name: 'Destilar Pociones de Energía (x2)',
    category: 'alchemy',
    description: 'Tónico herbal de aguante que produce 2 Pociones de Energía.',
    goldCost: 5,
    ingredients: [{ materialId: 'herb_vigor', count: 2 }],
    rewardPotions: { energy: 2 },
  },
  {
    id: 'craft_tri_elixir',
    name: 'Lote Tri-Alquímico (+2 cada una)',
    category: 'alchemy',
    description: 'Combina las 3 hierbas silvestres para obtener 2 pociones de Vida, Maná y Energía.',
    goldCost: 15,
    ingredients: [
      { materialId: 'herb_medicinal', count: 1 },
      { materialId: 'herb_mana', count: 1 },
      { materialId: 'herb_vigor', count: 1 },
    ],
    rewardPotions: { hp: 2, mp: 2, energy: 2 },
  },
  {
    id: 'craft_wolf_blade',
    name: 'Forjar Arma Colmillo de Lobo',
    category: 'forge',
    minForgeLevel: 1,
    description: 'Arma Rara garantizada encantada adaptada a tu clase usando trofeos de lobo.',
    goldCost: 80,
    ingredients: [
      { materialId: 'wolf_fang', count: 4 },
      { materialId: 'wolf_pelt', count: 2 },
    ],
    rewardEquipment: {
      slot: 'weapon',
      rarity: 'rare',
      baseLevel: 8,
      customName: 'Colmillo del Alfa',
    },
  },
  {
    id: 'craft_wolf_cloak',
    name: 'Forjar Armadura Piel de Bestia',
    category: 'forge',
    minForgeLevel: 1,
    description: 'Armadura Rara reforzada con piel de lobo y garras goblin.',
    goldCost: 95,
    ingredients: [
      { materialId: 'wolf_pelt', count: 3 },
      { materialId: 'goblin_claw', count: 3 },
    ],
    rewardEquipment: {
      slot: 'armor',
      rarity: 'rare',
      baseLevel: 12,
      customName: 'Coraza Piel de Lobo',
    },
  },
  {
    id: 'craft_goblin_gloves',
    name: 'Forjar Guanteletes Garra Goblin',
    category: 'forge',
    minForgeLevel: 1,
    description: 'Guantes Raros veloces forjados en Aldea del Alba con garras goblin.',
    goldCost: 65,
    ingredients: [
      { materialId: 'goblin_claw', count: 4 },
      { materialId: 'wolf_pelt', count: 1 },
    ],
    rewardEquipment: {
      slot: 'gloves',
      rarity: 'rare',
      baseLevel: 6,
      customName: 'Guanteletes Garra Ágil',
    },
  },
  {
    id: 'craft_raven_talon',
    name: 'Forjar Talón del Cuervo',
    category: 'forge',
    minForgeLevel: 1,
    description: 'Anillo Raro ligero forjado con plumas de cuervos sombríos.',
    goldCost: 160,
    ingredients: [
      { materialId: 'raven_feather', count: 4 },
      { materialId: 'wolf_fang', count: 2 },
    ],
    rewardEquipment: {
      slot: 'ring',
      rarity: 'rare',
      baseLevel: 14,
      customName: 'Sello Ala de Cuervo',
    },
  },
  {
    id: 'craft_bruma_shield',
    name: 'Forjar Escudo Roble Vivo',
    category: 'forge',
    minForgeLevel: 2,
    description: 'Escudo Raro de Villa de Bruma Verde con gran resistencia al bloqueo.',
    goldCost: 340,
    ingredients: [
      { materialId: 'wolf_pelt', count: 4 },
      { materialId: 'raven_feather', count: 3 },
    ],
    rewardEquipment: {
      slot: 'shield',
      rarity: 'rare',
      baseLevel: 28,
      customName: 'Baluarte del Roble',
    },
  },
  {
    id: 'craft_bruma_shoulders',
    name: 'Forjar Hombreras del Bosque',
    category: 'forge',
    minForgeLevel: 2,
    description: 'Hombreras Épicas templadas en la forja de Villa de Bruma Verde.',
    goldCost: 520,
    ingredients: [
      { materialId: 'wolf_fang', count: 5 },
      { materialId: 'goblin_claw', count: 4 },
    ],
    rewardEquipment: {
      slot: 'shoulders',
      rarity: 'epic',
      baseLevel: 48,
      customName: 'Espaldares Bruma Verde',
    },
  },
  {
    id: 'craft_bone_ring',
    name: 'Forjar Sello de Hueso Maldito',
    category: 'forge',
    minForgeLevel: 3,
    description: 'Anillo Épico encantado canalizado con huesos malditos y polvo necrótico.',
    goldCost: 1400,
    ingredients: [
      { materialId: 'cursed_bone', count: 4 },
      { materialId: 'necromancer_dust', count: 2 },
    ],
    rewardEquipment: {
      slot: 'ring',
      rarity: 'epic',
      baseLevel: 120,
      customName: 'Sello de Hueso Maldito',
    },
  },
  {
    id: 'craft_ceniza_pants',
    name: 'Forjar Quijotes de Basalto',
    category: 'forge',
    minForgeLevel: 3,
    description: 'Pantalones Épicos resistentes al fuego forjados en Bastión de Ceniza.',
    goldCost: 2100,
    ingredients: [
      { materialId: 'golem_core', count: 3 },
      { materialId: 'cursed_bone', count: 4 },
    ],
    rewardEquipment: {
      slot: 'pants',
      rarity: 'epic',
      baseLevel: 165,
      customName: 'Quijotes de Ceniza Ígnea',
    },
  },
  {
    id: 'craft_golem_plate',
    name: 'Forjar Coraza Núcleo de Gólem',
    category: 'forge',
    minForgeLevel: 4,
    description: 'Armadura Épica pesada imbuida con núcleos de gólem incandescentes.',
    goldCost: 3600,
    ingredients: [
      { materialId: 'golem_core', count: 4 },
      { materialId: 'cursed_bone', count: 3 },
    ],
    rewardEquipment: {
      slot: 'armor',
      rarity: 'epic',
      baseLevel: 280,
      customName: 'Égida Núcleo de Gólem',
    },
  },
  {
    id: 'craft_gargoyle_aegis',
    name: 'Forjar Manto de Gárgola',
    category: 'forge',
    minForgeLevel: 4,
    description: 'Escudo Épico alado esculpido en esquirlas de gárgola.',
    goldCost: 6400,
    ingredients: [
      { materialId: 'gargoyle_shard', count: 5 },
      { materialId: 'cursed_bone', count: 3 },
    ],
    rewardEquipment: {
      slot: 'shield',
      rarity: 'epic',
      baseLevel: 420,
      customName: 'Égida de Gárgola Alada',
    },
  },
  {
    id: 'craft_escarcha_belt',
    name: 'Forjar Cinturón Boreal',
    category: 'forge',
    minForgeLevel: 5,
    description: 'Cinturón Legendario forjado en Puerto Escarcha con esencia ártica.',
    goldCost: 11500,
    ingredients: [
      { materialId: 'golem_core', count: 5 },
      { materialId: 'necromancer_dust', count: 5 },
    ],
    rewardEquipment: {
      slot: 'belt',
      rarity: 'legendary',
      baseLevel: 720,
      customName: 'Faja de la Tundra Eterna',
    },
  },
  {
    id: 'craft_abyss_relic',
    name: 'Forjar Arma Cuerno Abisal',
    category: 'forge',
    minForgeLevel: 5,
    description: 'Arma Legendaria de alto poder forjada con cuernos de Guardián Abisal.',
    goldCost: 18000,
    ingredients: [
      { materialId: 'warden_horn', count: 2 },
      { materialId: 'necromancer_dust', count: 4 },
    ],
    rewardEquipment: {
      slot: 'weapon',
      rarity: 'legendary',
      baseLevel: 950,
      customName: 'Filo Cuerno Abisal',
    },
  },
  {
    id: 'craft_dragon_fang_weapon',
    name: 'Forjar Arma Escama de Dragón',
    category: 'forge',
    minForgeLevel: 6,
    description: 'Arma Legendaria forjada con escamas dracónicas ardientes en Fuerte Carmesí.',
    goldCost: 34000,
    ingredients: [
      { materialId: 'dragon_scale', count: 5 },
      { materialId: 'gargoyle_shard', count: 4 },
    ],
    rewardEquipment: {
      slot: 'weapon',
      rarity: 'legendary',
      baseLevel: 1350,
      customName: 'Aliento del Dragón Carmesí',
    },
  },
  {
    id: 'craft_crimson_dragon_armor',
    name: 'Forjar Armadura Escama Carmesí',
    category: 'forge',
    minForgeLevel: 6,
    description: 'Coraza Legendaria dracónica forjada en Fuerte Carmesí.',
    goldCost: 42000,
    ingredients: [
      { materialId: 'dragon_scale', count: 6 },
      { materialId: 'warden_horn', count: 2 },
    ],
    rewardEquipment: {
      slot: 'armor',
      rarity: 'legendary',
      baseLevel: 1450,
      customName: 'Coraza del Wyrm Carmesí',
    },
  },
  {
    id: 'craft_demon_crown',
    name: 'Forjar Reliquia del Rey Caído',
    category: 'forge',
    minForgeLevel: 7,
    description: 'Reliquia suprema forjada a partir del Corazón Demoníaco en el Umbral.',
    goldCost: 65000,
    ingredients: [
      { materialId: 'demon_heart', count: 1 },
      { materialId: 'warden_horn', count: 2 },
    ],
    rewardEquipment: {
      slot: 'amulet',
      rarity: 'relic',
      baseLevel: 1950,
      customName: 'Corazón del Rey Caído',
    },
  },
  {
    id: 'craft_umbral_relic_weapon',
    name: 'Forjar Arma Reliquia del Umbral',
    category: 'forge',
    minForgeLevel: 7,
    description: 'Arma Reliquia Ancestral definitiva forjada en el Campamento del Umbral.',
    goldCost: 85000,
    ingredients: [
      { materialId: 'demon_heart', count: 1 },
      { materialId: 'dragon_scale', count: 6 },
      { materialId: 'warden_horn', count: 3 },
    ],
    rewardEquipment: {
      slot: 'weapon',
      rarity: 'relic',
      baseLevel: 2000,
      customName: 'Segadora del Crepúsculo Final',
    },
  },
];

