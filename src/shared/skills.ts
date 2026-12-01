import type {
  HeroClassId,
  SkillDefinition,
  SkillEffectKind,
  SkillElement,
  SkillTier,
} from './types.ts';

export const TIER_COLORS: Record<SkillTier, string> = {
  1: '#94a3b8',
  2: '#38bdf8',
  3: '#c084fc',
  4: '#fbbf24',
};

const TIER_LABELS: Record<SkillTier, string> = {
  1: 'Grado I · Menor',
  2: 'Grado II · Táctico',
  3: 'Grado III · Épico',
  4: 'Grado IV · Supremo',
};

function stripAccentsLower(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SKILL_MASTERY_MAX = 10;

const SKILL_MASTERY_XP_CURVE = [
  100, 220, 400, 650, 1000, 1450, 2050, 2800, 3750, 5000,
];

export function xpForNextSkillMastery(mastery: number): number {
  const idx = Math.max(0, Math.min(SKILL_MASTERY_MAX - 1, Math.floor(mastery)));
  return SKILL_MASTERY_XP_CURVE[idx] ?? 5000;
}

// ==================== HABILIDADES EMBLEMÁTICAS Y MANTENIDAS ====================
const SIGNATURE_SKILLS: SkillDefinition[] = [
  // CABALLERO
  {
    id: 'knight_iron_slash',
    classId: 'knight',
    name: 'Tajo Férreo',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 16,
    energyCost: 10,
    cooldown: 2.0,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 120, minMaxMp: 40, minMaxEnergy: 100 },
    description: 'Corte horizontal pesado que atraviesa la guardia y empuja enemigos.',
    effectProfile: { kind: 'slash', powerMult: 1.55, range: 78, radius: 74, color: '#e2e8f0', element: 'physical' },
    incantations: [
      'Por el filo templado de mi acero parto en dos la sombra ante mí',
      'Por el filo de mi acero parto en dos la sombra ante mí',
      'Por el filo de mi acero parto la sombra ante mí',
      'Por mi acero parto en dos la sombra ante mí',
      'Por mi acero parto la sombra ante mí',
      'Por mi acero parto la sombra',
      'Parto en dos la sombra',
      'Filo de mi acero',
      'Parto la sombra',
      'Mi acero',
      '',
    ],
  },
  {
    id: 'knight_iron_aegis',
    classId: 'knight',
    name: 'Égida de Hierro',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 20,
    energyCost: 8,
    cooldown: 5.0,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 140, minMaxMp: 50, minMaxEnergy: 100 },
    description: 'Conjura una barrera protectora de acero que absorbe daño.',
    effectProfile: { kind: 'shield', powerMult: 1.4, range: 0, radius: 52, color: '#60a5fa', statusId: 'shield', statusDuration: 6 },
    incantations: [
      'Que mi voluntad sea una muralla inquebrantable frente a todo golpe mortal',
      'Que mi voluntad sea una muralla frente a todo golpe mortal',
      'Mi voluntad sea una muralla frente a todo golpe mortal',
      'Mi voluntad sea una muralla frente a todo golpe',
      'Muralla inquebrantable frente a todo golpe mortal',
      'Muralla inquebrantable frente a todo golpe',
      'Muralla frente a todo golpe',
      'Que sea muralla mortal',
      'Una muralla inquebrantable',
      'Muralla inquebrantable',
      '',
    ],
  },
  {
    id: 'knight_flash_step',
    classId: 'knight',
    name: 'Paso Relámpago',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 22,
    energyCost: 18,
    cooldown: 4.5,
    requirements: { minLevel: 4, minMaxHp: 210, minMaxMp: 95, minMaxEnergy: 155 },
    description: 'Embestida fulminante hacia adelante que hiere a todo enemigo en la ruta.',
    effectProfile: { kind: 'dash_strike', powerMult: 1.85, range: 170, radius: 46, color: '#38bdf8' },
    incantations: [
      'Que el viento bajo mis botas rompa la distancia entera como una centella veloz',
      'Que el viento bajo mis botas rompa la distancia como una centella veloz',
      'Que el viento bajo mis botas rompa la distancia como centella',
      'Que el viento rompa la distancia como una centella veloz',
      'Que el viento rompa la distancia como centella',
      'Rompa la distancia como una centella',
      'Rompa la distancia como centella',
      'Como una centella veloz',
      'Una centella veloz',
      'Centella veloz',
      '',
    ],
  },
  {
    id: 'knight_cyclone_stance',
    classId: 'knight',
    name: 'Torbellino Sostenido',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 18,
    energyCost: 10,
    cooldown: 2.0,
    requirements: { minLevel: 4, minMaxHp: 205, minMaxMp: 95, minMaxEnergy: 150 },
    description: 'Habilidad mantenida: giras tu acero sin parar consumiendo Maná por segundo y dañando a todo enemigo alrededor.',
    effectProfile: {
      kind: 'channel_whirl',
      powerMult: 1.05,
      range: 140,
      radius: 140,
      color: '#38bdf8',
      isChanneled: true,
      manaPerSec: 14,
      tickRate: 0.36,
    },
    incantations: [
      'Que el viento constante envuelva mi hoja en un giro continuo sin descanso mientras fluya mi energía',
      'Que el viento constante envuelva mi hoja en un giro continuo mientras fluya mi energía',
      'Que el viento envuelva mi hoja en un giro continuo sin descanso',
      'Que el viento envuelva mi hoja en un giro continuo',
      'Envuelva mi hoja en un giro continuo sin descanso',
      'Envuelva mi hoja en un giro continuo',
      'Mi hoja en un giro continuo',
      'Un giro continuo sin descanso',
      'Un giro continuo',
      'Giro continuo',
      '',
    ],
  },
  {
    id: 'knight_seismic_slam',
    classId: 'knight',
    name: 'Impacto Sísmico',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 26,
    energyCost: 22,
    cooldown: 6.5,
    requirements: { minLevel: 7, minMaxHp: 260, minMaxMp: 110, minMaxEnergy: 170 },
    description: 'Golpea el suelo con fuerza colosal, aturdiendo en área durante 2 segundos.',
    effectProfile: { kind: 'slam', powerMult: 2.0, range: 115, radius: 115, color: '#fbbf24', statusId: 'stun', statusDuration: 2.0 },
    incantations: [
      'Que la tierra firme se quiebre y tiemble bajo el peso colosal de mi juramento eterno',
      'Que la tierra firme se quiebre y tiemble bajo el peso de mi juramento eterno',
      'Que la tierra se quiebre y tiemble bajo el peso de mi juramento',
      'Que la tierra tiemble bajo el peso colosal de mi juramento',
      'Que la tierra tiemble bajo el peso de mi juramento',
      'Que la tierra firme se quiebre y tiemble',
      'Que la tierra se quiebre y tiemble',
      'Que la tierra tiemble',
      'La tierra tiemble',
      'Tierra firme',
      '',
    ],
  },
  {
    id: 'knight_crimson_whirl',
    classId: 'knight',
    name: 'Torbellino Carmesí',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    manaCost: 36,
    energyCost: 28,
    cooldown: 8.0,
    requirements: { minLevel: 15, minMaxHp: 420, minMaxMp: 140, minMaxEnergy: 210 },
    description: 'Danza circular de 360° que despedaza y quema por fricción a todos alrededor.',
    effectProfile: { kind: 'whirl', powerMult: 2.5, range: 132, radius: 132, color: '#ef4444', statusId: 'burn', statusDuration: 3.0 },
    incantations: [
      'Danza voraz de mil espadas envuelve el campo entero en acero sangriento y desata una tormenta imparable alrededor',
      'Danza voraz de mil espadas envuelve el campo en acero sangriento y desata una tormenta alrededor',
      'Danza de mil espadas envuelve el campo en acero sangriento y desata una tormenta',
      'Danza de mil espadas envuelve el campo y desata una tormenta',
      'Danza de mil espadas desata una tormenta imparable',
      'Danza de mil espadas desata tormenta',
      'Danza en acero sangriento',
      'Una tormenta imparable',
      'Tormenta imparable',
      'Tormenta',
      '',
    ],
  },
  {
    id: 'knight_excalibur',
    classId: 'knight',
    name: 'Juicio de Excalibur',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    manaCost: 60,
    energyCost: 40,
    cooldown: 12.0,
    requirements: { minLevel: 30, minMaxHp: 680, minMaxMp: 190, minMaxEnergy: 260 },
    description: 'Libera una onda dorada monumental de espada sagrada que atraviesa filas enteras.',
    effectProfile: { kind: 'wave', powerMult: 3.3, range: 520, radius: 26, color: '#fde047', element: 'holy' },
    incantations: [
      'En nombre del antiguo reino caído y de la corona inmortal que la luz dorada del alba descienda y parta los cielos en dos',
      'En nombre del reino y de la corona inmortal que la luz dorada del alba descienda y parta los cielos en dos',
      'En nombre de la corona inmortal que la luz dorada del alba descienda y parta los cielos en dos',
      'Que la luz dorada del alba descienda y parta los cielos en dos',
      'Que la luz dorada del alba parta los cielos en dos',
      'Que la luz dorada del alba parta los cielos',
      'La luz dorada del alba parta los cielos',
      'Luz dorada parta los cielos',
      'Luz dorada del alba',
      'Luz dorada',
      '',
    ],
  },

  // CABALLERO PESADO (TANQUE · DEFENSA Y AGRO)
  {
    id: 'vanguard_shield_bash',
    classId: 'vanguard',
    name: 'Embestida de Escudo',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 11,
    energyCost: 10,
    cooldown: 2.2,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 170, minMaxMp: 45, minMaxEnergy: 100 },
    description: 'Golpe brutal con escudo torre que escala con tu Armadura, aturde breve y provoca el agro enemigo.',
    effectProfile: {
      kind: 'slam',
      powerMult: 1.35,
      range: 84,
      radius: 86,
      color: '#fbbf24',
      statusId: 'stun',
      statusDuration: 1.1,
      tauntDuration: 5.0,
      armorScale: 0.7,
    },
    incantations: [
      'Con el peso firme de mi escudo torre reclamo tu furia ante mí',
      'Con el peso de mi escudo torre reclamo tu furia ante mí',
      'Con mi escudo torre reclamo tu furia ante mí',
      'Con mi escudo reclamo tu furia ante mí',
      'Con mi escudo reclamo tu furia',
      'Reclamo tu furia ante mí',
      'Peso de mi escudo',
      'Reclamo tu furia',
      'Mi escudo',
      'Escudo',
      '',
    ],
  },
  {
    id: 'vanguard_iron_bastion',
    classId: 'vanguard',
    name: 'Bastión Inmortal',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 16,
    energyCost: 8,
    cooldown: 5.5,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 190, minMaxMp: 55, minMaxEnergy: 100 },
    description: 'Alza un muro de acero que otorga gran Escudo, Fortificación (mitigación + reflejo de espinas) y provoca en área.',
    effectProfile: {
      kind: 'shield',
      powerMult: 2.1,
      range: 0,
      radius: 175,
      color: '#f59e0b',
      statusId: 'fortify',
      statusDuration: 7.0,
      tauntDuration: 6.0,
    },
    incantations: [
      'Ninguna lanza enemiga quebrará esta coraza viva que protege a la retaguardia entera',
      'Ninguna lanza quebrará esta coraza viva que protege a la retaguardia entera',
      'Ninguna lanza quebrará esta coraza viva que protege a la retaguardia',
      'Ninguna lanza quebrará esta coraza que protege la retaguardia',
      'Ninguna lanza quebrará esta coraza viva',
      'Ninguna lanza quebrará esta coraza',
      'Esta coraza viva protege',
      'Coraza viva protege',
      'Coraza viva',
      'Coraza',
      '',
    ],
  },
  {
    id: 'vanguard_provoke_roar',
    classId: 'vanguard',
    name: 'Rugido del Baluarte',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 24,
    energyCost: 16,
    cooldown: 5.0,
    requirements: { minLevel: 4, minMaxHp: 280, minMaxMp: 90, minMaxEnergy: 145 },
    description: 'Desata un grito de desafío masivo que atrae monstruos en 230px hacia ti y los obliga a atacarte 7s.',
    effectProfile: {
      kind: 'slam',
      powerMult: 1.45,
      range: 0,
      radius: 230,
      color: '#ef4444',
      statusId: 'taunt',
      statusDuration: 7.0,
      tauntDuration: 7.0,
      pullRadius: 225,
      armorScale: 0.65,
    },
    incantations: [
      'Bestias de las sombras vengan directo hacia mi estandarte y descarguen toda su ira contra mí',
      'Bestias de las sombras vengan hacia mi estandarte y descarguen toda su ira contra mí',
      'Bestias de sombras vengan hacia mi estandarte y descarguen su ira contra mí',
      'Bestias vengan hacia mi estandarte y descarguen su ira',
      'Vengan hacia mi estandarte y descarguen ira',
      'Vengan directo hacia mi estandarte',
      'Vengan hacia mi estandarte',
      'Descarguen su ira',
      'Contra mí',
      'Vengan',
      '',
    ],
  },
  {
    id: 'vanguard_aegis_channel',
    classId: 'vanguard',
    name: 'Égida Sostenida',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 14,
    energyCost: 10,
    cooldown: 2.0,
    requirements: { minLevel: 4, minMaxHp: 270, minMaxMp: 90, minMaxEnergy: 145 },
    description: 'Habilidad mantenida: sostienes un aura defensiva continua que regenera escudo para el grupo y fija el agro enemigo.',
    effectProfile: {
      kind: 'channel_aegis',
      powerMult: 1.2,
      range: 0,
      radius: 210,
      color: '#60a5fa',
      statusId: 'fortify',
      statusDuration: 2.2,
      tauntDuration: 3.5,
      isChanneled: true,
      manaPerSec: 10,
      tickRate: 0.48,
    },
    incantations: [
      'Sostengo con pulso sereno esta barrera sagrada alrededor del grupo mientras resista mi voluntad',
      'Sostengo con pulso esta barrera sagrada alrededor del grupo mientras resista mi voluntad',
      'Sostengo con pulso esta barrera sagrada alrededor del grupo mientras resista',
      'Sostengo esta barrera sagrada alrededor del grupo mientras resista',
      'Sostengo esta barrera sagrada alrededor del grupo',
      'Sostengo esta barrera alrededor del grupo',
      'Barrera sagrada alrededor del grupo',
      'Sostengo esta barrera sagrada',
      'Esta barrera sagrada',
      'Barrera sagrada',
      '',
    ],
  },
  {
    id: 'vanguard_chain_anchor',
    classId: 'vanguard',
    name: 'Prisión de Cadenas',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 28,
    energyCost: 20,
    cooldown: 6.8,
    requirements: { minLevel: 7, minMaxHp: 350, minMaxMp: 110, minMaxEnergy: 160 },
    description: 'Lanza cadenas de hierro radiales que jalan enemigos hacia ti, los ralentizan y fijan su agro 6s.',
    effectProfile: {
      kind: 'whirl',
      powerMult: 1.85,
      range: 185,
      radius: 185,
      color: '#94a3b8',
      statusId: 'chill',
      statusDuration: 3.5,
      tauntDuration: 6.5,
      pullRadius: 185,
      armorScale: 0.75,
    },
    incantations: [
      'Cadenas forjadas en hierro eterno aten sus pasos y arrastren cada sombra hacia el centro',
      'Cadenas en hierro eterno aten sus pasos y arrastren cada sombra hacia el centro',
      'Cadenas en hierro aten sus pasos y arrastren cada sombra hacia el centro',
      'Cadenas aten sus pasos y arrastren cada sombra hacia el centro',
      'Cadenas aten sus pasos y arrastren hacia el centro',
      'Cadenas aten sus pasos hacia el centro',
      'Arrastren cada sombra hacia el centro',
      'Cadenas aten sus pasos',
      'Arrastren cada sombra',
      'Cadenas',
      '',
    ],
  },
  {
    id: 'vanguard_aegis_fortress',
    classId: 'vanguard',
    name: 'Lord Camelot',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    manaCost: 40,
    energyCost: 26,
    cooldown: 9.0,
    requirements: { minLevel: 15, minMaxHp: 560, minMaxMp: 145, minMaxEnergy: 195 },
    description: 'Invoca la fortaleza blanca legendaria: blinda al grupo entero, te fortifica con espinas y provoca en 245px.',
    effectProfile: {
      kind: 'team_shield',
      powerMult: 2.6,
      range: 0,
      radius: 245,
      color: '#fef08a',
      statusId: 'fortify',
      statusDuration: 8.0,
      tauntDuration: 8.0,
    },
    incantations: [
      'Mesa redonda de los antiguos caballeros alza los muros blancos de la ciudadela invicta frente a toda amenaza mortal',
      'Mesa redonda de los caballeros alza los muros blancos de la ciudadela invicta frente a toda amenaza',
      'Alza los muros blancos de la ciudadela invicta frente a toda amenaza mortal',
      'Alza los muros blancos de la ciudadela invicta frente a amenaza',
      'Alza los muros blancos de la ciudadela invicta',
      'Muros blancos de la ciudadela invicta',
      'Alza la ciudadela invicta',
      'Los muros blancos',
      'Ciudadela invicta',
      'Ciudadela',
      '',
    ],
  },
  {
    id: 'vanguard_colossus_judgment',
    classId: 'vanguard',
    name: 'Martillo del Coloso',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    manaCost: 64,
    energyCost: 38,
    cooldown: 12.5,
    requirements: { minLevel: 30, minMaxHp: 900, minMaxMp: 195, minMaxEnergy: 245 },
    description: 'Golpe sísmico supremo que escala con 115% de tu Armadura, atrae y aturde enemigos 2.6s, fija su agro 9s y te blinda.',
    effectProfile: {
      kind: 'slam',
      powerMult: 3.1,
      range: 0,
      radius: 220,
      color: '#fbbf24',
      statusId: 'stun',
      statusDuration: 2.6,
      tauntDuration: 9.0,
      pullRadius: 210,
      armorScale: 1.15,
    },
    incantations: [
      'Por la montaña inmóvil y el peso del hierro ancestral que mi mazo parta la corteza y someta toda furia ante mi escudo',
      'Por la montaña inmóvil y el peso del hierro que mi mazo parta la corteza y someta toda furia ante mi escudo',
      'Por la montaña inmóvil que mi mazo parta la corteza y someta toda furia ante mi escudo',
      'Que mi mazo parta la corteza y someta toda furia ante mi escudo',
      'Mi mazo parta la corteza y someta toda furia',
      'Mazo parta la corteza y someta furia',
      'Mazo parta la corteza',
      'Someta toda furia',
      'Montaña inmóvil',
      'Escudo',
      '',
    ],
  },


  // MAGO
  {
    id: 'mage_arcane_bolt',
    classId: 'mage',
    name: 'Proyectil Arcano',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 15,
    energyCost: 2,
    cooldown: 1.2,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 90, minMaxMp: 100, minMaxEnergy: 30 },
    description: 'Dispara un dardo concentrado de maná puro hacia donde apunta la mira.',
    effectProfile: { kind: 'bolt', powerMult: 1.5, range: 430, radius: 9, color: '#38bdf8', element: 'arcane' },
    incantations: [
      'Chispa pura del éter vivo obedece mi llamado al instante',
      'Chispa pura del éter obedece mi llamado al instante',
      'Chispa del éter obedece mi llamado al instante',
      'Chispa pura obedece mi llamado al instante',
      'Chispa del éter obedece mi llamado',
      'Chispa pura obedece mi llamado',
      'Chispa obedece mi llamado',
      'Chispa del éter',
      'Chispa pura',
      'Chispa',
      '',
    ],
  },
  {
    id: 'mage_frost_lance',
    classId: 'mage',
    name: 'Lanza de Escarcha',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 22,
    energyCost: 3,
    cooldown: 3.0,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 95, minMaxMp: 130, minMaxEnergy: 32 },
    description: 'Jabalina glacial perforante que ralentiza y congela a los enemigos terrestres o aéreos.',
    effectProfile: { kind: 'lance', powerMult: 1.75, range: 460, radius: 11, color: '#bae6fd', element: 'ice', statusId: 'chill', statusDuration: 3.0 },
    incantations: [
      'Frío eterno del gran norte cristaliza tu aliento en hielo puro ante mí',
      'Frío eterno del norte cristaliza tu aliento en hielo puro ante mí',
      'Frío del norte cristaliza tu aliento en hielo puro ante mí',
      'Frío eterno cristaliza tu aliento en hielo puro',
      'Frío cristaliza tu aliento en hielo puro',
      'Frío cristaliza en hielo puro',
      'Cristaliza en hielo puro',
      'Cristaliza hielo puro',
      'Hielo puro',
      'Hielo',
      '',
    ],
  },
  {
    id: 'mage_frost_ray',
    classId: 'mage',
    name: 'Rayo de Hielo',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 18,
    energyCost: 3,
    cooldown: 1.8,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 95, minMaxMp: 120, minMaxEnergy: 32 },
    description: 'Habilidad mantenida: proyecta un haz continuo de hielo hacia la mira consumiendo Maná por segundo y congelando objetivos en tierra o aire.',
    effectProfile: {
      kind: 'beam_ice',
      powerMult: 0.92,
      range: 460,
      radius: 36,
      color: '#7dd3fc',
      element: 'ice',
      statusId: 'chill',
      statusDuration: 2.5,
      isChanneled: true,
      manaPerSec: 14,
      tickRate: 0.28,
    },
    incantations: [
      'Corriente helada del invierno fluye sin pausa desde mi mano congelando todo en línea recta',
      'Corriente helada del invierno fluye sin pausa congelando todo en línea recta',
      'Corriente helada del invierno fluye congelando todo en línea recta',
      'Corriente helada fluye sin pausa congelando todo en línea',
      'Corriente helada fluye sin pausa congelando todo',
      'Corriente helada fluye congelando todo',
      'Corriente helada congelando todo',
      'Corriente helada fluye',
      'Corriente helada',
      'Fluye',
      '',
    ],
  },
  {
    id: 'mage_venom_touch',
    classId: 'mage',
    name: 'Saeta Ponzoñosa',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 20,
    energyCost: 3,
    cooldown: 2.8,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 95, minMaxMp: 115, minMaxEnergy: 32 },
    description: 'Dispara un proyectil corrosivo hacia la mira que envenena al enemigo durante 4.5s.',
    effectProfile: {
      kind: 'bolt',
      powerMult: 1.45,
      range: 440,
      radius: 10,
      color: '#4ade80',
      element: 'poison',
      statusId: 'poison',
      statusDuration: 4.5,
    },
    incantations: [
      'Niebla ácida del pantano antiguo corroe toda la guardia enemiga sin piedad',
      'Niebla ácida del pantano corroe toda la guardia enemiga sin piedad',
      'Niebla ácida del pantano corroe la guardia enemiga sin piedad',
      'Niebla ácida del pantano corroe la guardia sin piedad',
      'Niebla ácida del pantano corroe la guardia enemiga',
      'Niebla ácida corroe toda la guardia',
      'Niebla ácida corroe la guardia',
      'Corroe la guardia',
      'Niebla ácida',
      'Corroe',
      '',
    ],
  },
  {
    id: 'mage_fire_ray',
    classId: 'mage',
    name: 'Rayo de Fuego',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 22,
    energyCost: 4,
    cooldown: 2.0,
    requirements: { minLevel: 3, minMaxHp: 120, minMaxMp: 185, minMaxEnergy: 40 },
    description: 'Habilidad mantenida: canaliza un torrente continuo de llamas hacia la mira gastando Maná por segundo e incinerando enemigos terrestres o voladores.',
    effectProfile: {
      kind: 'beam_fire',
      powerMult: 1.12,
      range: 450,
      radius: 42,
      color: '#f97316',
      element: 'fire',
      statusId: 'burn',
      statusDuration: 3.0,
      isChanneled: true,
      manaPerSec: 17,
      tickRate: 0.28,
    },
    incantations: [
      'Soplo ardiente del volcán surge sin tregua desde mi palma convirtiendo todo objetivo en brasa viva mientras dure mi maná',
      'Soplo ardiente del volcán surge sin tregua convirtiendo todo objetivo en brasa viva mientras dure mi maná',
      'Soplo ardiente del volcán surge sin tregua convirtiendo todo en brasa viva',
      'Soplo ardiente surge sin tregua convirtiendo todo en brasa viva',
      'Soplo ardiente surge convirtiendo todo en brasa viva',
      'Soplo ardiente surge en brasa viva',
      'Surge en brasa viva',
      'Soplo ardiente surge',
      'Brasa viva',
      'Brasa',
      '',
    ],
  },
  {
    id: 'mage_fireball',
    classId: 'mage',
    name: 'Bola de Fuego',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 34,
    energyCost: 5,
    cooldown: 4.0,
    requirements: { minLevel: 4, minMaxHp: 130, minMaxMp: 210, minMaxEnergy: 42 },
    description: 'Esfera ígnea que viaja hacia la mira y explota en 3D dañando en área y aplicando Quemadura.',
    effectProfile: { kind: 'fireball', powerMult: 2.15, range: 440, radius: 85, color: '#f97316', element: 'fire', statusId: 'burn', statusDuration: 3.2 },
    incantations: [
      'Llama primordial que ardes en las entrañas del mundo estalla con furia roja sobre mi objetivo',
      'Llama primordial que ardes en las entrañas estalla con furia roja sobre mi objetivo',
      'Llama primordial que ardes estalla con furia roja sobre mi objetivo',
      'Llama primordial estalla con furia roja sobre mi objetivo',
      'Llama primordial estalla con furia sobre mi objetivo',
      'Llama primordial estalla con furia roja',
      'Llama estalla con furia roja',
      'Llama estalla con furia',
      'Con furia roja',
      'Llama estalla',
      '',
    ],
  },
  {
    id: 'mage_chain_lightning',
    classId: 'mage',
    name: 'Relámpago Encadenado',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 34,
    energyCost: 6,
    cooldown: 5.5,
    requirements: { minLevel: 7, minMaxHp: 155, minMaxMp: 250, minMaxEnergy: 48 },
    description: 'Rayo fulminante que salta entre 4 enemigos cercanos (incluidos voladores) con alto crítico y Aturdimiento.',
    effectProfile: { kind: 'chain', powerMult: 2.05, range: 360, radius: 200, color: '#fde047', element: 'lightning', statusId: 'stun', statusDuration: 1.5 },
    incantations: [
      'Tormenta oculta en las nubes más altas desciende en arco eléctrico implacable saltando entre cada enemigo',
      'Tormenta oculta en las nubes altas desciende en arco eléctrico saltando entre cada enemigo',
      'Tormenta en las nubes desciende en arco eléctrico saltando entre cada enemigo',
      'Tormenta desciende en arco eléctrico saltando entre cada enemigo',
      'Tormenta desciende en arco eléctrico implacable',
      'Tormenta desciende en arco eléctrico',
      'Desciende en arco eléctrico',
      'En arco eléctrico',
      'Arco eléctrico',
      'Tormenta',
      '',
    ],
  },
  {
    id: 'mage_arcane_torrent',
    classId: 'mage',
    name: 'Torrente Arcano',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    manaCost: 22,
    energyCost: 5,
    cooldown: 2.5,
    requirements: { minLevel: 12, minMaxHp: 210, minMaxMp: 320, minMaxEnergy: 56 },
    description: 'Habilidad mantenida: desata un haz destructivo de energía pura hacia la mira mientras drenas Maná por segundo.',
    effectProfile: {
      kind: 'beam_arcane',
      powerMult: 1.48,
      range: 520,
      radius: 48,
      color: '#a855f7',
      isChanneled: true,
      manaPerSec: 18,
      tickRate: 0.26,
    },
    incantations: [
      'Desde la fuente secreta del éter infinito desborda un caudal imparable de luz pura que desintegra cuanto cruza mi mira',
      'Desde la fuente del éter infinito desborda un caudal de luz pura que desintegra mi mira',
      'Del éter infinito desborda un caudal de luz pura que desintegra mi mira',
      'Desborda un caudal imparable de luz pura que desintegra mi mira',
      'Caudal imparable de luz pura que desintegra mi mira',
      'Desborda un caudal de luz pura',
      'Caudal de luz pura',
      'De luz pura',
      'Luz pura',
      'Desborda',
      '',
    ],
  },
  {
    id: 'mage_gravity_prison',
    classId: 'mage',
    name: 'Prisión de Gravedad',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    manaCost: 52,
    energyCost: 8,
    cooldown: 9.0,
    requirements: { minLevel: 15, minMaxHp: 230, minMaxMp: 350, minMaxEnergy: 60 },
    description: 'Abre un vórtice oscuro durante 4s que atrae enemigos al centro y los aplasta.',
    effectProfile: { kind: 'gravity', powerMult: 1.65, range: 260, radius: 135, color: '#c084fc' },
    incantations: [
      'Peso infinito del abismo silencioso curva el espacio mismo atrayendo y aplastando a todo enemigo sin escape',
      'Peso del abismo silencioso curva el espacio atrayendo y aplastando a todo enemigo sin escape',
      'Peso del abismo curva el espacio atrayendo y aplastando a todo enemigo',
      'Abismo silencioso curva el espacio atrayendo y aplastando todo',
      'Peso del abismo atrayendo y aplastando todo',
      'Curva el espacio aplastando todo',
      'Atrayendo y aplastando todo',
      'Peso del abismo',
      'Abismo silencioso',
      'Abismo',
      '',
    ],
  },
  {
    id: 'mage_meteor_cataclysm',
    classId: 'mage',
    name: 'Cataclismo Meteórico',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    manaCost: 85,
    energyCost: 12,
    cooldown: 13.5,
    requirements: { minLevel: 30, minMaxHp: 350, minMaxMp: 520, minMaxEnergy: 75 },
    description: 'Invoca un meteoro colosal que calcina un área enorme e incinera sobrevivientes.',
    effectProfile: { kind: 'meteor', powerMult: 3.6, range: 280, radius: 160, color: '#f97316', statusId: 'burn', statusDuration: 4.0 },
    incantations: [
      'Desde las bóvedas lejanas del firmamento ardiente convoco la ira ancestral de las estrellas caídas para reducir este campo entero a cenizas',
      'Desde las bóvedas del firmamento ardiente convoco la ira de las estrellas caídas para reducir este campo a cenizas',
      'Convoco la ira ancestral de las estrellas caídas para reducir este campo a cenizas',
      'Convoco la ira de las estrellas caídas para reducir este campo a cenizas',
      'Convoco la ira de las estrellas caídas a cenizas',
      'La ira de las estrellas caídas',
      'Ira de las estrellas caídas',
      'Las estrellas caídas',
      'Estrellas caídas',
      'Estrellas',
      '',
    ],
  },

  // SANADOR
  {
    id: 'healer_radiant_flash',
    classId: 'healer',
    name: 'Destello Sagrado',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 14,
    energyCost: 2,
    cooldown: 1.4,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 110, minMaxMp: 95, minMaxEnergy: 35 },
    description: 'Rayo de luz sagrada que hiere enemigos a distancia hacia la mira.',
    effectProfile: { kind: 'bolt', powerMult: 1.45, range: 410, radius: 10, color: '#fde68a', element: 'holy' },
    incantations: [
      'Centella pura del brillante alba disipa toda la oscura sombra ahora mismo',
      'Centella pura del alba disipa toda la oscura sombra ahora mismo',
      'Centella pura del alba disipa toda la sombra ahora mismo',
      'Centella del alba disipa la sombra ahora mismo',
      'Centella del alba disipa la sombra',
      'Centella pura disipa la sombra',
      'Centella disipa la sombra',
      'Disipa la sombra',
      'Centella pura',
      'Centella',
      '',
    ],
  },
  {
    id: 'healer_vital_balm',
    classId: 'healer',
    name: 'Bálsamo Vital',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 18,
    energyCost: 3,
    cooldown: 3.2,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 120, minMaxMp: 125, minMaxEnergy: 35 },
    description: 'Curación instantánea para ti y aliados cercanos.',
    effectProfile: { kind: 'heal', powerMult: 2.2, range: 0, radius: 220, color: '#34d399', element: 'holy' },
    incantations: [
      'Manantial dulce de vida serena cierra todas nuestras profundas heridas ahora mismo',
      'Manantial dulce de vida serena cierra nuestras profundas heridas ahora mismo',
      'Manantial dulce de vida serena cierra nuestras profundas heridas ahora',
      'Manantial de vida serena cierra nuestras heridas ahora',
      'Manantial de vida cierra nuestras heridas',
      'Vida serena cierra nuestras heridas',
      'Cierra nuestras profundas heridas',
      'Cierra nuestras heridas',
      'Vida serena',
      'Cierra',
      '',
    ],
  },
  {
    id: 'healer_purifying_grace',
    classId: 'healer',
    name: 'Gracia Purificadora',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 22,
    energyCost: 4,
    cooldown: 4.8,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 115, minMaxMp: 115, minMaxEnergy: 35 },
    description: 'Sana heridas y limpia estados alterados (quemadura, veneno, escarcha y aturdimiento) de todo aliado cercano.',
    effectProfile: { kind: 'purify', powerMult: 1.65, range: 0, radius: 210, color: '#6ee7b7', element: 'holy', curesStatuses: true },
    incantations: [
      'Rocío limpio del cielo lava toda herida y expulsa cualquier mal del grupo',
      'Rocío limpio del cielo lava toda herida y expulsa mal del grupo',
      'Rocío limpio lava toda herida y expulsa cualquier mal',
      'Rocío limpio lava herida y expulsa mal',
      'Lava toda herida y expulsa mal',
      'Expulsa cualquier mal del grupo',
      'Expulsa mal del grupo',
      'Rocío limpio lava',
      'Rocío limpio',
      'Expulsa',
      '',
    ],
  },
  {
    id: 'healer_channeled_aura',
    classId: 'healer',
    name: 'Cura de Área Sostenida',
    tier: 1,
    tierLabel: TIER_LABELS[1],
    manaCost: 16,
    energyCost: 3,
    cooldown: 1.8,
    isStarter: true,
    requirements: { minLevel: 1, minMaxHp: 115, minMaxMp: 115, minMaxEnergy: 35 },
    description: 'Habilidad mantenida: emites un campo continuo de curación en área que sana a todo aliado cercano mientras consume Maná por segundo.',
    effectProfile: {
      kind: 'channel_heal',
      powerMult: 1.05,
      range: 0,
      radius: 235,
      color: '#34d399',
      element: 'holy',
      statusId: 'regen',
      statusDuration: 2.2,
      isChanneled: true,
      manaPerSec: 13,
      tickRate: 0.45,
    },
    incantations: [
      'Fuente serena de gracia constante derrama tu luz viva sobre todo aliado cercano mientras dure mi plegaria',
      'Fuente serena de gracia constante derrama tu luz viva sobre todo aliado mientras dure mi plegaria',
      'Fuente serena de gracia derrama tu luz viva sobre todo aliado cercano',
      'Fuente de gracia derrama tu luz viva sobre todo aliado',
      'Gracia constante derrama tu luz viva sobre aliado',
      'Derrama tu luz viva sobre aliado',
      'Derrama tu luz viva',
      'Tu luz viva',
      'Luz viva',
      'Derrama',
      '',
    ],
  },
  {
    id: 'healer_seraph_wall',
    classId: 'healer',
    name: 'Muro de Serafín',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 28,
    energyCost: 5,
    cooldown: 6.0,
    requirements: { minLevel: 4, minMaxHp: 165, minMaxMp: 200, minMaxEnergy: 48 },
    description: 'Otorga Escudo y Regeneración continua a todo el grupo cercano.',
    effectProfile: { kind: 'team_shield', powerMult: 1.85, range: 0, radius: 240, color: '#6ee7b7', element: 'holy', statusId: 'regen', statusDuration: 6.0 },
    incantations: [
      'Alas blancas de los antiguos guardianes cubran todos nuestros cuerpos ante todo mal',
      'Alas blancas de los guardianes cubran todos nuestros cuerpos ante todo mal',
      'Alas blancas de guardianes cubran nuestros cuerpos ante todo mal',
      'Alas blancas cubran nuestros cuerpos ante todo mal',
      'Alas blancas cubran todos nuestros cuerpos',
      'Alas blancas cubran nuestros cuerpos',
      'Alas de guardianes cubran',
      'Cubran nuestros cuerpos',
      'Alas blancas',
      'Cubran',
      '',
    ],
  },
  {
    id: 'healer_sacred_ray',
    classId: 'healer',
    name: 'Rayo Sagrado Continuo',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 15,
    energyCost: 4,
    cooldown: 2.2,
    requirements: { minLevel: 5, minMaxHp: 175, minMaxMp: 215, minMaxEnergy: 50 },
    description: 'Habilidad mantenida: proyecta un haz continuo de luz dorada hacia la mira que quema sombras mientras drena Maná por segundo.',
    effectProfile: {
      kind: 'beam_arcane',
      powerMult: 1.08,
      range: 430,
      radius: 40,
      color: '#fde047',
      element: 'holy',
      statusId: 'burn',
      statusDuration: 2.4,
      isChanneled: true,
      manaPerSec: 12,
      tickRate: 0.3,
    },
    incantations: [
      'Rayo sereno del santuario eterno desciende por mi mano disipando cada sombra mientras sostenga mi fe',
      'Rayo sereno del santuario desciende por mi mano disipando cada sombra mientras sostenga mi fe',
      'Rayo del santuario desciende por mi mano disipando cada sombra',
      'Rayo del santuario desciende disipando cada sombra',
      'Rayo sereno desciende disipando cada sombra',
      'Rayo desciende disipando cada sombra',
      'Desciende disipando cada sombra',
      'Disipando cada sombra',
      'Rayo sereno',
      'Rayo',
      '',
    ],
  },
  {
    id: 'healer_solar_purify',
    classId: 'healer',
    name: 'Purificación Solar',
    tier: 2,
    tierLabel: TIER_LABELS[2],
    manaCost: 32,
    energyCost: 6,
    cooldown: 6.5,
    requirements: { minLevel: 7, minMaxHp: 195, minMaxMp: 235, minMaxEnergy: 54 },
    description: 'Cura al grupo, limpia quemaduras, venenos, frío y aturdimiento, y castiga enemigos cercanos.',
    effectProfile: { kind: 'purify', powerMult: 2.0, range: 0, radius: 170, color: '#fde047', element: 'holy', curesStatuses: true, statusId: 'burn', statusDuration: 2.5 },
    incantations: [
      'Fuego puro del astro rey limpia toda mácula del grupo y castiga las tinieblas',
      'Fuego puro del astro limpia toda mácula del grupo y castiga las tinieblas',
      'Fuego del astro limpia toda mácula y castiga las tinieblas',
      'Fuego puro limpia toda mácula y castiga tinieblas',
      'Limpia toda mácula y castiga las tinieblas',
      'Fuego puro limpia y castiga tinieblas',
      'Limpia mácula y castiga tinieblas',
      'Limpia y castiga tinieblas',
      'Castiga las tinieblas',
      'Fuego puro',
      '',
    ],
  },
  {
    id: 'healer_sanctuary_circle',
    classId: 'healer',
    name: 'Círculo de Santuario',
    tier: 3,
    tierLabel: TIER_LABELS[3],
    manaCost: 48,
    energyCost: 8,
    cooldown: 9.5,
    requirements: { minLevel: 15, minMaxHp: 280, minMaxMp: 330, minMaxEnergy: 68 },
    description: 'Crea un suelo bendito durante 5s que sana aliados y daña enemigos dentro.',
    effectProfile: { kind: 'sanctuary', powerMult: 1.7, range: 0, radius: 145, color: '#34d399', element: 'holy' },
    incantations: [
      'Tierra bendita florece serena bajo nuestros pies rechazando toda sombra oscura dentro de este altar sagrado',
      'Tierra bendita florece bajo nuestros pies rechazando toda sombra dentro de este altar sagrado',
      'Tierra bendita florece bajo nuestros pies rechazando toda sombra oscura',
      'Tierra bendita florece bajo nuestros pies rechazando toda sombra',
      'Tierra bendita florece rechazando toda sombra',
      'Tierra bendita florece rechazando sombra',
      'Tierra bendita florece serena',
      'Tierra bendita florece',
      'Tierra bendita',
      'Florece',
      '',
    ],
  },
  {
    id: 'healer_celestial_hymn',
    classId: 'healer',
    name: 'Himno Celestial',
    tier: 4,
    tierLabel: TIER_LABELS[4],
    manaCost: 78,
    energyCost: 12,
    cooldown: 15.0,
    requirements: { minLevel: 30, minMaxHp: 420, minMaxMp: 480, minMaxEnergy: 85 },
    description: 'Restaura y purifica por completo al grupo, revive aliados caídos al instante y desata luz solar.',
    effectProfile: { kind: 'revive_nova', powerMult: 3.1, range: 0, radius: 220, color: '#fef08a', element: 'holy', curesStatuses: true },
    incantations: [
      'Canto eterno de los cielos antiguos desciende sobre nuestros caídos devuelve el aliento perdido y baña este campo en gloria',
      'Canto eterno de los cielos desciende sobre nuestros caídos devuelve el aliento y baña este campo en gloria',
      'Canto de los cielos desciende sobre nuestros caídos devuelve el aliento perdido',
      'Canto eterno desciende sobre nuestros caídos devuelve el aliento',
      'Desciende sobre nuestros caídos devuelve el aliento',
      'Canto eterno devuelve el aliento',
      'Devuelve el aliento perdido',
      'Devuelve el aliento',
      'Canto eterno',
      'Canto',
      '',
    ],
  },
];

