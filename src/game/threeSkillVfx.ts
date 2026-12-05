import * as THREE from 'three';
import type { GroundZone, Projectile, SkillEffectKind, VisualEffect } from '../shared/types.ts';
import { getSkillById } from '../shared/skills.ts';
import { classifySkillVFX } from './combatVFX.ts';
import { createMagicSigilTexture, getBeamEnergyTexture, type MagicSigilElement } from './threeTextures.ts';

const _vfxColor = new THREE.Color();
const _vfxHotColor = new THREE.Color();
const _vfxWhiteColor = new THREE.Color(0xffffff);

export type SigilPlacement = 'sky' | 'ground' | 'muzzle' | 'aura';

export function getSkillSigilPlacement(kind?: SkillEffectKind | null): SigilPlacement {
  if (kind === 'meteor' || kind === 'chain' || kind === 'revive_nova') return 'sky';
  if (
    kind === 'sanctuary' ||
    kind === 'gravity' ||
    kind === 'slam' ||
    kind === 'whirl' ||
    kind === 'purify' ||
    kind === 'channel_heal' ||
    kind === 'channel_whirl' ||
    kind === 'channel_aegis'
  ) {
    return 'ground';
  }
  if (kind === 'shield' || kind === 'team_shield' || kind === 'dash_strike' || kind === 'heal' || kind === 'slash') {
    return 'aura';
  }
  return 'muzzle';
}

export function getSkillSigilElement(
  kind?: SkillEffectKind | null,
  colorHex?: string
): MagicSigilElement {
  const c = (colorHex || '').toLowerCase();
  if (kind === 'fireball' || kind === 'meteor' || kind === 'beam_fire') return 'fire';
  if (kind === 'lance' || kind === 'beam_ice') return 'ice';
  if (kind === 'chain') return 'lightning';
  if (
    kind === 'heal' ||
    kind === 'purify' ||
    kind === 'sanctuary' ||
    kind === 'revive_nova' ||
    kind === 'channel_heal' ||
    kind === 'team_shield'
  ) {
    return 'holy';
  }
  if (kind === 'gravity' || kind === 'beam_arcane' || kind === 'bolt') return 'void';
  if (kind === 'slam' || kind === 'shield' || kind === 'channel_aegis') return 'earth';
  if (kind === 'slash' || kind === 'whirl' || kind === 'wave' || kind === 'dash_strike' || kind === 'channel_whirl') {
    if (c.includes('f97316') || c.includes('ef4444')) return 'fire';
    if (c.includes('38bdf8') || c.includes('06b6d4')) return 'ice';
    if (c.includes('fbbf24') || c.includes('fde047')) return 'holy';
    return 'martial';
  }
  if (c.includes('f97316') || c.includes('ef4444') || c.includes('fb923c')) return 'fire';
  if (c.includes('38bdf8') || c.includes('67e8f9') || c.includes('0ea5e9')) return 'ice';
  if (c.includes('facc15') || c.includes('fef08a')) return 'lightning';
  if (c.includes('34d399') || c.includes('10b981') || c.includes('fde68a')) return 'holy';
  return 'void';
}

// Prebuilt sculpted 3D geometries for arrows, lances, crescent slashes, and gyroscopic orbs (zero GC per cast)
function createArrowheadGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.34);
  s.lineTo(0.14, 0.02);
  s.lineTo(0.05, 0.06);
  s.lineTo(0.035, -0.06);
  s.lineTo(-0.035, -0.06);
  s.lineTo(-0.05, 0.06);
  s.lineTo(-0.14, 0.02);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2); // Tip points +Z
  return geo;
}

function createFletchingGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, 0.14);
  s.lineTo(0.11, -0.06);
  s.lineTo(0.08, -0.18);
  s.lineTo(0, -0.11);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.rotateY(Math.PI / 2); // Blade plane lies along YZ, tip outward along +Y, length along Z
  return geo;
}

function createCrescentBladeGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.92, -0.35);
  s.quadraticCurveTo(0, 0.72, 0.92, -0.35);
  s.quadraticCurveTo(0, 0.22, -0.92, -0.35);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2); // Curved leading edge faces +Z
  return geo;
}

function createHelixSpiralGeometry(radius = 0.17, turns = 2.6, length = 1.05): THREE.TubeGeometry {
  const pts: THREE.Vector3[] = [];
  const steps = 34;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * Math.PI * 2 * turns;
    const r = radius * (0.45 + 0.55 * Math.sin(t * Math.PI));
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, (t - 0.5) * length));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 32, 0.024, 6, false);
}

const sharedVfxGeo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  icosa: new THREE.IcosahedronGeometry(1, 1),
  octa: new THREE.OctahedronGeometry(1, 0),
  dodeca: new THREE.DodecahedronGeometry(1, 0),
  cone: new THREE.ConeGeometry(0.5, 1, 16),
  cone4: new THREE.ConeGeometry(0.5, 1, 4),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16, 1, true),
  solidCylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 16),
  torus: new THREE.TorusGeometry(1, 0.08, 12, 36),
  torusThick: new THREE.TorusGeometry(1, 0.14, 12, 32),
  torusArc: new THREE.TorusGeometry(1, 0.09, 12, 28, Math.PI * 0.95),
  ring: new THREE.RingGeometry(0.76, 1, 36),
  ringWide: new THREE.RingGeometry(0.52, 1, 32),
  circle: new THREE.CircleGeometry(1, 36),
  sigilPlane: new THREE.PlaneGeometry(2, 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  slashArc: new THREE.RingGeometry(0.58, 1.0, 30, 1, -1.05, 2.1),
  slashOuter: new THREE.TorusGeometry(0.92, 0.055, 10, 32, 2.1),
  dome: new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
  geodesicDome: new THREE.IcosahedronGeometry(1, 1),
  arrowhead: createArrowheadGeometry(),
  fletching: createFletchingGeometry(),
  crescentBlade: createCrescentBladeGeometry(),
  helixSpiral: createHelixSpiralGeometry(),
};

function parseColor(hexStr?: string, fallback = 0x38bdf8): THREE.Color {
  if (!hexStr) return new THREE.Color(fallback);
  try {
    return new THREE.Color(hexStr);
  } catch {
    return new THREE.Color(fallback);
  }
}

function makeGlowMat(
  color: THREE.Color | number,
  opacity = 0.9,
  doubleSide = false,
  wireframe = false
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: false,
    wireframe,
  });
}

function makeAdditiveMat(
  color: THREE.Color | number,
  opacity = 0.85,
  doubleSide = true
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

export function disposeVfxGroup(group: THREE.Object3D): void {
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      if (obj.userData.ownGeo && obj.geometry) {
        obj.geometry.dispose();
      }
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) mats.add(m);
      } else if (obj.material) {
        mats.add(obj.material);
      }
    }
  });
  for (const m of mats) {
    m.dispose();
  }
}

