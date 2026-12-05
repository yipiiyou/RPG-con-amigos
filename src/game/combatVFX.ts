import * as THREE from 'three';
import type {
  HeroClassId,
  SkillDefinition,
  SkillEffectKind,
  SkillElement,
} from '../shared/types.ts';

export type CombatVfxElement =
  | 'fire'
  | 'ice'
  | 'heal'
  | 'lightning'
  | 'wind'
  | 'earth'
  | 'shadow'
  | 'holy';

export type SkillVfxArchetype =
  | 'dash'
  | 'wave_slash'
  | 'projectile'
  | 'aerial_aoe'
  | 'buff_heal'
  | 'heavy_melee';

export interface CombatElementPalette {
  element: CombatVfxElement;
  primaryCss: string;
  secondaryCss: string;
  accentCss: string;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
}

export interface ClassifiedSkillVFX {
  archetype: SkillVfxArchetype;
  palette: CombatElementPalette;
}

export const COMBAT_ELEMENT_PALETTES: Record<CombatVfxElement, CombatElementPalette> = {
  fire: {
    element: 'fire',
    primaryCss: '#ff3300',
    secondaryCss: '#ff8800',
    accentCss: '#ffd27d',
    primaryHex: 0xff3300,
    secondaryHex: 0xff8800,
    accentHex: 0xffd27d,
  },
  ice: {
    element: 'ice',
    primaryCss: '#00e5ff',
    secondaryCss: '#0088ff',
    accentCss: '#d8f8ff',
    primaryHex: 0x00e5ff,
    secondaryHex: 0x0088ff,
    accentHex: 0xd8f8ff,
  },
  heal: {
    element: 'heal',
    primaryCss: '#00ff66',
    secondaryCss: '#10b981',
    accentCss: '#ccffdd',
    primaryHex: 0x00ff66,
    secondaryHex: 0x10b981,
    accentHex: 0xccffdd,
  },
  lightning: {
    element: 'lightning',
    primaryCss: '#ffee00',
    secondaryCss: '#7c5cff',
    accentCss: '#ffffff',
    primaryHex: 0xffee00,
    secondaryHex: 0x7c5cff,
    accentHex: 0xffffff,
  },
  wind: {
    element: 'wind',
    primaryCss: '#aaffdd',
    secondaryCss: '#5eead4',
    accentCss: '#ffffff',
    primaryHex: 0xaaffdd,
    secondaryHex: 0x5eead4,
    accentHex: 0xffffff,
  },
  earth: {
    element: 'earth',
    primaryCss: '#ffaa00',
    secondaryCss: '#d97706',
    accentCss: '#ffe6a3',
    primaryHex: 0xffaa00,
    secondaryHex: 0xd97706,
    accentHex: 0xffe6a3,
  },
  shadow: {
    element: 'shadow',
    primaryCss: '#9900ff',
    secondaryCss: '#dc2626',
    accentCss: '#f0abfc',
    primaryHex: 0x9900ff,
    secondaryHex: 0xdc2626,
    accentHex: 0xf0abfc,
  },
  holy: {
    element: 'holy',
    primaryCss: '#ffdf73',
    secondaryCss: '#fff4cc',
    accentCss: '#ffffff',
    primaryHex: 0xffdf73,
    secondaryHex: 0xfff4cc,
    accentHex: 0xffffff,
  },
};

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function hasAnyKeyword(text: string, words: string[]): boolean {
  for (let i = 0; i < words.length; i++) {
    if (text.includes(words[i])) return true;
  }
  return false;
}