// ==================== SISTEMA DE DOMINIOS Y REFERENCIAS ANIME / RPG ====================
interface GenderedWord {
  word: string;
  g: 'm' | 'f';
}

interface DomainTheme {
  id: string;
  effectKind: SkillEffectKind;
  color: string;
  element?: SkillElement;
  curesStatuses?: boolean;
  isChanneled?: boolean;
  manaPerSec?: number;
  tickRate?: number;
  statusId?: 'burn' | 'poison' | 'stun' | 'chill' | 'shield' | 'haste' | 'regen' | 'taunt' | 'fortify';
  tauntDuration?: number;
  pullRadius?: number;
  armorScale?: number;
  roots: GenderedWord[];
  nouns: GenderedWord[];
  legends: string[];
  schoolTag: string;
  openers: string[];
  contexts: string[];
  bridges: string[];
  actions: string[];
  modifiers: string[];
  shortPairs: string[];
  releaseWords: string[];
}

const KNIGHT_DOMAINS: DomainTheme[] = [
  {
    id: 'solar_breath',
    effectKind: 'slash',
    color: '#fb923c',
    statusId: 'burn',
    roots: [
      { word: 'Vals del Sol', g: 'm' },
      { word: 'Filo Solar', g: 'm' },
      { word: 'Danza Carmesí', g: 'f' },
      { word: 'Aliento Ígneo', g: 'm' },
      { word: 'Hoguera Danzante', g: 'f' },
    ],
    nouns: [
      { word: 'Tajo', g: 'm' },
      { word: 'Corte', g: 'm' },
      { word: 'Mandoble', g: 'm' },
      { word: 'Flama', g: 'f' },
      { word: 'Danza', g: 'f' },
      { word: 'Centella', g: 'f' },
    ],
    legends: ['de Amaterasu', 'del Amanecer', 'del Fénix', 'de Prometeo', 'del Dragón Rojo', 'de Surtur'],
    schoolTag: 'Respiración Solar',
    openers: [
      'Fuego vivo de la aurora',
      'Espíritu ardiente del alba',
      'Llama dormida en mi acero',
      'Corazón incandescente del guerrero',
      'Calor sagrado de la forja',
      'Chispa dorada del mediodía',
    ],
    contexts: [
      'bajo el cielo en llamas',
      'entre cenizas doradas',
      'al despertar el horizonte',
      'sobre el campo encendido',
      'desde el crisol antiguo',
    ],
    bridges: [
      'enciende cada fibra oculta',
      'despierta tu danza ardiente',
      'consuma toda sombra fría',
      'forja un arco imparable',
    ],
    actions: [
      'traza un arco de fuego',
      'parte la noche en brasas',
      'quema la guardia rival',
      'descarga tu hoja ardiente',
      'enciende el tajo frontal',
    ],
    modifiers: ['sin dar tregua', 'con furia brillante', 'en un latido', 'ante mi voluntad', 'hasta el ocaso'],
    shortPairs: ['hoja ardiente', 'danza ígnea', 'pulso solar', 'filo rojo', 'brasa viva'],
    releaseWords: ['incinera', 'arde', 'fulgora', 'calcinar', 'abrasa'],
  },
  {
    id: 'lunar_crescent',
    effectKind: 'wave',
    color: '#38bdf8',
    roots: [
      { word: 'Getsuga Lunar', g: 'm' },
      { word: 'Media Luna', g: 'f' },
      { word: 'Arco Nocturno', g: 'm' },
      { word: 'Senda Plateada', g: 'f' },
      { word: 'Crepúsculo Cortante', g: 'm' },
    ],
    nouns: [
      { word: 'Sable', g: 'm' },
      { word: 'Crepúsculo', g: 'm' },
      { word: 'Arco', g: 'm' },
      { word: 'Hoz', g: 'f' },
      { word: 'Onda', g: 'f' },
      { word: 'Hoja', g: 'f' },
    ],
    legends: ['de Tsukuyomi', 'de Artemisa', 'del Lobo Blanco', 'de la Noche', 'de Selene', 'del Eclipse'],
    schoolTag: 'Estilo Lunar',
    openers: [
      'Luz fría de la media noche',
      'Reflejo pálido de la luna',
      'Sombra plateada del creciente',
      'Silencio afilado del cielo',
      'Velo nocturno del firmamento',
      'Mirada serena del astro',
    ],
    contexts: [
      'entre estrellas silenciosas',
      'sobre el manto de plata',
      'cuando calla el horizonte',
      'bajo el eclipse oscuro',
      'en la penumbra profunda',
    ],
    bridges: [
      'extiende tu ola cortante',
      'desliza el filo creciente',
      'corta el velo distante',
      'libera el brillo frío',
    ],
    actions: [
      'lanza una hoz de plata',
      'divide la oscuridad entera',
      'cruza el campo en silencio',
      'corta la distancia entera',
      'arroja la onda pálida',
    ],
    modifiers: ['sin hacer ruido', 'en línea recta', 'con pulso helado', 'hasta el confín', 'en este instante'],
    shortPairs: ['hoz lunar', 'corte frío', 'onda blanca', 'alba negra', 'filo pálido'],
    releaseWords: ['rebana', 'cruza', 'hendir', 'corta', 'eclipse'],
  },
  {
    id: 'thunder_clap',
    effectKind: 'dash_strike',
    color: '#fde047',
    statusId: 'haste',
    roots: [
      { word: 'Destello Único', g: 'm' },
      { word: 'Paso Eléctrico', g: 'm' },
      { word: 'Centella Viva', g: 'f' },
      { word: 'Carrera de Indra', g: 'f' },
      { word: 'Impulso Voltaico', g: 'm' },
    ],
    nouns: [
      { word: 'Paso', g: 'm' },
      { word: 'Destello', g: 'm' },
      { word: 'Rayo', g: 'm' },
      { word: 'Carrera', g: 'f' },
      { word: 'Finta', g: 'f' },
      { word: 'Chispa', g: 'f' },
    ],
    legends: ['de Raijin', 'de Thor', 'de Susanoo', 'del Relámpago', 'de Kirin', 'del Trueno Dorado'],
    schoolTag: 'Respiración del Trueno',
    openers: [
      'Corriente veloz en mis piernas',
      'Chispa indomable del cielo',
      'Pulso eléctrico de la nube',
      'Fuerza contenida en mis pasos',
      'Estallido breve del aire',
      'Aliento rápido de tormenta',
    ],
    contexts: [
      'antes que caiga el sonido',
      'en un parpadeo fugaz',
      'entre chispas doradas',
      'sobre el polvo levantado',
      'al romperse las nubes',
    ],
    bridges: [
      'concentra todo tu impulso',
      'acelera el latido interno',
      'convierte el cuerpo en flecha',
      'desgarra el viento frontal',
    ],
    actions: [
      'salta como chispa viva',
      'atraviesa la fila entera',
      'impacta antes del eco',
      'cruza en línea fulminante',
      'golpea a velocidad pura',
    ],
    modifiers: ['en un segundo', 'sin mirar atrás', 'como flecha viva', 'sin vacilar', 'a toda prisa'],
    shortPairs: ['paso fugaz', 'rayo vivo', 'salto ágil', 'pulso veloz', 'arco vivo'],
    releaseWords: ['atraviesa', 'fulmina', 'salta', 'vuela', 'dispara'],
  },
  {
    id: 'petal_tempest',
    effectKind: 'whirl',
    color: '#f472b6',
    roots: [
      { word: 'Mil Cerezos', g: 'm' },
      { word: 'Danza de Pétalos', g: 'f' },
      { word: 'Ciclón Florido', g: 'm' },
      { word: 'Ráfaga Estelar', g: 'f' },
      { word: 'Espiral Imperial', g: 'f' },
    ],
    nouns: [
      { word: 'Torbellino', g: 'm' },
      { word: 'Vendaval', g: 'm' },
      { word: 'Ciclón', g: 'm' },
      { word: 'Ráfaga', g: 'f' },
      { word: 'Espiral', g: 'f' },
      { word: 'Lluvia', g: 'f' },
    ],
    legends: ['de Sakura', 'de Aincrad', 'de los Cielos', 'del Viento Este', 'de Kurosaki', 'de Asuna'],
    schoolTag: 'Danza de Espadas',
    openers: [
      'Brisa danzante de mil hojas',
      'Tormenta suave de acero',
      'Giros veloces sin descanso',
      'Coro giratorio de espadas',
      'Pétalos duros como metal',
      'Ritmo perfecto de batalla',
    ],
    contexts: [
      'alrededor de mi guardia',
      'entre remolinos de viento',
      'bajo lluvia primaveral',
      'en el centro del combate',
      'sobre la arena revuelta',
    ],
    bridges: [
      'multiplica cada estocada',
      'envuelve todo el entorno',
      'teje una red giratoria',
      'libera cien cortes juntos',
    ],
    actions: [
      'gira sin dejar huecos',
      'siega a todo alrededor',
      'envuelve en vendaval fino',
      'barra la horda cercana',
      'desata la lluvia doble',
    ],
    modifiers: ['sin perder ritmo', 'en giro limpio', 'hasta barrer todo', 'con gracia letal', 'en círculo cerrado'],
    shortPairs: ['giro fino', 'ciclón vivo', 'danza doble', 'espiral ágil', 'lluvia fina'],
    releaseWords: ['envuelve', 'gira', 'siega', 'remolino', 'danza'],
  },
  {
    id: 'titan_earth',
    effectKind: 'slam',
    color: '#a8a29e',
    statusId: 'stun',
    roots: [
      { word: 'Rugido Titánico', g: 'm' },
      { word: 'Yunque de Piedra', g: 'm' },
      { word: 'Puño del Coloso', g: 'm' },
      { word: 'Fractura Sísmica', g: 'f' },
      { word: 'Maza de Runa', g: 'f' },
    ],
    nouns: [
      { word: 'Impacto', g: 'm' },
      { word: 'Martillo', g: 'm' },
      { word: 'Rugido', g: 'm' },
      { word: 'Fractura', g: 'f' },
      { word: 'Maza', g: 'f' },
      { word: 'Grieta', g: 'f' },
    ],
    legends: ['de Godfrey', 'de Atlas', 'de Guts', 'del Gigante', 'de Hefesto', 'de la Montaña'],
    schoolTag: 'Senda del Coloso',
    openers: [
      'Peso antiguo de la roca',
      'Fuerza bruta de la cima',
      'Sangre firme del gigante',
      'Presión sorda de la piedra',
      'Vigor pesado de mis brazos',
      'Juramento duro del yunque',
    ],
    contexts: [
      'sobre la corteza seca',
      'bajo el eco de los montes',
      'en la grieta abierta',
      'contra el suelo firme',
      'entre bloques de granito',
    ],
    bridges: [
      'reúne todo el peso propio',
      'haz que la tierra ceda',
      'descarga el impacto seco',
      'quiebra el equilibrio ajeno',
    ],
    actions: [
      'hunde el mazo con fuerza',
      'sacude el piso entero',
      'abre grietas bajo pies',
      'aplasta toda resistencia',
      'derrumba a quien rodea',
    ],
    modifiers: ['con peso brutal', 'sin piedad alguna', 'hasta hacer temblar', 'de un golpe', 'con puño duro'],
    shortPairs: ['puño duro', 'roca viva', 'golpe seco', 'yunque vivo', 'furia grave'],
    releaseWords: ['aplasta', 'quiebra', 'tiembla', 'derrumba', 'hunde'],
  },
  {
    id: 'avalon_aegis',
    effectKind: 'shield',
    color: '#60a5fa',
    statusId: 'shield',
    roots: [
      { word: 'Manto de Avalon', g: 'm' },
      { word: 'Coraza Valquiria', g: 'f' },
      { word: 'Baluarte Real', g: 'm' },
      { word: 'Guardia de Mitril', g: 'f' },
      { word: 'Sello Inmortal', g: 'm' },
    ],
    nouns: [
      { word: 'Baluarte', g: 'm' },
      { word: 'Bastión', g: 'm' },
      { word: 'Broquel', g: 'm' },
      { word: 'Muralla', g: 'f' },
      { word: 'Coraza', g: 'f' },
      { word: 'Guardia', g: 'f' },
    ],
    legends: ['de Arturo', 'de Juana', 'de Brigitta', 'del Templario', 'de los Guardianes', 'de Camelot'],
    schoolTag: 'Orden del Bastión',
    openers: [
      'Voto eterno del protector',
      'Armadura firme del espíritu',
      'Luz serena del juramento',
      'Acero templado en vigilia',
      'Firmeza pura del corazón',
      'Custodia limpia de mi sangre',
    ],
    contexts: [
      'frente a cualquier asedio',
      'entre flechas y sombras',
      'bajo el estandarte blanco',
      'ante el rugido enemigo',
      'en la primera línea',
    ],
    bridges: [
      'cierra cada brecha abierta',
      'alza el muro invisible',
      'vuelve la piel invencible',
      'sostiene al cuerpo entero',
    ],
    actions: [
      'forma un muro de plata',
      'bloquea el daño venidero',
      'cubra mi pecho de acero',
      'rechaza el golpe enemigo',
      'blinda toda mi postura',
    ],
    modifiers: ['sin retroceder', 'firme como roca', 'hasta el amanecer', 'con honor puro', 'a toda costa'],
    shortPairs: ['fe firme', 'piel dura', 'manto azul', 'voto puro', 'guardia alta'],
    releaseWords: ['blinda', 'resiste', 'defiende', 'sostiene', 'guarda'],
  },
  {
    id: 'vorpal_dragoon',
    effectKind: 'dash_strike',
    color: '#2dd4bf',
    roots: [
      { word: 'Estocada Vorpal', g: 'f' },
      { word: 'Salto Dragontino', g: 'm' },
      { word: 'Colmillo Real', g: 'm' },
      { word: 'Pica Celestial', g: 'f' },
      { word: 'Lanza del Alba', g: 'f' },
    ],
    nouns: [
      { word: 'Salto', g: 'm' },
      { word: 'Colmillo', g: 'm' },
      { word: 'Asalto', g: 'm' },
      { word: 'Estocada', g: 'f' },
      { word: 'Embestida', g: 'f' },
      { word: 'Pica', g: 'f' },
    ],
    legends: ['de Kain', 'de Bahamut', 'de Cu Chulainn', 'de Ornstein', 'del Dragón Azul', 'de Longinus'],
    schoolTag: 'Arte Dragontino',
    openers: [
      'Punta afilada de la lanza',
      'Vuelo alto del dragontino',
      'Impulso seco de la pica',
      'Mirada fija en el blanco',
      'Aliento veloz del halcón',
      'Furia recta de la estocada',
    ],
    contexts: [
      'desde lo alto del salto',
      'a través de la bruma',
      'frente al pecho descubierto',
      'entre escamas y viento',
      'en caída vertical',
    ],
    bridges: [
      'alinea brazo y horizonte',
      'perfora la coraza dura',
      'convierte el salto en rayo',
      'clava el acero profundo',
    ],
    actions: [
      'perfora la línea enemiga',
      'atraviesa escudo y hueso',
      'cae como lanza celeste',
      'busca el punto vital',
      'embiste con punta firme',
    ],
    modifiers: ['sin desviarse', 'de un solo trazo', 'con tiro certero', 'directo al centro', 'hasta el fondo'],
    shortPairs: ['punta recta', 'vuelo alto', 'tiro fijo', 'salto duro', 'lanza azul'],
    releaseWords: ['perfora', 'atraviesa', 'clava', 'embiste', 'acierta'],
  },
  {
    id: 'void_blade',
    effectKind: 'wave',
    color: '#c084fc',
    roots: [
      { word: 'Filo Dimensional', g: 'm' },
      { word: 'Grieta Negra', g: 'f' },
      { word: 'Corte del Abismo', g: 'm' },
      { word: 'Sombra Partida', g: 'f' },
      { word: 'Hoja Silenciosa', g: 'f' },
    ],
    nouns: [
      { word: 'Filo', g: 'm' },
      { word: 'Desgarro', g: 'm' },
      { word: 'Trazo', g: 'm' },
      { word: 'Brecha', g: 'f' },
      { word: 'Sombra', g: 'f' },
      { word: 'Cisura', g: 'f' },
    ],
    legends: ['de Vergil', 'de Ainz', 'del Vacío', 'de Artorias', 'de Yami', 'del Abismo'],
    schoolTag: 'Senda Dimensional',
    openers: [
      'Oscuridad quieta de mi vaina',
      'Hilo delgado del espacio',
      'Eco callado de la nada',
      'Tinta nocturna sobre el filo',
      'Frontera invisible del aire',
      'Suspiro frío de otra era',
    ],
    contexts: [
      'donde se dobla la distancia',
      'entre pliegues del vacío',
      'más allá del alcance común',
      'en el borde de la sombra',
      'sin tocar el suelo',
    ],
    bridges: [
      'rasga el tejido del aire',
      'abre una brecha oscura',
      'extiende la grieta negra',
      'borra lo que se interpone',
    ],
    actions: [
      'divide el espacio frontal',
      'lanza un corte invisible',
      'rasga la defensa lejana',
      'abre el vacío en arco',
      'parte el velo distante',
    ],
    modifiers: ['en silencio total', 'de un trazo limpio', 'sin dejar rastro', 'más allá', 'en un suspiro'],
    shortPairs: ['corte negro', 'rasgo puro', 'grieta fría', 'filo quieto', 'trazo oscuro'],
    releaseWords: ['rasga', 'divide', 'desgarra', 'abre', 'borra'],
  },
];

