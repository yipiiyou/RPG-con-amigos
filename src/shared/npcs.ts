import { getSkillsForClass } from './skills.ts';
import type { HeroClassId, NpcDefinition, PlayerEntity, QuestDefinition, SkillDefinition } from './types.ts';
import { SAFE_CITIES, WORLD_BUILDINGS } from './worldMap.ts';

export const EXCHANGE_GOLD_PER_ETHER = 100; // 100 Oro -> 1 Áureo de Éter
export const EXCHANGE_SELL_ETHER_TO_GOLD = 85; // 1 Áureo -> 85 Oro

export const WORLD_NPCS: NpcDefinition[] = [
  // =========================================================================
  // 1. Aldea del Alba (center 95, 965)
  // =========================================================================
  {
    id: 'npc_inn_alba',
    name: 'Posadera Lyra',
    title: 'Posada del Alba',
    role: 'innkeeper',
    tx: 80, // cx-15
    ty: 950, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_alba',
    buildingId: 'city_alba_inn',
    greeting:
      '¡Bienvenido al interior de la Posada del Alba! Descansa junto al fuego para restaurar tu Vida, Maná y Energía al 100%, o compra provisiones.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_vael',
    name: 'Corredor Vael',
    title: 'Casa de Cambio y Comercio',
    role: 'exchange_broker',
    tx: 104, // cx+9
    ty: 950, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_alba',
    buildingId: 'city_alba_market',
    greeting:
      'Entra y cierra la puerta al viento. Aquí cambio tu Oro por Áureos de Éter, vendo pociones y custodio intercambios entre viajeros.',
    questIds: ['q_trader_patrol'],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3, 4],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_alba',
    name: 'Herrero Torin',
    title: 'Herrería de Alba · Forja y Encantamiento',
    role: 'armorer',
    tx: 80, // cx-15
    ty: 978, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_alba',
    buildingId: 'city_alba_guild',
    greeting:
      '¡El yunque siempre arde en mi herrería! Forjo armas, corazas y reliquias para todas las clases o encanto tu equipo actual.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2],
    sellsGear: true,
  },
  {
    id: 'npc_gareth',
    name: 'Comandante Gareth',
    title: 'Maestro del Cuartel',
    role: 'knight_master',
    tx: 78, // cx-17
    ty: 977, // cy+12
    spriteKey: 'npc_knight',
    cityId: 'city_alba',
    buildingId: 'city_alba_guild',
    greeting:
      '¡La hoja responde a la voz firme! Acepta misiones en las Praderas o adquiere nuevos tomos de acero dentro del cuartel.',
    questIds: ['q_meadow_goblins', 'q_knight_trial'],
    shopClassFilter: 'knight',
    shopTierFilter: [1, 2, 3],
  },
  {
    id: 'npc_orson',
    name: 'Baluarte Orson',
    title: 'Maestro de Caballeros Pesados',
    role: 'vanguard_master',
    tx: 82, // cx-13
    ty: 977, // cy+12
    spriteKey: 'npc_vanguard',
    cityId: 'city_alba',
    buildingId: 'city_alba_guild',
    greeting:
      'El escudo torre no retrocede. Atrae la furia de los monstruos para que tus aliados sobrevivan y aprende técnicas de bastión.',
    questIds: ['q_bastion_guard'],
    shopClassFilter: 'vanguard',
    shopTierFilter: [1, 2, 3],
  },
  {
    id: 'npc_selene',
    name: 'Archimaga Selene',
    title: 'Academia Arcana',
    role: 'mage_master',
    tx: 104, // cx+9
    ty: 978, // cy+13
    spriteKey: 'npc_mage',
    cityId: 'city_alba',
    buildingId: 'city_alba_sanctum',
    greeting:
      'Miles de conjuros esperan ser redescubiertos en estos anaqueles. Te enseñaré secretos arcanos si pruebas tu valía.',
    questIds: ['q_bone_archers', 'q_arcane_ashes'],
    shopClassFilter: 'mage',
    shopTierFilter: [1, 2, 3],
  },
  {
    id: 'npc_elara',
    name: 'Sacerdotisa Elara',
    title: 'Templo del Alba',
    role: 'healer_master',
    tx: 108, // cx+13
    ty: 978, // cy+13
    spriteKey: 'npc_healer',
    cityId: 'city_alba',
    buildingId: 'city_alba_sanctum',
    greeting:
      'La luz bendice tanto la vida como la defensa. Descansa en el santuario o aprende cantos sagrados.',
    questIds: ['q_forest_purge', 'q_temple_sanctuary'],
    shopClassFilter: 'healer',
    shopTierFilter: [1, 2, 3],
  },

  // =========================================================================
  // 2. Villa de Bruma Verde (center 410, 880)
  // =========================================================================
  {
    id: 'npc_inn_bruma',
    name: 'Posadero Bram',
    title: 'Posada del Roble',
    role: 'innkeeper',
    tx: 395, // cx-15
    ty: 865, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_bruma',
    buildingId: 'city_bruma_inn',
    greeting:
      'Entra al calor del roble, viajero. Aquí las bestias del bosque no pueden alcanzarte; descansa y repón provisiones.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2, 3],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_bruma',
    name: 'Mercader Sylvan',
    title: 'Mercado de Bruma Verde',
    role: 'exchange_broker',
    tx: 419, // cx+9
    ty: 865, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_bruma',
    buildingId: 'city_bruma_market',
    greeting:
      'Comercia divisas, pociones, equipo forestal y tomos arcanos de Grado I a III bajo techo seguro.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2, 3],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_bruma',
    name: 'Maestra Forjadora Bryn',
    title: 'Herrería de Bruma · Armero y Encantador',
    role: 'armorer',
    tx: 395, // cx-15
    ty: 893, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_bruma',
    buildingId: 'city_bruma_guild',
    greeting:
      'Armaduras del bosque y báculos rúnicos listos para la batalla. Mejora el encantamiento de tu equipo aquí dentro.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2, 3],
    sellsGear: true,
  },
  {
    id: 'npc_kael',
    name: 'Explorador Kael',
    title: 'Santuario del Bosque',
    role: 'guild_scout',
    tx: 421, // cx+11
    ty: 893, // cy+13
    spriteKey: 'npc_scout',
    cityId: 'city_bruma',
    buildingId: 'city_bruma_sanctum',
    greeting:
      'El Bosque Susurrante guarda tomos de Grado II y III. Ayúdame a contener a los Gólems y te enseñaré técnicas perdidas.',
    questIds: ['q_golem_crush', 'q_twilight_ruins'],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
  },

  // =========================================================================
  // 3. Bastión de Ceniza (center 295, 225)
  // =========================================================================
  {
    id: 'npc_inn_ceniza',
    name: 'Posadera Ignis',
    title: 'Posada del Yunque',
    role: 'innkeeper',
    tx: 280, // cx-15
    ty: 210, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_ceniza',
    buildingId: 'city_ceniza_inn',
    greeting:
      'El aire de los Páramos quema los pulmones. Tómate un respiro dentro de nuestra posada y recupera todas tus fuerzas.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_ceniza',
    name: 'Mercader Thorek',
    title: 'Lonja de Basalto',
    role: 'exchange_broker',
    tx: 304, // cx+9
    ty: 210, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_ceniza',
    buildingId: 'city_ceniza_market',
    greeting:
      'Intercambia Oro y Áureos de Éter o adquiere pergaminos y pociones para sobrevivir a los Páramos de Ceniza.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_ceniza',
    name: 'Forjador Vulkan',
    title: 'Herrería de Ceniza · Armero y Encantador',
    role: 'armorer',
    tx: 280, // cx-15
    ty: 238, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_ceniza',
    buildingId: 'city_ceniza_guild',
    greeting:
      'Templo acero en fuego volcánico. Revisa mi lote de equipo encantado para todas las clases.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
    sellsGear: true,
  },
  {
    id: 'npc_sanctum_ceniza',
    name: 'Erudito Ashar',
    title: 'Santuario de Ceniza',
    role: 'chronicle_sage',
    tx: 306, // cx+11
    ty: 238, // cy+13
    spriteKey: 'npc_sage',
    cityId: 'city_ceniza',
    buildingId: 'city_ceniza_sanctum',
    greeting:
      'Las runas volcánicas fortalecen el espíritu. Estudia tomos avanzados de Grado II y III antes de marchar al este.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
  },

  // =========================================================================
  // Guild Masters (1 independent Maestro del Gremio at EVERY City's Guild Hall entrance)
  // =========================================================================
  {
    id: 'npc_guild_alba',
    name: 'Maestro del Gremio Alaric',
    title: 'Maestro del Gremio · Alba',
    role: 'guild_registrar',
    tx: 118, // cx+23
    ty: 956, // cy-9 (front Guild portico facing main road)
    spriteKey: 'npc_knight',
    cityId: 'city_alba',
    buildingId: 'city_alba_guild_hall',
    clothColor: 0x065f46,
    greeting:
      '¡Bienvenidos al Gremio de Aventureros de Aldea del Alba! Regístrate aquí en la recepción para abrir el tablón de misiones y destilar pociones.',
    questIds: ['q_alba_herbs', 'q_alba_wolves', 'q_alba_ravens'],
    shopClassFilter: 'all',
    shopTierFilter: [1],
  },
  {
    id: 'npc_guild_bruma',
    name: 'Maestro del Gremio Dorian',
    title: 'Maestro del Gremio · Bruma',
    role: 'guild_registrar',
    tx: 433, // cx+23
    ty: 871, // cy-9
    spriteKey: 'npc_scout',
    cityId: 'city_bruma',
    buildingId: 'city_bruma_guild_hall',
    clothColor: 0x047857,
    greeting:
      'Regístrate en la sede del Gremio de Bruma Verde para recibir encargos del Bosque Susurrante y forjar trofeos de bestia.',
    questIds: ['q_bruma_herbs', 'q_bruma_wolves'],
    shopClassFilter: 'all',
    shopTierFilter: [1, 2],
  },
  {
    id: 'npc_guild_ceniza',
    name: 'Maestra del Gremio Kaelith',
    title: 'Maestro del Gremio · Ceniza',
    role: 'guild_registrar',
    tx: 318, // cx+23
    ty: 216, // cy-9
    spriteKey: 'npc_knight',
    cityId: 'city_ceniza',
    buildingId: 'city_ceniza_guild_hall',
    clothColor: 0x991b1b,
    greeting:
      'Sin sello del Gremio de Ceniza nadie acepta tus encargos en los Páramos. Inscríbete y demuestra tu temple frente a los Gólems.',
    questIds: ['q_ceniza_golems'],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
  },
  {
    id: 'npc_guild_crepusculo',
    name: 'Maestro del Gremio Vane',
    title: 'Maestro del Gremio · Crepúsculo',
    role: 'guild_registrar',
    tx: 878, // cx+23
    ty: 786, // cy-9
    spriteKey: 'npc_sage',
    cityId: 'city_crepusculo',
    buildingId: 'city_crepusculo_guild_hall',
    clothColor: 0x1d4ed8,
    greeting:
      'Regístrate en el Gremio del Crepúsculo para acceder tanto a los encargos de la plaza como a las crónicas de Malakor.',
    questIds: ['q_twilight_elders'],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3],
  },
  {
    id: 'npc_guild_escarcha',
    name: 'Maestra del Gremio Sigrid',
    title: 'Maestro del Gremio · Escarcha',
    role: 'guild_registrar',
    tx: 938, // cx+23
    ty: 276, // cy-9
    spriteKey: 'npc_vanguard',
    cityId: 'city_escarcha',
    buildingId: 'city_escarcha_guild_hall',
    clothColor: 0x991b1b,
    greeting:
      'Solo los aventureros registrados en el Gremio de Puerto Escarcha reciben contratos de caza en la Tundra Maldita.',
    questIds: ['q_escarcha_beasts'],
    shopClassFilter: 'all',
    shopTierFilter: [3],
  },
  {
    id: 'npc_guild_carmesi',
    name: 'Maestro del Gremio Rael',
    title: 'Maestro del Gremio · Carmesí',
    role: 'guild_registrar',
    tx: 1388, // cx+23
    ty: 716, // cy-9
    spriteKey: 'npc_knight',
    cityId: 'city_carmesi',
    buildingId: 'city_carmesi_guild_hall',
    clothColor: 0x1e40af,
    greeting:
      'Inscribe tu nombre en el Gremio Carmesí para desbloquear cacerías de alto nivel en las tierras volcánicas.',
    questIds: ['q_carmesi_legion', 'q_carmesi_dragons'],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
  },
  {
    id: 'npc_guild_vanguardia',
    name: 'Maestro del Gremio Leon',
    title: 'Maestro del Gremio · Umbral',
    role: 'guild_registrar',
    tx: 1498, // cx+23
    ty: 256, // cy-9
    spriteKey: 'npc_vanguard',
    cityId: 'city_vanguardia',
    buildingId: 'city_vanguardia_guild_hall',
    clothColor: 0x1d4ed8,
    greeting:
      'El Campamento del Umbral exige registro oficial en el Gremio antes de lanzar la ofensiva contra la Guardia del Rey Demonio.',
    questIds: ['q_vanguardia_elite'],
    shopClassFilter: 'all',
    shopTierFilter: [4],
  },

  // =========================================================================
  // 4. Ciudadela del Crepúsculo (center 855, 795)
  // =========================================================================
  {
    id: 'npc_inn_crepusculo',
    name: 'Posadera Mira',
    title: 'Posada de los Ecos',
    role: 'innkeeper',
    tx: 840, // cx-15
    ty: 780, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_crepusculo',
    buildingId: 'city_crepusculo_inn',
    greeting:
      'Aquí cesan las sombras de las Ruinas. Descansa plenamente y purifica cualquier maldición antes de avanzar al norte.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3, 4],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_crepusculo',
    name: 'Mercader Orin',
    title: 'Bazar del Crepúsculo',
    role: 'exchange_broker',
    tx: 864, // cx+9
    ty: 780, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_crepusculo',
    buildingId: 'city_crepusculo_market',
    greeting:
      'Gran bazar central: compra tomos de alto grado, abastece pociones o negocia Áureos con tus amigos.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3, 4],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_crepusculo',
    name: 'Encantadora Nyx',
    title: 'Herrería de Crepúsculo · Armero y Encantador',
    role: 'armorer',
    tx: 840, // cx-15
    ty: 808, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_crepusculo',
    buildingId: 'city_crepusculo_guild',
    greeting:
      'Mis armas épicas y legendarias canalizan afijos arcanos y vampíricos. Equípate en mi taller para la Tundra.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [2, 3, 4],
    sellsGear: true,
  },
  {
    id: 'npc_malakor',
    name: 'Cronista Malakor',
    title: 'Santuario del Crepúsculo',
    role: 'chronicle_sage',
    tx: 866, // cx+11
    ty: 808, // cy+13
    spriteKey: 'npc_sage',
    cityId: 'city_crepusculo',
    buildingId: 'city_crepusculo_sanctum',
    greeting:
      'Solo los héroes con maestría y gran maná sobrevivirán a la Tundra, al Dominio Carmesí y al Rey Demonio (Nv. 2000).',
    questIds: ['q_tundra_warden', 'q_crimson_vanguard', 'q_demon_king_slay'],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
  },

  // =========================================================================
  // 5. Puerto Escarcha (center 915, 285)
  // =========================================================================
  {
    id: 'npc_inn_escarcha',
    name: 'Posadera Freya',
    title: 'Posada Boreal',
    role: 'innkeeper',
    tx: 900, // cx-15
    ty: 270, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_escarcha',
    buildingId: 'city_escarcha_inn',
    greeting:
      'Nuestros braseros nunca se apagan en la Tundra Maldita. Descansa junto al hogar y recupera tu maná al instante.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_escarcha',
    name: 'Mercader Kaelen',
    title: 'Lonja Glacial',
    role: 'exchange_broker',
    tx: 924, // cx+9
    ty: 270, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_escarcha',
    buildingId: 'city_escarcha_market',
    greeting:
      'Las rutas del norte pagan bien. Cambia divisas y equipa técnicas maestras antes de cruzar el abismo carmesí.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_escarcha',
    name: 'Herrero Ragnar',
    title: 'Herrería de Escarcha · Armero y Encantador',
    role: 'armorer',
    tx: 900, // cx-15
    ty: 298, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_escarcha',
    buildingId: 'city_escarcha_guild',
    greeting:
      'El frío exige corazas de élite. Ofrezco equipo encantado para todas las clases y refuerzo rúnico.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    sellsGear: true,
  },
  {
    id: 'npc_sanctum_escarcha',
    name: 'Custodia Ylva',
    title: 'Santuario Glacial',
    role: 'healer_master',
    tx: 926, // cx+11
    ty: 298, // cy+13
    spriteKey: 'npc_healer',
    cityId: 'city_escarcha',
    buildingId: 'city_escarcha_sanctum',
    greeting:
      'El hielo preserva antiguos tomos de Grado III y IV. Reposa en el altar glacial antes de partir.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
  },

  // =========================================================================
  // 6. Fuerte Carmesí (center 1365, 725)
  // =========================================================================
  {
    id: 'npc_inn_carmesi',
    name: 'Posadera Valeria',
    title: 'Posada de Obsidiana',
    role: 'innkeeper',
    tx: 1350, // cx-15
    ty: 710, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_carmesi',
    buildingId: 'city_carmesi_inn',
    greeting:
      'Este bastión resiste al Dominio Carmesí. Reposa todo tu cuerpo y purifica las quemaduras del campo de batalla.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_carmesi',
    name: 'Mercader Draven',
    title: 'Mercado Carmesí',
    role: 'exchange_broker',
    tx: 1374, // cx+9
    ty: 710, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_carmesi',
    buildingId: 'city_carmesi_market',
    greeting:
      'Todo aventurero del este necesita reliquias, pociones y Áureos de Éter. Hagamos negocios bajo techo seguro.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_carmesi',
    name: 'Artesano Mordek',
    title: 'Herrería Carmesí · Armero y Encantador',
    role: 'armorer',
    tx: 1350, // cx-15
    ty: 738, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_carmesi',
    buildingId: 'city_carmesi_guild',
    greeting:
      'Piezas legendarias y reliquias forjadas para resistir el Dominio Carmesí. ¡Haz que tu equipo brille!',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    sellsGear: true,
  },
  {
    id: 'npc_sanctum_carmesi',
    name: 'Archivero Vesper',
    title: 'Santuario de Obsidiana',
    role: 'mage_master',
    tx: 1376, // cx+11
    ty: 738, // cy+13
    spriteKey: 'npc_sage',
    cityId: 'city_carmesi',
    buildingId: 'city_carmesi_sanctum',
    greeting:
      'Los tomos de Grado IV contienen la fuerza para enfrentar a los duques demoníacos del este.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
  },

  // =========================================================================
  // 7. Campamento del Umbral (center 1475, 265)
  // =========================================================================
  {
    id: 'npc_inn_vanguardia',
    name: 'Posadero Alistair',
    title: 'Posada de la Vigilia',
    role: 'innkeeper',
    tx: 1460, // cx-15
    ty: 250, // cy-15
    spriteKey: 'npc_innkeeper',
    cityId: 'city_vanguardia',
    buildingId: 'city_vanguardia_inn',
    greeting:
      'Último refugio antes de la Ciudadela del Rey Demonio. Descansa al máximo y prepárate para la batalla final.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
    canRest: true,
  },
  {
    id: 'npc_broker_vanguardia',
    name: 'Mercader Zarek',
    title: 'Intendencia Final',
    role: 'exchange_broker',
    tx: 1484, // cx+9
    ty: 250, // cy-15
    spriteKey: 'npc_broker',
    cityId: 'city_vanguardia',
    buildingId: 'city_vanguardia_market',
    greeting:
      'Tomos de Grado IV, cambio de divisas e intercambio con aliados justo antes de desafiar al Rey Demonio.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    canExchangeCurrency: true,
  },
  {
    id: 'npc_armorer_vanguardia',
    name: 'Gran Forjador Solis',
    title: 'Herrería del Umbral · Armero y Encantador',
    role: 'armorer',
    tx: 1460, // cx-15
    ty: 278, // cy+13
    spriteKey: 'npc_armorer',
    cityId: 'city_vanguardia',
    buildingId: 'city_vanguardia_guild',
    greeting:
      'Las mejores armas, armaduras y anillos encantados del reino antes de enfrentar al Rey Demonio.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
    sellsGear: true,
  },
  {
    id: 'npc_sanctum_vanguardia',
    name: 'Oráculo Seraphina',
    title: 'Santuario del Umbral',
    role: 'chronicle_sage',
    tx: 1486, // cx+11
    ty: 278, // cy+13
    spriteKey: 'npc_sage',
    cityId: 'city_vanguardia',
    buildingId: 'city_vanguardia_sanctum',
    greeting:
      'Que tus conjuros no flaqueen ante el Trono Carmesí. Aquí puedes estudiar los tomos supremos y descansar en paz.',
    questIds: [],
    shopClassFilter: 'all',
    shopTierFilter: [3, 4],
  },

  // =========================================================================
  // Ambient Town Citizens & Guards (4 per City = 28 Living City NPCs)
  // Placed cleanly on open paved streets & plazas outside shop walls
  // =========================================================================
  // Aldea del Alba (95, 965)
  {
    id: 'npc_amb_alba_guard1',
    name: 'Centinela Rowan',
    title: 'Guardia de Alba',
    role: 'guard',
    tx: 93,
    ty: 945,
    spriteKey: 'npc_knight',
    cityId: 'city_alba',
    clothColor: 0x334155,
    greeting: 'Las murallas de Alba protegen a todo recién llegado.',
    ambientLines: [
      'Mantén el micrófono listo: en cuanto cruces la puerta norte los goblins saldrán de los matorrales.',
      'Si buscas al Herrero Torin entra en la Herrería de Alba al suroeste; para registrarte y tomar encargos ve al Gremio de Aventureros al noreste.',
      'Recuerda visitar cada Posada o Portal nuevo para registrar tu punto de reaparición.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_alba_guard2',
    name: 'Vigía Elena',
    title: 'Guardia del Este',
    role: 'guard',
    tx: 115,
    ty: 967,
    spriteKey: 'npc_vanguard',
    cityId: 'city_alba',
    clothColor: 0x1e3a8a,
    greeting: 'Nuestras lanzas vigilan el camino hacia el Bosque Susurrante.',
    ambientLines: [
      'A veces aparecen cajas de suministros y minerales rotos por las colinas cercanas; rómpelos para conseguir oro y equipo.',
      'El Bosque Susurrante al este es mucho más denso y elevado. Lleva pociones antes de cruzar.',
      'Cada zona alberga hasta dos mazmorras activas que desaparecen al derrotar a todos sus guardianes.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_alba_vil1',
    name: 'Aldeano Mateo',
    title: 'Habitante de Alba',
    role: 'villager',
    tx: 89,
    ty: 970,
    spriteKey: 'npc_broker',
    cityId: 'city_alba',
    clothColor: 0x65a30d,
    greeting: '¡Qué animado está el pueblo hoy con tantos héroes!',
    ambientLines: [
      'Desde que abrieron los portales, viajeros de todas partes vienen a intercambiar Áureos con el Corredor Vael.',
      'La Posadera Lyra prepara el mejor estofado; entra a su posada cuando necesites recuperar fuerzas.',
      'Dicen que quien pronuncia con claridad los conjuros antiguos despierta tormentas reales.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_alba_vil2',
    name: 'Bardo Clara',
    title: 'Trovadora Errante',
    role: 'villager',
    tx: 101,
    ty: 960,
    spriteKey: 'npc_healer',
    cityId: 'city_alba',
    clothColor: 0xbe185d,
    greeting: 'Canto historias de héroes que cayeron lejos y volvieron por su mochila.',
    ambientLines: [
      '«Si caes en batalla, no temas: vuelve desde tu ciudad segura siguiendo el haz dorado hacia tu mochila».',
      '¿Oíste hablar de los Caballeros Pesados? Con su escudo torre atraen todo el peligro lejos de los magos.',
      'En la Academia Arcana al sureste, Selene y Elara enseñan cantos que hacen temblar las montañas.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Villa de Bruma Verde (410, 880)
  {
    id: 'npc_amb_bruma_guard1',
    name: 'Guardabosques Dorian',
    title: 'Guardia de Bruma',
    role: 'guard',
    tx: 408,
    ty: 860,
    spriteKey: 'npc_scout',
    cityId: 'city_bruma',
    clothColor: 0x166534,
    greeting: 'El follaje del norte esconde senderos antiguos y ruinas.',
    ambientLines: [
      'Las colinas del bosque suben hacia los Páramos de Ceniza; vigila los riscos por si hay cofres ocultos.',
      'El Explorador Kael siempre está dentro del Santuario Arcano buscando voluntarios valientes.',
      'Ningún monstruo se atreve a cruzar nuestras empalizadas mientras la guarnición siga en pie.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_bruma_guard2',
    name: 'Lancero Tarek',
    title: 'Centinela del Puente',
    role: 'guard',
    tx: 430,
    ty: 882,
    spriteKey: 'npc_knight',
    cityId: 'city_bruma',
    clothColor: 0x3f6212,
    greeting: 'Al este corre el Río Valen antes de las Ruinas del Crepúsculo.',
    ambientLines: [
      'Asegúrate de reparar y encantar tu equipo con Bryn dentro de la Forja antes de cruzar el río.',
      'Los gólems del bosque golpean duro, pero sueltan piezas mágicas y raras con buen valor.',
      'Si ves cristales brillantes en las rocas, golpéalos: suelen esconder oro de la región.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_bruma_vil1',
    name: 'Herbolaria Nora',
    title: 'Vecina de Bruma Verde',
    role: 'villager',
    tx: 404,
    ty: 885,
    spriteKey: 'npc_healer',
    cityId: 'city_bruma',
    clothColor: 0x0d9488,
    greeting: 'El aroma a pino húmedo siempre trae paz después del combate.',
    ambientLines: [
      'Recolecto musgo curativo junto a los muros, aunque las mejores pociones las vende el Mercader Sylvan en su tienda.',
      'Bram enciende la chimenea de la Posada del Roble día y noche para los aventureros cansados.',
      'Me encanta ver pasar grupos de amigos practicando sus encantamientos en la plaza.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_bruma_vil2',
    name: 'Carpintero Hugo',
    title: 'Artesano Local',
    role: 'villager',
    tx: 416,
    ty: 875,
    spriteKey: 'npc_armorer',
    cityId: 'city_bruma',
    clothColor: 0x92400e,
    greeting: 'Cada viga de estas casas salió de los robles antiguos del valle.',
    ambientLines: [
      'Las carretas comerciales nos traen barriles de grano, pero muchos acaban dispersos por el bosque tras ataques goblin.',
      'Si rompes barriles o cajas perdidas por las praderas, quédate con lo que haya dentro.',
      'Últimamente la niebla nocturna trae ecos extraños desde los túmulos al sur.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Bastión de Ceniza (295, 225)
  {
    id: 'npc_amb_ceniza_guard1',
    name: 'Escudero Korin',
    title: 'Guardia de Basalto',
    role: 'guard',
    tx: 293,
    ty: 205,
    spriteKey: 'npc_vanguard',
    cityId: 'city_ceniza',
    clothColor: 0x7c2d12,
    greeting: 'Aquí respiramos ceniza, pero nuestro acero no se quiebra.',
    ambientLines: [
      'Los montes volcánicos rodean la Caldera de Basalto al noreste; las recompensas allí escalan rápido.',
      'Entra al taller de Vulkan en el distrito suroeste si necesitas reforzar tu armadura.',
      'Muchos subestiman a los nigromantes de ceniza y acaban volviendo en ropa ligera por su mochila.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_ceniza_guard2',
    name: 'Centinela Vex',
    title: 'Vigía del Cráter',
    role: 'guard',
    tx: 315,
    ty: 227,
    spriteKey: 'npc_knight',
    cityId: 'city_ceniza',
    clothColor: 0x9a3412,
    greeting: 'El camino hacia Puerto Escarcha cruza cumbres heladas al este.',
    ambientLines: [
      'Las vetas minerales cerca de la lava sueltan equipo mucho más valioso que las cajas del sur.',
      'Si tienes hambre o quemaduras, entra en la Posada del Yunque con Ignis.',
      'Una escuadra bien coordinada con un Caballero Pesado y un Sanador limpia las catacumbas en minutos.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_ceniza_vil1',
    name: 'Minera Petra',
    title: 'Habitante de Ceniza',
    role: 'villager',
    tx: 289,
    ty: 230,
    spriteKey: 'npc_armorer',
    cityId: 'city_ceniza',
    clothColor: 0xb45309,
    greeting: 'El basalto guarda chispas de maná en sus grietas.',
    ambientLines: [
      'Cada vez que excavamos cerca de las laderas encontramos cristales arcanos y oro fundido.',
      'Thorek pesa cada Áureo con balanza de bronce dentro de la Lonja de Basalto.',
      'Agradezco tener murallas altas cuando rugen los colosos en los páramos.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_ceniza_vil2',
    name: 'Cronista Daro',
    title: 'Viajero del Norte',
    role: 'villager',
    tx: 301,
    ty: 220,
    spriteKey: 'npc_sage',
    cityId: 'city_ceniza',
    clothColor: 0x57534e,
    greeting: 'He recorrido seis ciudades seguras y ninguna tiene forjas como ésta.',
    ambientLines: [
      'Cuanto mayor es la rareza de una armadura, más deslumbra su aura incluso entre las tormentas.',
      'Si subes tu maestría en el Grimorio podrás recitar conjuros letales en solo un par de palabras.',
      'Ashar suele descansar en el Santuario leyendo pergaminos rescatados del cráter.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Ciudadela del Crepúsculo (855, 795)
  {
    id: 'npc_amb_crep_guard1',
    name: 'Capitán Cassian',
    title: 'Guardia Crepuscular',
    role: 'guard',
    tx: 853,
    ty: 775,
    spriteKey: 'npc_knight',
    cityId: 'city_crepusculo',
    clothColor: 0x4338ca,
    greeting: 'Bienvenidos al corazón fortificado del continente.',
    ambientLines: [
      'Desde aquí los caminos parten hacia la Tundra Maldita al norte y el Dominio Carmesí al este.',
      'El Cronista Malakor coordina las misiones contra el Rey Demonio desde el interior del Santuario.',
      'Nuestras patrullas mantienen despejada la plaza, pero fuera abundan ruinas infestadas.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_crep_guard2',
    name: 'Alabardero Soren',
    title: 'Guardia de la Puerta',
    role: 'guard',
    tx: 875,
    ty: 797,
    spriteKey: 'npc_vanguard',
    cityId: 'city_crepusculo',
    clothColor: 0x3730a3,
    greeting: 'Pocas caravanas cruzan las ruinas sin escolta armada.',
    ambientLines: [
      'Las urnas antiguas entre los muros caídos suelen guardar reliquias de siglos pasados.',
      'Nyx, en nuestra armería, logra encantar armas hasta nivel +5 si llevas suficientes Áureos.',
      'Muchos aventureros descansan en la Posada de los Ecos antes de internarse en las mazmorras del sur.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_crep_vil1',
    name: 'Escriba Linnea',
    title: 'Ciudadana del Crepúsculo',
    role: 'villager',
    tx: 849,
    ty: 800,
    spriteKey: 'npc_mage',
    cityId: 'city_crepusculo',
    clothColor: 0x6d28d9,
    greeting: 'La piedra violeta de esta ciudadela absorbe ecos de antiguos magos.',
    ambientLines: [
      'A veces se oyen susurros del crepúsculo en la brisa, aunque dentro de la ciudad estamos a salvo.',
      'Orin maneja más oro y Áureos en el Bazar del Crepúsculo que cualquier otro mercader del centro.',
      'No olvides activar la piedra de portal de cada región que visites.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_crep_vil2',
    name: 'Anticuario Ivo',
    title: 'Coleccionista',
    role: 'villager',
    tx: 861,
    ty: 790,
    spriteKey: 'npc_broker',
    cityId: 'city_crepusculo',
    clothColor: 0x4c1d95,
    greeting: '¡Cada objeto destruido en las ruinas cuenta una historia!',
    ambientLines: [
      'Si encuentras anillos encantados por la región del Templo Hundido, tráelos con orgullo.',
      'He visto héroes con armaduras legendarias y reliquias brillar como faros en medio de la oscuridad.',
      'Mira siempre los portales violetas de mazmorra: su botín final vale cada segundo.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Puerto Escarcha (915, 285)
  {
    id: 'npc_amb_esc_guard1',
    name: 'Centinela Astrid',
    title: 'Guardia Boreal',
    role: 'guard',
    tx: 913,
    ty: 265,
    spriteKey: 'npc_vanguard',
    cityId: 'city_escarcha',
    clothColor: 0x0369a1,
    greeting: 'Ni la ventisca ni los no-muertos apagan nuestra guardia.',
    ambientLines: [
      'Los picos nevados de la Tundra son escarpados; rodea las cumbres o busca los pasos entre árboles.',
      'Freya mantiene calientes las habitaciones de la Posada Boreal para cualquier grupo aliado.',
      'Ragnar forja armaduras capaces de resistir el aliento de los soberanos del hielo.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_esc_guard2',
    name: 'Escolta Magnus',
    title: 'Guardia del Puerto',
    role: 'guard',
    tx: 935,
    ty: 287,
    spriteKey: 'npc_knight',
    cityId: 'city_escarcha',
    clothColor: 0x0f766e,
    greeting: 'El lago helado y las cumbres del norte exigen equipo sólido.',
    ambientLines: [
      'Los enemigos de esta tundra superan el nivel 50; el botín que dejan está a la altura del riesgo.',
      'Romper vetas de cristal helado te dará buen oro y piezas acordes al nivel de la zona.',
      'Enciende tu linterna con [L] cuando la niebla glacial cubra los senderos.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_esc_vil1',
    name: 'Pescadora Ingrid',
    title: 'Vecina de Puerto Escarcha',
    role: 'villager',
    tx: 909,
    ty: 290,
    spriteKey: 'npc_healer',
    cityId: 'city_escarcha',
    clothColor: 0x0284c7,
    greeting: '¡Qué gusto ver caras nuevas entre tanto hielo!',
    ambientLines: [
      'Cuando llegan guerreros como tú al puerto, la posada se llena de música y risas.',
      'La Custodia Ylva cuida el Santuario Glacial en la esquina sureste por si necesitas tomos de Grado III y IV.',
      'Dicen que hacia la Cumbre Glaciar Eterna hay cofres que nadie ha tocado en años.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_esc_vil2',
    name: 'Cartógrafo Sven',
    title: 'Explorador Retirado',
    role: 'villager',
    tx: 921,
    ty: 280,
    spriteKey: 'npc_sage',
    cityId: 'city_escarcha',
    clothColor: 0x334155,
    greeting: 'Mis mapas ya marcan todas las montañas y valles hasta el Dominio Carmesí.',
    ambientLines: [
      'Atraviesa el puente del noreste solo cuando superes el nivel 75 o vayas bien acompañado.',
      'Kaelen tiene siempre lista la Lonja Glacial para cambiar monedas antes de cruzar la grieta.',
      'Cuantas más ciudades seguras descubras, más rápido viajarás por el mundo.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Fuerte Carmesí (1365, 725)
  {
    id: 'npc_amb_car_guard1',
    name: 'Centurión Kratos',
    title: 'Guardia de Fuerte Carmesí',
    role: 'guard',
    tx: 1363,
    ty: 705,
    spriteKey: 'npc_vanguard',
    cityId: 'city_carmesi',
    clothColor: 0x991b1b,
    greeting: '¡Solo los valientes pisan el Dominio Carmesí y viven para contarlo!',
    ambientLines: [
      'Fuera de estas murallas el suelo arde y los monstruos superan el nivel 75.',
      'Entra al taller de Mordek si quieres tentar la suerte con armas legendarias o reliquias.',
      'Nunca te alejes demasiado sin asegurarte de tener pociones en tu cinturón.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_car_guard2',
    name: 'Lancera Kira',
    title: 'Patrulla Carmesí',
    role: 'guard',
    tx: 1385,
    ty: 727,
    spriteKey: 'npc_knight',
    cityId: 'city_carmesi',
    clothColor: 0x7f1d1d,
    greeting: 'Vigilamos los ríos de magma para que la ciudad siga intacta.',
    ambientLines: [
      'Los cofres y cristales volcánicos del este contienen enormes cantidades de oro y equipo épico o superior.',
      'Si vas al norte hacia el Campamento del Umbral, prepárate para la élite del Rey Demonio.',
      'Draven atiende el Mercado Carmesí en la plaza noreste.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_car_vil1',
    name: 'Refugiado Marco',
    title: 'Habitante de Fuerte Carmesí',
    role: 'villager',
    tx: 1359,
    ty: 730,
    spriteKey: 'npc_broker',
    cityId: 'city_carmesi',
    clothColor: 0xb91c1c,
    greeting: 'Estas murallas de obsidiana nos han salvado cientos de veces.',
    ambientLines: [
      'Cuando caen meteoritos arcanos fuera del fuerte, sabemos que hay héroes librando grandes batallas.',
      'Valeria nunca deja que falte agua fresca ni lumbre tranquila dentro de la Posada de Obsidiana.',
      'Muchos guerreros se reúnen aquí antes de asaltar las cámaras demoníacas del sur.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_car_vil2',
    name: 'Aprendiz Nora',
    title: 'Acólita de Obsidiana',
    role: 'villager',
    tx: 1371,
    ty: 720,
    spriteKey: 'npc_mage',
    cityId: 'city_carmesi',
    clothColor: 0x9f1239,
    greeting: 'Vesper estudia los tomos de Grado IV en el Santuario del sureste.',
    ambientLines: [
      'Me impresiona cómo la voz humana puede canalizar explosiones y santuarios de luz.',
      'Si encuentras tomos repetidos o equipo viejo, puedes venderlos en cualquier armería.',
      'Algún día veré caer la Ciudadela del Rey Demonio.',
    ],
    questIds: [],
    shopTierFilter: [],
  },

  // Campamento del Umbral (1475, 265)
  {
    id: 'npc_amb_van_guard1',
    name: 'Paladín Marcus',
    title: 'Vanguardia del Umbral',
    role: 'guard',
    tx: 1473,
    ty: 245,
    spriteKey: 'npc_knight',
    cityId: 'city_vanguardia',
    clothColor: 0xb45309,
    greeting: '¡A pocos pasos aguarda la Ciudadela del Rey Demonio!',
    ambientLines: [
      'Reúne a todos tus amigos antes de cruzar las puertas del noreste: el Rey Demonio es nivel 2000.',
      'Solis tiene el mejor arsenal del continente en su taller; encanta tus piezas hasta +5.',
      'Si uno cae frente al trono, el Sanador puede revivirlo o el resto cubrir su retirada hacia su mochila.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_van_guard2',
    name: 'Coloso Thrain',
    title: 'Guardia de la Vigilia',
    role: 'guard',
    tx: 1495,
    ty: 267,
    spriteKey: 'npc_vanguard',
    cityId: 'city_vanguardia',
    clothColor: 0x78350f,
    greeting: 'Ningún demonio ha logrado derribar nuestro portón dorado.',
    ambientLines: [
      'Las vetas de cristal y cajas de guerra en el umbral esconden equipo digno de los últimos pisos.',
      'Lleva siempre tu piedra de portal vinculada a esta ciudad para reaparecer cerca de la batalla.',
      'Alistair os espera dentro de la Posada de la Vigilia para sanaros al 100% antes del asalto.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_van_vil1',
    name: 'Mensajera Iris',
    title: 'Correo Real',
    role: 'villager',
    tx: 1469,
    ty: 270,
    spriteKey: 'npc_scout',
    cityId: 'city_vanguardia',
    clothColor: 0xd97706,
    greeting: '¡Todo el continente celebra cada victoria vuestra!',
    ambientLines: [
      'Traigo noticias desde Aldea del Alba: los nuevos aventureros sueñan con vestir armaduras de reliquia como vosotros.',
      'Zarek dirige la Intendencia Final en el edificio noreste de la plaza.',
      'El Oráculo Seraphina bendice desde el Santuario a quienes desafían el destino final.',
    ],
    questIds: [],
    shopTierFilter: [],
  },
  {
    id: 'npc_amb_van_vil2',
    name: 'Veterano Roland',
    title: 'Héroe Retirado',
    role: 'villager',
    tx: 1481,
    ty: 260,
    spriteKey: 'npc_armorer',
    cityId: 'city_vanguardia',
    clothColor: 0x52525b,
    greeting: 'Vi caer a muchos ante el Rey Demonio… pero vosotros tenéis la fuerza de la amistad.',
    ambientLines: [
      'No hay vergüenza en retroceder a la Posada de la Vigilia si las pociones se agotan.',
      'Cada monstruo que derrotas en las tierras altas te prepara un poco más para el choque definitivo.',
      '¡Mucha suerte, héroes de RPG con amigos!',
    ],
    questIds: [],
    shopTierFilter: [],
  },
];

const LEGACY_CITY_CENTERS: Record<string, [number, number]> = {
  city_alba: [95, 965],
  city_bruma: [410, 880],
  city_ceniza: [295, 225],
  city_crepusculo: [855, 795],
  city_escarcha: [915, 285],
  city_carmesi: [1365, 725],
  city_vanguardia: [1475, 265],
};

for (const npc of WORLD_NPCS) {
  if (!npc.cityId) continue;
  const legacy = LEGACY_CITY_CENTERS[npc.cityId];
  const targetCity = SAFE_CITIES.find((c) => c.id === npc.cityId);
  if (legacy && targetCity) {
    npc.tx = targetCity.centerTx + (npc.tx - legacy[0]);
    npc.ty = targetCity.centerTy + (npc.ty - legacy[1]);
  }
}

export interface CityLayoutAuditEntry {
  cityId: string;
  cityName: string;
  hasBlacksmithBuilding: boolean;
  hasGuildHallBuilding: boolean;
  buildingsSeparated: boolean;
  hasBlacksmithNpc: boolean;
  hasGuildMasterNpc: boolean;
  npcsSeparated: boolean;
}

/**
 * Global Safe-City Audit: ensures EVERY city has its own separate Blacksmith + Armorer NPC
 * AND its own separate Adventurers Guild Hall + Maestro del Gremio NPC with zero overlap.
 */
export function auditSafeCitiesGuildAndBlacksmith(): CityLayoutAuditEntry[] {
  return SAFE_CITIES.map((city) => {
    const cityBuildings = WORLD_BUILDINGS.filter((b) => b.id.startsWith(`${city.id}_`));
    const forgeB = cityBuildings.find((b) => b.kind === 'guild');
    const guildB = cityBuildings.find((b) => b.kind === 'guild_hall');
    let buildingsSeparated = false;
    if (forgeB && guildB) {
      buildingsSeparated = cityBuildings.every((a, i) =>
        cityBuildings.slice(i + 1).every(
          (b) =>
            a.tx + a.w <= b.tx ||
            b.tx + b.w <= a.tx ||
            a.ty + a.h <= b.ty ||
            b.ty + b.h <= a.ty
        )
      );
    }
    const armorer = WORLD_NPCS.find(
      (n) => n.cityId === city.id && n.role === 'armorer' && n.buildingId === `${city.id}_guild`
    );
    const guildMaster = WORLD_NPCS.find(
      (n) =>
        n.cityId === city.id &&
        n.role === 'guild_registrar' &&
        n.buildingId === `${city.id}_guild_hall`
    );
    const npcsSeparated = Boolean(
      armorer && guildMaster && Math.hypot(armorer.tx - guildMaster.tx, armorer.ty - guildMaster.ty) >= 8
    );
    return {
      cityId: city.id,
      cityName: city.name,
      hasBlacksmithBuilding: Boolean(forgeB),
      hasGuildHallBuilding: Boolean(guildB),
      buildingsSeparated,
      hasBlacksmithNpc: Boolean(armorer),
      hasGuildMasterNpc: Boolean(guildMaster),
      npcsSeparated,
    };
  });
}

export const WORLD_QUESTS: QuestDefinition[] = [
  {
    id: 'q_alba_herbs',
    npcId: 'npc_guild_alba',
    name: 'Primer Encargo: Hierbas Medicinales',
    description: 'Sal de Aldea del Alba y recolecta 5 Hierbas Medicinales ([G]) en las praderas cercanas.',
    minLevel: 1,
    kind: 'gather',
    targetEnemyType: 'any',
    targetMaterialId: 'herb_medicinal',
    targetMinLevel: 1,
    targetCount: 5,
    rewardXp: 110,
    rewardGold: 150,
    rewardEther: 2,
    rewardSkillByClass: {
      knight: 'knight_flash_step',
      vanguard: 'vanguard_provoke_roar',
      mage: 'mage_frost_lance',
      healer: 'healer_seraph_wall',
    },
  },
  {
    id: 'q_alba_wolves',
    npcId: 'npc_guild_alba',
    name: 'Manada de las Praderas',
    description: 'Derrota 6 Lobos Salvajes fuera de la muralla para abastecer al Gremio de colmillos.',
    minLevel: 1,
    kind: 'kill',
    targetEnemyType: 'wolf',
    targetMinLevel: 1,
    targetCount: 6,
    rewardXp: 150,
    rewardGold: 210,
    rewardEther: 2,
    rewardSkillByClass: {
      knight: 'knight_seismic_slam',
      vanguard: 'vanguard_chain_anchor',
      mage: 'mage_fireball',
      healer: 'healer_solar_purify',
    },
  },
  {
    id: 'q_alba_ravens',
    npcId: 'npc_guild_alba',
    name: 'Cielos Sombríos',
    description: 'Apunta hacia el cielo con tu mira FPS y abate 5 Cuervos Sombríos con tus conjuros.',
    minLevel: 2,
    kind: 'kill',
    targetEnemyType: 'raven',
    targetMinLevel: 1,
    targetCount: 5,
    rewardXp: 195,
    rewardGold: 260,
    rewardEther: 3,
    rewardSkillByClass: {
      knight: 'knight_cyclone_stance',
      vanguard: 'vanguard_aegis_channel',
      mage: 'mage_fire_ray',
      healer: 'healer_sacred_ray',
    },
  },
  {
    id: 'q_bruma_herbs',
    npcId: 'npc_guild_bruma',
    name: 'Salvia del Bosque Susurrante',
    description: 'Recolecta 5 brotes de Salvia Arcana ([G]) alrededor de Villa de Bruma Verde (Nv. 20+).',
    minLevel: 18,
    kind: 'gather',
    targetEnemyType: 'any',
    targetMaterialId: 'herb_mana',
    targetMinLevel: 1,
    targetCount: 5,
    rewardXp: 3800,
    rewardGold: 820,
    rewardEther: 4,
    rewardSkillByClass: {
      knight: 'knight_sk_0015',
      vanguard: 'vanguard_sk_0015',
      mage: 'mage_sk_0015',
      healer: 'healer_sk_0015',
    },
  },
  {
    id: 'q_bruma_wolves',
    npcId: 'npc_guild_bruma',
    name: 'Colmillos del Sendero Verde',
    description: 'Reúne 6 Colmillos de Lobo cazando manadas del Bosque o Praderas.',
    minLevel: 20,
    kind: 'gather',
    targetEnemyType: 'wolf',
    targetMaterialId: 'wolf_fang',
    targetMinLevel: 1,
    targetCount: 6,
    rewardXp: 4600,
    rewardGold: 1050,
    rewardEther: 6,
    rewardSkillByClass: {
      knight: 'knight_crimson_whirl',
      vanguard: 'vanguard_aegis_fortress',
      mage: 'mage_gravity_prison',
      healer: 'healer_sanctuary_circle',
    },
  },
  {
    id: 'q_ceniza_golems',
    npcId: 'npc_guild_ceniza',
    name: 'Núcleos de Basalto',
    description: 'Obtén 5 Núcleos de Gólem derrotando Gólems de Ceniza en los Páramos (Nv. 80+).',
    minLevel: 75,
    kind: 'gather',
    targetEnemyType: 'golem',
    targetMaterialId: 'golem_core',
    targetMinLevel: 75,
    targetCount: 5,
    rewardXp: 28000,
    rewardGold: 3400,
    rewardEther: 12,
    rewardSkillByClass: {
      knight: 'knight_sk_0180',
      vanguard: 'vanguard_sk_0180',
      mage: 'mage_sk_0180',
      healer: 'healer_sk_0180',
    },
  },
  {
    id: 'q_twilight_elders',
    npcId: 'npc_guild_crepusculo',
    name: 'Centinelas del Crepúsculo',
    description: 'Derrota 12 monstruos de nivel 200 o superior en las Ruinas del Crepúsculo.',
    minLevel: 190,
    kind: 'kill',
    targetEnemyType: 'any',
    targetMinLevel: 200,
    targetCount: 12,
    rewardXp: 115000,
    rewardGold: 8500,
    rewardEther: 22,
    rewardSkillByClass: {
      knight: 'knight_sk_0580',
      vanguard: 'vanguard_sk_0580',
      mage: 'mage_sk_0580',
      healer: 'healer_sk_0580',
    },
  },
  {
    id: 'q_escarcha_beasts',
    npcId: 'npc_guild_escarcha',
    name: 'Purga de la Tundra Boreal',
    description: 'Elimina 14 enemigos de nivel 500 o superior alrededor de Puerto Escarcha.',
    minLevel: 480,
    kind: 'kill',
    targetEnemyType: 'any',
    targetMinLevel: 500,
    targetCount: 14,
    rewardXp: 420000,
    rewardGold: 22000,
    rewardEther: 38,
    rewardSkillByClass: {
      knight: 'knight_sk_0840',
      vanguard: 'vanguard_sk_0840',
      mage: 'mage_sk_0840',
      healer: 'healer_sk_0840',
    },
  },
  {
    id: 'q_carmesi_legion',
    npcId: 'npc_guild_carmesi',
    name: 'Legión del Dominio Carmesí',
    description: 'Derrota 16 enemigos de nivel 1000 o superior en el Dominio Carmesí.',
    minLevel: 960,
    kind: 'kill',
    targetEnemyType: 'any',
    targetMinLevel: 1000,
    targetCount: 16,
    rewardXp: 1180000,
    rewardGold: 48000,
    rewardEther: 60,
    rewardSkillByClass: {
      knight: 'knight_sk_1020',
      vanguard: 'vanguard_sk_1020',
      mage: 'mage_sk_1020',
      healer: 'healer_sk_1020',
    },
  },
  {
    id: 'q_carmesi_dragons',
    npcId: 'npc_guild_carmesi',
    name: 'Cazadores de Dragones',
    description: 'Apunta hacia las alturas y abate 3 Dragones de Élite (Nv. 1000+) para obtener sus escamas.',
    minLevel: 980,
    kind: 'kill',
    targetEnemyType: 'dragon',
    targetMinLevel: 1000,
    targetCount: 3,
    rewardXp: 1350000,
    rewardGold: 56000,
    rewardEther: 75,
    rewardSkillByClass: {
      knight: 'knight_sk_1080',
      vanguard: 'vanguard_sk_1080',
      mage: 'mage_sk_1080',
      healer: 'healer_sk_1080',
    },
  },
  {
    id: 'q_vanguardia_elite',
    npcId: 'npc_guild_vanguardia',
    name: 'Antesala del Rey Demonio',
    description: 'Abate 15 guardias de élite de nivel 1500 o superior rumbo a la Ciudadela.',
    minLevel: 1450,
    kind: 'kill',
    targetEnemyType: 'any',
    targetMinLevel: 1500,
    targetCount: 15,
    rewardXp: 2400000,
    rewardGold: 110000,
    rewardEther: 120,
    rewardSkillByClass: {
      knight: 'knight_sk_1180',
      vanguard: 'vanguard_sk_1180',
      mage: 'mage_sk_1180',
      healer: 'healer_sk_1180',
    },
  },
  {
    id: 'q_meadow_goblins',
    npcId: 'npc_gareth',
    name: 'Amenaza en las Praderas',
    description: 'Derrota 5 Saqueadores Goblin al este de Aldea del Alba (Nv. 1–20).',
    minLevel: 1,
    targetEnemyType: 'goblin',
    targetMinLevel: 1,
    targetCount: 5,
    rewardXp: 160,
    rewardGold: 185,
    rewardEther: 2,
    rewardSkillByClass: {
      knight: 'knight_flash_step',
      vanguard: 'vanguard_provoke_roar',
      mage: 'mage_fireball',
      healer: 'healer_seraph_wall',
    },
  },
  {
    id: 'q_bastion_guard',
    npcId: 'npc_orson',
    name: 'Muro de la Aldea',
    description: 'Contén y derrota 6 enemigos de nivel 3 o superior protegiendo las praderas.',
    minLevel: 1,
    targetEnemyType: 'any',
    targetMinLevel: 3,
    targetCount: 6,
    rewardXp: 240,
    rewardGold: 250,
    rewardEther: 3,
    rewardSkillByClass: {
      knight: 'knight_seismic_slam',
      vanguard: 'vanguard_chain_anchor',
      mage: 'mage_fireball',
      healer: 'healer_seraph_wall',
    },
  },
  {
    id: 'q_bone_archers',
    npcId: 'npc_selene',
    name: 'Flechas en la Niebla',
    description: 'Elimina 6 Arqueros Óseos (Nv. 4+) para recuperar páginas arcanas.',
    minLevel: 3,
    targetEnemyType: 'archer',
    targetMinLevel: 4,
    targetCount: 6,
    rewardXp: 340,
    rewardGold: 320,
    rewardEther: 3,
    rewardSkillByClass: {
      knight: 'knight_seismic_slam',
      vanguard: 'vanguard_chain_anchor',
      mage: 'mage_chain_lightning',
      healer: 'healer_solar_purify',
    },
  },
  {
    id: 'q_trader_patrol',
    npcId: 'npc_vael',
    name: 'Ruta Comercial Segura',
    description: 'Derrota 8 enemigos cualquiera de nivel 8 o superior.',
    minLevel: 5,
    targetEnemyType: 'any',
    targetMinLevel: 8,
    targetCount: 8,
    rewardXp: 680,
    rewardGold: 480,
    rewardEther: 5,
    rewardSkillByClass: {
      knight: 'knight_sk_0015',
      vanguard: 'vanguard_sk_0015',
      mage: 'mage_sk_0015',
      healer: 'healer_sk_0015',
    },
  },
  {
    id: 'q_forest_purge',
    npcId: 'npc_elara',
    name: 'Purga del Bosque Susurrante',
    description: 'Derrota 8 enemigos de nivel 20+ en el Bosque Susurrante.',
    minLevel: 18,
    targetEnemyType: 'any',
    targetMinLevel: 20,
    targetCount: 8,
    rewardXp: 4800,
    rewardGold: 1120,
    rewardEther: 6,
    rewardSkillByClass: {
      knight: 'knight_crimson_whirl',
      vanguard: 'vanguard_aegis_fortress',
      mage: 'mage_gravity_prison',
      healer: 'healer_sanctuary_circle',
    },
  },
  {
    id: 'q_knight_trial',
    npcId: 'npc_gareth',
    name: 'Juramento del Bastión',
    description: 'Derrota 10 enemigos de nivel 40+ para dominar artes marciales épicas.',
    minLevel: 35,
    targetEnemyType: 'any',
    targetMinLevel: 40,
    targetCount: 10,
    rewardXp: 11500,
    rewardGold: 2050,
    rewardEther: 10,
    rewardSkillByClass: {
      knight: 'knight_excalibur',
      vanguard: 'vanguard_colossus_judgment',
      mage: 'mage_meteor_cataclysm',
      healer: 'healer_celestial_hymn',
    },
  },
  {
    id: 'q_arcane_ashes',
    npcId: 'npc_selene',
    name: 'Cenizas de los Páramos',
    description: 'Elimina 6 Nigromantes (Nv. 85+) en los Páramos de Ceniza.',
    minLevel: 80,
    targetEnemyType: 'necromancer',
    targetMinLevel: 85,
    targetCount: 6,
    rewardXp: 36000,
    rewardGold: 3900,
    rewardEther: 15,
    rewardSkillByClass: {
      knight: 'knight_sk_0350',
      vanguard: 'vanguard_sk_0350',
      mage: 'mage_sk_0350',
      healer: 'healer_sk_0350',
    },
  },
  {
    id: 'q_temple_sanctuary',
    npcId: 'npc_elara',
    name: 'Luz en la Penumbra',
    description: 'Derrota 10 Gólems de Ceniza (Nv. 80+) para fortalecer el templo.',
    minLevel: 75,
    targetEnemyType: 'golem',
    targetMinLevel: 80,
    targetCount: 10,
    rewardXp: 32000,
    rewardGold: 3500,
    rewardEther: 14,
    rewardSkillByClass: {
      knight: 'knight_sk_0260',
      vanguard: 'vanguard_sk_0260',
      mage: 'mage_sk_0260',
      healer: 'healer_sk_0260',
    },
  },
  {
    id: 'q_golem_crush',
    npcId: 'npc_kael',
    name: 'Centinelas de Roca',
    description: 'Destruye 6 Gólems en el Bosque o Páramos (Nv. 45+).',
    minLevel: 40,
    targetEnemyType: 'golem',
    targetMinLevel: 45,
    targetCount: 6,
    rewardXp: 14500,
    rewardGold: 2250,
    rewardEther: 9,
    rewardSkillByClass: {
      knight: 'knight_sk_0180',
      vanguard: 'vanguard_sk_0180',
      mage: 'mage_sk_0180',
      healer: 'healer_sk_0180',
    },
  },
  {
    id: 'q_twilight_ruins',
    npcId: 'npc_kael',
    name: 'Ecos del Crepúsculo',
    description: 'Derrota 12 monstruos en las Ruinas del Crepúsculo (Nv. 200+).',
    minLevel: 190,
    targetEnemyType: 'any',
    targetMinLevel: 200,
    targetCount: 12,
    rewardXp: 118000,
    rewardGold: 8800,
    rewardEther: 22,
    rewardSkillByClass: {
      knight: 'knight_sk_0580',
      vanguard: 'vanguard_sk_0580',
      mage: 'mage_sk_0580',
      healer: 'healer_sk_0580',
    },
  },
  {
    id: 'q_tundra_warden',
    npcId: 'npc_malakor',
    name: 'El Guardián Helado',
    description: 'Vence a un Guardián Abisal de la Tundra o Dominio Carmesí (Nv. 500+).',
    minLevel: 480,
    targetEnemyType: 'warden',
    targetMinLevel: 500,
    targetCount: 1,
    rewardXp: 480000,
    rewardGold: 25000,
    rewardEther: 42,
    rewardSkillByClass: {
      knight: 'knight_sk_0840',
      vanguard: 'vanguard_sk_0840',
      mage: 'mage_sk_0840',
      healer: 'healer_sk_0840',
    },
  },
  {
    id: 'q_crimson_vanguard',
    npcId: 'npc_malakor',
    name: 'Asalto al Dominio Carmesí',
    description: 'Derrota 15 enemigos de nivel 1000 o superior.',
    minLevel: 960,
    targetEnemyType: 'any',
    targetMinLevel: 1000,
    targetCount: 15,
    rewardXp: 1240000,
    rewardGold: 52000,
    rewardEther: 68,
    rewardSkillByClass: {
      knight: 'knight_sk_1020',
      vanguard: 'vanguard_sk_1020',
      mage: 'mage_sk_1020',
      healer: 'healer_sk_1020',
    },
  },
  {
    id: 'q_demon_king_slay',
    npcId: 'npc_malakor',
    name: 'Fin del Rey Demonio',
    description: 'Derrota al Rey Demonio (Nivel 2000) en la Ciudadela del Noreste.',
    minLevel: 1600,
    targetEnemyType: 'demon_king',
    targetMinLevel: 1950,
    targetCount: 1,
    rewardXp: 4200000,
    rewardGold: 320000,
    rewardEther: 250,
    rewardSkillByClass: {
      knight: 'knight_sk_1180',
      vanguard: 'vanguard_sk_1180',
      mage: 'mage_sk_1180',
      healer: 'healer_sk_1180',
    },
  },
];

export function getNpcById(npcId: string): NpcDefinition | undefined {
  return WORLD_NPCS.find((n) => n.id === npcId);
}

export function getQuestById(questId: string): QuestDefinition | undefined {
  return WORLD_QUESTS.find((q) => q.id === questId);
}

export function getNpcShopSkills(npc: NpcDefinition, player: PlayerEntity): SkillDefinition[] {
  const targetClass: HeroClassId =
    npc.shopClassFilter && npc.shopClassFilter !== 'all' ? npc.shopClassFilter : player.classId;
  const classPool = getSkillsForClass(targetClass);
  const learnedSet = new Set(player.learnedSkills);

  // Curated unlearned skills around player's level matching NPC's tier range
  const matching = classPool.filter(
    (sk) =>
      !sk.isStarter &&
      !learnedSet.has(sk.id) &&
      npc.shopTierFilter.includes(sk.tier) &&
      sk.requirements.minLevel <= Math.max(15, player.level + 12)
  );

  // Sample deterministically across tiers so the merchant always offers 10 useful skills
  const step = Math.max(1, Math.floor(matching.length / 10));
  const picked: SkillDefinition[] = [];
  for (let i = 0; i < matching.length && picked.length < 10; i += step) {
    picked.push(matching[i]);
  }
  return picked;
}