export function buildCastSigilGroup(
  colorHex = 0x38bdf8,
  radius = 0.45,
  element: MagicSigilElement = 'void'
): THREE.Group {
  const g = new THREE.Group();
  const baseCol = new THREE.Color(colorHex);
  const hotCol = baseCol.clone().lerp(new THREE.Color(0xffffff), 0.55);
  const tex = createMagicSigilTexture(element);

  // Main high-res anime magic circle disc
  const mainDisc = new THREE.Mesh(
    sharedVfxGeo.sigilPlane,
    new THREE.MeshBasicMaterial({
      map: tex,
      color: baseCol,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  mainDisc.scale.setScalar(radius * 1.15);
  mainDisc.userData.isSigilMain = true;
  mainDisc.userData.baseR = radius * 1.15;
  mainDisc.userData.sigilElem = element;
  g.add(mainDisc);

  // Counter-rotating inner holographic seal layer for 3D anime parallax depth
  const innerDisc = new THREE.Mesh(
    sharedVfxGeo.sigilPlane,
    new THREE.MeshBasicMaterial({
      map: tex,
      color: hotCol,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  innerDisc.scale.setScalar(radius * 0.76);
  innerDisc.position.z = radius * 0.14;
  innerDisc.userData.isSigilInner = true;
  innerDisc.userData.baseR = radius * 0.76;
  innerDisc.userData.baseZ = radius * 0.14;
  g.add(innerDisc);

  const outerRing = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(baseCol, 0.75));
  outerRing.scale.setScalar(radius * 1.12);
  outerRing.userData.isOuterRing = true;
  outerRing.userData.baseR = radius * 1.12;
  g.add(outerRing);

  const core = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(hotCol, 0.92, false));
  core.scale.setScalar(radius * 0.2);
  core.position.z = radius * 0.16;
  core.userData.isCore = true;
  core.userData.baseR = radius * 0.2;
  g.add(core);

  for (let i = 0; i < 4; i++) {
    const shard = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(hotCol, 0.9, false));
    shard.scale.set(radius * 0.09, radius * 0.16, radius * 0.09);
    shard.userData.orbitIdx = i;
    shard.userData.orbitR = radius * 1.04;
    g.add(shard);
  }

  return g;
}

export function updateCastSigilGroup(
  g: THREE.Group,
  colorHexStr: string | undefined,
  worldTime: number,
  isReady: boolean,
  chargeRatio = 0,
  element: MagicSigilElement = 'void',
  releaseFade = 1
): void {
  _vfxColor.set(colorHexStr || (isReady ? '#fde047' : '#38bdf8'));
  _vfxHotColor.copy(_vfxColor).lerp(_vfxWhiteColor, isReady ? 0.58 : 0.35);

  const spinSpeed = isReady ? 2.2 : 0.75 + chargeRatio * 0.9;
  const openEase = Math.max(0.38, isReady ? 1.06 + Math.sin(worldTime * 11) * 0.04 : 0.48 + chargeRatio * 0.54);
  const fade = Math.max(0, Math.min(1, releaseFade));

  for (const child of g.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material as THREE.MeshBasicMaterial;
    if (child.userData.isSigilMain) {
      if (child.userData.sigilElem !== element) {
        child.userData.sigilElem = element;
        mat.map = createMagicSigilTexture(element);
        mat.needsUpdate = true;
      }
      mat.color.copy(_vfxColor);
      mat.opacity = (isReady ? 0.95 : 0.52 + chargeRatio * 0.4) * fade;
      const baseR = (child.userData.baseR as number) || 0.5;
      child.scale.setScalar(baseR * openEase);
      child.rotation.z = worldTime * spinSpeed;
    } else if (child.userData.isSigilInner) {
      if (mat.map !== createMagicSigilTexture(element)) {
        mat.map = createMagicSigilTexture(element);
        mat.needsUpdate = true;
      }
      mat.color.copy(_vfxHotColor);
      mat.opacity = (isReady ? 0.8 : 0.38 + chargeRatio * 0.36) * fade;
      const baseR = (child.userData.baseR as number) || 0.35;
      const baseZ = (child.userData.baseZ as number) || 0.06;
      child.scale.setScalar(baseR * openEase);
      child.position.z = baseZ * (isReady ? 1.35 + Math.sin(worldTime * 8) * 0.15 : 0.7 + chargeRatio * 0.5);
      child.rotation.z = -worldTime * spinSpeed * 1.55;
    } else if (child.userData.isOuterRing) {
      mat.color.copy(_vfxColor);
      mat.opacity = (isReady ? 0.76 : 0.4 + chargeRatio * 0.3) * fade;
      const baseR = (child.userData.baseR as number) || 0.5;
      child.scale.setScalar(baseR * openEase);
      child.rotation.z = -worldTime * spinSpeed * 0.8;
    } else if (child.userData.isCore) {
      mat.color.copy(_vfxHotColor);
      mat.opacity = (isReady ? 0.92 : 0.55 + chargeRatio * 0.35) * fade;
      const baseR = (child.userData.baseR as number) || 0.1;
      const pulse = 1 + (isReady ? 0.25 : 0) + Math.sin(worldTime * 11) * 0.12;
      child.scale.setScalar(baseR * pulse * openEase);
      child.rotation.y = worldTime * 5.0;
      child.rotation.x = worldTime * 3.5;
    } else if (child.userData.orbitIdx !== undefined) {
      mat.color.copy(_vfxHotColor);
      mat.opacity = (isReady ? 0.9 : 0.45 + chargeRatio * 0.38) * fade;
      const idx = child.userData.orbitIdx as number;
      const r = ((child.userData.orbitR as number) || 0.45) * openEase;
      const a = worldTime * (spinSpeed * 1.4) + (idx * Math.PI * 2) / 4;
      child.position.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(a * 2 + worldTime * 4) * 0.04);
      child.rotation.z = a;
    }
  }
}

// ==================== PROJECTILE 3D VFX ====================

type ProjectileArchetype = 'arrow' | 'lance' | 'crescent' | 'orb' | 'beam';

function detectProjectileArchetype(prj: Projectile): ProjectileArchetype {
  const sk = prj.skillId ? getSkillById(prj.skillId) : undefined;
  const text = `${sk?.name ?? ''} ${sk?.description ?? ''} ${prj.skillKind ?? ''} ${prj.kind ?? ''}`.toLowerCase();

  if (
    prj.kind === 'excalibur_wave' ||
    /\b(tajo|corte|onda|medialuna|cuchilla|hoja|sable|filo|guadaña|slash|wave|excalibur|crescent|segador)\b/.test(text)
  ) {
    return 'crescent';
  }
  if (/\b(rayo|haz|láser|laser|beam)\b/.test(text)) {
    return 'beam';
  }
  if (
    /\b(lanza|jabalina|estaca|pica|arpón|arpon|tridente|alabarda|lance)\b/.test(text) &&
    !/\b(flecha|saeta|virote|dardo|arrow)\b/.test(text)
  ) {
    return 'lance';
  }
  if (
    prj.kind === 'arrow' ||
    /\b(flecha|saeta|virote|dardo|disparo|tiro|saetazo|lluvia|arrow|bolt)\b/.test(text)
  ) {
    if (prj.kind === 'arcane_bolt' || prj.kind === 'radiant_bolt') {
      if (/\b(flecha|saeta|virote|dardo|disparo|arrow)\b/.test(text)) return 'arrow';
    } else {
      return 'arrow';
    }
  }
  if (prj.kind === 'frost_lance') {
    return 'lance';
  }
  return 'orb';
}

function getProjectileBaseColor(prj: Projectile, out: THREE.Color): THREE.Color {
  const fallback =
    prj.kind === 'fireball'
      ? 0xf97316
      : prj.kind === 'frost_lance'
      ? 0x38bdf8
      : prj.kind === 'radiant_bolt'
      ? 0xfde68a
      : prj.kind === 'excalibur_wave'
      ? 0xfde047
      : prj.kind === 'boss_orb'
      ? 0xef4444
      : prj.kind === 'necrotic'
      ? 0xa855f7
      : prj.kind === 'arrow'
      ? 0xe2e8f0
      : 0x38bdf8;
  if (prj.color) {
    try {
      out.set(prj.color);
      return out;
    } catch {
      // fallback
    }
  }
  out.setHex(fallback);
  return out;
}

export function getProjectilePoolKey(prj: Projectile): string {
  const archetype = detectProjectileArchetype(prj);
  const isLarge = archetype === 'orb' && (prj.kind === 'fireball' || prj.kind === 'boss_orb');
  return `${archetype}:${isLarge ? 1 : 0}`;
}

export function resetProjectileVfx(group: THREE.Group, prj: Projectile): void {
  getProjectileBaseColor(prj, _vfxColor);
  _vfxHotColor.copy(_vfxColor).lerp(_vfxWhite, 0.58);
  group.scale.set(1, 1, 1);
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const role = child.userData.vfxRole as string | undefined;
    const mat = child.material as THREE.MeshBasicMaterial;
    if (role === 'base') {
      mat.color.copy(_vfxColor);
    } else if (role === 'hot') {
      mat.color.copy(_vfxHotColor);
    }
  }
}

const _vfxWhite = new THREE.Color(0xffffff);

export function buildProjectileVfx(prj: Projectile): THREE.Group {
  const g = new THREE.Group();
  const baseCol = getProjectileBaseColor(prj, new THREE.Color());
  const hotCol = baseCol.clone().lerp(_vfxWhite, 0.58);
  const archetype = detectProjectileArchetype(prj);
  g.userData.poolKey = getProjectilePoolKey(prj);

  if (archetype === 'crescent') {
    // Sculpted beveled 3D Crescent Blade oriented to slice forward (+Z)
    const blade = new THREE.Mesh(sharedVfxGeo.crescentBlade, makeAdditiveMat(baseCol, 0.94));
    blade.scale.set(1.22, 1.0, 1.18);
    blade.userData.vfxRole = 'base';
    g.add(blade);

    const hotEdge = new THREE.Mesh(sharedVfxGeo.torusArc, makeAdditiveMat(0xffffff, 0.9));
    hotEdge.scale.set(1.1, 0.72, 1.1);
    hotEdge.rotation.x = Math.PI / 2;
    hotEdge.rotation.z = -Math.PI * 0.95 * 0.5 + Math.PI / 2;
    hotEdge.position.z = 0.08;
    hotEdge.userData.vfxRole = 'white';
    g.add(hotEdge);

    const wake = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(baseCol, 0.45));
    wake.scale.set(1.35, 1.5, 0.22);
    wake.rotation.x = -Math.PI / 2;
    wake.position.z = -0.42;
    wake.userData.vfxRole = 'base';
    g.add(wake);
  } else if (archetype === 'arrow') {
    // Full 3D Arrow/Bolt: faceted broadhead tip (+Z), metallic collar, cylindrical shaft, 3 stabilizing feathers (-Z)
    const tipCore = new THREE.Mesh(sharedVfxGeo.arrowhead, makeGlowMat(0xffffff, 0.98, false));
    tipCore.scale.set(0.95, 0.95, 1.05);
    tipCore.position.z = 0.56;
    tipCore.userData.vfxRole = 'white';
    g.add(tipCore);

    const tipAura = new THREE.Mesh(sharedVfxGeo.arrowhead, makeAdditiveMat(baseCol, 0.78, true));
    tipAura.scale.set(1.24, 1.24, 1.24);
    tipAura.position.z = 0.55;
    tipAura.userData.vfxRole = 'base';
    g.add(tipAura);

    const collar = new THREE.Mesh(sharedVfxGeo.torus, makeGlowMat(hotCol, 0.95));
    collar.scale.setScalar(0.085);
    collar.position.z = 0.36;
    collar.userData.vfxRole = 'hot';
    g.add(collar);

    const shaft = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeGlowMat(baseCol, 0.92));
    shaft.scale.set(0.055, 0.96, 0.055);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.1;
    shaft.userData.vfxRole = 'base';
    g.add(shaft);

    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const fin = new THREE.Mesh(sharedVfxGeo.fletching, makeAdditiveMat(hotCol, 0.9, true));
      fin.scale.set(1.1, 1.15, 1.2);
      fin.position.set(Math.cos(ang) * 0.025, Math.sin(ang) * 0.025, -0.44);
      fin.rotation.z = ang - Math.PI / 2;
      fin.userData.vfxRole = 'hot';
      g.add(fin);
    }
  } else if (archetype === 'lance') {
    // Long sharp Elemental Spear/Javelin with dual spinning energy helix spirals
    const spearTip = new THREE.Mesh(sharedVfxGeo.cone4, makeGlowMat(0xffffff, 0.98, false));
    spearTip.scale.set(0.24, 0.76, 0.24);
    spearTip.rotation.x = Math.PI / 2;
    spearTip.position.z = 0.72;
    spearTip.userData.vfxRole = 'white';
    g.add(spearTip);

    const spearAura = new THREE.Mesh(sharedVfxGeo.cone4, makeAdditiveMat(baseCol, 0.65, true));
    spearAura.scale.set(0.36, 0.88, 0.36);
    spearAura.rotation.x = Math.PI / 2;
    spearAura.position.z = 0.7;
    spearAura.userData.vfxRole = 'base';
    g.add(spearAura);

    const shaft = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeGlowMat(hotCol, 0.92));
    shaft.scale.set(0.085, 1.32, 0.085);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = -0.18;
    shaft.userData.vfxRole = 'hot';
    g.add(shaft);

    const helix1 = new THREE.Mesh(sharedVfxGeo.helixSpiral, makeAdditiveMat(baseCol, 0.9, true));
    helix1.userData.spinAxisZ = 1;
    helix1.userData.vfxRole = 'base';
    g.add(helix1);

    const helix2 = new THREE.Mesh(sharedVfxGeo.helixSpiral, makeAdditiveMat(hotCol, 0.78, true));
    helix2.rotation.z = Math.PI;
    helix2.userData.spinAxisZ = 2;
    helix2.userData.vfxRole = 'hot';
    g.add(helix2);

    const guardRing = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(baseCol, 0.85));
    guardRing.scale.setScalar(0.22);
    guardRing.position.z = 0.34;
    guardRing.userData.spinAxisZ = -1;
    guardRing.userData.vfxRole = 'base';
    g.add(guardRing);
  } else if (archetype === 'beam') {
    // Sleek steady energy ray bolt (pure white core + steady elemental sheath, zero flicker)
    const core = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(0xffffff, 0.96, false));
    core.scale.set(0.09, 1.45, 0.09);
    core.rotation.x = Math.PI / 2;
    core.userData.vfxRole = 'white';
    g.add(core);

    const sheath = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(baseCol, 0.62, false));
    sheath.scale.set(0.24, 1.5, 0.24);
    sheath.rotation.x = Math.PI / 2;
    sheath.userData.vfxRole = 'base';
    g.add(sheath);

    const leadCone = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(0xffffff, 0.92, false));
    leadCone.scale.set(0.24, 0.42, 0.24);
    leadCone.rotation.x = Math.PI / 2;
    leadCone.position.z = 0.82;
    leadCone.userData.vfxRole = 'white';
    g.add(leadCone);
  } else {
    // Detailed Orb / Meteor / Energy Sphere: faceted incandescent core + tilted gyroscopic rings + flame tail
    const isLarge = prj.kind === 'fireball' || prj.kind === 'boss_orb';
    const scaleFactor = isLarge ? 1.18 : 0.92;

    const core = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(0xffffff, 0.98, false));
    core.scale.setScalar(0.24 * scaleFactor);
    core.userData.spin = 1;
    core.userData.vfxRole = 'white';
    g.add(core);

    const shell = new THREE.Mesh(sharedVfxGeo.icosa, makeAdditiveMat(baseCol, 0.8, false));
    shell.scale.setScalar(0.34 * scaleFactor);
    shell.userData.spin = 2;
    shell.userData.vfxRole = 'base';
    g.add(shell);

    const orbitA = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(hotCol, 0.92));
    orbitA.scale.setScalar(0.46 * scaleFactor);
    orbitA.rotation.x = Math.PI * 0.32;
    orbitA.userData.spinOrbit = 1;
    orbitA.userData.vfxRole = 'hot';
    g.add(orbitA);

    const orbitB = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(baseCol, 0.84));
    orbitB.scale.setScalar(0.54 * scaleFactor);
    orbitB.rotation.y = Math.PI * 0.38;
    orbitB.userData.spinOrbit = 2;
    orbitB.userData.vfxRole = 'base';
    g.add(orbitB);

    const tail = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(baseCol, 0.6));
    tail.scale.set(0.32 * scaleFactor, 0.95 * scaleFactor, 0.32 * scaleFactor);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.52 * scaleFactor;
    tail.userData.vfxRole = 'base';
    g.add(tail);

    if (isLarge) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI * 2) / 4;
        const tongue = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(hotCol, 0.72));
        tongue.scale.set(0.18, 0.65, 0.18);
        tongue.rotation.x = -Math.PI / 2 + Math.sin(a) * 0.2;
        tongue.rotation.z = Math.cos(a) * 0.2;
        tongue.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.38);
        tongue.userData.vfxRole = 'hot';
        g.add(tongue);
      }
    }
  }

  return g;
}