const VANGUARD_DOMAINS: DomainTheme[] = [
  {
    id: 'iron_maiden_taunt',
    effectKind: 'slam',
    color: '#ef4444',
    statusId: 'taunt',
    tauntDuration: 6.5,
    pullRadius: 195,
    armorScale: 0.75,
    roots: [
      { word: 'Prisión de Hierro', g: 'f' },
      { word: 'Dama de Acero', g: 'f' },
      { word: 'Escudo de Ira', g: 'm' },
      { word: 'Rugido del Guardián', g: 'm' },
      { word: 'Grito del Acorazado', g: 'm' },
    ],
    nouns: [
      { word: 'Desafío', g: 'm' },
      { word: 'Clamor', g: 'm' },
      { word: 'Cerco', g: 'm' },
      { word: 'Jaula', g: 'f' },
      { word: 'Provocación', g: 'f' },
      { word: 'Furia', g: 'f' },
    ],
    legends: ['de Naofumi', 'de Maple', 'de Reinhardt', 'de Havel', 'de Braum', 'del Baluarte'],
    schoolTag: 'Arte de Provocación',
    openers: [
      'Estandarte pesado del frente',
      'Voz profunda tras el yelmo',
      'Reto firme del escudo torre',
      'Llama oscura de la guardia',
      'Golpe rítmico sobre mi pecho',
      'Autoridad absoluta del muro',
    ],
    contexts: [
      'ante toda la horda hostil',
      'en primera línea cerrada',
      'rodeado de bestias fieras',
      'llamando cada mirada enemiga',
      'protegiendo a los aliados atrás',
    ],
    bridges: [
      'desvía toda amenaza hacia mí',
      'atrapa el foco de los monstruos',
      'doblega la atención rival',
      'atrae cada golpe sin escape',
    ],
    actions: [
      'reclama todo el odio junto',
      'arrastra a la fila enemiga',
      'obliga a atacar mi coraza',
      'encierra su furia conmigo',
      'desafía a la manada entera',
    ],
    modifiers: ['sin dejar que escapen', 'hacia mi escudo', 'como imán vivo', 'con voz firme', 'aquí mismo'],
    shortPairs: ['reto firme', 'odio mío', 'mira acá', 'furia mía', 'frente alto'],
    releaseWords: ['provoca', 'desafía', 'reclama', 'atrae', 'encierra'],
  },
  {
    id: 'lord_camelot_wall',
    effectKind: 'shield',
    color: '#fbbf24',
    statusId: 'fortify',
    tauntDuration: 5.5,
    armorScale: 0.5,
    roots: [
      { word: 'Bastión Móvil', g: 'm' },
      { word: 'Muro Inquebrantable', g: 'm' },
      { word: 'Fortaleza Rodante', g: 'f' },
      { word: 'Coraza de Mitril', g: 'f' },
      { word: 'Égida de Diamante', g: 'f' },
    ],
    nouns: [
      { word: 'Muro', g: 'm' },
      { word: 'Refugio', g: 'm' },
      { word: 'Pabellón', g: 'm' },
      { word: 'Coraza', g: 'f' },
      { word: 'Muralla', g: 'f' },
      { word: 'Cúpula', g: 'f' },
    ],
    legends: ['de Mash', 'de Albedo', 'de Darkness', 'de Leona', 'de Ornn', 'de la Ciudadela'],
    schoolTag: 'Doctrina de Bastión',
    openers: [
      'Acero grueso de doble temple',
      'Juramento sordo de la torre',
      'Placas remachadas en gloria',
      'Voluntad sólida como basalto',
      'Resistencia pura del yunque',
      'Sombra protectora del titán',
    ],
    contexts: [
      'cuando caen mil flechas juntas',
      'bajo el asedio más feroz',
      'en el corazón del choque',
      'sin dar un paso hacia atrás',
      'sosteniendo el peso entero',
    ],
    bridges: [
      'endurece cada placa puesta',
      'cubre el cuerpo con espinas',
      'absorbe el impacto venidero',
      'vuelve la armadura impenetrable',
    ],
    actions: [
      'levanta un escudo colosal',
      'devuelve el daño recibido',
      'anula el filo adversario',
      'fortifica toda mi postura',
      'soporta la tormenta entera',
    ],
    modifiers: ['sin doblar rodilla', 'con doble coraza', 'hasta agotarlos', 'con espinas vivas', 'como piedra'],
    shortPairs: ['muro duro', 'placa firme', 'espinas vivas', 'piel férrea', 'torre alta'],
    releaseWords: ['fortifica', 'resiste', 'blinda', 'rechaza', 'soporta'],
  },
  {
    id: 'jailer_chains',
    effectKind: 'whirl',
    color: '#94a3b8',
    statusId: 'chill',
    tauntDuration: 6.0,
    pullRadius: 185,
    armorScale: 0.7,
    roots: [
      { word: 'Grilletes de Hierro', g: 'm' },
      { word: 'Lazo del Carcelero', g: 'm' },
      { word: 'Red de Eslabones', g: 'f' },
      { word: 'Cadena Pesada', g: 'f' },
      { word: 'Ancla del Abismo', g: 'f' },
    ],
    nouns: [
      { word: 'Grillete', g: 'm' },
      { word: 'Ancla', g: 'f' },
      { word: 'Eslabón', g: 'm' },
      { word: 'Cadena', g: 'f' },
      { word: 'Soga', g: 'f' },
      { word: 'Garra', g: 'f' },
    ],
    legends: ['de Thresh', 'de Nautilus', 'de Darius', 'de Kurapika', 'de Kratos', 'del Carcelero'],
    schoolTag: 'Táctica de Anclaje',
    openers: [
      'Hierro forjado en eslabones',
      'Ganchos pesados de asedio',
      'Fuerza tirante de mis brazos',
      'Cadenas frías del calabozo',
      'Eslabón templado en aceite',
      'Peso muerto del ancla vieja',
    ],
    contexts: [
      'cuando intentan rodearnos',
      'sobre el flanco abierto',
      'antes que alcancen al mago',
      'en un círculo de acero',
      'alrededor de mi guardia',
    ],
    bridges: [
      'engancha armaduras y huesos',
      'tira con peso implacable',
      'frena la huida cobarde',
      'junta a toda la patrulla',
    ],
    actions: [
      'arrastra rivales al centro',
      'ata sus pies con hierro',
      'desarma toda formación suelta',
      'acerca cada amenaza dispersa',
      'azota con cadenas girando',
    ],
    modifiers: ['hacia este punto', 'sin soltar presa', 'de un solo tirón', 'bajo mi control', 'de inmediato'],
    shortPairs: ['tira fuerte', 'hierro frío', 'ancla firme', 'presa mía', 'lazo duro'],
    releaseWords: ['arrastra', 'sujeta', 'encadena', 'jala', 'detiene'],
  },
  {
    id: 'earthshatter_maul',
    effectKind: 'slam',
    color: '#f59e0b',
    statusId: 'stun',
    tauntDuration: 5.5,
    armorScale: 0.95,
    roots: [
      { word: 'Mazo Tectónico', g: 'm' },
      { word: 'Martillo del Rey', g: 'm' },
      { word: 'Onda de Granito', g: 'f' },
      { word: 'Fosa del Titán', g: 'f' },
      { word: 'Quebrantatierra', g: 'm' },
    ],
    nouns: [
      { word: 'Aplastamiento', g: 'm' },
      { word: 'Mazazo', g: 'm' },
      { word: 'Seísmo', g: 'm' },
      { word: 'Sacudida', g: 'f' },
      { word: 'Hendedura', g: 'f' },
      { word: 'Maza', g: 'f' },
    ],
    legends: ['de Smough', 'de Havel', 'de Poppy', 'de Thor', 'de Aatrox', 'del Coloso'],
    schoolTag: 'Senda del Yunque',
    openers: [
      'Cabeza densa de mi mazo',
      'Gravedad ciega del acero',
      'Brazo armado en titanio',
      'Fuerza sísmica de mi escudo',
      'Masa aplastante del hierro',
      'Impacto seco de la forja',
    ],
    contexts: [
      'contra las losas del campo',
      'justo frente a la vanguardia',
      'con todo el peso de mi placa',
      'sobre la línea atacante',
      'desde lo alto de la guardia',
    ],
    bridges: [
      'convierte defensa en golpe',
      'libera el peso acumulado',
      'parte el equilibrio enemigo',
      'somete con trueno grave',
    ],
    actions: [
      'estremece toda la zona',
      'aturde a cada atacante',
      'hunde el cráter bajo pies',
      'aplasta con fuerza férrea',
      'detiene la carga enemiga',
    ],
    modifiers: ['de un solo golpe', 'con peso total', 'sin compasión', 'hasta aturdir', 'con armadura'],
    shortPairs: ['mazazo seco', 'tiembla suelo', 'peso bruto', 'golpe grave', 'roca rota'],
    releaseWords: ['aplasta', 'estremece', 'aturde', 'golpea', 'sacude'],
  },
  {
    id: 'phalanx_team_guard',
    effectKind: 'team_shield',
    color: '#38bdf8',
    statusId: 'fortify',
    tauntDuration: 6.5,
    armorScale: 0.45,
    roots: [
      { word: 'Falange Sagrada', g: 'f' },
      { word: 'Custodia de Acero', g: 'f' },
      { word: 'Pacto del Escudo', g: 'm' },
      { word: 'Velo de Placas', g: 'm' },
      { word: 'Cobertura Real', g: 'f' },
    ],
    nouns: [
      { word: 'Estandarte', g: 'm' },
      { word: 'Amparo', g: 'm' },
      { word: 'Resguardo', g: 'm' },
      { word: 'Falange', g: 'f' },
      { word: 'Custodia', g: 'f' },
      { word: 'Tutela', g: 'f' },
    ],
    legends: ['de Esparta', 'de Aegis', 'de Braum', 'de Galio', 'de Targón', 'del Capitán'],
    schoolTag: 'Formación Falange',
    openers: [
      'Juramento vivo de escolta',
      'Escudos unidos en línea',
      'Presencia noble del campeón',
      'Garantía fiel del protector',
      'Acero puesto frente al amigo',
      'Sombra ancha de mi torre',
    ],
    contexts: [
      'junto a mis compañeros cerca',
      'formando muro compartido',
      'en medio de la refriega',
      'mientras recitan los magos',
      'cubriendo toda retirada',
    ],
    bridges: [
      'reparte protección en torno',
      'absorbe golpes por el grupo',
      'enciende la guardia común',
      'toma todo el peligro encima',
    ],
    actions: [
      'cubre a todos con escudo',
      'sostiene al escuadrón firme',
      'desvía el daño del equipo',
      'blinda cuerpo y espíritu',
      'protege cada espalda aliada',
    ],
    modifiers: ['sin caer nadie', 'juntos en fila', 'bajo mi torre', 'hasta vencer', 'en unidad'],
    shortPairs: ['escudo mutuo', 'fila cerrada', 'cubro atrás', 'nadie cae', 'pacto fiel'],
    releaseWords: ['protege', 'cubre', 'resguarda', 'custodia', 'ampare'],
  },
  {
    id: 'juggernaut_charge',
    effectKind: 'dash_strike',
    color: '#cbd5e1',
    statusId: 'taunt',
    tauntDuration: 5.5,
    armorScale: 0.8,
    roots: [
      { word: 'Ariete Blindado', g: 'm' },
      { word: 'Carga del Toro', g: 'f' },
      { word: 'Embestida de Hierro', g: 'f' },
      { word: 'Locomotora Férrea', g: 'f' },
      { word: 'Asalto Acorazado', g: 'm' },
    ],
    nouns: [
      { word: 'Ariete', g: 'm' },
      { word: 'Choque', g: 'm' },
      { word: 'Avance', g: 'm' },
      { word: 'Embestida', g: 'f' },
      { word: 'Carga', g: 'f' },
      { word: 'Arremetida', g: 'f' },
    ],
    legends: ['de Sion', 'de Reinhardt', 'de Sejuani', 'de Tauro', 'del Blindado', 'de Hierro'],
    schoolTag: 'Carga de Ariete',
    openers: [
      'Peso imparable en carrera',
      'Escudo al frente como proa',
      'Paso pesado que acelera',
      'Coraza lanzada sin freno',
      'Furia blindada del tanque',
      'Hombro cubierto en metal',
    ],
    contexts: [
      'abriendo paso entre filas',
      'directo al centro enemigo',
      'interceptando al agresor',
      'rompiendo el cerco hostil',
      'sin frenar ante nada',
    ],
    bridges: [
      'arrolla todo obstáculo débil',
      'intercepta el golpe ajeno',
      'lleva el combate al frente',
      'impone mi presencia física',
    ],
    actions: [
      'embiste con escudo delante',
      'rompe la vanguardia rival',
      'choca con peso de acero',
      'atrae a quienes arrolla',
      'abre brecha blindada',
    ],
    modifiers: ['de frente limpio', 'con peso férreo', 'sin frenar nada', 'como ariete', 'al choque'],
    shortPairs: ['ariete vivo', 'choque duro', 'paso férreo', 'toro blindado', 'carga alta'],
    releaseWords: ['embiste', 'arrolla', 'choca', 'rompe', 'avanza'],
  },
];