export function resolveElementFromColorOrProfile(
  element?: SkillElement | null,
  kind?: SkillEffectKind | null,
  colorHex?: string | null
): CombatVfxElement {
  if (element === 'fire') return 'fire';
  if (element === 'ice' || element === 'water') return 'ice';
  if (element === 'lightning') return 'lightning';
  if (element === 'wind') return 'wind';
  if (element === 'earth' || element === 'physical') return 'earth';
  if (element === 'shadow' || element === 'arcane') return 'shadow';
  if (element === 'poison') return 'heal';
  if (element === 'holy') {
    if (kind === 'heal' || kind === 'channel_heal' || kind === 'purify') return 'heal';
    return 'holy';
  }

  if (kind === 'fireball' || kind === 'meteor' || kind === 'beam_fire') return 'fire';
  if (kind === 'lance' || kind === 'beam_ice') return 'ice';
  if (kind === 'chain') return 'lightning';
  if (kind === 'heal' || kind === 'channel_heal') return 'heal';
  if (kind === 'sanctuary' || kind === 'revive_nova' || kind === 'purify' || kind === 'team_shield') return 'holy';
  if (kind === 'gravity' || kind === 'beam_arcane') return 'shadow';

  const c = (colorHex || '').toLowerCase();
  if (c.includes('ff3') || c.includes('ef44') || c.includes('f973') || c.includes('fb92')) return 'fire';
  if (c.includes('00e5') || c.includes('0088') || c.includes('38bd') || c.includes('7dd3') || c.includes('22d3')) return 'ice';
  if (c.includes('00ff') || c.includes('34d3') || c.includes('10b9') || c.includes('4ade')) return 'heal';
  if (c.includes('ffee') || c.includes('facc') || c.includes('eab3')) return 'lightning';
  if (c.includes('aaff') || c.includes('5eea') || c.includes('6ee7')) return 'wind';
  if (c.includes('9900') || c.includes('a855') || c.includes('c084') || c.includes('9333')) return 'shadow';
  if (c.includes('ffdf') || c.includes('fbbf') || c.includes('fde0') || c.includes('fef0')) return 'holy';
  return 'earth';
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

/**
 * Automatically analyzes any of the >4,800 generated or hand-authored skills
 * by reading its name, description, effect kind, element, and color,
 * returning the exact elemental palette + body/VFX archetype.
 */
export function classifySkillVFX(
  skill?: SkillDefinition | null,
  fallbackKind?: SkillEffectKind | null,
  fallbackColor?: string | null
): ClassifiedSkillVFX {
  const kind = skill?.effectProfile.kind ?? fallbackKind ?? 'slash';
  const color = skill?.effectProfile.color ?? fallbackColor ?? null;
  const rawText = skill ? `${skill.name} ${skill.description}` : '';
  const text = normalizeText(rawText);

  // 1. Resolve Elemental Color Palette
  let element: CombatVfxElement | null = null;
  if (text) {
    if (hasAnyKeyword(text, ['fuego', 'llama', 'igne', 'brasas', 'ceniza', 'magma', 'volcan', 'infierno', 'ardiente', 'pir', 'calcin', 'inciner'])) {
      element = 'fire';
    } else if (hasAnyKeyword(text, ['hielo', 'escarcha', 'agua', 'glaci', 'congel', 'nieve', 'ventisca', 'frio', 'cristal azul', 'crio'])) {
      element = 'ice';
    } else if (hasAnyKeyword(text, ['curar', 'curacion', 'sanar', 'sanacion', 'naturaleza', 'vida', 'vital', 'regener', 'brote', 'bosque', 'alivio', 'veneno'])) {
      element = 'heal';
    } else if (hasAnyKeyword(text, ['rayo', 'trueno', 'relampago', 'electr', 'centella', 'volt', 'chispa', 'estatica'])) {
      element = 'lightning';
    } else if (hasAnyKeyword(text, ['viento', 'aire', 'vendaval', 'brisa', 'ciclon', 'torbellino', 'rafaga', 'huracan', 'tempestad'])) {
      element = 'wind';
    } else if (hasAnyKeyword(text, ['sombra', 'oscur', 'maldicion', 'vacio', 'abismo', 'espectral', 'necro', 'tiniebla', 'sangre', 'carmesi', 'caos'])) {
      element = 'shadow';
    } else if (hasAnyKeyword(text, ['luz', 'sagrad', 'bendicion', 'divin', 'celest', 'aura', 'sol', 'radiante', 'purific', 'santuario', 'angel', 'fe'])) {
      element = 'holy';
    } else if (hasAnyKeyword(text, ['tierra', 'roca', 'piedra', 'acero', 'hierro', 'muro', 'terremoto', 'sism', 'martillo', 'fisic', 'bastian', 'yunque'])) {
      element = 'earth';
    }
  }
  if (!element) {
    element = resolveElementFromColorOrProfile(skill?.effectProfile.element, kind, color);
  }

  // 2. Resolve Body & VFX Archetype (A..F)
  let archetype: SkillVfxArchetype;

  // Buffs / Heals / Shields (Archetype E)
  if (
    kind === 'heal' ||
    kind === 'shield' ||
    kind === 'team_shield' ||
    kind === 'purify' ||
    kind === 'sanctuary' ||
    kind === 'revive_nova' ||
    kind === 'channel_heal' ||
    kind === 'channel_aegis' ||
    (text &&
      hasAnyKeyword(text, [
        'curar',
        'curacion',
        'sanar',
        'sanacion',
        'escudo',
        'bendicion',
        'defensa',
        'santuario',
        'egida',
        'proteccion',
        'purific',
        'revivir',
        'plegaria',
        'grito',
        'fortaleza',
        'bastion',
      ]) &&
      kind !== 'slash' &&
      kind !== 'dash_strike' &&
      kind !== 'wave')
  ) {
    archetype = 'buff_heal';
  }
  // Dash / Thrust / Lunge (Archetype A)
  else if (
    kind === 'dash_strike' ||
    (text &&
      hasAnyKeyword(text, [
        'estocada',
        'embestida',
        'dash',
        'carga',
        'salto',
        'perforar',
        'lunge',
        'arremetida',
        'impulso',
        'acometida',
        'paso ',
        'relampagueante',
      ]))
  ) {
    archetype = 'dash';
  }
  // Aerial / Area Summons (Archetype D)
  else if (
    kind === 'meteor' ||
    kind === 'chain' ||
    kind === 'gravity' ||
    (text &&
      hasAnyKeyword(text, [
        'lluvia',
        'tormenta',
        'meteoro',
        'explosion',
        'terremoto',
        'cataclismo',
        'juicio',
        'relampago',
        'trueno',
        'tempestad',
        'volcan',
        'ventisca',
        'diluvio',
        'eclipse',
      ]))
  ) {
    archetype = 'aerial_aoe';
  }
  // Ranged Crescent Cuts / Wind Waves (Archetype B)
  else if (
    kind === 'wave' ||
    kind === 'slash' ||
    (text &&
      hasAnyKeyword(text, [
        'corte',
        'tajo',
        'onda',
        'espadazo',
        'media luna',
        'rafaga',
        'filo',
        'hoja',
        'cuchilla',
        'excalibur',
        'viento',
      ]))
  ) {
    archetype = 'wave_slash';
  }
  // Magic Projectiles & Beams (Archetype C)
  else if (
    kind === 'bolt' ||
    kind === 'lance' ||
    kind === 'fireball' ||
    kind === 'beam_fire' ||
    kind === 'beam_ice' ||
    kind === 'beam_arcane' ||
    (text &&
      hasAnyKeyword(text, [
        'proyectil',
        'bola',
        'saeta',
        'flecha',
        'disparo',
        'esfera',
        'orbe',
        'descarga',
        'rayo',
        'lanza',
      ]))
  ) {
    archetype = 'projectile';
  }
  // Heavy Melee Spin / Slam (Archetype F)
  else {
    archetype = 'heavy_melee';
  }

  return {
    archetype,
    palette: COMBAT_ELEMENT_PALETTES[element],
  };
}

/**
 * Builds a dynamic tapered crescent Ribbon/Arc Slash Mesh using a custom GLSL shader
 * so the blade trail glows sharply along its leading edge and fades smoothly into the tail.
 * Local orientation: centered directly IN FRONT (+Z forward in character rig space).
 */
export function buildArcSlashRibbonMesh(
  radius = 1.45,
  arcAngle = Math.PI * 0.92,
  radialWidth = 0.56
): THREE.Mesh {
  const segs = 28;
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const uvs = new Float32Array((segs + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    // Sweep angle around Y axis centered at +Z (angle = 0 -> x=0, z=+r)
    const theta = (u - 0.5) * arcAngle;
    // Taper ribbon width smoothly at both ends, widest in the forward center
    const taper = Math.sin(u * Math.PI);
    const widthHere = radialWidth * (0.14 + 0.86 * taper);
    const rOuter = radius;
    const rInner = Math.max(0.22, radius - widthHere);

    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);

    const idx = i * 2;
    // Inner vertex (v = 0)
    positions[idx * 3] = sinT * rInner;
    positions[idx * 3 + 1] = 0;
    positions[idx * 3 + 2] = cosT * rInner;
    uvs[idx * 2] = u;
    uvs[idx * 2 + 1] = 0;

    // Outer vertex (v = 1)
    positions[(idx + 1) * 3] = sinT * rOuter;
    positions[(idx + 1) * 3 + 1] = 0;
    positions[(idx + 1) * 3 + 2] = cosT * rOuter;
    uvs[(idx + 1) * 2] = u;
    uvs[(idx + 1) * 2 + 1] = 1;

    if (i < segs) {
      const a = idx;
      const b = idx + 1;
      const c = idx + 2;
      const d = idx + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uPrimary: { value: new THREE.Color(0xf8fafc) },
      uSecondary: { value: new THREE.Color(0x38bdf8) },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uDir: { value: 1 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uPrimary;
      uniform vec3 uSecondary;
      uniform float uProgress;
      uniform float uOpacity;
      uniform float uDir;
      varying vec2 vUv;

      void main() {
        float u = uDir > 0.0 ? vUv.x : (1.0 - vUv.x);
        float head = clamp(uProgress * 1.18, 0.0, 1.2);
        // Active arc window behind the blade head
        float distBehind = head - u;
        if (distBehind < -0.05 || distBehind > 0.72) discard;

        float headMask = 1.0 - smoothstep(0.0, 0.06, -distBehind);
        float tailFade = 1.0 - smoothstep(0.06, 0.72, max(0.0, distBehind));
        float arcAlpha = headMask * tailFade;

        // Sharp glowing blade edge near v = 1
        float edgeMask = smoothstep(0.0, 0.72, vUv.y);
        float hotEdge = pow(vUv.y, 3.0);
        float leadFlash = exp(-abs(distBehind) * 16.0);

        vec3 col = mix(uSecondary, uPrimary, edgeMask);
        col = mix(col, vec3(1.55), clamp(hotEdge * 0.7 + leadFlash * 0.65, 0.0, 1.0));

        float alpha = arcAlpha * edgeMask * uOpacity * (0.45 + 0.55 * sin(vUv.x * 3.14159));
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * 1.25, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 10;
  return mesh;
}

export function updateArcSlashRibbonMesh(
  mesh: THREE.Mesh,
  active: boolean,
  progress: number,
  primaryHex: number,
  secondaryHex: number,
  dir: 1 | -1,
  tiltRad: number,
  scaleMult = 1,
  yOffset = 1.08
): void {
  if (!active || progress <= 0 || progress >= 1) {
    mesh.visible = false;
    return;
  }
  const mat = mesh.material as THREE.ShaderMaterial;
  const fade = progress < 0.15 ? progress / 0.15 : progress > 0.72 ? (1 - progress) / 0.28 : 1;
  mat.uniforms.uPrimary.value.setHex(primaryHex);
  mat.uniforms.uSecondary.value.setHex(secondaryHex);
  mat.uniforms.uProgress.value = progress;
  mat.uniforms.uOpacity.value = Math.max(0, Math.min(1, fade)) * 0.96;
  mat.uniforms.uDir.value = dir;

  mesh.visible = true;
  mesh.position.set(0, yOffset, 0.16);
  mesh.rotation.set(0.08, 0, tiltRad);
  mesh.scale.setScalar(scaleMult);
}

interface PooledVfxSlot {
  poolKey: string;
  group: THREE.Group;
  active: boolean;
  age: number;
  maxAge: number;
  update: (u: number, worldTime: number) => void;
  materials: THREE.Material[];
}

interface DashGhostSlot extends PooledVfxSlot {
  mat: THREE.MeshBasicMaterial;
  baseOpacity: number;
}

interface DashConeSlot extends PooledVfxSlot {
  cone: THREE.Mesh;
  coneMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

interface WaveSlashSlot extends PooledVfxSlot {
  ribbon: THREE.Mesh;
  primaryHex: number;
  secondaryHex: number;
}

interface AerialAoeSlot extends PooledVfxSlot {
  markRing: THREE.Mesh;
  markMat: THREE.MeshBasicMaterial;
  fillDisc: THREE.Mesh;
  fillMat: THREE.MeshBasicMaterial;
  skyCol: THREE.Mesh;
  colMat: THREE.MeshBasicMaterial;
  radius3: number;
}

interface BuffHealSlot extends PooledVfxSlot {
  pillar: THREE.Mesh;
  pillarMat: THREE.MeshBasicMaterial;
  rings: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
  motes: THREE.Mesh[];
  moteMat: THREE.MeshBasicMaterial;
  radius3: number;
}

interface HeavySlamSlot extends PooledVfxSlot {
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  crackMat: THREE.MeshBasicMaterial;
}

const sharedCombatGeo = {
  cone: new THREE.ConeGeometry(0.45, 1.4, 16, 1, true),
  ring: new THREE.RingGeometry(0.74, 1.0, 32),
  disc: new THREE.CircleGeometry(1, 24),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, true),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  octa: new THREE.OctahedronGeometry(0.24, 0),
  crackPlane: new THREE.PlaneGeometry(0.32, 1.65),
  torso: new THREE.CapsuleGeometry(0.24, 0.44, 4, 8),
  head: new THREE.SphereGeometry(0.2, 10, 8),
  limb: new THREE.CapsuleGeometry(0.085, 0.42, 4, 6),
};

export class CombatVfxManager {
  private scene: THREE.Scene;
  private activeSlots: PooledVfxSlot[] = [];
  private freePools = new Map<string, PooledVfxSlot[]>();
  private allSlots: PooledVfxSlot[] = [];
  private cameraShakeImpulse = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  private acquireSlot<T extends PooledVfxSlot>(key: string, createFn: () => T): T {
    const free = this.freePools.get(key);
    if (free && free.length > 0) {
      const slot = free.pop() as T;
      slot.active = true;
      slot.age = 0;
      slot.group.visible = true;
      this.activeSlots.push(slot);
      return slot;
    }
    const created = createFn();
    created.active = true;
    created.age = 0;
    created.group.visible = true;
    this.scene.add(created.group);
    this.allSlots.push(created);
    this.activeSlots.push(created);
    return created;
  }

  private releaseSlot(slot: PooledVfxSlot): void {
    slot.active = false;
    slot.group.visible = false;
    let list = this.freePools.get(slot.poolKey);
    if (!list) {
      list = [];
      this.freePools.set(slot.poolKey, list);
    }
    list.push(slot);
  }

  public consumeCameraShake(): number {
    const s = this.cameraShakeImpulse;
    this.cameraShakeImpulse = 0;
    return s;
  }

  public addCameraShake(amount: number): void {
    this.cameraShakeImpulse = Math.min(0.45, Math.max(this.cameraShakeImpulse, amount));
  }

  /**
   * Archetype A (Dash / Lunge): Ghost afterimage silhouettes + piercing elemental cone
   * along the forward dash vector.
   */
  public spawnDashAfterimages(
    startWx: number,
    startWy: number,
    startWz: number,
    endWx: number,
    endWy: number,
    endWz: number,
    yaw: number,
    palette: CombatElementPalette,
    _classId?: HeroClassId
  ): void {
    const ghostCount = 4;
    for (let i = 0; i < ghostCount; i++) {
      const t = i / ghostCount;
      const gx = THREE.MathUtils.lerp(startWx, endWx, t);
      const gy = THREE.MathUtils.lerp(startWy, endWy, t);
      const gz = THREE.MathUtils.lerp(startWz, endWz, t);

      const slot = this.acquireSlot<DashGhostSlot>('dash_ghost', () => {
        const g = new THREE.Group();
        const ghostMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.5,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const torso = new THREE.Mesh(sharedCombatGeo.torso, ghostMat);
        torso.position.y = 1.08;
        torso.rotation.x = 0.38;
        const head = new THREE.Mesh(sharedCombatGeo.head, ghostMat);
        head.position.set(0, 1.56, 0.18);
        const rArm = new THREE.Mesh(sharedCombatGeo.limb, ghostMat);
        rArm.position.set(0.32, 1.16, 0.25);
        rArm.rotation.x = -1.2;
        const lArm = new THREE.Mesh(sharedCombatGeo.limb, ghostMat);
        lArm.position.set(-0.32, 1.0, -0.2);
        lArm.rotation.x = 0.7;
        g.add(torso, head, rArm, lArm);

        const s: DashGhostSlot = {
          poolKey: 'dash_ghost',
          group: g,
          active: true,
          age: 0,
          maxAge: 0.36,
          mat: ghostMat,
          baseOpacity: 0.48,
          materials: [ghostMat],
          update: (u) => {
            s.mat.opacity = (1 - u) * s.baseOpacity;
            s.group.scale.setScalar(1 + u * 0.16);
          },
        };
        return s;
      });

      slot.group.position.set(gx, gy, gz);
      slot.group.rotation.set(0, yaw, 0);
      slot.group.scale.setScalar(1);
      slot.mat.color.setHex(i % 2 === 0 ? palette.primaryHex : palette.secondaryHex);
      slot.baseOpacity = 0.48 - t * 0.1;
      slot.mat.opacity = slot.baseOpacity;
      slot.maxAge = 0.36 + i * 0.05;
    }

    const coneSlot = this.acquireSlot<DashConeSlot>('dash_cone', () => {
      const coneGroup = new THREE.Group();
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(sharedCombatGeo.cone, coneMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.z = 0.95;
      cone.scale.set(1.25, 1.75, 1.25);

      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(sharedCombatGeo.ring, ringMat);
      ring.position.z = 0.45;
      ring.scale.setScalar(0.78);
      coneGroup.add(cone, ring);

      const s: DashConeSlot = {
        poolKey: 'dash_cone',
        group: coneGroup,
        active: true,
        age: 0,
        maxAge: 0.32,
        cone,
        coneMat,
        ring,
        ringMat,
        materials: [coneMat, ringMat],
        update: (u) => {
          s.coneMat.opacity = (1 - u) * 0.85;
          s.ringMat.opacity = (1 - u) * 0.9;
          s.cone.position.z = 0.95 + u * 0.85;
          s.cone.scale.set(1.25 * (1 - u * 0.25), 1.75 + u * 0.8, 1.25 * (1 - u * 0.25));
          s.ring.scale.setScalar(0.78 + u * 1.1);
        },
      };
      return s;
    });

    coneSlot.group.position.set(endWx, endWy + 1.05, endWz);
    coneSlot.group.rotation.set(0, yaw, 0);
    coneSlot.coneMat.color.setHex(palette.primaryHex);
    coneSlot.coneMat.opacity = 0.85;
    coneSlot.ringMat.color.setHex(palette.accentHex);
    coneSlot.ringMat.opacity = 0.9;
    coneSlot.cone.position.z = 0.95;
    coneSlot.cone.scale.set(1.25, 1.75, 1.25);
    coneSlot.ring.scale.setScalar(0.78);
  }

  /**
   * Archetype B (Wave Slash): Launches a sharp crescent wave arc strictly forward.
   */
  public spawnCrescentWaveBurst(
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    palette: CombatElementPalette,
    radius3 = 1.65
  ): void {
    const slot = this.acquireSlot<WaveSlashSlot>('wave_slash', () => {
      const g = new THREE.Group();
      const ribbon = buildArcSlashRibbonMesh(1.65, Math.PI * 0.82, 0.52);
      ribbon.visible = true;
      g.add(ribbon);

      const s: WaveSlashSlot = {
        poolKey: 'wave_slash',
        group: g,
        active: true,
        age: 0,
        maxAge: 0.34,
        ribbon,
        primaryHex: 0xffffff,
        secondaryHex: 0x38bdf8,
        materials: [ribbon.material as THREE.Material],
        update: (u) => {
          updateArcSlashRibbonMesh(
            s.ribbon,
            true,
            Math.min(0.99, u * 1.15),
            s.primaryHex,
            s.secondaryHex,
            1,
            0.12,
            1 + u * 0.45,
            0
          );
          s.ribbon.position.z = 0.25 + u * 1.75;
        },
      };
      return s;
    });

    slot.group.position.set(wx, wy + 1.05, wz);
    slot.group.rotation.set(0, yaw, 0);
    slot.group.scale.setScalar(radius3 / 1.65);
    slot.primaryHex = palette.primaryHex;
    slot.secondaryHex = palette.secondaryHex;
    const mat = slot.ribbon.material as THREE.ShaderMaterial;
    mat.uniforms.uPrimary.value.setHex(palette.primaryHex);
    mat.uniforms.uSecondary.value.setHex(palette.secondaryHex);
    slot.ribbon.visible = true;
    slot.ribbon.position.z = 0.25;
  }

  /**
   * Archetype D (Aerial AOE): Marks target area on ground in element color,
   * drops sky columns/meteors/lightning bolts, and pulses subtle camera shake.
   */
  public spawnAerialAoeStrike(
    tx: number,
    ty: number,
    tz: number,
    radius3: number,
    palette: CombatElementPalette,
    isLocalCamera = true
  ): void {
    const slot = this.acquireSlot<AerialAoeSlot>('aerial_aoe', () => {
      const g = new THREE.Group();
      const markMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const markRing = new THREE.Mesh(sharedCombatGeo.ring, markMat);
      markRing.rotation.x = -Math.PI / 2;

      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const fillDisc = new THREE.Mesh(sharedCombatGeo.disc, fillMat);
      fillDisc.rotation.x = -Math.PI / 2;

      const colMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const skyCol = new THREE.Mesh(sharedCombatGeo.cylinder, colMat);
      skyCol.position.y = 7.5;
      g.add(markRing, fillDisc, skyCol);

      const s: AerialAoeSlot = {
        poolKey: 'aerial_aoe',
        group: g,
        active: true,
        age: 0,
        maxAge: 0.72,
        markRing,
        markMat,
        fillDisc,
        fillMat,
        skyCol,
        colMat,
        radius3: 1.5,
        materials: [markMat, fillMat, colMat],
        update: (u, worldTime) => {
          const drop = Math.min(1, u * 3.2);
          s.skyCol.position.y = THREE.MathUtils.lerp(11.5, 4.5, drop);
          const colW = Math.max(0.5, s.radius3 * 0.55) * (1 - u * 0.35);
          s.skyCol.scale.set(colW, 12, colW);
          s.colMat.opacity = (1 - u) * 0.92;
          s.markMat.opacity = (1 - u) * 0.9;
          s.fillMat.opacity = (1 - u) * 0.3;
          s.markRing.rotation.z = worldTime * 3.0;
          s.markRing.scale.setScalar(Math.max(1.2, s.radius3) * (0.92 + u * 0.25));
        },
      };
      return s;
    });

    slot.group.position.set(tx, ty + 0.06, tz);
    slot.radius3 = radius3;
    slot.markMat.color.setHex(palette.primaryHex);
    slot.markMat.opacity = 0.9;
    slot.markRing.scale.setScalar(Math.max(1.2, radius3));
    slot.fillMat.color.setHex(palette.secondaryHex);
    slot.fillMat.opacity = 0.26;
    slot.fillDisc.scale.setScalar(Math.max(1.1, radius3 * 0.92));
    slot.colMat.color.setHex(palette.accentHex);
    slot.colMat.opacity = 0.88;
    slot.skyCol.position.y = 11.5;
    slot.skyCol.scale.set(Math.max(0.7, radius3 * 0.42), 15, Math.max(0.7, radius3 * 0.42));

    if (isLocalCamera) {
      this.addCameraShake(0.22);
    }
  }

  /**
   * Archetype E (Buff / Heal / Shield): Rising light pillars, expanding ground rings,
   * and orbiting elemental motes around the hero.
   */
  public spawnBuffHealAura(
    wx: number,
    wy: number,
    wz: number,
    palette: CombatElementPalette,
    radius3 = 1.6
  ): void {
    const slot = this.acquireSlot<BuffHealSlot>('buff_heal', () => {
      const g = new THREE.Group();
      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillar = new THREE.Mesh(sharedCombatGeo.cylinder, pillarMat);
      pillar.position.y = 1.9;
      g.add(pillar);

      const ringMats: THREE.MeshBasicMaterial[] = [];
      const rings: THREE.Mesh[] = [];
      for (let i = 0; i < 2; i++) {
        const rm = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const r = new THREE.Mesh(sharedCombatGeo.ring, rm);
        r.rotation.x = -Math.PI / 2;
        r.position.y = 0.08 + i * 0.12;
        g.add(r);
        ringMats.push(rm);
        rings.push(r);
      }

      const motes: THREE.Mesh[] = [];
      const moteMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let i = 0; i < 8; i++) {
        const m = new THREE.Mesh(sharedCombatGeo.octa, moteMat);
        m.scale.setScalar(0.55);
        g.add(m);
        motes.push(m);
      }

      const s: BuffHealSlot = {
        poolKey: 'buff_heal',
        group: g,
        active: true,
        age: 0,
        maxAge: 0.85,
        pillar,
        pillarMat,
        rings,
        ringMats,
        motes,
        moteMat,
        radius3: 1.6,
        materials: [pillarMat, ...ringMats, moteMat],
        update: (u, worldTime) => {
          const fade = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
          s.pillarMat.opacity = Math.max(0, fade * 0.45);
          s.pillar.scale.set(
            s.radius3 * (0.9 + u * 0.4),
            3.6 + u * 1.4,
            s.radius3 * (0.9 + u * 0.4)
          );
          for (let i = 0; i < s.rings.length; i++) {
            const ru = (u + i * 0.22) % 1;
            s.rings[i].scale.setScalar(0.65 + ru * s.radius3 * 1.35);
            s.rings[i].position.y = 0.08 + u * (1.2 + i * 0.6);
            s.ringMats[i].opacity = (1 - u) * 0.85;
          }
          s.moteMat.opacity = Math.max(0, fade);
          for (let i = 0; i < s.motes.length; i++) {
            const a = worldTime * 4.2 + (i * Math.PI * 2) / s.motes.length;
            const r = s.radius3 * (0.68 + Math.sin(u * Math.PI) * 0.3);
            s.motes[i].position.set(
              Math.cos(a) * r,
              0.25 + u * 2.4 + (i % 3) * 0.25,
              Math.sin(a) * r
            );
            s.motes[i].rotation.y = worldTime * 5;
          }
        },
      };
      return s;
    });

    slot.group.position.set(wx, wy + 0.05, wz);
    slot.radius3 = radius3;
    slot.pillarMat.color.setHex(palette.primaryHex);
    slot.pillarMat.opacity = 0.52;
    slot.pillar.scale.set(radius3 * 0.95, 3.8, radius3 * 0.95);
    slot.ringMats[0].color.setHex(palette.primaryHex);
    slot.ringMats[1].color.setHex(palette.accentHex);
    slot.moteMat.color.setHex(palette.accentHex);
  }

  /**
   * Archetype F (Heavy Melee Slam): Forward ground shockwave & radial fissure cracks
   * right IN FRONT of the hero after the spin-leap slam, plus subtle camera shake.
   */
  public spawnHeavySlamCrack(
    wx: number,
    wy: number,
    wz: number,
    yaw: number,
    palette: CombatElementPalette,
    isLocalCamera = true
  ): void {
    const slot = this.acquireSlot<HeavySlamSlot>('heavy_melee', () => {
      const g = new THREE.Group();
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(sharedCombatGeo.ring, ringMat);
      ring.rotation.x = -Math.PI / 2;
      g.add(ring);

      const crackMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      for (let i = 0; i < 6; i++) {
        const a = ((i - 2.5) / 5) * Math.PI * 0.9;
        const crack = new THREE.Mesh(sharedCombatGeo.crackPlane, crackMat);
        crack.rotation.x = -Math.PI / 2;
        crack.rotation.z = a;
        crack.position.set(Math.sin(a) * 0.72, 0.02, Math.cos(a) * 0.72);
        g.add(crack);
      }

      const s: HeavySlamSlot = {
        poolKey: 'heavy_melee',
        group: g,
        active: true,
        age: 0,
        maxAge: 0.56,
        ring,
        ringMat,
        crackMat,
        materials: [ringMat, crackMat],
        update: (u) => {
          s.ring.scale.setScalar(0.5 + u * 2.5);
          s.ringMat.opacity = (1 - u) * 0.92;
          s.crackMat.opacity = (1 - u) * 0.88;
          s.group.scale.set(1 + u * 0.25, 1, 1 + u * 0.35);
        },
      };
      return s;
    });

    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    slot.group.position.set(wx + fwdX * 1.35, wy + 0.06, wz + fwdZ * 1.35);
    slot.group.rotation.set(0, yaw, 0);
    slot.group.scale.set(1, 1, 1);
    slot.ringMat.color.setHex(palette.primaryHex);
    slot.ringMat.opacity = 0.92;
    slot.crackMat.color.setHex(palette.secondaryHex);
    slot.crackMat.opacity = 0.88;
    if (isLocalCamera) {
      this.addCameraShake(0.18);
    }
  }

  public update(dt: number, worldTime: number): void {
    for (let i = this.activeSlots.length - 1; i >= 0; i--) {
      const slot = this.activeSlots[i];
      slot.age += dt;
      const u = slot.age / Math.max(0.01, slot.maxAge);
      if (u >= 1) {
        this.releaseSlot(slot);
        this.activeSlots.splice(i, 1);
      } else {
        slot.update(u, worldTime);
      }
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.allSlots.length; i++) {
      const slot = this.allSlots[i];
      this.scene.remove(slot.group);
      for (const m of slot.materials) {
        m.dispose();
      }
      if (slot.poolKey === 'wave_slash') {
        (slot as WaveSlashSlot).ribbon.geometry.dispose();
      }
    }
    this.activeSlots = [];
    this.freePools.clear();
    this.allSlots = [];
  }
}