export function updateProjectileVfx(group: THREE.Group, prj: Projectile, worldTime: number): void {
  group.rotation.order = 'YXZ';
  group.rotation.y = Math.atan2(prj.vx, prj.vy);
  group.rotation.x = -Math.atan2(prj.vz ?? 0, Math.hypot(prj.vx, prj.vy));
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    if (child.userData.spin === 1) {
      child.rotation.z = worldTime * 9;
      child.rotation.x = worldTime * 6;
    } else if (child.userData.spin === 2) {
      child.rotation.x = worldTime * 7;
      child.rotation.y = worldTime * 11;
    } else if (child.userData.spinAxisZ === 1) {
      child.rotation.z = worldTime * 14;
    } else if (child.userData.spinAxisZ === 2) {
      child.rotation.z = Math.PI + worldTime * 14;
    } else if (child.userData.spinAxisZ === -1) {
      child.rotation.z = -worldTime * 10;
    } else if (child.userData.spinOrbit === 1) {
      child.rotation.x = Math.PI * 0.32 + worldTime * 6.5;
      child.rotation.y = worldTime * 8.5;
    } else if (child.userData.spinOrbit === 2) {
      child.rotation.y = Math.PI * 0.38 - worldTime * 7.5;
      child.rotation.z = worldTime * 6.0;
    }
  }
}

// ==================== GROUND ZONE 3D VFX ====================

export function buildGroundZoneVfx(z: GroundZone): THREE.Group {
  const g = new THREE.Group();
  const r = z.radius * (2 / 48);
  const isGrav = z.kind === 'gravity_well';

  // Ground fill
  const fill = new THREE.Mesh(
    sharedVfxGeo.circle,
    makeGlowMat(isGrav ? 0x3b0764 : 0x065f46, 0.24, true)
  );
  fill.scale.setScalar(r);
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.04;
  g.add(fill);

  // Outer rotating boundary ring
  const outer = new THREE.Mesh(
    sharedVfxGeo.ring,
    makeAdditiveMat(isGrav ? 0xc084fc : 0xfde68a, 0.78)
  );
  outer.scale.setScalar(r);
  outer.rotation.x = -Math.PI / 2;
  outer.position.y = 0.06;
  outer.userData.spinY = isGrav ? -1.8 : 1.1;
  g.add(outer);

  const innerRing = new THREE.Mesh(
    sharedVfxGeo.torusArc,
    makeAdditiveMat(isGrav ? 0xa855f7 : 0x34d399, 0.85)
  );
  innerRing.scale.setScalar(r * 0.65);
  innerRing.rotation.x = Math.PI / 2;
  innerRing.position.y = 0.14;
  innerRing.userData.spinZ = isGrav ? 3.5 : -2.2;
  g.add(innerRing);

  if (isGrav) {
    // Floating Black Hole Core + Tilted Accretion Disk + Orbiting Void Shards
    const blackCore = new THREE.Mesh(
      sharedVfxGeo.sphere,
      new THREE.MeshBasicMaterial({ color: 0x05020a })
    );
    blackCore.scale.setScalar(0.68);
    blackCore.position.y = 1.15;
    blackCore.userData.hoverBase = 1.15;
    g.add(blackCore);

    const horizonGlow = new THREE.Mesh(
      sharedVfxGeo.torusThick,
      makeAdditiveMat(0xc084fc, 0.9)
    );
    horizonGlow.scale.setScalar(1.05);
    horizonGlow.position.y = 1.15;
    horizonGlow.rotation.x = Math.PI * 0.38;
    horizonGlow.userData.spinZ = 5.5;
    g.add(horizonGlow);

    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(0xe879f9, 0.85, false));
      shard.scale.setScalar(0.18);
      shard.userData.gravOrbitIdx = i;
      shard.userData.gravRadius = r * 0.82;
      g.add(shard);
    }
  } else {
    // Sanctuary Circle: 4 Light Pillars + Floating Cross + Ascending Motes
    const beam = new THREE.Mesh(
      sharedVfxGeo.cylinder,
      makeAdditiveMat(0xfef08a, 0.18)
    );
    beam.scale.set(r * 1.1, 4.2, r * 1.1);
    beam.position.y = 2.1;
    beam.userData.fadePhase = 1;
    g.add(beam);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const px = Math.cos(a) * r * 0.85;
      const pz = Math.sin(a) * r * 0.85;
      const pillar = new THREE.Mesh(
        sharedVfxGeo.cylinder,
        makeAdditiveMat(0x6ee7b7, 0.34)
      );
      pillar.scale.set(0.24, 2.4, 0.24);
      pillar.position.set(px, 1.2, pz);
      g.add(pillar);

      const cap = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(0xfde68a, 0.92, false));
      cap.scale.set(0.18, 0.3, 0.18);
      cap.position.set(px, 2.55, pz);
      cap.userData.hoverIdx = i;
      g.add(cap);
    }

    for (let i = 0; i < 8; i++) {
      const mote = new THREE.Mesh(sharedVfxGeo.sphere, makeAdditiveMat(0xa7f3d0, 0.88, false));
      mote.scale.setScalar(0.09);
      mote.userData.moteIdx = i;
      mote.userData.moteRadius = r * 0.72;
      g.add(mote);
    }
  }

  return g;
}

export function updateGroundZoneVfx(group: THREE.Group, z: GroundZone, worldTime: number): void {
  const fade = Math.min(1, z.life / 0.6);
  const pulse = 0.96 + Math.sin(worldTime * 5) * 0.04;
  group.scale.set(pulse, 1, pulse);

  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material as THREE.MeshBasicMaterial;
    if (child.userData.spinY !== undefined) {
      child.rotation.z = worldTime * (child.userData.spinY as number);
    }
    if (child.userData.spinZ !== undefined) {
      child.rotation.z = worldTime * (child.userData.spinZ as number);
    }
    if (child.userData.hoverBase !== undefined) {
      child.position.y = (child.userData.hoverBase as number) + Math.sin(worldTime * 4) * 0.1;
    }
    if (child.userData.gravOrbitIdx !== undefined) {
      const idx = child.userData.gravOrbitIdx as number;
      const baseR = child.userData.gravRadius as number;
      const cycle = ((worldTime * 0.9 + idx / 6) % 1);
      const curR = baseR * (1 - cycle * 0.78);
      const a = worldTime * 3.8 + idx * 1.05 + cycle * 4;
      child.position.set(Math.cos(a) * curR, 0.35 + cycle * 0.95, Math.sin(a) * curR);
      child.rotation.y = a;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.9 * fade;
    }
    if (child.userData.hoverIdx !== undefined) {
      const idx = child.userData.hoverIdx as number;
      child.position.y = 2.5 + Math.sin(worldTime * 3.2 + idx) * 0.16;
      child.rotation.y = worldTime * 2.5 + idx;
    }
    if (child.userData.moteIdx !== undefined) {
      const idx = child.userData.moteIdx as number;
      const baseR = child.userData.moteRadius as number;
      const cycle = (worldTime * 0.55 + idx * 0.125) % 1;
      const a = worldTime * 1.2 + idx * 0.78;
      child.position.set(
        Math.cos(a) * baseR * (0.45 + 0.45 * Math.sin(idx * 2.1)),
        0.2 + cycle * 2.6,
        Math.sin(a) * baseR * (0.45 + 0.45 * Math.cos(idx * 1.7))
      );
      mat.opacity = Math.sin(cycle * Math.PI) * 0.9 * fade;
    }
    if (child.userData.fadePhase) {
      mat.opacity = (0.14 + Math.sin(worldTime * 4) * 0.04) * fade;
    }
  }
}