const MAGE_DOMAINS: DomainTheme[] = [
  {
    id: 'zoltraak_arcane',
    effectKind: 'bolt',
    color: '#38bdf8',
    roots: [
      { word: 'Zoltraak Blanco', g: 'm' },
      { word: 'Rayo Perforante', g: 'm' },
      { word: 'Flecha Etérea', g: 'f' },
      { word: 'Lluvia Astral', g: 'f' },
      { word: 'Pulso Arcano', g: 'm' },
    ],
    nouns: [
      { word: 'Dardo', g: 'm' },
      { word: 'Pulso', g: 'm' },
      { word: 'Proyectil', g: 'm' },
      { word: 'Flecha', g: 'f' },
      { word: 'Estela', g: 'f' },
      { word: 'Saeta', g: 'f' },
    ],
    legends: ['de Frieren', 'de Flamme', 'de Merlín', 'de Licht', 'del Archimago', 'de los Sabios'],
    schoolTag: 'Hechicería Pura',
    openers: [
      'Maná condensado en mi mano',
      'Hilo brillante del éter puro',
      'Fórmula antigua de ataque',
      'Corriente limpia de energía',
      'Chispa blanca de cristal',
      'Voluntad exacta del mago',
    ],
    contexts: [
      'en línea recta y limpia',
      'sin dispersión alguna',
      'a través del campo abierto',
      'desde la punta de mis dedos',
      'en forma de lanza blanca',
    ],
    bridges: [
      'afina la densidad mágica',
      'enfoca toda la presión',
      'atraviesa toda barrera débil',
      'dispara el haz concentrado',
    ],
    actions: [
      'perfora al blanco elegido',
      'dispara energía concentrada',
      'cruza el aire velozmente',
      'rompe la guardia mágica',
      'impacta con luz pura',
    ],
    modifiers: ['al instante mismo', 'sin desviación', 'con pulso exacto', 'a máxima velocidad', 'sin piedad'],
    shortPairs: ['haz blanco', 'tiro puro', 'éter fino', 'luz recta', 'dardo claro'],
    releaseWords: ['perfora', 'dispara', 'impacta', 'atraviesa', 'fulmina'],
  },
  {
    id: 'absolute_zero',
    effectKind: 'lance',
    color: '#bae6fd',
    statusId: 'chill',
    roots: [
      { word: 'Cero Absoluto', g: 'm' },
      { word: 'Polvo de Diamante', g: 'm' },
      { word: 'Aguja de Zafiro', g: 'f' },
      { word: 'Glaciar Silencioso', g: 'm' },
      { word: 'Lágrima Boreal', g: 'f' },
    ],
    nouns: [
      { word: 'Glaciar', g: 'm' },
      { word: 'Cristal', g: 'm' },
      { word: 'Témpano', g: 'm' },
      { word: 'Aguja', g: 'f' },
      { word: 'Ventisca', g: 'f' },
      { word: 'Escarcha', g: 'f' },
    ],
    legends: ['de Shiva', 'de Camus', 'de Esdeath', 'de Rukia', 'de Gray', 'del Norte'],
    schoolTag: 'Magia Glacial',
    openers: [
      'Escarcha dormida del polo',
      'Aliento quieto del invierno',
      'Cristal antiguo de las nieves',
      'Silencio blanco de la tundra',
      'Suspiro helado del norte',
      'Corazón frío del glaciar',
    ],
    contexts: [
      'congelando cada gota viva',
      'entre cristales azulados',
      'bajo la ventisca blanca',
      'donde se detiene el tiempo',
      'sobre la escarcha brillante',
    ],
    bridges: [
      'detén el movimiento cercano',
      'endurece el vapor en lanza',
      'apaga el calor enemigo',
      'convierte el aire en vidrio',
    ],
    actions: [
      'clava agujas de frío',
      'hiela la sangre rival',
      'lanza témpanos afilados',
      'encierra en hielo sólido',
      'congela todo al paso',
    ],
    modifiers: ['bajo cero grados', 'sin calor alguno', 'en quietud blanca', 'hasta inmovilizar', 'con frío puro'],
    shortPairs: ['frío quieto', 'aguja azul', 'escarcha viva', 'nieve dura', 'cristal frío'],
    releaseWords: ['congela', 'hiela', 'cristaliza', 'detiene', 'azota'],
  },
  {
    id: 'crimson_explosion',
    effectKind: 'fireball',
    color: '#f97316',
    statusId: 'burn',
    roots: [
      { word: 'Nova Bermellón', g: 'f' },
      { word: 'Aliento de Ifrit', g: 'm' },
      { word: 'Vollzanbel Rojo', g: 'm' },
      { word: 'Esfera Escarlata', g: 'f' },
      { word: 'Infierno Carmesí', g: 'm' },
    ],
    nouns: [
      { word: 'Piroclasto', g: 'm' },
      { word: 'Estallido', g: 'm' },
      { word: 'Brasero', g: 'm' },
      { word: 'Flama', g: 'f' },
      { word: 'Explosión', g: 'f' },
      { word: 'Esfera', g: 'f' },
    ],
    legends: ['de Megumin', 'de Natsu', 'de Ifrit', 'de Roy', 'de Lina', 'del Volcán'],
    schoolTag: 'Piroteurgia',
    openers: [
      'Brasa profunda del núcleo',
      'Furia roja de la caldera',
      'Aliento ardiente del dragón',
      'Chispa voraz del infierno',
      'Llama hambrienta de batalla',
      'Sol cautivo en mi palma',
    ],
    contexts: [
      'devorando todo el oxígeno',
      'entre remolinos de humo',
      'bajo un cielo enrojecido',
      'sobre tierra resquebrajada',
      'en el corazón del estallido',
    ],
    bridges: [
      'comprime el calor extremo',
      'desborda el círculo mágico',
      'enciende la tormenta roja',
      'eleva la temperatura al límite',
    ],
    actions: [
      'estalla en fuego cegador',
      'calcina el suelo entero',
      'devora la horda en llamas',
      'arroja el globo ardiente',
      'reduce la zona a brasa',
    ],
    modifiers: ['en gran estallido', 'sin dejar ceniza', 'con rugido rojo', 'hasta el horizonte', 'ahora mismo'],
    shortPairs: ['fuego rojo', 'sol vivo', 'brasa alta', 'flama viva', 'calor puro'],
    releaseWords: ['estalla', 'calcina', 'arde', 'explota', 'devora'],
  },
  {
    id: 'judradjim_storm',
    effectKind: 'chain',
    color: '#fde047',
    roots: [
      { word: 'Judradjim Eléctrico', g: 'm' },
      { word: 'Juicio de Ramuh', g: 'm' },
      { word: 'Lanza de Zeus', g: 'f' },
      { word: 'Cumulonimbus', g: 'm' },
      { word: 'Tempestad Voltaica', g: 'f' },
    ],
    nouns: [
      { word: 'Relámpago', g: 'm' },
      { word: 'Trueno', g: 'm' },
      { word: 'Arco', g: 'm' },
      { word: 'Descarga', g: 'f' },
      { word: 'Tormenta', g: 'f' },
      { word: 'Centella', g: 'f' },
    ],
    legends: ['de Enel', 'de Laxus', 'de Ramuh', 'de Indra', 'de Sasuke', 'de Misaka'],
    schoolTag: 'Electromancia',
    openers: [
      'Nube cargada de estática',
      'Coro eléctrico de la altura',
      'Chispa dorada entre mis dedos',
      'Tensión viva en la atmósfera',
      'Cántico alto del relámpago',
      'Furia rápida del firmamento',
    ],
    contexts: [
      'saltando de cuerpo en cuerpo',
      'bajo un cielo encapotado',
      'entre nubarrones oscuros',
      'con estruendo ensordecedor',
      'como serpiente luminosa',
    ],
    bridges: [
      'desata la carga acumulada',
      'enlaza cada objetivo próximo',
      'abre el cielo tempestuoso',
      'multiplica el arco eléctrico',
    ],
    actions: [
      'salta entre los rivales',
      'electrocuta la formación',
      'descarga el rayo en cadena',
      'ilumina todo en relámpagos',
      'golpea desde las alturas',
    ],
    modifiers: ['en un destello', 'sin dejar escape', 'de golpe seco', 'a velocidad luz', 'con estruendo'],
    shortPairs: ['arco alto', 'chispa viva', 'cielo vivo', 'carga alta', 'pulso áureo'],
    releaseWords: ['fulmina', 'descarga', 'electrocuta', 'truena', 'ilumina'],
  },
  {
    id: 'event_horizon',
    effectKind: 'gravity',
    color: '#c084fc',
    roots: [
      { word: 'Horizonte Negro', g: 'm' },
      { word: 'Chibaku Oscuro', g: 'm' },
      { word: 'Pozo Abisal', g: 'm' },
      { word: 'Prisión Astral', g: 'f' },
      { word: 'Órbita Cerrada', g: 'f' },
    ],
    nouns: [
      { word: 'Vórtice', g: 'm' },
      { word: 'Colapso', g: 'm' },
      { word: 'Abismo', g: 'm' },
      { word: 'Prisión', g: 'f' },
      { word: 'Órbita', g: 'f' },
      { word: 'Esfera', g: 'f' },
    ],
    legends: ['de Pain', 'de Fujitora', 'de Dante', 'de Gojo', 'de Salomón', 'del Vacío'],
    schoolTag: 'Magia Espacial',
    openers: [
      'Masa invisible del cosmos',
      'Silencio denso del agujero',
      'Curvatura oscura del tiempo',
      'Atracción muda del centro',
      'Peso secreto de las estrellas',
      'Sombra compacta del éter',
    ],
    contexts: [
      'doblando la luz cercana',
      'en el centro de la espiral',
      'sin sonido ni aire',
      'atrayendo polvo y roca',
      'donde todo cae hacia dentro',
    ],
    bridges: [
      'concentra mil toneladas aquí',
      'colapsa el espacio inmediato',
      'sella cualquier vía de huida',
      'arrastra todo al núcleo',
    ],
    actions: [
      'atrae y comprime rivales',
      'aplasta contra el pavimento',
      'encierra en esfera oscura',
      'devora la fuerza enemiga',
      'hunde el centro elegido',
    ],
    modifiers: ['sin escapatoria', 'con peso infinito', 'hacia el centro', 'en silencio denso', 'hasta quebrar'],
    shortPairs: ['peso negro', 'centro denso', 'pozo mudo', 'nudo oscuro', 'fosa astral'],
    releaseWords: ['aplasta', 'colapsa', 'atrae', 'hunde', 'encierra'],
  },
  {
    id: 'urano_metria',
    effectKind: 'meteor',
    color: '#f43f5e',
    statusId: 'burn',
    roots: [
      { word: 'Urano Metria', g: 'f' },
      { word: 'Caída Celestial', g: 'f' },
      { word: 'Fulgor Estelar', g: 'm' },
      { word: 'Astro Caído', g: 'm' },
      { word: 'Última Real', g: 'f' },
    ],
    nouns: [
      { word: 'Meteoro', g: 'm' },
      { word: 'Cometa', g: 'm' },
      { word: 'Cataclismo', g: 'm' },
      { word: 'Caída', g: 'f' },
      { word: 'Estrella', g: 'f' },
      { word: 'Ruina', g: 'f' },
    ],
    legends: ['de Bahamut', 'de Lucy', 'de Madara', 'de Zhongli', 'de Radahn', 'de Jellal'],
    schoolTag: 'Astronomancia Suprema',
    openers: [
      'Ochenta y ocho constelaciones',
      'Bóveda antigua del cosmos',
      'Astros dormidos en lo alto',
      'Roca encendida del espacio',
      'Coro lejano de los planetas',
      'Luz caída desde el cielo',
    ],
    contexts: [
      'rompiendo las nubes altas',
      'con estela de fuego vivo',
      'sobre el valle tembloroso',
      'en descenso imparable',
      'marcando el fin del ciclo',
    ],
    bridges: [
      'respondan al cálculo estelar',
      'precipiten el astro gigante',
      'abran la puerta celestial',
      'suelten la furia cósmica',
    ],
    actions: [
      'caiga la estrella encendida',
      'borra el campo en impacto',
      'destruye el suelo entero',
      'desciende en llama blanca',
      'sella el destino abajo',
    ],
    modifiers: ['con gloria total', 'sin piedad terrestre', 'como juicio final', 'ante los astros', 'sobre todos'],
    shortPairs: ['astro vivo', 'cielo cae', 'luz final', 'roca ardiente', 'fin astral'],
    releaseWords: ['desciende', 'destruye', 'aniquila', 'impacta', 'condena'],
  },
  {
    id: 'leviathan_tide',
    effectKind: 'lance',
    color: '#22d3ee',
    statusId: 'chill',
    roots: [
      { word: 'Maremoto Azul', g: 'm' },
      { word: 'Vórtice Marino', g: 'm' },
      { word: 'Lanza Abisal', g: 'f' },
      { word: 'Canto de Ondina', g: 'm' },
      { word: 'Prisión Líquida', g: 'f' },
    ],
    nouns: [
      { word: 'Maremoto', g: 'm' },
      { word: 'Torrente', g: 'm' },
      { word: 'Caudal', g: 'm' },
      { word: 'Oleada', g: 'f' },
      { word: 'Marea', g: 'f' },
      { word: 'Cascada', g: 'f' },
    ],
    legends: ['de Leviatán', 'de Poseidón', 'de Juvia', 'de Kisame', 'de Tobirama', 'del Océano'],
    schoolTag: 'Hidromancia',
    openers: [
      'Marea oculta de los mares',
      'Corriente honda del abismo',
      'Presión azul de las olas',
      'Rugido líquido del océano',
      'Velo claro del agua viva',
      'Espuma brava de tormenta',
    ],
    contexts: [
      'barriendo la arena seca',
      'en oleada repentina',
      'bajo el peso del mar',
      'con corriente imparable',
      'entre bruma y rocío',
    ],
    bridges: [
      'reúne el cauce profundo',
      'lanza la ola afilada',
      'cubre el paso enemigo',
      'golpea como marejada',
    ],
    actions: [
      'arroja un chorro cortante',
      'arrasa la línea frontal',
      'enfría el ímpetu rival',
      'golpea con ola densa',
      'sumerge al adversario',
    ],
    modifiers: ['sin pausa alguna', 'con presión azul', 'como río bravo', 'de golpe', 'hasta barrer'],
    shortPairs: ['ola dura', 'mar bravo', 'chorro azul', 'agua viva', 'marea alta'],
    releaseWords: ['sumerge', 'arrasa', 'azota', 'inunda', 'enfría'],
  },
  {
    id: 'fairy_law_ray',
    effectKind: 'chain',
    color: '#fef08a',
    roots: [
      { word: 'Ley de Hadas', g: 'f' },
      { word: 'Destello Dorado', g: 'm' },
      { word: 'Veredicto Astral', g: 'm' },
      { word: 'Aurora Arcana', g: 'f' },
      { word: 'Red Luminosa', g: 'f' },
    ],
    nouns: [
      { word: 'Fulgor', g: 'm' },
      { word: 'Veredicto', g: 'm' },
      { word: 'Resplandor', g: 'm' },
      { word: 'Aurora', g: 'f' },
      { word: 'Centella', g: 'f' },
      { word: 'Sentencia', g: 'f' },
    ],
    legends: ['de Mavis', 'de Makarov', 'de Lux', 'de Patri', 'de Serafina', 'del Éter'],
    schoolTag: 'Teúrgia Luminosa',
    openers: [
      'Claridad pura del juicio',
      'Luz dorada que distingue',
      'Rayo sereno del juramento',
      'Resplandor limpio del alma',
      'Clarín luminoso del alba',
      'Centella justa del cielo',
    ],
    contexts: [
      'distinguiendo amigo de sombra',
      'sobre todo el horizonte',
      'entre haces dorados',
      'en silencio reverente',
      'bañando el campo entero',
    ],
    bridges: [
      'revela lo oculto aquí',
      'juzga a todo adversario',
      'extiende la red dorada',
      'ilumina cada rincón',
    ],
    actions: [
      'castiga solo al enemigo',
      'barre la oscuridad junta',
      'enlaza con luz dorada',
      'disipa toda amenaza',
      'brilla con fuerza pura',
    ],
    modifiers: ['sin error alguno', 'con justicia clara', 'en paz firme', 'para todos', 'al instante'],
    shortPairs: ['ley clara', 'haz áureo', 'faro justo', 'luz pura', 'sello claro'],
    releaseWords: ['juzga', 'ilumina', 'disipa', 'brilla', 'vence'],
  },
  {
    id: 'solar_inferno_beam',
    effectKind: 'beam_fire',
    color: '#fb923c',
    isChanneled: true,
    manaPerSec: 15,
    tickRate: 0.28,
    statusId: 'burn',
    roots: [
      { word: 'Rayo Solar', g: 'm' },
      { word: 'Torrente Ígneo', g: 'm' },
      { word: 'Llama Continua', g: 'f' },
      { word: 'Lanza Ardiente', g: 'f' },
      { word: 'Hálito Carmesí', g: 'm' },
    ],
    nouns: [
      { word: 'Rayo', g: 'm' },
      { word: 'Torrente', g: 'm' },
      { word: 'Haz', g: 'm' },
      { word: 'Flama', g: 'f' },
      { word: 'Corriente', g: 'f' },
      { word: 'Brisa', g: 'f' },
    ],
    legends: ['de Ifrit', 'de Natsu', 'de Prometeo', 'del Dragón', 'de Escanor', 'del Sol'],
    schoolTag: 'Canalización Ígnea',
    openers: [
      'Fuego constante de la fragua',
      'Llama continua en mi palma',
      'Calor intenso del núcleo',
      'Torrente vivo de brasas',
      'Aliento sostenido de fuego',
      'Corriente ardiente de sol',
    ],
    contexts: [
      'ardiendo frente a mi mira',
      'sin apagar su intensidad',
      'a lo largo del horizonte',
      'con furia ininterrumpida',
      'entre chispas encendidas',
    ],
    bridges: [
      'proyecta un haz continuo',
      'derrama llamas sin descanso',
      'sostiene el río incandescente',
      'quema cuanto cruza el paso',
    ],
    actions: [
      'incinera en línea continua',
      'abrasa sin pausa alguna',
      'calcina al objetivo fijado',
      'envuelve en fuego sostenido',
      'devora con flujo constante',
    ],
    modifiers: ['mientras dure el maná', 'sin interrupción', 'en flujo vivo', 'hasta reducirlo', 'al frente'],
    shortPairs: ['haz ígneo', 'fuego vivo', 'rayo rojo', 'flujo ardiente', 'llama firme'],
    releaseWords: ['incinera', 'abrasa', 'calcina', 'arde', 'quema'],
  },
  {
    id: 'boreal_beam_channel',
    effectKind: 'beam_ice',
    color: '#7dd3fc',
    isChanneled: true,
    manaPerSec: 13,
    tickRate: 0.28,
    statusId: 'chill',
    roots: [
      { word: 'Rayo Boreal', g: 'm' },
      { word: 'Corriente Glacial', g: 'f' },
      { word: 'Viento Polar', g: 'm' },
      { word: 'Haz de Zafiro', g: 'm' },
      { word: 'Aliento Invernal', g: 'm' },
    ],
    nouns: [
      { word: 'Rayo', g: 'm' },
      { word: 'Haz', g: 'm' },
      { word: 'Caudal', g: 'm' },
      { word: 'Ventisca', g: 'f' },
      { word: 'Escarcha', g: 'f' },
      { word: 'Corriente', g: 'f' },
    ],
    legends: ['de Shiva', 'de Esdeath', 'de Camus', 'del Norte', 'de Boreas', 'del Glaciar'],
    schoolTag: 'Canalización Glacial',
    openers: [
      'Brisa continua del invierno',
      'Frío sostenido de los polos',
      'Escarcha constante en mis manos',
      'Corriente helada sin fin',
      'Aliento azul del glaciar',
      'Ventisca recta del norte',
    ],
    contexts: [
      'congelando todo en línea',
      'entre cristales flotantes',
      'sin perder frialdad alguna',
      'bajo un silencio blanco',
      'hacia el blanco elegido',
    ],
    bridges: [
      'mantiene el flujo helado',
      'cristaliza el aire frontal',
      'derrama frío incesante',
      'congela cada movimiento',
    ],
    actions: [
      'hiela sin pausa alguna',
      'cubre de escarcha continua',
      'paraliza al blanco aéreo',
      'azota con frío sostenido',
      'cristaliza todo al frente',
    ],
    modifiers: ['mientras dure el frío', 'sin descanso', 'en flujo azul', 'hasta helar', 'en línea'],
    shortPairs: ['haz helado', 'frío continuo', 'viento azul', 'rayo frío', 'flujo polar'],
    releaseWords: ['congela', 'hiela', 'cristaliza', 'enfría', 'detiene'],
  },
  {
    id: 'venom_plague',
    effectKind: 'bolt',
    color: '#4ade80',
    element: 'poison',
    statusId: 'poison',
    roots: [
      { word: 'Dardo Tóxico', g: 'm' },
      { word: 'Plaga Esmeralda', g: 'f' },
      { word: 'Miasma Oscuro', g: 'm' },
      { word: 'Colmillo Ácido', g: 'm' },
      { word: 'Veneno Carmesí', g: 'm' },
    ],
    nouns: [
      { word: 'Veneno', g: 'm' },
      { word: 'Ácido', g: 'm' },
      { word: 'Miasma', g: 'm' },
      { word: 'Toxina', g: 'f' },
      { word: 'Plaga', g: 'f' },
      { word: 'Ponzoña', g: 'f' },
    ],
    legends: ['de Hydra', 'de Orochimaru', 'de Viper', 'de Nurgle', 'de Medusa', 'del Pantano'],
    schoolTag: 'Alquimia Venenosa',
    openers: [
      'Gota viva de toxina pura',
      'Niebla densa del pantano',
      'Sangre ácida de serpiente',
      'Miasma verde de las sombras',
      'Esencia amarga de raíz',
      'Espora oscura de la ciénaga',
    ],
    contexts: [
      'corroyendo armadura y carne',
      'entre vapores esmeralda',
      'debilitando cada fibra',
      'directo al blanco enemigo',
      'con efecto persistente',
    ],
    bridges: [
      'concentra el veneno líquido',
      'impregna el proyectil oscuro',
      'disuelve toda resistencia',
      'libera la plaga silente',
    ],
    actions: [
      'envenena de forma continua',
      'inyecta ácido corrosivo',
      'extiende la toxina verde',
      'consume poco a poco al rival',
      'marca con veneno mortal',
    ],
    modifiers: ['sin darle respiro', 'gota a gota', 'con ardor verde', 'hasta debilitar', 'al instante'],
    shortPairs: ['veneno vivo', 'ácido verde', 'gota mortal', 'plaga pura', 'toxina fiel'],
    releaseWords: ['envenena', 'corroe', 'contagia', 'intoxica', 'consume'],
  },
  {
    id: 'thunder_paralysis',
    effectKind: 'chain',
    color: '#facc15',
    element: 'lightning',
    statusId: 'stun',
    roots: [
      { word: 'Chidori Paralizante', g: 'm' },
      { word: 'Arco Aturdidor', g: 'm' },
      { word: 'Sello Voltaico', g: 'm' },
      { word: 'Red Eléctrica', g: 'f' },
      { word: 'Pulso Neural', g: 'm' },
    ],
    nouns: [
      { word: 'Choque', g: 'm' },
      { word: 'Espasmo', g: 'm' },
      { word: 'Rayo', g: 'm' },
      { word: 'Parálisis', g: 'f' },
      { word: 'Chispa', g: 'f' },
      { word: 'Sacudida', g: 'f' },
    ],
    legends: ['de Kakashi', 'de Killua', 'de Mikoto', 'de Thor', 'de Tesla', 'del Trueno'],
    schoolTag: 'Alta Tensión',
    openers: [
      'Carga súbita de alto voltaje',
      'Chispa blanca que paraliza',
      'Relámpago seco en mi mano',
      'Pulso eléctrico de choque',
      'Arco rápido de tormenta',
      'Descarga viva del éter',
    ],
    contexts: [
      'bloqueando cada músculo',
      'saltando entre enemigos cercanos',
      'con estallido azul dorado',
      'en un parpadeo eléctrico',
      'sobre el grupo atacante',
    ],
    bridges: [
      'satura el aire de chispas',
      'frena cualquier movimiento hostil',
      'conecta el arco eléctrico',
      'descarga el pulso aturdidor',
    ],
    actions: [
      'aturde al enemigo al golpear',
      'paraliza el paso rival',
      'electrocuta en cadena rápida',
      'congela los nervios con rayo',
      'detiene el ataque enemigo',
    ],
    modifiers: ['por completo', 'en un segundo', 'sin dejar moverse', 'con voltaje puro', 'ahora'],
    shortPairs: ['alto voltaje', 'rayo seco', 'choque azul', 'arco vivo', 'chispa dura'],
    releaseWords: ['paraliza', 'aturde', 'detiene', 'electrocuta', 'frena'],
  },
];

const HEALER_DOMAINS: DomainTheme[] = [
  {
    id: 'ambrosia_spring',
    effectKind: 'heal',
    color: '#34d399',
    roots: [
      { word: 'Rocío de Ambrosía', g: 'm' },
      { word: 'Lágrima de Luna', g: 'f' },
      { word: 'Fuente de Vida', g: 'f' },
      { word: 'Soplo Esmeralda', g: 'm' },
      { word: 'Plegaria Viva', g: 'f' },
    ],
    nouns: [
      { word: 'Rocío', g: 'm' },
      { word: 'Alivio', g: 'm' },
      { word: 'Soplo', g: 'm' },
      { word: 'Fuente', g: 'f' },
      { word: 'Plegaria', g: 'f' },
      { word: 'Esencia', g: 'f' },
    ],
    legends: ['de Aerith', 'de Asia', 'de Yggdrasil', 'de Panacea', 'de Orihime', 'de la Diosa'],
    schoolTag: 'Arte Restaurador',
    openers: [
      'Agua clara de la fuente',
      'Soplo suave de primavera',
      'Luz verde de la esperanza',
      'Calma tibia del manantial',
      'Brote nuevo de la tierra',
      'Latido sereno de vida',
    ],
    contexts: [
      'sobre cada herida abierta',
      'entre hojas luminosas',
      'en el centro del grupo',
      'con dulzura reparadora',
      'bajo el rocío matinal',
    ],
    bridges: [
      'renueva la fuerza cansada',
      'cierra el dolor profundo',
      'devuelve el vigor perdido',
      'despierta la vitalidad',
    ],
    actions: [
      'sana cuerpo y espíritu',
      'cierra los cortes graves',
      'alivia el cansancio duro',
      'llena de aliento nuevo',
      'restaura la salud entera',
    ],
    modifiers: ['con mano suave', 'sin dejar cicatriz', 'en dulce calma', 'aquí y ahora', 'en paz viva'],
    shortPairs: ['agua dulce', 'soplo verde', 'vida nueva', 'calma pura', 'brote vivo'],
    releaseWords: ['sana', 'cura', 'restaura', 'alivia', 'renueva'],
  },
  {
    id: 'kyrie_aegis',
    effectKind: 'team_shield',
    color: '#6ee7b7',
    statusId: 'regen',
    roots: [
      { word: 'Kyrie Eleison', g: 'm' },
      { word: 'Velo de Atenea', g: 'm' },
      { word: 'Custodia Blanca', g: 'f' },
      { word: 'Manto Angélico', g: 'm' },
      { word: 'Sinfonía Alada', g: 'f' },
    ],
    nouns: [
      { word: 'Velo', g: 'm' },
      { word: 'Amparo', g: 'm' },
      { word: 'Manto', g: 'm' },
      { word: 'Custodia', g: 'f' },
      { word: 'Aureola', g: 'f' },
      { word: 'Cúpula', g: 'f' },
    ],
    legends: ['de Atenea', 'de Gabriel', 'de Rafael', 'de Jeanne', 'de Astrea', 'del Templo'],
    schoolTag: 'Custodia Divina',
    openers: [
      'Plumas blancas del cielo',
      'Cúpula serena de gracia',
      'Custodia limpia de ángeles',
      'Velo suave de misericordia',
      'Escudo cálido de fe',
      'Abrazo firme de luz',
    ],
    contexts: [
      'alrededor de los aliados',
      'frente a la tormenta oscura',
      'mientras dura la batalla',
      'bajo alas protectoras',
      'cuidando cada latido',
    ],
    bridges: [
      'envuelve a todo el equipo',
      'sostiene la resistencia',
      'rechaza la furia ciega',
      'fortalece el cuerpo cansado',
    ],
    actions: [
      'cubre con halo bendito',
      'protege de todo golpe',
      'regenera el aliento vivo',
      'alza barrera luminosa',
      'cuida al grupo entero',
    ],
    modifiers: ['sin abandonar nadie', 'con amor firme', 'hasta el triunfo', 'en armonía', 'sin temor'],
    shortPairs: ['velo blanco', 'coro dulce', 'ala firme', 'halo verde', 'abrazo santo'],
    releaseWords: ['protege', 'custodia', 'cubre', 'ampara', 'guarda'],
  },
  {
    id: 'sanctus_dawn',
    effectKind: 'bolt',
    color: '#fde68a',
    roots: [
      { word: 'Sanctus Alba', g: 'm' },
      { word: 'Faro de Astrea', g: 'm' },
      { word: 'Lanza Matinal', g: 'f' },
      { word: 'Verdad Radiante', g: 'f' },
      { word: 'Saeta Bendita', g: 'f' },
    ],
    nouns: [
      { word: 'Faro', g: 'm' },
      { word: 'Destello', g: 'm' },
      { word: 'Haz', g: 'm' },
      { word: 'Claridad', g: 'f' },
      { word: 'Saeta', g: 'f' },
      { word: 'Verdad', g: 'f' },
    ],
    legends: ['de Uriel', 'de Miguel', 'de Helios', 'de Apolo', 'del Alba', 'de la Aurora'],
    schoolTag: 'Luz Juzgadora',
    openers: [
      'Rayo limpio de la mañana',
      'Claridad aguda del templo',
      'Flecha dorada del alba',
      'Fuego blanco de verdad',
      'Brillo recto del santuario',
      'Voz firme de la aurora',
    ],
    contexts: [
      'rompiendo la niebla espesa',
      'hacia el corazón oscuro',
      'con resplandor cegador',
      'en línea pura y recta',
      'sobre las tinieblas viles',
    ],
    bridges: [
      'concentra el fulgor santo',
      'atraviesa la malicia',
      'castiga la sombra falsa',
      'envía el rayo recto',
    ],
    actions: [
      'hiere a la oscuridad',
      'atraviesa el velo negro',
      'disipa la ilusión vil',
      'golpea con brillo puro',
      'alumbra el mal oculto',
    ],
    modifiers: ['sin duda alguna', 'con claridad', 'en un instante', 'con luz justa', 'de frente'],
    shortPairs: ['rayo claro', 'faro puro', 'saeta blanca', 'sol recto', 'alba pura'],
    releaseWords: ['alumbra', 'castiga', 'disipa', 'hiere', 'brilla'],
  },
  {
    id: 'esna_purify',
    effectKind: 'purify',
    color: '#fde047',
    element: 'holy',
    curesStatuses: true,
    statusId: 'burn',
    roots: [
      { word: 'Esna Solar', g: 'f' },
      { word: 'Bautismo Blanco', g: 'm' },
      { word: 'Fuego Casto', g: 'm' },
      { word: 'Alba Limpia', g: 'f' },
      { word: 'Exorcismo Puro', g: 'm' },
    ],
    nouns: [
      { word: 'Exorcismo', g: 'm' },
      { word: 'Bautismo', g: 'm' },
      { word: 'Crisol', g: 'm' },
      { word: 'Purga', g: 'f' },
      { word: 'Lustre', g: 'm' },
      { word: 'Alba', g: 'f' },
    ],
    legends: ['de Aqua', 'de Hylia', 'de Escanor', 'de Amaterasu', 'de Vesta', 'del Mediodía'],
    schoolTag: 'Purificación',
    openers: [
      'Llama limpia del santuario',
      'Brisa pura de mediodía',
      'Agua lustral sin mancha',
      'Sol claro que todo lava',
      'Verbo recto del exorcista',
      'Fuego blanco que no quema',
    ],
    contexts: [
      'limpiando veneno y ceniza',
      'sobre cuerpo y espíritu',
      'en círculo purificador',
      'disolviendo maldiciones',
      'entre chispas doradas',
    ],
    bridges: [
      'lava toda impureza viva',
      'arranca el mal adherido',
      'purifica sangre y aire',
      'devuelve la calma sana',
    ],
    actions: [
      'borra veneno y quemadura',
      'expulsa la sombra ajena',
      'limpia el alma herida',
      'quema la plaga oscura',
      'sana y castiga junto',
    ],
    modifiers: ['hasta quedar limpio', 'sin dejar rastro', 'con fe clara', 'en paz pura', 'de raíz'],
    shortPairs: ['sol limpio', 'llama casta', 'baño puro', 'luz limpia', 'agua casta'],
    releaseWords: ['limpia', 'purifica', 'lava', 'expulsa', 'sana'],
  },
  {
    id: 'eden_sanctuary',
    effectKind: 'sanctuary',
    color: '#10b981',
    roots: [
      { word: 'Jardín de Edén', g: 'm' },
      { word: 'Magnificat Vivo', g: 'm' },
      { word: 'Arboleda Santa', g: 'f' },
      { word: 'Bosque Bendito', g: 'm' },
      { word: 'Pradera Dorada', g: 'f' },
    ],
    nouns: [
      { word: 'Altar', g: 'm' },
      { word: 'Templo', g: 'm' },
      { word: 'Refugio', g: 'm' },
      { word: 'Arboleda', g: 'f' },
      { word: 'Pradera', g: 'f' },
      { word: 'Floración', g: 'f' },
    ],
    legends: ['de Freya', 'de Deméter', 'de Sylphie', 'de Elune', 'de Idunn', 'del Paraíso'],
    schoolTag: 'Rito de Santuario',
    openers: [
      'Raíces suaves de luz verde',
      'Suelo bendito de paz',
      'Pétalos tibios de consuelo',
      'Aroma dulce del jardín',
      'Círculo vivo de concordia',
      'Altar sereno del bosque',
    ],
    contexts: [
      'bajo nuestros pasos cansados',
      'floreciendo en la arena',
      'donde el mal no entra',
      'en este refugio cercano',
      'rodeando a los heridos',
    ],
    bridges: [
      'consagra el suelo entero',
      'convierte la tierra en altar',
      'nutre a quien lucha aquí',
      'aleja la sombra dañina',
    ],
    actions: [
      'florece sanando sin pausa',
      'bendice el terreno firme',
      'sostiene al grupo dentro',
      'repele la presencia oscura',
      'mantiene la vida alta',
    ],
    modifiers: ['mientras estemos aquí', 'sin agotarse', 'en dulce paz', 'con raíz viva', 'sin descanso'],
    shortPairs: ['suelo vivo', 'jardín dulce', 'altar verde', 'paz firme', 'refugio vivo'],
    releaseWords: ['florece', 'consagra', 'bendice', 'nutre', 'acoge'],
  },
  {
    id: 'lazaro_phoenix',
    effectKind: 'revive_nova',
    color: '#fef08a',
    roots: [
      { word: 'Lázaro Dorado', g: 'm' },
      { word: 'Renacer del Fénix', g: 'm' },
      { word: 'Réquiem de Paz', g: 'm' },
      { word: 'Aurora Naciente', g: 'f' },
      { word: 'Trompeta del Alba', g: 'f' },
    ],
    nouns: [
      { word: 'Despertar', g: 'm' },
      { word: 'Réquiem', g: 'm' },
      { word: 'Renacer', g: 'm' },
      { word: 'Gloria', g: 'f' },
      { word: 'Gracia', g: 'f' },
      { word: 'Ascensión', g: 'f' },
    ],
    legends: ['de Lázaro', 'del Fénix', 'de Gabriel', 'del Fénix Blanco', 'de Israfel', 'de la Gloria'],
    schoolTag: 'Milagro Supremo',
    openers: [
      'Canto alto de resurrección',
      'Pluma ardiente de vida',
      'Trompeta clara de esperanza',
      'Aliento primero del mundo',
      'Gloria tibia del amanecer',
      'Llamado dulce a volver',
    ],
    contexts: [
      'incluso desde el umbral',
      'sobre los héroes caídos',
      'abriendo los ojos cerrados',
      'entre campanas doradas',
      'cuando todo parece perdido',
    ],
    bridges: [
      'devuelve el pulso detenido',
      'llama al espíritu ausente',
      'rompe el sueño profundo',
      'enciende la llama vital',
    ],
    actions: [
      'levanta al aliado caído',
      'devuelve aliento y fuerza',
      'baña el campo en gloria',
      'despierta la vida plena',
      'renueva todo el escuadrón',
    ],
    modifiers: ['contra toda muerte', 'en gloria eterna', 'sin perder nadie', 'con gracia plena', 'hoy mismo'],
    shortPairs: ['nuevo aliento', 'gloria viva', 'vuelve hoy', 'llama vital', 'alba nueva'],
    releaseWords: ['despierta', 'renace', 'levanta', 'revive', 'triunfa'],
  },
];