// ==================== INSTANT SKILL VISUAL EFFECTS ====================

const SIM_SCALE = 2.0 / 48;

export function buildSkillEffectVfx(
  fx: VisualEffect,
  groundAt: (wx: number, wz: number) => number
): THREE.Group | null {
  const g = new THREE.Group();
  const sKind: SkillEffectKind | undefined = fx.skillKind;
  const skillDef = fx.skillId ? getSkillById(fx.skillId) : undefined;
  const classified = skillDef ? classifySkillVFX(skillDef, sKind, fx.color) : null;
  const col = classified
    ? new THREE.Color(classified.palette.primaryHex)
    : parseColor(fx.color, 0x38bdf8);
  const hotCol = classified
    ? new THREE.Color(classified.palette.accentHex)
    : col.clone().lerp(new THREE.Color(0xffffff), 0.58);
  const r3 = Math.max(0.5, (fx.radius ?? 60) * SIM_SCALE);

  // 1. LIGHTNING CHAIN (volumetric 3D segmented bolt + branches + impact burst)
  if (fx.kind === 'lightning' && fx.x2 !== undefined && fx.y2 !== undefined) {
    const x1 = fx.x * SIM_SCALE;
    const z1 = fx.y * SIM_SCALE;
    const x2 = fx.x2 * SIM_SCALE;
    const z2 = fx.y2 * SIM_SCALE;
    const gy1 =
      fx.absZ && fx.z !== undefined
        ? fx.z * SIM_SCALE
        : groundAt(x1, z1) + (fx.z !== undefined ? fx.z * SIM_SCALE : 1.15);
    const gy2 =
      fx.absZ && fx.z2 !== undefined
        ? fx.z2 * SIM_SCALE
        : groundAt(x2, z2) + (fx.z2 !== undefined ? fx.z2 * SIM_SCALE : 1.05);

    const segs = 6;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const jitter = i === 0 || i === segs ? 0 : 0.48;
      pts.push(
        new THREE.Vector3(
          THREE.MathUtils.lerp(x1, x2, t) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(gy1, gy2, t) + Math.sin(t * Math.PI) * 0.55 + (Math.random() - 0.5) * 0.45,
          THREE.MathUtils.lerp(z1, z2, t) + (Math.random() - 0.5) * jitter
        )
      );
    }

    const upVec = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < segs; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const diff = new THREE.Vector3().subVectors(b, a);
      const len = diff.length();
      if (len < 0.01) continue;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(upVec, diff.clone().normalize());

      const outerSeg = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(col, 0.72));
      outerSeg.position.copy(mid);
      outerSeg.quaternion.copy(q);
      outerSeg.scale.set(0.16, len * 1.04, 0.16);
      outerSeg.userData.isBolt = true;
      g.add(outerSeg);

      const coreSeg = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(0xffffff, 0.95));
      coreSeg.position.copy(mid);
      coreSeg.quaternion.copy(q);
      coreSeg.scale.set(0.06, len * 1.04, 0.06);
      coreSeg.userData.isBolt = true;
      g.add(coreSeg);

      if (i === 2 || i === 4) {
        const branchDir = new THREE.Vector3(
          (Math.random() - 0.5) * 1.6,
          0.35 + Math.random() * 0.5,
          (Math.random() - 0.5) * 1.6
        ).normalize();
        const branchLen = 0.8 + Math.random() * 0.7;
        const bq = new THREE.Quaternion().setFromUnitVectors(upVec, branchDir);
        const branch = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(col, 0.65));
        branch.position.copy(a).addScaledVector(branchDir, branchLen * 0.5);
        branch.quaternion.copy(bq);
        branch.scale.set(0.055, branchLen, 0.055);
        g.add(branch);
      }
    }

    const impactOrb = new THREE.Mesh(sharedVfxGeo.icosa, makeAdditiveMat(hotCol, 0.92, false));
    impactOrb.position.set(x2, gy2, z2);
    impactOrb.scale.setScalar(0.45);
    impactOrb.userData.isImpactOrb = true;
    g.add(impactOrb);

    const impactRing = new THREE.Mesh(sharedVfxGeo.ring, makeAdditiveMat(col, 0.85));
    impactRing.position.set(x2, groundAt(x2, z2) + 0.12, z2);
    impactRing.rotation.x = -Math.PI / 2;
    impactRing.scale.setScalar(1.1);
    impactRing.userData.isExpandRing = true;
    g.add(impactRing);

    g.userData.worldAnchored = true;
    return g;
  }

  // 1B. CONTINUOUS CHANNELED 3D ENERGY BEAM (beam_fire, beam_ice, beam_arcane)
  if (fx.kind === 'beam' && fx.x2 !== undefined && fx.y2 !== undefined) {
    const x1 = fx.x * SIM_SCALE;
    const z1 = fx.y * SIM_SCALE;
    const x2 = fx.x2 * SIM_SCALE;
    const z2 = fx.y2 * SIM_SCALE;
    const gy1 =
      fx.absZ && fx.z !== undefined
        ? fx.z * SIM_SCALE
        : groundAt(x1, z1) + (fx.z !== undefined ? fx.z * SIM_SCALE : 1.15);
    const gy2 =
      fx.absZ && fx.z2 !== undefined
        ? fx.z2 * SIM_SCALE
        : groundAt(x2, z2) + (fx.z2 !== undefined ? fx.z2 * SIM_SCALE : 1.15);

    const a = new THREE.Vector3(x1, gy1, z1);
    const b = new THREE.Vector3(x2, gy2, z2);
    const diff = new THREE.Vector3().subVectors(b, a);
    const len = Math.max(0.4, diff.length());
    const dir = diff.clone().normalize();
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const upVec = new THREE.Vector3(0, 1, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(upVec, dir);
    const beamRadius = Math.max(0.16, r3 * 0.24);

    const outerBeam = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(col, 0.62));
    outerBeam.position.copy(mid);
    outerBeam.quaternion.copy(q);
    outerBeam.scale.set(beamRadius * 1.8, len, beamRadius * 1.8);
    outerBeam.userData.isBeamOuter = true;
    outerBeam.userData.beamR = beamRadius * 1.8;
    outerBeam.userData.beamLen = len;
    g.add(outerBeam);

    const coreBeam = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(0xffffff, 0.94));
    coreBeam.position.copy(mid);
    coreBeam.quaternion.copy(q);
    coreBeam.scale.set(beamRadius * 0.65, len, beamRadius * 0.65);
    coreBeam.userData.isBeamCore = true;
    coreBeam.userData.beamR = beamRadius * 0.65;
    coreBeam.userData.beamLen = len;
    g.add(coreBeam);

    const ringCount = 4;
    for (let i = 0; i < ringCount; i++) {
      const t = (i + 0.5) / ringCount;
      const ringPos = new THREE.Vector3().lerpVectors(a, b, t);
      const ring = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(hotCol, 0.85));
      ring.position.copy(ringPos);
      ring.quaternion.copy(q);
      ring.rotateX(Math.PI / 2);
      ring.scale.setScalar(beamRadius * (1.5 + (i % 2) * 0.45));
      ring.userData.beamRingIdx = i;
      g.add(ring);
    }

    const endFlare = new THREE.Mesh(sharedVfxGeo.icosa, makeAdditiveMat(hotCol, 0.92, false));
    endFlare.position.copy(b);
    endFlare.scale.setScalar(beamRadius * 2.1);
    endFlare.userData.isImpactOrb = true;
    g.add(endFlare);

    const muzzleOrb = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(0xffffff, 0.9, false));
    muzzleOrb.position.copy(a);
    muzzleOrb.scale.setScalar(beamRadius * 1.25);
    muzzleOrb.userData.isImpactOrb = true;
    g.add(muzzleOrb);

    g.userData.worldAnchored = true;
    return g;
  }

  // 2. DASH STRIKE (kinetic trail + sonic rings between start & end)
  if (sKind === 'dash_strike') {
    const x1 = fx.x * SIM_SCALE;
    const z1 = fx.y * SIM_SCALE;
    const x2 = (fx.x2 ?? fx.x) * SIM_SCALE;
    const z2 = (fx.y2 ?? fx.y) * SIM_SCALE;
    const gy1 = groundAt(x1, z1) + 0.95;
    const gy2 = groundAt(x2, z2) + 0.95;
    const diff = new THREE.Vector3(x2 - x1, gy2 - gy1, z2 - z1);
    const len = Math.max(0.6, diff.length());
    const mid = new THREE.Vector3((x1 + x2) / 2, (gy1 + gy2) / 2, (z1 + z2) / 2);
    const dir = diff.clone().normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

    const trailContainer = new THREE.Group();
    trailContainer.position.copy(mid);
    trailContainer.quaternion.copy(q);

    const beam = new THREE.Mesh(sharedVfxGeo.solidCylinder, makeAdditiveMat(col, 0.55));
    beam.rotation.x = Math.PI / 2;
    beam.scale.set(0.32, len, 0.32);
    trailContainer.add(beam);

    const spear = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(hotCol, 0.92, false));
    spear.rotation.x = Math.PI / 2;
    spear.position.z = len * 0.5;
    spear.scale.set(0.7, 1.35, 0.7);
    trailContainer.add(spear);

    for (let i = 0; i < 4; i++) {
      const t = -0.35 + i * 0.28;
      const shock = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(hotCol, 0.85));
      shock.position.z = len * t;
      shock.scale.setScalar(0.55 + i * 0.14);
      shock.userData.dashRingIdx = i;
      trailContainer.add(shock);
    }

    g.add(trailContainer);
    g.userData.worldAnchored = true;
    return g;
  }

  // 3. METEOR CATACLYSM (Phase 1: plummeting flaming meteor; Phase 2: eruption pillar + flying shards)
  if (fx.kind === 'meteor_impact' || sKind === 'meteor') {
    const warnRing = new THREE.Mesh(sharedVfxGeo.ring, makeAdditiveMat(col, 0.85));
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.08;
    warnRing.scale.setScalar(r3);
    warnRing.userData.meteorWarn = true;
    g.add(warnRing);

    const meteorBody = new THREE.Group();
    const rock = new THREE.Mesh(
      sharedVfxGeo.dodeca,
      new THREE.MeshBasicMaterial({ color: hotCol })
    );
    rock.scale.setScalar(1.35);
    meteorBody.add(rock);

    const aura = new THREE.Mesh(sharedVfxGeo.icosa, makeAdditiveMat(col, 0.65, false));
    aura.scale.setScalar(1.85);
    meteorBody.add(aura);

    const tail = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(col, 0.72));
    tail.scale.set(2.1, 4.6, 2.1);
    tail.position.set(0, 2.5, 0);
    meteorBody.add(tail);

    meteorBody.position.set(-5.5, 18.0, -3.5);
    meteorBody.rotation.z = -0.28;
    meteorBody.userData.meteorRock = true;
    g.add(meteorBody);

    const pillar = new THREE.Mesh(sharedVfxGeo.cylinder, makeAdditiveMat(col, 0.78));
    pillar.scale.set(r3 * 0.75, 11, r3 * 0.75);
    pillar.position.y = 5.5;
    pillar.visible = false;
    pillar.userData.meteorPillar = true;
    g.add(pillar);

    const blastDome = new THREE.Mesh(sharedVfxGeo.dome, makeAdditiveMat(hotCol, 0.75));
    blastDome.scale.setScalar(r3);
    blastDome.visible = false;
    blastDome.userData.meteorDome = true;
    g.add(blastDome);

    const shockTorus = new THREE.Mesh(sharedVfxGeo.torusThick, makeAdditiveMat(col, 0.9));
    shockTorus.rotation.x = Math.PI / 2;
    shockTorus.position.y = 0.35;
    shockTorus.visible = false;
    shockTorus.userData.meteorWave = true;
    g.add(shockTorus);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const chunk = new THREE.Mesh(sharedVfxGeo.dodeca, makeAdditiveMat(col, 0.92, false));
      chunk.scale.setScalar(0.32);
      chunk.visible = false;
      chunk.userData.meteorChunkAngle = a;
      g.add(chunk);
    }

    return g;
  }

  // 4. SWORD SLASH (angled sweeping 3D crescent + sparks strictly IN FRONT of hero)
  if (fx.kind === 'slash' || sKind === 'slash') {
    const yaw = -(fx.angle ?? 0);
    const step = fx.comboStep ?? 0;
    const sweepHolder = new THREE.Group();
    sweepHolder.rotation.y = yaw;
    sweepHolder.position.y = step === 2 ? 1.12 : 1.05;

    const bladeTilt = new THREE.Group();
    bladeTilt.rotation.z = step === 1 ? -0.44 : step === 2 ? 0.08 : 0.38;
    bladeTilt.userData.slashTilt = true;
    bladeTilt.userData.slashComboDir = step === 1 ? -1 : 1;

    const scaleMult = step === 2 ? 1.24 : 1.05;
    const arcMesh = new THREE.Mesh(sharedVfxGeo.slashArc, makeAdditiveMat(col, step === 2 ? 0.92 : 0.82));
    arcMesh.rotation.x = -Math.PI / 2;
    arcMesh.scale.setScalar(r3 * scaleMult);
    bladeTilt.add(arcMesh);

    const rimMesh = new THREE.Mesh(sharedVfxGeo.slashOuter, makeAdditiveMat(hotCol, 0.98));
    rimMesh.rotation.x = Math.PI / 2;
    rimMesh.rotation.z = -1.05;
    rimMesh.scale.setScalar(r3 * scaleMult);
    bladeTilt.add(rimMesh);

    if (step === 2) {
      const innerRim = new THREE.Mesh(sharedVfxGeo.slashOuter, makeAdditiveMat(col, 0.85));
      innerRim.rotation.x = Math.PI / 2;
      innerRim.rotation.z = -1.05;
      innerRim.scale.setScalar(r3 * 0.84);
      bladeTilt.add(innerRim);
    }

    for (let i = 0; i < (step === 2 ? 8 : 6); i++) {
      const spark = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(hotCol, 0.95, false));
      spark.scale.set(0.11, 0.24, 0.11);
      spark.userData.slashSparkIdx = i;
      spark.userData.slashR = r3 * (step === 2 ? 1.18 : 1);
      bladeTilt.add(spark);
    }

    sweepHolder.add(bladeTilt);
    g.add(sweepHolder);
    return g;
  }

  // 5. SHIELD / TEAM SHIELD (Literal 3D Orbiting Shield Plates + Barrier Dome + Rune Belt)
  if (fx.kind === 'shield' || sKind === 'shield' || sKind === 'team_shield' || sKind === 'channel_aegis') {
    const isTeam = sKind === 'team_shield' || sKind === 'channel_aegis';
    const shieldR = isTeam ? Math.min(r3, 5.8) : Math.max(1.45, r3 * 0.85);

    const innerDome = new THREE.Mesh(sharedVfxGeo.dome, makeAdditiveMat(col, 0.24));
    innerDome.scale.set(shieldR * 0.95, shieldR * 0.95, shieldR * 0.95);
    innerDome.userData.shieldShell = true;
    g.add(innerDome);

    const plateCount = isTeam ? 8 : 6;
    for (let i = 0; i < plateCount; i++) {
      const a = (i * Math.PI * 2) / plateCount;
      const plate = new THREE.Mesh(sharedVfxGeo.box, makeAdditiveMat(hotCol, 0.72));
      plate.scale.set(isTeam ? 0.75 : 0.56, isTeam ? 1.55 : 1.28, 0.09);
      plate.position.set(Math.cos(a) * shieldR * 0.88, 1.1, Math.sin(a) * shieldR * 0.88);
      plate.rotation.y = -a + Math.PI / 2;
      plate.userData.shieldPlateIdx = i;
      plate.userData.shieldPlateCount = plateCount;
      plate.userData.shieldR = shieldR * 0.88;
      g.add(plate);

      const boss = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(0xffffff, 0.92, false));
      boss.scale.set(0.14, 0.24, 0.14);
      boss.position.set(Math.cos(a) * shieldR * 0.94, 1.15, Math.sin(a) * shieldR * 0.94);
      boss.userData.shieldPlateIdx = i;
      boss.userData.shieldPlateCount = plateCount;
      boss.userData.shieldR = shieldR * 0.94;
      g.add(boss);
    }

    const baseRune = new THREE.Mesh(sharedVfxGeo.ring, makeAdditiveMat(hotCol, 0.88));
    baseRune.rotation.x = -Math.PI / 2;
    baseRune.position.y = 0.08;
    baseRune.scale.setScalar(shieldR);
    baseRune.userData.spinZ = 2.6;
    g.add(baseRune);

    const belt = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(col, 0.85));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.0;
    belt.scale.setScalar(shieldR * 1.02);
    belt.userData.beltRise = true;
    g.add(belt);

    return g;
  }

  // 6. HEAL / SANCTUARY / REVIVE_NOVA (Rising Helical Light Motes + Celestial Beam)
  if (fx.kind === 'heal' || sKind === 'heal' || sKind === 'revive_nova' || sKind === 'sanctuary') {
    const isRevive = sKind === 'revive_nova';
    const auraR = Math.min(r3, isRevive ? 6.5 : 4.5);

    const floorRing = new THREE.Mesh(sharedVfxGeo.ringWide, makeAdditiveMat(col, 0.72));
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = 0.08;
    floorRing.scale.setScalar(auraR);
    floorRing.userData.spinZ = 2.0;
    g.add(floorRing);

    const beam = new THREE.Mesh(
      sharedVfxGeo.cylinder,
      makeAdditiveMat(isRevive ? 0xfef08a : col, isRevive ? 0.42 : 0.25)
    );
    beam.scale.set(auraR * 0.75, isRevive ? 14.0 : 5.5, auraR * 0.75);
    beam.position.y = isRevive ? 7.0 : 2.75;
    beam.userData.healBeam = true;
    g.add(beam);

    if (isRevive) {
      for (let h = 0; h < 2; h++) {
        const halo = new THREE.Mesh(sharedVfxGeo.torusThick, makeAdditiveMat(0xfde047, 0.92));
        halo.rotation.x = Math.PI / 2;
        halo.scale.setScalar(auraR * (0.65 + h * 0.3));
        halo.userData.haloIdx = h;
        g.add(halo);
      }
    }

    const moteCount = isRevive ? 12 : 8;
    for (let i = 0; i < moteCount; i++) {
      const mote = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(hotCol, 0.95, false));
      mote.scale.set(0.14, 0.24, 0.14);
      mote.userData.healMoteIdx = i;
      mote.userData.healMoteTotal = moteCount;
      mote.userData.healR = auraR * 0.72;
      g.add(mote);
    }

    return g;
  }

  // 7. SLAM / BOSS_SLAM (Shockwave Ring + Jagged Erupting Ground Spikes + Taunt Pull Rays)
  if (sKind === 'slam' || fx.kind === 'boss_slam') {
    const wave = new THREE.Mesh(sharedVfxGeo.torusThick, makeAdditiveMat(col, 0.9));
    wave.rotation.x = Math.PI / 2;
    wave.position.y = 0.18;
    wave.userData.expandR = r3;
    g.add(wave);

    const impactDome = new THREE.Mesh(sharedVfxGeo.dome, makeAdditiveMat(hotCol, 0.35));
    impactDome.userData.expandDomeR = r3 * 0.9;
    g.add(impactDome);

    const spikeCount = 8;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i * Math.PI * 2) / spikeCount;
      const spike = new THREE.Mesh(sharedVfxGeo.cone, makeGlowMat(col, 0.88));
      spike.scale.set(0.42, 1.55, 0.42);
      spike.position.set(Math.cos(a) * r3 * 0.72, 0.5, Math.sin(a) * r3 * 0.72);
      spike.rotation.z = -Math.cos(a) * 0.28;
      spike.rotation.x = Math.sin(a) * 0.28;
      spike.userData.slamSpike = true;
      g.add(spike);
    }

    if (fx.pullRadius) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const ray = new THREE.Mesh(sharedVfxGeo.box, makeAdditiveMat(0xef4444, 0.8));
        ray.scale.set(0.09, 0.09, r3 * 0.9);
        ray.position.set(Math.cos(a) * r3 * 0.5, 0.85, Math.sin(a) * r3 * 0.5);
        ray.rotation.y = -a + Math.PI / 2;
        ray.userData.pullRay = { angle: a, maxR: r3 };
        g.add(ray);
      }
    }

    return g;
  }

  // 8. WHIRL (3D Spinning Helical Blade Rings + Orbiting Shards + Ground Vortex)
  if (sKind === 'whirl') {
    const floorVortex = new THREE.Mesh(sharedVfxGeo.ring, makeAdditiveMat(col, 0.78));
    floorVortex.rotation.x = -Math.PI / 2;
    floorVortex.position.y = 0.09;
    floorVortex.scale.setScalar(r3);
    floorVortex.userData.spinZ = 7.5;
    g.add(floorVortex);

    for (let i = 0; i < 3; i++) {
      const bladeArc = new THREE.Mesh(
        sharedVfxGeo.torusArc,
        makeAdditiveMat(i === 1 ? hotCol : col, 0.9)
      );
      bladeArc.scale.setScalar(r3 * (0.55 + i * 0.22));
      bladeArc.position.y = 0.75 + i * 0.35;
      bladeArc.rotation.x = Math.PI / 2 + (i - 1) * 0.22;
      bladeArc.userData.whirlArcIdx = i;
      g.add(bladeArc);
    }

    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(hotCol, 0.92, false));
      shard.scale.set(0.22, 0.75, 0.12);
      shard.rotation.z = Math.PI / 2;
      shard.userData.whirlShardIdx = i;
      shard.userData.whirlR = r3 * 0.86;
      g.add(shard);
    }

    return g;
  }

  // 9. FIREBALL EXPLOSION (when nova comes from fireball AOE radius > 35)
  if (sKind === 'fireball' && (fx.radius ?? 0) > 35) {
    const fireCore = new THREE.Mesh(sharedVfxGeo.icosa, makeAdditiveMat(0xfef08a, 0.92, false));
    fireCore.position.y = 0.95;
    fireCore.userData.fireExpandR = r3 * 0.7;
    g.add(fireCore);

    const blastDome = new THREE.Mesh(sharedVfxGeo.dome, makeAdditiveMat(0xf97316, 0.65));
    blastDome.userData.expandDomeR = r3;
    g.add(blastDome);

    const shockRing = new THREE.Mesh(sharedVfxGeo.torusThick, makeAdditiveMat(0xef4444, 0.85));
    shockRing.rotation.x = Math.PI / 2;
    shockRing.position.y = 0.22;
    shockRing.userData.expandR = r3 * 1.05;
    g.add(shockRing);

    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const tongue = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(0xfb923c, 0.88));
      tongue.scale.set(0.48, 1.85, 0.48);
      tongue.position.set(Math.cos(a) * r3 * 0.4, 0.7, Math.sin(a) * r3 * 0.4);
      tongue.rotation.z = -Math.cos(a) * 0.55;
      tongue.rotation.x = Math.sin(a) * 0.55;
      tongue.userData.flameTongue = a;
      tongue.userData.flameR = r3;
      g.add(tongue);
    }

    return g;
  }

  // 10. PURIFY (Solar Column + Sunburst Rays)
  if (sKind === 'purify') {
    const sunBeam = new THREE.Mesh(sharedVfxGeo.cylinder, makeAdditiveMat(0xfef08a, 0.48));
    sunBeam.scale.set(r3 * 0.55, 10, r3 * 0.55);
    sunBeam.position.y = 5.0;
    sunBeam.userData.healBeam = true;
    g.add(sunBeam);

    const burst = new THREE.Mesh(sharedVfxGeo.torusThick, makeAdditiveMat(col, 0.9));
    burst.rotation.x = Math.PI / 2;
    burst.position.y = 0.2;
    burst.userData.expandR = r3;
    g.add(burst);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      const ray = new THREE.Mesh(sharedVfxGeo.cone, makeAdditiveMat(hotCol, 0.9));
      ray.scale.set(0.24, 1.4, 0.24);
      ray.rotation.z = -Math.cos(a) * (Math.PI / 2);
      ray.rotation.x = Math.sin(a) * (Math.PI / 2);
      ray.userData.purifyRay = { angle: a, maxR: r3 };
      g.add(ray);
    }

    return g;
  }

  // 11. DEFAULT / MUZZLE FLASH / GRAVITY OPENING / WAVE LAUNCH
  const outerRing = new THREE.Mesh(sharedVfxGeo.torus, makeAdditiveMat(col, 0.88));
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.24;
  outerRing.userData.expandR = r3;
  g.add(outerRing);

  const innerStar = new THREE.Mesh(sharedVfxGeo.octa, makeAdditiveMat(hotCol, 0.9, false));
  innerStar.position.y = 0.85;
  innerStar.scale.setScalar(Math.min(0.65, r3 * 0.45));
  innerStar.userData.spinStar = true;
  g.add(innerStar);

  return g;
}