const STYLE_ELEMENTS = [
  'de Orión', 'de Zafiro', 'de Rubí', 'de Obsidiana', 'de Platino', 'de Esmeralda',
  'de Cristal', 'de Ámbar', 'de Ébano', 'de Ceniza', 'de Pólvora', 'de Escarcha',
  'de Tormenta', 'de Aurora', 'de Ocaso', 'de Medianoche', 'de Estrellas', 'de Lluvia',
  'de Viento', 'de Marfil', 'de Cobre', 'de Granito', 'de Cuarzo', 'de Cobalto',
];

const POETIC_ADJECTIVES: { m: string; f: string }[] = [
  { m: 'Silencioso', f: 'Silenciosa' },
  { m: 'Fugaz', f: 'Fugaz' },
  { m: 'Radiante', f: 'Radiante' },
  { m: 'Celeste', f: 'Celeste' },
  { m: 'Imperial', f: 'Imperial' },
  { m: 'Escarlata', f: 'Escarlata' },
  { m: 'Boreal', f: 'Boreal' },
  { m: 'Ancestral', f: 'Ancestral' },
  { m: 'Inmortal', f: 'Inmortal' },
  { m: 'Sereno', f: 'Serena' },
  { m: 'Implacable', f: 'Implacable' },
  { m: 'Soberano', f: 'Soberana' },
  { m: 'Umbrío', f: 'Umbría' },
  { m: 'Luminoso', f: 'Luminosa' },
  { m: 'Estelar', f: 'Estelar' },
  { m: 'Indomable', f: 'Indomable' },
  { m: 'Plateado', f: 'Plateada' },
  { m: 'Dorado', f: 'Dorada' },
  { m: 'Sublime', f: 'Sublime' },
  { m: 'Profundo', f: 'Profunda' },
  { m: 'Eterno', f: 'Eterna' },
  { m: 'Veloz', f: 'Veloz' },
  { m: 'Infinito', f: 'Infinita' },
  { m: 'Arcano', f: 'Arcana' },
];

const POSTURE_ORDINALS: { m: string; f: string }[] = [
  { m: 'Primer', f: 'Primera' },
  { m: 'Segundo', f: 'Segunda' },
  { m: 'Tercer', f: 'Tercera' },
  { m: 'Cuarto', f: 'Cuarta' },
  { m: 'Quinto', f: 'Quinta' },
  { m: 'Sexto', f: 'Sexta' },
  { m: 'Séptimo', f: 'Séptima' },
  { m: 'Octavo', f: 'Octava' },
  { m: 'Noveno', f: 'Novena' },
  { m: 'Décimo', f: 'Décima' },
  { m: 'Undécimo', f: 'Undécima' },
  { m: 'Duodécimo', f: 'Duodécima' },
];

const CLASS_STANCES: Record<HeroClassId, GenderedWord[]> = {
  knight: [
    { word: 'Postura', g: 'f' },
    { word: 'Forma', g: 'f' },
    { word: 'Senda', g: 'f' },
    { word: 'Técnica', g: 'f' },
    { word: 'Emboscada', g: 'f' },
    { word: 'Golpe', g: 'm' },
  ],
  vanguard: [
    { word: 'Guardia', g: 'f' },
    { word: 'Bastión', g: 'm' },
    { word: 'Muralla', g: 'f' },
    { word: 'Formación', g: 'f' },
    { word: 'Baluarte', g: 'm' },
    { word: 'Juramento', g: 'm' },
  ],
  mage: [
    { word: 'Sello', g: 'm' },
    { word: 'Cántico', g: 'm' },
    { word: 'Rito', g: 'm' },
    { word: 'Grimorio', g: 'm' },
    { word: 'Conjuro', g: 'm' },
    { word: 'Fórmula', g: 'f' },
  ],
  healer: [
    { word: 'Salmo', g: 'm' },
    { word: 'Cántico', g: 'm' },
    { word: 'Rito', g: 'm' },
    { word: 'Oración', g: 'f' },
    { word: 'Plegaria', g: 'f' },
    { word: 'Bendición', g: 'f' },
  ],
};

function generateSkillName(
  classId: HeroClassId,
  domain: DomainTheme,
  index: number,
  seenNames: Set<string>
): string {
  const roots = domain.roots;
  const nouns = domain.nouns;
  const legends = domain.legends;
  const stances = CLASS_STANCES[classId];

  for (let attempt = 0; attempt < 32; attempt++) {
    const salt = index + attempt * 37;
    const pattern = salt % 5;
    let candidate = '';

    if (pattern === 0) {
      // Ej: "Getsuga Lunar de Amaterasu" / "Zoltraak Blanco de Frieren"
      const root = roots[salt % roots.length];
      const leg = legends[Math.floor(salt / roots.length) % legends.length];
      const adjObj = POETIC_ADJECTIVES[salt % POETIC_ADJECTIVES.length];
      const mod = attempt > 0 ? ` ${adjObj[root.g]}` : '';
      candidate = `${root.word} ${leg}${mod}`;
    } else if (pattern === 1) {
      // Ej: "Segunda Postura: Mandoble de Esmeralda" / "Segundo Sello: Relámpago de Cristal"
      const stance = stances[Math.floor(salt / POSTURE_ORDINALS.length) % stances.length];
      const ord = POSTURE_ORDINALS[salt % POSTURE_ORDINALS.length][stance.g];
      const noun = nouns[(salt * 3) % nouns.length];
      const elem = STYLE_ELEMENTS[(salt * 5 + attempt) % STYLE_ELEMENTS.length];
      candidate = `${ord} ${stance.word}: ${noun.word} ${elem}`;
    } else if (pattern === 2) {
      // Ej: "Flama Radiante de Orión" / "Mandoble Umbrío de Obsidiana"
      const noun = nouns[salt % nouns.length];
      const adj = POETIC_ADJECTIVES[(salt * 7) % POETIC_ADJECTIVES.length][noun.g];
      const elem = STYLE_ELEMENTS[(salt * 11 + attempt) % STYLE_ELEMENTS.length];
      candidate = `${noun.word} ${adj} ${elem}`;
    } else if (pattern === 3) {
      // Ej: "Senda del Coloso: Fractura Umbría" / "Piroteurgia: Flama Serena"
      const noun = nouns[(salt * 5) % nouns.length];
      const adj = POETIC_ADJECTIVES[(salt * 3 + attempt) % POETIC_ADJECTIVES.length][noun.g];
      candidate = `${domain.schoolTag}: ${noun.word} ${adj}`;
    } else {
      // Ej: "Trompeta del Alba Celeste" / "Vals del Sol Dorado"
      const root = roots[(salt * 2) % roots.length];
      const adj = POETIC_ADJECTIVES[(salt * 9 + attempt) % POETIC_ADJECTIVES.length][root.g];
      candidate = `${root.word} ${adj}`;
    }

    if (!seenNames.has(candidate)) {
      seenNames.add(candidate);
      return candidate;
    }
  }

  const root = roots[index % roots.length];
  const adj = POETIC_ADJECTIVES[index % POETIC_ADJECTIVES.length][root.g];
  const fallback = `${root.word} ${adj} ${index + 1}`;
  seenNames.add(fallback);
  return fallback;
}

const PREP_OR_REL = new Set([
  'de',
  'del',
  'en',
  'sobre',
  'bajo',
  'tras',
  'sin',
  'con',
  'ante',
  'entre',
  'hacia',
  'contra',
  'para',
  'por',
  'que',
  'cuando',
  'donde',
  'hasta',
  'desde',
  'como',
  'a',
  'al',
  'y',
  'o',
]);