export function updateSkillEffectVfx(
  group: THREE.Group,
  fx: VisualEffect,
  progress: number,
  worldTime: number
): void {
  const fade = Math.max(0, 1 - progress);
  const sKind = fx.skillKind;
  const r3 = Math.max(0.5, (fx.radius ?? 60) * SIM_SCALE);

  // Continuous 3D channeled energy beam (steady white core + smooth elemental aura, zero flicker)
  if (fx.kind === 'beam') {
    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const mat = child.material as THREE.MeshBasicMaterial;
      if (child.userData.isBeamOuter) {
        const br = child.userData.beamR as number;
        const bl = child.userData.beamLen as number;
        child.scale.set(br, bl, br);
        mat.opacity = 0.56 * fade + 0.06;
      } else if (child.userData.isBeamCore) {
        const br = child.userData.beamR as number;
        const bl = child.userData.beamLen as number;
        child.scale.set(br, bl, br);
        mat.opacity = 0.94 * Math.min(1, fade * 1.25);
      } else if (child.userData.beamRingIdx !== undefined) {
        child.rotation.z = worldTime * 6 + (child.userData.beamRingIdx as number);
        mat.opacity = fade * 0.85;
      } else if (child.userData.isImpactOrb) {
        mat.opacity = 0.72 * fade + 0.2;
        child.rotation.y = worldTime * 8;
      }
    }
    return;
  }

  // Lightning jitter/fade
  if (fx.kind === 'lightning') {
    for (const child of group.children) {
      if (!(child instanceof THREE.Mesh)) continue;
      const mat = child.material as THREE.MeshBasicMaterial;
      if (child.userData.isBolt) {
        const flicker = 0.72 + Math.sin(worldTime * 65) * 0.28;
        mat.opacity = fade * flicker;
      } else if (child.userData.isImpactOrb) {
        child.scale.setScalar((0.35 + progress * 0.4) * fade);
        mat.opacity = fade;
      } else if (child.userData.isExpandRing) {
        const s = 0.5 + progress * 1.4;
        child.scale.set(s, s, 1);
        mat.opacity = fade * 0.85;
      }
    }
    return;
  }

  // Dash strike trail fade
  if (sKind === 'dash_strike') {
    for (const child of group.children) {
      child.traverse((m) => {
        if (m instanceof THREE.Mesh) {
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.opacity = fade * 0.9;
          if (m.userData.dashRingIdx !== undefined) {
            const idx = m.userData.dashRingIdx as number;
            const s = (0.5 + idx * 0.12) * (0.8 + progress * 0.65);
            m.scale.setScalar(s);
          }
        }
      });
    }
    return;
  }

  // Meteor Cataclysm two-phase animation
  if (fx.kind === 'meteor_impact' || sKind === 'meteor') {
    const impactPhase = 0.34;
    for (const child of group.children) {
      if (child.userData.meteorRock) {
        if (progress < impactPhase) {
          child.visible = true;
          const u = progress / impactPhase;
          const easeIn = u * u;
          child.position.set(-5.5 * (1 - easeIn), 18 * (1 - easeIn) + 0.7, -3.5 * (1 - easeIn));
          child.rotation.y = worldTime * 12;
        } else {
          child.visible = false;
        }
      } else if (child instanceof THREE.Mesh) {
        const mat = child.material as THREE.MeshBasicMaterial;
        if (child.userData.meteorWarn) {
          if (progress < impactPhase) {
            const pScale = r3 * (0.85 + Math.sin(progress * 40) * 0.08);
            child.scale.set(pScale, pScale, 1);
            mat.opacity = 0.55 + (progress / impactPhase) * 0.4;
          } else {
            const post = (progress - impactPhase) / (1 - impactPhase);
            child.scale.set(r3 * (1 + post * 0.3), r3 * (1 + post * 0.3), 1);
            mat.opacity = (1 - post) * 0.7;
          }
        } else if (child.userData.meteorPillar) {
          child.visible = progress >= impactPhase;
          if (child.visible) {
            const post = (progress - impactPhase) / (1 - impactPhase);
            const wScale = r3 * (0.85 - post * 0.45);
            const hScale = 12 * Math.sin(Math.min(1, post * 1.4) * Math.PI * 0.5) * (1 - post * 0.4);
            child.scale.set(wScale, Math.max(0.5, hScale), wScale);
            child.position.y = child.scale.y * 0.5;
            mat.opacity = (1 - post) * 0.85;
          }
        } else if (child.userData.meteorDome) {
          child.visible = progress >= impactPhase;
          if (child.visible) {
            const post = (progress - impactPhase) / (1 - impactPhase);
            const s = r3 * (0.3 + Math.sqrt(post) * 0.9);
            child.scale.set(s, s * 0.75, s);
            mat.opacity = (1 - post) * 0.75;
          }
        } else if (child.userData.meteorWave) {
          child.visible = progress >= impactPhase;
          if (child.visible) {
            const post = (progress - impactPhase) / (1 - impactPhase);
            child.scale.setScalar(r3 * (0.25 + post * 1.05));
            mat.opacity = (1 - post) * 0.92;
          }
        } else if (child.userData.meteorChunkAngle !== undefined) {
          child.visible = progress >= impactPhase;
          if (child.visible) {
            const post = (progress - impactPhase) / (1 - impactPhase);
            const a = child.userData.meteorChunkAngle as number;
            const distR = r3 * 0.95 * post;
            const arcY = Math.sin(post * Math.PI) * 3.8 + 0.2;
            child.position.set(Math.cos(a) * distR, arcY, Math.sin(a) * distR);
            child.rotation.x = post * 12;
            child.rotation.y = post * 9;
            mat.opacity = 1 - post;
          }
        }
      }
    }
    return;
  }

  // Sword Slash sweep
  if (fx.kind === 'slash' || sKind === 'slash') {
    for (const child of group.children) {
      child.traverse((m) => {
        if (m instanceof THREE.Group && m.userData.slashTilt) {
          const dir = (m.userData.slashComboDir as number) || 1;
          m.rotation.y = dir * (-0.85 + progress * 1.85);
          const sc = 0.82 + Math.sin(progress * Math.PI) * 0.38;
          m.scale.setScalar(sc);
        } else if (m instanceof THREE.Mesh) {
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.opacity = fade * 0.95;
          if (m.userData.slashSparkIdx !== undefined) {
            const idx = m.userData.slashSparkIdx as number;
            const sr = (m.userData.slashR as number) * (0.75 + progress * 0.55);
            const a = -0.85 + (idx / 5) * 1.7;
            m.position.set(Math.cos(a) * sr, (idx % 2 === 0 ? 1 : -1) * progress * 0.35, Math.sin(a) * sr);
            m.rotation.z = worldTime * 15;
          }
        }
      });
    }
    return;
  }

  // Generic & specialized radial/vertical animations
  for (const child of group.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material as THREE.MeshBasicMaterial;

    if (child.userData.shieldDome) {
      const s = 0.65 + Math.sin(Math.min(1, progress * 1.8) * Math.PI * 0.5) * 0.42;
      child.scale.setScalar(r3 * 0.9 * s);
      child.rotation.y = worldTime * 1.6;
      mat.opacity = fade * 0.62;
    } else if (child.userData.shieldPlateIdx !== undefined) {
      const idx = child.userData.shieldPlateIdx as number;
      const total = (child.userData.shieldPlateCount as number) || 6;
      const baseR = (child.userData.shieldR as number) || r3 * 0.85;
      const a = (idx * Math.PI * 2) / total + worldTime * 2.1;
      const expand = 0.78 + Math.sin(Math.min(1, progress * 1.7) * Math.PI * 0.5) * 0.28;
      child.position.set(Math.cos(a) * baseR * expand, 1.05 + Math.sin(worldTime * 4 + idx) * 0.1, Math.sin(a) * baseR * expand);
      child.rotation.y = -a + Math.PI / 2;
      mat.opacity = fade * 0.78;
    } else if (child.userData.shieldShell) {
      const s = 0.65 + progress * 0.45;
      child.scale.setScalar(r3 * 0.86 * s);
      mat.opacity = fade * 0.26;
    } else if (child.userData.beltRise) {
      child.position.y = 0.35 + progress * 1.75;
      child.rotation.z = worldTime * 4;
      mat.opacity = fade * 0.85;
    } else if (child.userData.fortressPillar) {
      const rise = Math.sin(Math.min(1, progress * 2.2) * Math.PI * 0.5);
      child.scale.y = 3.2 * rise;
      child.position.y = child.scale.y * 0.5;
      mat.opacity = fade * 0.52;
    } else if (child.userData.healBeam) {
      mat.opacity = fade * (sKind === 'revive_nova' ? 0.52 : 0.32);
      child.rotation.y = worldTime * 1.5;
    } else if (child.userData.haloIdx !== undefined) {
      const idx = child.userData.haloIdx as number;
      child.position.y = 0.5 + progress * (3.5 + idx * 1.8);
      child.rotation.z = worldTime * (idx === 0 ? 4 : -4);
      mat.opacity = fade * 0.92;
    } else if (child.userData.healMoteIdx !== undefined) {
      const idx = child.userData.healMoteIdx as number;
      const total = (child.userData.healMoteTotal as number) || 8;
      const hr = (child.userData.healR as number) * (1 - progress * 0.35);
      const a = (idx * Math.PI * 2) / total + progress * 4.5;
      child.position.set(Math.cos(a) * hr, 0.2 + progress * 3.4, Math.sin(a) * hr);
      child.rotation.y = worldTime * 8;
      mat.opacity = Math.sin(progress * Math.PI) * 0.95;
    } else if (child.userData.whirlArcIdx !== undefined) {
      const idx = child.userData.whirlArcIdx as number;
      child.rotation.z = worldTime * (idx % 2 === 0 ? 11 : -13) + idx * 2.1;
      const sc = r3 * (0.55 + idx * 0.2) * (0.7 + progress * 0.4);
      child.scale.setScalar(sc);
      mat.opacity = fade * 0.92;
    } else if (child.userData.whirlShardIdx !== undefined) {
      const idx = child.userData.whirlShardIdx as number;
      const wr = (child.userData.whirlR as number) * (0.45 + progress * 0.65);
      const a = (idx * Math.PI * 2) / 6 + progress * 9.5;
      child.position.set(Math.cos(a) * wr, 0.75 + Math.sin(a * 2) * 0.25, Math.sin(a) * wr);
      child.rotation.y = -a;
      mat.opacity = fade * 0.95;
    } else if (child.userData.slamSpike) {
      const pop = Math.sin(Math.min(1, progress * 1.25) * Math.PI);
      child.scale.y = Math.max(0.15, 1.8 * pop);
      child.position.y = child.scale.y * 0.42;
      mat.opacity = fade * 0.9;
    } else if (child.userData.pullRay) {
      const pr = child.userData.pullRay as { angle: number; maxR: number };
      const distFactor = 0.72 * (1 - progress * 0.85);
      child.position.set(
        Math.cos(pr.angle) * pr.maxR * distFactor,
        0.75,
        Math.sin(pr.angle) * pr.maxR * distFactor
      );
      child.scale.z = pr.maxR * (0.7 - progress * 0.55);
      mat.opacity = fade * 0.85;
    } else if (child.userData.fireExpandR !== undefined) {
      const fr = (child.userData.fireExpandR as number) * (0.4 + Math.sin(progress * Math.PI * 0.5) * 0.85);
      child.scale.setScalar(fr);
      child.rotation.y = worldTime * 7;
      mat.opacity = fade * 0.95;
    } else if (child.userData.flameTongue !== undefined) {
      const a = child.userData.flameTongue as number;
      const fr = child.userData.flameR as number;
      const distOut = fr * (0.25 + progress * 0.65);
      child.position.set(Math.cos(a) * distOut, 0.4 + progress * 1.4, Math.sin(a) * distOut);
      mat.opacity = fade * 0.9;
    } else if (child.userData.purifyRay) {
      const pr = child.userData.purifyRay as { angle: number; maxR: number };
      const distOut = pr.maxR * (0.15 + progress * 0.85);
      child.position.set(Math.cos(pr.angle) * distOut, 0.85, Math.sin(pr.angle) * distOut);
      mat.opacity = fade * 0.92;
    } else if (child.userData.expandR !== undefined) {
      const er = (child.userData.expandR as number) * (0.25 + progress * 0.82);
      child.scale.setScalar(er);
      mat.opacity = fade * 0.9;
    } else if (child.userData.expandDomeR !== undefined) {
      const dr = (child.userData.expandDomeR as number) * (0.25 + Math.sqrt(progress) * 0.85);
      child.scale.set(dr, dr * 0.65, dr);
      mat.opacity = fade * 0.5;
    } else if (child.userData.spinZ !== undefined) {
      child.rotation.z = worldTime * (child.userData.spinZ as number);
      mat.opacity = fade * 0.85;
    } else if (child.userData.spinStar) {
      child.rotation.y = worldTime * 12;
      child.rotation.x = worldTime * 8;
      child.scale.setScalar(Math.max(0.05, (0.55 - progress * 0.35)));
      mat.opacity = fade;
    }
  }
}

export function buildContinuousBeamRig(colorHex: number, radius3d: number): THREE.Group {
  const g = new THREE.Group();
  const beamTex = getBeamEnergyTexture();
  const col = new THREE.Color(colorHex);
  const hotCol = col.clone().lerp(new THREE.Color(0xffffff), 0.55);

  const outerMat = new THREE.MeshBasicMaterial({
    color: col,
    map: beamTex,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outerBeam = new THREE.Mesh(sharedVfxGeo.cylinder, outerMat);
  outerBeam.userData.isContBeamOuter = true;
  g.add(outerBeam);

  const midMat = new THREE.MeshBasicMaterial({
    color: hotCol,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const midBeam = new THREE.Mesh(sharedVfxGeo.solidCylinder, midMat);
  midBeam.userData.isContBeamMid = true;
  g.add(midBeam);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreBeam = new THREE.Mesh(sharedVfxGeo.solidCylinder, coreMat);
  coreBeam.userData.isContBeamCore = true;
  g.add(coreBeam);

  for (let i = 0; i < 5; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: hotCol,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(sharedVfxGeo.torus, ringMat);
    ring.userData.contBeamRingIdx = i;
    g.add(ring);
  }

  const muzzleOrb = new THREE.Mesh(
    sharedVfxGeo.octa,
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  muzzleOrb.userData.isContMuzzle = true;
  g.add(muzzleOrb);

  const impactOrb = new THREE.Mesh(
    sharedVfxGeo.icosa,
    new THREE.MeshBasicMaterial({
      color: hotCol,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  impactOrb.userData.isContImpact = true;
  g.add(impactOrb);

  const impactRing = new THREE.Mesh(
    sharedVfxGeo.ring,
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  impactRing.userData.isContImpactRing = true;
  g.add(impactRing);

  g.userData.beamRadius3d = Math.max(0.22, radius3d);
  g.userData.beamColorHex = colorHex;
  return g;
}

const _beamMid = new THREE.Vector3();
const _beamDiff = new THREE.Vector3();
const _beamDir = new THREE.Vector3();
const _beamUp = new THREE.Vector3(0, 1, 0);
const _beamQuat = new THREE.Quaternion();

export function updateContinuousBeamRig(
  rig: THREE.Group,
  startVec: THREE.Vector3,
  endVec: THREE.Vector3,
  colorHex: number,
  radius3d: number,
  worldTime: number,
  dt: number
): void {
  _beamDiff.subVectors(endVec, startVec);
  const len = Math.max(0.4, _beamDiff.length());
  _beamDir.copy(_beamDiff).normalize();
  _beamMid.addVectors(startVec, endVec).multiplyScalar(0.5);
  _beamQuat.setFromUnitVectors(_beamUp, _beamDir);

  const r = Math.max(0.2, radius3d);
  const col = _vfxColor.setHex(colorHex);
  const hotCol = _vfxHotColor.copy(col).lerp(_vfxWhiteColor, 0.55);

  const beamTex = getBeamEnergyTexture();
  beamTex.offset.y -= dt * 3.8;
  beamTex.offset.x += dt * 0.7;

  for (const child of rig.children) {
    if (!(child instanceof THREE.Mesh)) continue;
    const mat = child.material as THREE.MeshBasicMaterial;
    if (child.userData.isContBeamOuter) {
      child.position.copy(_beamMid);
      child.quaternion.copy(_beamQuat);
      child.rotateY(worldTime * 3.2);
      child.scale.set(r * 1.9, len, r * 1.9);
      mat.color.copy(col);
      mat.opacity = 0.68;
    } else if (child.userData.isContBeamMid) {
      child.position.copy(_beamMid);
      child.quaternion.copy(_beamQuat);
      child.scale.set(r * 1.05, len, r * 1.05);
      mat.color.copy(hotCol);
      mat.opacity = 0.48;
    } else if (child.userData.isContBeamCore) {
      child.position.copy(_beamMid);
      child.quaternion.copy(_beamQuat);
      child.scale.set(r * 0.48, len, r * 0.48);
      mat.opacity = 0.98;
    } else if (child.userData.contBeamRingIdx !== undefined) {
      const idx = child.userData.contBeamRingIdx as number;
      const travelT = ((idx / 5) + worldTime * 1.15) % 1;
      child.position.lerpVectors(startVec, endVec, travelT);
      child.quaternion.copy(_beamQuat);
      child.rotateX(Math.PI / 2);
      child.rotateZ(worldTime * (idx % 2 === 0 ? 6 : -6));
      const ringScale = r * (1.35 + (1 - travelT) * 0.4);
      child.scale.setScalar(ringScale);
      mat.color.copy(hotCol);
      mat.opacity = Math.sin(travelT * Math.PI) * 0.82;
    } else if (child.userData.isContMuzzle) {
      child.position.copy(startVec);
      child.rotation.set(worldTime * 5, worldTime * 7, 0);
      child.scale.setScalar(r * 1.25);
    } else if (child.userData.isContImpact) {
      child.position.copy(endVec);
      child.rotation.set(-worldTime * 5, worldTime * 7, 0);
      child.scale.setScalar(r * 2.0);
      mat.color.copy(hotCol);
    } else if (child.userData.isContImpactRing) {
      child.position.copy(endVec);
      child.quaternion.copy(_beamQuat);
      child.rotateX(Math.PI / 2);
      const ringPulse = r * (2.1 + ((worldTime * 2.5) % 1) * 1.5);
      child.scale.setScalar(ringPulse);
      mat.color.copy(col);
      mat.opacity = 0.72 * (1 - ((worldTime * 2.5) % 1) * 0.6);
    }
  }
}

export class VfxPoolManager {
  private scene: THREE.Scene;
  private sigilFree: THREE.Group[] = [];
  private sigilAll: THREE.Group[] = [];
  private projectileFree = new Map<string, THREE.Group[]>();
  private projectileAll: THREE.Group[] = [];
  private zoneFree = new Map<string, THREE.Group[]>();
  private zoneAll: THREE.Group[] = [];
  private beamFree: THREE.Group[] = [];
  private beamAll: THREE.Group[] = [];
  private badgeFree: THREE.Sprite[] = [];
  private badgeAll: THREE.Sprite[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    // Pre-warm 4 cast sigils and 2 beams so first multiplayer spell casts have zero lag spike
    for (let i = 0; i < 4; i++) {
      const s = buildCastSigilGroup(0x38bdf8, 1.0);
      s.visible = false;
      this.scene.add(s);
      this.sigilAll.push(s);
      this.sigilFree.push(s);
    }
    for (let i = 0; i < 2; i++) {
      const b = buildContinuousBeamRig(0x38bdf8, 0.45);
      b.visible = false;
      this.scene.add(b);
      this.beamAll.push(b);
      this.beamFree.push(b);
    }
  }

  public acquireCastSigil(): THREE.Group {
    let sigil = this.sigilFree.pop();
    if (!sigil) {
      sigil = buildCastSigilGroup(0x38bdf8, 1.0);
      this.scene.add(sigil);
      this.sigilAll.push(sigil);
    }
    sigil.visible = true;
    return sigil;
  }

  public releaseCastSigil(sigil: THREE.Group): void {
    sigil.visible = false;
    if (!this.sigilFree.includes(sigil)) {
      this.sigilFree.push(sigil);
    }
  }

  public acquireProjectile(prj: Projectile): THREE.Group {
    const key = getProjectilePoolKey(prj);
    let bucket = this.projectileFree.get(key);
    let group = bucket?.pop();
    if (group) {
      resetProjectileVfx(group, prj);
      group.visible = true;
      return group;
    }
    group = buildProjectileVfx(prj);
    group.userData.poolKey = key;
    this.scene.add(group);
    this.projectileAll.push(group);
    return group;
  }

  public releaseProjectile(group: THREE.Group): void {
    group.visible = false;
    const key = (group.userData.poolKey as string) || 'orb:0';
    let bucket = this.projectileFree.get(key);
    if (!bucket) {
      bucket = [];
      this.projectileFree.set(key, bucket);
    }
    bucket.push(group);
  }

  public acquireGroundZone(z: GroundZone): THREE.Group {
    const key = `${z.kind}:${Math.round(z.radius)}`;
    const bucket = this.zoneFree.get(key);
    let group = bucket?.pop();
    if (group) {
      group.visible = true;
      return group;
    }
    group = buildGroundZoneVfx(z);
    group.userData.poolKey = key;
    this.scene.add(group);
    this.zoneAll.push(group);
    return group;
  }

  public releaseGroundZone(group: THREE.Group): void {
    group.visible = false;
    const key = (group.userData.poolKey as string) || 'sanctuary:90';
    let bucket = this.zoneFree.get(key);
    if (!bucket) {
      bucket = [];
      this.zoneFree.set(key, bucket);
    }
    bucket.push(group);
  }

  public acquireBeam(colorHex: number, radius3d: number): THREE.Group {
    let beam = this.beamFree.pop();
    if (!beam) {
      beam = buildContinuousBeamRig(colorHex, radius3d);
      this.scene.add(beam);
      this.beamAll.push(beam);
    }
    beam.visible = true;
    return beam;
  }

  public releaseBeam(beam: THREE.Group): void {
    beam.visible = false;
    if (!this.beamFree.includes(beam)) {
      this.beamFree.push(beam);
    }
  }

  public acquireBadgeSprite(texture: THREE.Texture, scaleX: number, scaleY: number): THREE.Sprite {
    let sp = this.badgeFree.pop();
    if (!sp) {
      sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false })
      );
      this.scene.add(sp);
      this.badgeAll.push(sp);
    } else {
      const mat = sp.material as THREE.SpriteMaterial;
      if (mat.map && mat.map !== texture && !mat.map.userData?.isCachedBadge) {
        mat.map.dispose();
      }
      mat.map = texture;
      mat.opacity = 1;
      mat.needsUpdate = true;
    }
    sp.scale.set(scaleX, scaleY, 1);
    sp.visible = true;
    return sp;
  }

  public releaseBadgeSprite(sp: THREE.Sprite): void {
    sp.visible = false;
    const mat = sp.material as THREE.SpriteMaterial;
    if (mat.map && !mat.map.userData?.isCachedBadge) {
      mat.map.dispose();
      mat.map = null;
    }
    this.badgeFree.push(sp);
  }

  public dispose(): void {
    for (const s of this.sigilAll) {
      this.scene.remove(s);
      disposeVfxGroup(s);
    }
    for (const p of this.projectileAll) {
      this.scene.remove(p);
      disposeVfxGroup(p);
    }
    for (const z of this.zoneAll) {
      this.scene.remove(z);
      disposeVfxGroup(z);
    }
    for (const b of this.beamAll) {
      this.scene.remove(b);
      disposeVfxGroup(b);
    }
    for (const sp of this.badgeAll) {
      this.scene.remove(sp);
      const mat = sp.material as THREE.SpriteMaterial;
      if (mat.map && !mat.map.userData?.isCachedBadge) {
        mat.map.dispose();
      }
      mat.dispose();
    }
    this.sigilFree = [];
    this.sigilAll = [];
    this.projectileFree.clear();
    this.projectileAll = [];
    this.zoneFree.clear();
    this.zoneAll = [];
    this.beamFree = [];
    this.beamAll = [];
    this.badgeFree = [];
    this.badgeAll = [];
  }
}