const SKIP_DET = new Set(['el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'cada', 'toda', 'todo', 'mi', 'tu', 'su', 'sus', 'mis']);

function trimPhraseAtPrep(phrase: string, minKeep: number): string {
  const words = phrase.trim().split(/\s+/);
  for (let i = minKeep; i < words.length; i++) {
    if (PREP_OR_REL.has(stripAccentsLower(words[i]))) {
      return words.slice(0, i).join(' ');
    }
  }
  return phrase.trim();
}

function isStrictWordSubsequence(candidate: string, baseTokens: string[]): boolean {
  const cTokens = stripAccentsLower(candidate).split(' ').filter(Boolean);
  if (cTokens.length === 0 || cTokens.length > baseTokens.length) return false;
  let bi = 0;
  for (let ci = 0; ci < cTokens.length; ci++) {
    const target = cTokens[ci];
    while (bi < baseTokens.length && baseTokens[bi] !== target) {
      bi++;
    }
    if (bi >= baseTokens.length) return false;
    bi++;
  }
  return true;
}

function buildUniqueIncantations(
  tier: SkillTier,
  domain: DomainTheme,
  skillName: string,
  seed: number,
  usedIncantations: Set<string>,
  powerMult = 1.5
): string[] {
  const nameTokens = new Set(
    stripAccentsLower(skillName)
      .split(' ')
      .filter((t) => t.length >= 4)
  );

  const pickSafe = (pool: string[], startIdx: number): string => {
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(startIdx + i) % pool.length];
      const words = stripAccentsLower(candidate).split(' ');
      if (!words.some((w) => nameTokens.has(w))) {
        return candidate;
      }
    }
    return pool[startIdx % pool.length];
  };

  const isHeavyPower = powerMult >= 2.6 || Boolean(domain.isChanneled);

  for (let bump = 0; bump < 90; bump++) {
    const s = seed + bump * 13;
    const opener = pickSafe(domain.openers, s);
    const context = pickSafe(domain.contexts, Math.floor(s / 3) + bump);
    const bridge = pickSafe(domain.bridges, Math.floor(s / 5) + bump * 2);
    const action = pickSafe(domain.actions, Math.floor(s / 7) + bump * 3);
    const modifier = pickSafe(domain.modifiers, Math.floor(s / 11) + bump * 5);

    const conj = /^h?i(?!e)/i.test(action.trim()) ? 'e' : 'y';

    const level0 =
      tier === 4
        ? `${opener} ${context} mientras ${bridge} ${conj} ${action} ${modifier} hasta el último aliento`
        : tier === 3
        ? isHeavyPower
          ? `${opener} ${context} mientras ${bridge} ${conj} ${action} ${modifier}`
          : `${opener} ${context} ${bridge} ${conj} ${action} ${modifier}`
        : tier === 2
        ? `${opener} ${context} ${bridge} ${conj} ${action} ${modifier}`
        : `${opener} ${context} ${conj} ${action} ${modifier}`;

    const norm0 = stripAccentsLower(level0);
    if (usedIncantations.has(norm0) && bump < 89) {
      continue;
    }
    usedIncantations.add(norm0);

    const baseTokens = norm0.split(' ').filter(Boolean);
    const cap = (txt: string) => {
      const t = txt.trim();
      return t.length > 0 ? t.charAt(0).toUpperCase() + t.slice(1) : '';
    };

    const oShort = trimPhraseAtPrep(opener, 2);
    const oNoun = oShort.split(/\s+/)[0] ?? opener;
    const cShort = trimPhraseAtPrep(context, 3);
    const aShort = trimPhraseAtPrep(action, 1);
    const aWords = action.trim().split(/\s+/);
    const aNoDet = aWords.filter((w, idx) => idx === 0 || !SKIP_DET.has(stripAccentsLower(w))).join(' ');
    const aVerb = aWords[0] ?? action;
    const mTrimmed = trimPhraseAtPrep(modifier, 2);

    const rawCandidates = [
      tier === 4 ? `${opener} ${context} mientras ${bridge} ${conj} ${action} ${modifier}` : '',
      tier >= 2 ? `${opener} ${context} ${bridge} ${conj} ${action} ${modifier}` : '',
      tier >= 2 ? `${opener} ${context} ${bridge} ${conj} ${action}` : '',
      `${opener} ${context} ${conj} ${action} ${modifier}`,
      `${oShort} ${context} ${conj} ${action} ${modifier}`,
      `${opener} ${cShort} ${conj} ${action} ${modifier}`,
      `${opener} ${context} ${conj} ${action}`,
      `${oShort} ${cShort} ${conj} ${action}`,
      `${opener} ${conj} ${action} ${modifier}`,
      `${oShort} ${conj} ${action} ${modifier}`,
      `${opener} ${conj} ${action}`,
      `${oShort} ${conj} ${action}`,
      `${oShort} ${action}`,
      `${opener} ${aNoDet}`,
      `${oShort} ${aNoDet}`,
      `${oShort} ${aShort}`,
      `${cap(action)} ${modifier}`,
      `${cap(aShort)} ${modifier}`,
      `${cap(action)} ${mTrimmed}`,
      `${cap(opener)}`,
      `${cap(action)}`,
      `${cap(aNoDet)}`,
      `${cap(aShort)}`,
      `${cap(cShort)}`,
      `${cap(modifier)}`,
      `${cap(oShort)}`,
      `${cap(mTrimmed)}`,
      `${cap(aVerb)}`,
      `${cap(oNoun)}`,
    ];

    // Pick 9 strictly shorter valid subsequences of level0
    const byLen = new Map<number, string>();
    for (const raw of rawCandidates) {
      const cleaned = cap(raw.replace(/\s+/g, ' ').trim());
      if (!cleaned) continue;
      const wc = stripAccentsLower(cleaned).split(' ').filter(Boolean).length;
      if (wc <= 0 || wc >= baseTokens.length) continue;
      if (!isStrictWordSubsequence(cleaned, baseTokens)) continue;
      if (!byLen.has(wc)) {
        byLen.set(wc, cleaned);
      }
    }

    // Fill any missing intermediate lengths by dropping a redundant determiner/trailing word from a longer valid phrase
    let guard = 0;
    while (byLen.size < 9 && guard < 40) {
      guard++;
      const existingLens = Array.from(byLen.keys()).sort((a, b) => b - a);
      const sourcePool = [level0, ...existingLens.map((l) => byLen.get(l)!)];
      let added = false;
      for (const src of sourcePool) {
        const ws = src.split(/\s+/).filter(Boolean);
        if (ws.length <= 2) continue;
        // Prefer dropping a determiner/preposition/conjunction inside the phrase, avoiding dangling trailing prepositions
        let nextWs: string[] | null = null;
        const detIdx = ws.findIndex((w, i) => i > 0 && i < ws.length - 1 && SKIP_DET.has(stripAccentsLower(w)));
        if (detIdx > 0) {
          nextWs = ws.filter((_, i) => i !== detIdx);
        } else {
          // Drop last word, and also strip any preposition left dangling at the end
          let end = ws.length - 1;
          while (end > 1 && PREP_OR_REL.has(stripAccentsLower(ws[end - 1]))) {
            end--;
          }
          if (end >= 1 && end < ws.length) {
            nextWs = ws.slice(0, end);
          }
        }
        if (!nextWs || nextWs.length === 0 || nextWs.length >= baseTokens.length) continue;
        const nextStr = cap(nextWs.join(' '));
        const wc = stripAccentsLower(nextStr).split(' ').filter(Boolean).length;
        if (wc > 0 && wc < baseTokens.length && !byLen.has(wc) && isStrictWordSubsequence(nextStr, baseTokens)) {
          byLen.set(wc, nextStr);
          added = true;
          break;
        }
      }
      if (!added) break;
    }

    const sortedLens = Array.from(byLen.keys()).sort((a, b) => b - a);
    const chosen: string[] = [];
    for (let slot = 0; slot < 9; slot++) {
      const idx = Math.min(
        sortedLens.length - 1,
        Math.round((slot * (sortedLens.length - 1)) / 8)
      );
      const targetIdx = Math.max(slot, Math.min(sortedLens.length - (9 - slot), idx));
      const prevLen = chosen.length > 0 ? stripAccentsLower(chosen[chosen.length - 1]).split(' ').length : baseTokens.length;
      let pickLen = sortedLens[Math.min(sortedLens.length - 1, targetIdx)];
      if (pickLen >= prevLen) {
        const nextSmaller = sortedLens.find((l) => l < prevLen);
        if (nextSmaller !== undefined) pickLen = nextSmaller;
      }
      chosen.push(byLen.get(pickLen)!);
    }

    return [level0, ...chosen.slice(0, 9), ''];
  }

  return [domain.openers[0]];
}

const GLOBAL_SEEN_NAMES = new Set<string>(SIGNATURE_SKILLS.map((s) => s.name));
const GLOBAL_USED_INCANTATIONS = new Set<string>(
  SIGNATURE_SKILLS.map((s) => stripAccentsLower(s.incantations[0]))
);

function generateClassSkills(classId: HeroClassId, targetTotal = 1200): SkillDefinition[] {
  const starters = SIGNATURE_SKILLS.filter((s) => s.classId === classId);
  const result: SkillDefinition[] = [...starters];

  const domains =
    classId === 'knight'
      ? KNIGHT_DOMAINS
      : classId === 'vanguard'
      ? VANGUARD_DOMAINS
      : classId === 'mage'
      ? MAGE_DOMAINS
      : HEALER_DOMAINS;

  const totalToGenerate = targetTotal - starters.length;
  const domainStride = domains.length % 3 !== 0 ? 3 : 5;

  for (let index = 0; index < totalToGenerate; index++) {
    const domain =
      domains[(index * domainStride + Math.floor(index / domains.length)) % domains.length];
    const name = generateSkillName(classId, domain, index, GLOBAL_SEEN_NAMES);

    const ratio = index / totalToGenerate;
    const tier: SkillTier =
      ratio < 0.28 ? 1 : ratio < 0.56 ? 2 : ratio < 0.82 ? 3 : 4;

    const minLevel = Math.max(
      1,
      Math.min(98, Math.round(1 + Math.pow(ratio, 1.35) * 86 + (tier - 1) * 4))
    );

    const hpBase =
      classId === 'vanguard'
        ? 185 + minLevel * 18
        : classId === 'knight'
        ? 140 + minLevel * 14
        : classId === 'healer'
        ? 110 + minLevel * 11
        : 95 + minLevel * 10;
    const mpBase =
      classId === 'mage'
        ? 100 + minLevel * 10
        : classId === 'healer'
        ? 95 + minLevel * 9
        : 45 + minLevel * 4;
    const enBase =
      classId === 'knight' || classId === 'vanguard'
        ? 105 + minLevel * 3.2
        : classId === 'healer'
        ? 35 + minLevel * 1.2
        : 30 + minLevel * 1.1;

    const manaCost = domain.isChanneled
      ? Math.round(10 + tier * 4 + Math.min(35, minLevel * 0.35))
      : Math.round(10 + tier * 10 + Math.min(180, minLevel * 1.6));
    const energyCost =
      classId === 'knight' || classId === 'vanguard'
        ? Math.round(8 + tier * 6 + Math.min(60, minLevel * 0.55))
        : Math.round(2 + tier * 2);

    const cooldown = domain.isChanneled
      ? Number((1.6 + tier * 0.4).toFixed(1))
      : Number((1.4 + tier * 2.1 + (index % 4) * 0.4).toFixed(1));
    const rawPower =
      (classId === 'vanguard' ? 1.3 : 1.4) + tier * 0.52 + Math.log10(minLevel + 1) * 0.62;
    const powerMult = Number(
      (domain.isChanneled ? rawPower * 0.56 : rawPower).toFixed(2)
    );

    const rangeByKind: Record<SkillEffectKind, number> = {
      slash: 84,
      shield: 0,
      dash_strike: 175,
      slam: 120,
      whirl: 135,
      wave: 520,
      bolt: 440,
      lance: 470,
      fireball: 440,
      chain: 370,
      gravity: 270,
      meteor: 290,
      heal: 0,
      team_shield: 0,
      purify: 0,
      sanctuary: 0,
      revive_nova: 0,
      beam_fire: 460,
      beam_ice: 470,
      beam_arcane: 500,
      channel_heal: 0,
      channel_whirl: 145,
      channel_aegis: 0,
    };
    const radiusByKind: Record<SkillEffectKind, number> = {
      slash: 78,
      shield: classId === 'vanguard' ? 185 : 54,
      dash_strike: 52,
      slam: classId === 'vanguard' ? 195 : 120,
      whirl: classId === 'vanguard' ? 175 : 135,
      wave: 28,
      bolt: 10,
      lance: 12,
      fireball: 90,
      chain: 210,
      gravity: 135,
      meteor: 165,
      heal: 225,
      team_shield: 240,
      purify: 155,
      sanctuary: 145,
      revive_nova: 230,
      beam_fire: 42,
      beam_ice: 38,
      beam_arcane: 46,
      channel_heal: 235,
      channel_whirl: 145,
      channel_aegis: 215,
    };

    const incantations = buildUniqueIncantations(
      tier,
      domain,
      name,
      index * 17 + (classId === 'mage' ? 5 : classId === 'healer' ? 11 : classId === 'vanguard' ? 23 : 1),
      GLOBAL_USED_INCANTATIONS,
      powerMult
    );

    const lowerText = stripAccentsLower(`${domain.schoolTag} ${name}`);
    const derivedElement: SkillElement =
      domain.element ??
      (domain.statusId === 'burn'
        ? 'fire'
        : domain.statusId === 'poison'
        ? 'poison'
        : /hidromanc|maremoto|agua|oceano|marea|oleaje|cascada|torrente|lluvia|hidro/.test(lowerText)
        ? 'water'
        : /viento|huracan|vendaval|ciclon|tempestad|brisa|torbellino|tifon/.test(lowerText)
        ? 'wind'
        : /tierra|sismic|coloso|yunque|roca|piedra|terremoto|granito|montana/.test(lowerText)
        ? 'earth'
        : domain.statusId === 'chill'
        ? 'ice'
        : domain.effectKind === 'beam_fire' || domain.effectKind === 'fireball' || domain.effectKind === 'meteor'
        ? 'fire'
        : domain.effectKind === 'beam_ice' || domain.effectKind === 'lance'
        ? 'ice'
        : domain.effectKind === 'chain'
        ? 'lightning'
        : classId === 'healer'
        ? 'holy'
        : classId === 'mage'
        ? 'arcane'
        : 'physical');

    const id = `${classId}_sk_${String(index + 1).padStart(4, '0')}`;
    result.push({
      id,
      classId,
      name,
      tier,
      tierLabel: TIER_LABELS[tier],
      manaCost,
      energyCost,
      cooldown,
      requirements: {
        minLevel,
        minMaxHp: Math.round(hpBase),
        minMaxMp: Math.round(mpBase),
        minMaxEnergy: Math.round(enBase),
      },
      description: domain.isChanneled
        ? `${domain.schoolTag} (Mantenida · ${domain.manaPerSec ?? 12} MP/s): ${domain.contexts[index % domain.contexts.length]} ${domain.actions[index % domain.actions.length]}.`
        : `${domain.schoolTag} (${TIER_LABELS[tier].toLowerCase()}): ${domain.contexts[index % domain.contexts.length]} ${domain.actions[index % domain.actions.length]}.`,
      effectProfile: {
        kind: domain.effectKind,
        powerMult,
        range: rangeByKind[domain.effectKind],
        radius: radiusByKind[domain.effectKind],
        color: domain.color,
        element: derivedElement,
        curesStatuses: domain.curesStatuses,
        statusId: domain.statusId,
        statusDuration: domain.statusId ? 3.0 + tier * 0.7 : undefined,
        tauntDuration: domain.tauntDuration ? domain.tauntDuration + tier * 0.6 : undefined,
        pullRadius: domain.pullRadius,
        armorScale: domain.armorScale,
        isChanneled: domain.isChanneled,
        manaPerSec: domain.manaPerSec ? domain.manaPerSec + tier * 3 : undefined,
        tickRate: domain.tickRate,
      },
      incantations,
    });
  }

  return result;
}

const KNIGHT_SKILLS = generateClassSkills('knight', 1200);
const VANGUARD_SKILLS = generateClassSkills('vanguard', 1200);
const MAGE_SKILLS = generateClassSkills('mage', 1200);
const HEALER_SKILLS = generateClassSkills('healer', 1200);

export const SKILLS_CATALOG: SkillDefinition[] = [
  ...KNIGHT_SKILLS,
  ...VANGUARD_SKILLS,
  ...MAGE_SKILLS,
  ...HEALER_SKILLS,
];

const SKILLS_BY_CLASS: Record<HeroClassId, SkillDefinition[]> = {
  knight: KNIGHT_SKILLS,
  vanguard: VANGUARD_SKILLS,
  mage: MAGE_SKILLS,
  healer: HEALER_SKILLS,
};

const SKILLS_BY_ID = new Map<string, SkillDefinition>();
for (const sk of SKILLS_CATALOG) {
  SKILLS_BY_ID.set(sk.id, sk);
}

export function getSkillCastAnchor(skill?: SkillDefinition | null): 'hand' | 'weapon' {
  if (!skill) return 'hand';
  const kind = skill.effectProfile.kind;
  if (
    kind === 'slash' ||
    kind === 'dash_strike' ||
    kind === 'slam' ||
    kind === 'whirl' ||
    kind === 'wave' ||
    kind === 'channel_whirl'
  ) {
    return 'weapon';
  }
  if (
    (kind === 'shield' || kind === 'channel_aegis' || kind === 'team_shield') &&
    (skill.classId === 'knight' || skill.classId === 'vanguard')
  ) {
    return 'weapon';
  }
  return 'hand';
}

export function getSkillsForClass(classId: HeroClassId): SkillDefinition[] {
  return SKILLS_BY_CLASS[classId];
}

export function getStarterSkillsForClass(classId: HeroClassId): SkillDefinition[] {
  return SKILLS_BY_CLASS[classId].filter((s) => s.isStarter);
}

export function getSkillById(skillId: string): SkillDefinition | undefined {
  return SKILLS_BY_ID.get(skillId);
}

export function getIncantationForMastery(skill: SkillDefinition, mastery: number): string {
  const m = Math.max(0, Math.min(SKILL_MASTERY_MAX, Math.floor(mastery)));
  if (m >= SKILL_MASTERY_MAX) return '';
  return skill.incantations[m] ?? skill.incantations[0];
}

export function getSkillPurchaseCost(skill: SkillDefinition): {
  gold: number;
  etherCoins: number;
} {
  const lv = skill.requirements.minLevel;
  const gold = Math.round(55 + lv * 22 + skill.tier * 45);
  const etherCoins = skill.tier >= 3 ? Math.max(2, skill.tier * 2 + Math.floor(lv / 20)) : skill.tier;
  return { gold, etherCoins };
}

export function pickSkillBookForDrop(
  enemyLevel: number,
  preferredClassId?: HeroClassId,
  alreadyLearned?: string[]
): SkillDefinition {
  const classes: HeroClassId[] = ['knight', 'vanguard', 'mage', 'healer'];
  const chosenClass =
    preferredClassId && Math.random() < 0.75
      ? preferredClassId
      : classes[Math.floor(Math.random() * classes.length)];
  const pool = SKILLS_BY_CLASS[chosenClass];
  const learnedSet = new Set(alreadyLearned ?? []);

  const maxTargetLv = Math.max(5, Math.round(enemyLevel * 1.2 + 5));
  const minTargetLv = Math.max(1, Math.round(enemyLevel * 0.55));

  const candidates = pool.filter(
    (s) =>
      !s.isStarter &&
      !learnedSet.has(s.id) &&
      s.requirements.minLevel >= minTargetLv &&
      s.requirements.minLevel <= maxTargetLv
  );
  if (candidates.length > 0) {
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  const unlearnedFallback = pool.filter(
    (s) => !s.isStarter && !learnedSet.has(s.id) && s.requirements.minLevel <= maxTargetLv
  );
  if (unlearnedFallback.length > 0) {
    return unlearnedFallback[Math.floor(Math.random() * unlearnedFallback.length)];
  }
  const fallback = pool.filter((s) => !s.isStarter && s.requirements.minLevel <= maxTargetLv);
  if (fallback.length > 0) {
    return fallback[Math.floor(Math.random() * fallback.length)];
  }
  return pool[2] ?? pool[0];
}
