import { RotateCw, Shield, Sparkles, Sword } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HERO_CLASSES, RARITY_COLORS, RARITY_LABELS } from '../shared/classes.ts';
import type { HeroClassId, Item, ItemRarity } from '../shared/types.ts';
import {
  createStylizedHero,
  disposeGroupMaterials,
  updateHandMagicCircleRig,
  type ArticulatedActorRig,
} from '../game/threeModels.ts';
import { detectSoftwareWebGL } from '../game/threeRenderer.ts';

type ShowcaseEmote = 'idle' | 'wave' | 'attack' | 'chant' | 'jump';
type PreviewRarity = 'common' | 'rare' | 'epic' | 'relic';

interface StylizedHeroShowcaseProps {
  classId: HeroClassId;
  playerName: string;
  slotIndex?: number;
  compact?: boolean;
}

const PREVIEW_ARMOR_NAMES: Record<HeroClassId, Record<PreviewRarity, string>> = {
  knight: {
    common: 'Cota de Hierro Real',
    rare: 'Coraza del León Dorado',
    epic: 'Placas de Obsidiana Rúnica',
    relic: 'Armadura de los Serafines del Alba',
  },
  vanguard: {
    common: 'Coraza Acorazada de Acero',
    rare: 'Bastión del Coloso Templario',
    epic: 'Titán de Acero Negro',
    relic: 'Égida del Nexo Serafín',
  },
  mage: {
    common: 'Túnica de Aprendiz Arcano',
    rare: 'Manto de Tormenta Astral',
    epic: 'Ropaje del Nexo Abisal',
    relic: 'Toga Celestial de Serafines',
  },
  healer: {
    common: 'Vestidura del Clérigo',
    rare: 'Manto Templario del Alba',
    epic: 'Túnica de Cenizas Sagradas',
    relic: 'Vestimenta Radiante de Serafines',
  },
};

function previewLevelForRarity(rarity: PreviewRarity): number {
  return rarity === 'relic' ? 2000 : rarity === 'epic' ? 1000 : 250;
}

function makePreviewArmor(classId: HeroClassId, rarity: PreviewRarity): Item | null {
  if (rarity === 'common') return null;
  const r: ItemRarity = rarity;
  const lv = previewLevelForRarity(rarity);
  return {
    id: `preview_${classId}_${rarity}`,
    name: PREVIEW_ARMOR_NAMES[classId][rarity],
    slot: 'armor',
    rarity: r,
    level: lv,
    requiredLevel: lv,
    description: 'Vista previa de equipamiento',
    stats: {},
    powerBonus: 0,
    armorBonus: 10,
    enchantLevel: rarity === 'relic' ? 5 : rarity === 'epic' ? 3 : 1,
    classRestriction: classId,
  };
}

const PREVIEW_WEAPON_NAMES: Record<HeroClassId, Record<PreviewRarity, string>> = {
  knight: {
    common: 'Manos vacías',
    rare: 'Hoja del León Dorado',
    epic: 'Espada de Obsidiana Rúnica',
    relic: 'Filo Celestial Serafín',
  },
  vanguard: {
    common: 'Manos vacías',
    rare: 'Martillo del Coloso',
    epic: 'Maza de Acero Negro',
    relic: 'Martillo del Nexo Serafín',
  },
  mage: {
    common: 'Manos vacías',
    rare: 'Báculo de Tormenta Astral',
    epic: 'Báculo del Nexo Abisal',
    relic: 'Cetro Celestial de Serafines',
  },
  healer: {
    common: 'Manos vacías',
    rare: 'Cayado Templario del Alba',
    epic: 'Báculo de Cenizas Sagradas',
    relic: 'Báculo Radiante de Serafines',
  },
};

function makePreviewWeapon(classId: HeroClassId, rarity: PreviewRarity): Item | null {
  if (rarity === 'common') return null;
  const lv = previewLevelForRarity(rarity);
  return {
    id: `preview_weapon_${classId}_${rarity}`,
    name: PREVIEW_WEAPON_NAMES[classId][rarity],
    slot: 'weapon',
    rarity,
    level: lv,
    requiredLevel: lv,
    description: 'Vista previa de arma',
    stats: {},
    powerBonus: 12,
    armorBonus: 0,
    enchantLevel: rarity === 'relic' ? 5 : rarity === 'epic' ? 3 : 1,
    classRestriction: classId,
  };
}

function makePreviewHelmet(classId: HeroClassId, rarity: PreviewRarity): Item | null {
  if (rarity === 'common') return null;
  const lv = previewLevelForRarity(rarity);
  return {
    id: `preview_helmet_${classId}_${rarity}`,
    name: classId === 'mage' ? 'Sombrero Arcano' : classId === 'healer' ? 'Capucha Sagrada' : 'Yelmo de Guerra',
    slot: 'helmet',
    rarity,
    level: lv,
    requiredLevel: lv,
    description: 'Vista previa de casco',
    stats: {},
    powerBonus: 0,
    armorBonus: 6,
    enchantLevel: rarity === 'relic' ? 5 : rarity === 'epic' ? 3 : 1,
    classRestriction: classId,
  };
}

function makePreviewShield(classId: HeroClassId, rarity: PreviewRarity): Item | null {
  if (rarity === 'common' || classId === 'mage' || classId === 'healer') return null;
  const lv = previewLevelForRarity(rarity);
  return {
    id: `preview_shield_${classId}_${rarity}`,
    name: classId === 'vanguard' ? 'Baluarte del Coloso' : 'Escudo del León',
    slot: 'shield',
    rarity,
    level: lv,
    requiredLevel: lv,
    description: 'Vista previa de escudo',
    stats: {},
    powerBonus: 0,
    armorBonus: 8,
    enchantLevel: rarity === 'relic' ? 5 : rarity === 'epic' ? 3 : 1,
    classRestriction: classId,
  };
}

function makePreviewBoots(classId: HeroClassId, rarity: PreviewRarity): Item | null {
  if (rarity === 'common') return null;
  const lv = previewLevelForRarity(rarity);
  return {
    id: `preview_boots_${classId}_${rarity}`,
    name: 'Grebas de Combate',
    slot: 'boots',
    rarity,
    level: lv,
    requiredLevel: lv,
    description: 'Vista previa de botas',
    stats: {},
    powerBonus: 0,
    armorBonus: 5,
    enchantLevel: rarity === 'relic' ? 5 : rarity === 'epic' ? 3 : 1,
    classRestriction: classId,
  };
}

const EMOTES: Array<{ id: ShowcaseEmote; label: string }> = [
  { id: 'idle', label: 'Guardia' },
  { id: 'wave', label: 'Saludo' },
  { id: 'attack', label: 'Ataque' },
  { id: 'chant', label: 'Conjuro' },
  { id: 'jump', label: 'Salto' },
];

const RARITY_TIERS: PreviewRarity[] = ['common', 'rare', 'epic', 'relic'];

export function StylizedHeroShowcase({
  classId,
  playerName,
  slotIndex = 0,
  compact = false,
}: StylizedHeroShowcaseProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [emote, setEmote] = useState<ShowcaseEmote>('idle');
  const [armorTier, setArmorTier] = useState<PreviewRarity>('rare');
  const emoteRef = useRef<ShowcaseEmote>('idle');
  const emoteTimerRef = useRef(0);
  const yawOffsetRef = useRef(0.28);
  const pitchOffsetRef = useRef(0.16);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0 });
  const sceneCtxRef = useRef<{
    scene: THREE.Scene;
    rig: ArticulatedActorRig;
    ringMat: THREE.MeshBasicMaterial;
  } | null>(null);

  useEffect(() => {
    emoteRef.current = emote;
    emoteTimerRef.current = 0;
  }, [emote]);

  // Rebuild hero rig cleanly when class or armor preview tier changes
  useEffect(() => {
    const ctx = sceneCtxRef.current;
    if (!ctx) return;
    ctx.scene.remove(ctx.rig.root);
    disposeGroupMaterials(ctx.rig.root);

    const nextRig = createStylizedHero(
      classId,
      slotIndex,
      makePreviewArmor(classId, armorTier),
      makePreviewWeapon(classId, armorTier),
      true,
      makePreviewHelmet(classId, armorTier),
      makePreviewShield(classId, armorTier),
      makePreviewBoots(classId, armorTier)
    );
    nextRig.root.position.set(0, 0.24, 0);
    ctx.scene.add(nextRig.root);
    ctx.rig = nextRig;
    ctx.ringMat.color.set(HERO_CLASSES[classId].primaryColor);
  }, [classId, armorTier, slotIndex]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const isSoftwareGl = detectSoftwareWebGL();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const rect = mount.getBoundingClientRect();
    const w = Math.max(220, Math.floor(rect.width || 360));
    const h = Math.max(200, Math.floor(rect.height || 300));
    renderer.setSize(w, h, false);
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x16243b);
    scene.fog = new THREE.FogExp2(0x16243b, 0.036);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 40);
    camera.position.set(0, 2.05, 4.65);
    camera.lookAt(0, 1.32, 0);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const pmremEnv = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = pmremEnv.texture;
    scene.environmentIntensity = 0.9;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0x8be0ff, 0x5c4632, 0.96);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe4ad, 1.72);
    key.position.set(3.4, 5.5, 4.2);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(512, 512);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38e2d8, 0.78);
    rim.position.set(-3.2, 3.0, -3.5);
    scene.add(rim);

    // Sculpted sandstone & hammered-brass pedestal
    const pedestalGroup = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(1.38, 1.56, 0.24, 16);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x3b495e,
      roughness: 0.62,
      metalness: 0.34,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = 0.12;
    baseMesh.receiveShadow = true;
    pedestalGroup.add(baseMesh);

    const ringGeo = new THREE.RingGeometry(1.08, 1.18, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(HERO_CLASSES[classId].primaryColor),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.25;
    pedestalGroup.add(ringMesh);
    scene.add(pedestalGroup);

    const initialRig = createStylizedHero(
      classId,
      slotIndex,
      makePreviewArmor(classId, armorTier),
      makePreviewWeapon(classId, armorTier),
      true,
      makePreviewHelmet(classId, armorTier),
      makePreviewShield(classId, armorTier),
      makePreviewBoots(classId, armorTier)
    );
    initialRig.root.position.set(0, 0.24, 0);
    scene.add(initialRig.root);

    sceneCtxRef.current = { scene, rig: initialRig, ringMat };

    const handleResize = () => {
      const r = mount.getBoundingClientRect();
      const nw = Math.max(220, Math.floor(r.width));
      const nh = Math.max(200, Math.floor(r.height));
      if (renderer.domElement.width !== nw || renderer.domElement.height !== nh) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh, false);
      }
    };
    window.addEventListener('resize', handleResize);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    let disposed = false;
    let frameId = 0;
    let lastMs = performance.now();
    let elapsed = 0;

    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
        gl.flush();
        if (!sync) {
          frameId = window.setTimeout(cb, 90);
          return;
        }
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 6);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 90);
          }
        };
        frameId = window.setTimeout(poll, 6);
      } else {
        frameId = requestAnimationFrame(cb);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;
      elapsed += dt;
      emoteTimerRef.current += dt;

      if (!dragRef.current.active) {
        yawOffsetRef.current += dt * 0.42;
      }

      const ctx = sceneCtxRef.current;
      if (ctx) {
        const { rig } = ctx;
        const et = emoteTimerRef.current;
        const curEmote = emoteRef.current;

        rig.bodyGroup.rotation.order = 'YXZ';
        rig.bodyGroup.rotation.set(0, yawOffsetRef.current, 0);
        rig.bodyGroup.position.set(0, Math.sin(elapsed * 2.4) * 0.02, 0);
        rig.headGroup.rotation.set(0, 0, 0);
        rig.leftLeg.rotation.set(0, 0, 0);
        rig.rightLeg.rotation.set(0, 0, 0);
        rig.leftKnee?.rotation.set(0, 0, 0);
        rig.rightKnee?.rotation.set(0, 0, 0);
        rig.leftArm.rotation.set(-0.14, 0, -0.09);
        rig.rightArm.rotation.set(-0.22, 0, 0.09);
        rig.leftElbow?.rotation.set(-0.24, 0, 0);
        rig.rightElbow?.rotation.set(-0.28, 0, 0);
        if (rig.castOrb) rig.castOrb.visible = false;
        if (rig.castSigil) {
          rig.castSigil.visible = false;
          updateHandMagicCircleRig(rig.castSigil, elapsed, 0, 0x38bdf8);
        }

        if (curEmote === 'wave') {
          rig.rightArm.rotation.x = -2.25;
          rig.rightArm.rotation.z = 0.48 + Math.sin(elapsed * 9.5) * 0.32;
          if (rig.rightElbow) rig.rightElbow.rotation.x = -0.35;
          rig.headGroup.rotation.z = -0.08;
        } else if (curEmote === 'attack') {
          const swing = Math.sin(elapsed * 5.8);
          rig.bodyGroup.rotation.x = 0.14;
          rig.rightArm.rotation.x = -1.1 + swing * 1.15;
          rig.rightArm.rotation.z = 0.25;
          rig.leftArm.rotation.x = -0.65 - swing * 0.35;
          rig.leftArm.rotation.z = -0.14;
          if (rig.leftElbow) rig.leftElbow.rotation.x = -0.4;
          if (rig.rightElbow) rig.rightElbow.rotation.x = -0.25;
        } else if (curEmote === 'chant') {
          rig.bodyGroup.position.y = 0.08 + Math.sin(elapsed * 4.5) * 0.05;
          rig.leftArm.rotation.x = -1.65 + Math.sin(elapsed * 6) * 0.15;
          rig.rightArm.rotation.x = -1.65 + Math.cos(elapsed * 6) * 0.15;
          rig.leftArm.rotation.z = -0.32;
          rig.rightArm.rotation.z = 0.32;
          if (rig.leftElbow) rig.leftElbow.rotation.x = -0.48;
          if (rig.rightElbow) rig.rightElbow.rotation.x = -0.48;
          rig.headGroup.rotation.x = -0.18;
          if (rig.castSigil) {
            rig.castSigil.visible = true;
            rig.castSigil.position.set(0, -0.37, 0.04);
            rig.castSigil.rotation.set(Math.PI / 2, 0, 0);
            rig.castSigil.scale.setScalar(1.06);
            updateHandMagicCircleRig(rig.castSigil, elapsed, 1, 0x38bdf8);
          } else if (rig.castOrb) {
            rig.castOrb.visible = true;
            rig.castOrb.position.set(0, -0.37, 0.04);
            rig.castOrb.rotation.y = elapsed * 4.5;
            rig.castOrb.scale.setScalar(1.05);
            (rig.castOrb.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
          }
        } else if (curEmote === 'jump') {
          const cycle = (et * 1.65) % 1;
          const jumpY = Math.sin(cycle * Math.PI) * 0.62;
          const jf = Math.sin(cycle * Math.PI);
          rig.bodyGroup.position.y = jumpY;
          rig.leftArm.rotation.x = -2.1 * jf;
          rig.rightArm.rotation.x = -2.1 * jf;
          rig.leftLeg.rotation.x = -0.35 * jf;
          rig.rightLeg.rotation.x = 0.35 * jf;
          if (rig.leftKnee) rig.leftKnee.rotation.x = 0.65 * jf;
          if (rig.rightKnee) rig.rightKnee.rotation.x = 0.45 * jf;
        }

        if (rig.staffTipAnchor) {
          rig.staffTipAnchor.rotation.y = elapsed * 2.5;
          rig.staffTipAnchor.position.y = 0.88 + Math.sin(elapsed * 3.8) * 0.045;
        }
        if (rig.capeMesh) {
          rig.capeMesh.rotation.x = 0.12 + Math.sin(elapsed * 3.2) * 0.04;
        }

        const camDist = 4.65;
        const py = THREE.MathUtils.clamp(pitchOffsetRef.current, -0.15, 0.55);
        camera.position.set(0, 1.55 + Math.sin(py) * 1.85, Math.cos(py) * camDist);
        camera.lookAt(0, 1.32, 0);
      }

      ringMesh.rotation.z = elapsed * 0.4;
      handleResize();
      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    if (isSoftwareGl) {
      tick();
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (sceneCtxRef.current) {
        disposeGroupMaterials(sceneCtxRef.current.rig.root);
        sceneCtxRef.current = null;
      }
      baseGeo.dispose();
      baseMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      pmremEnv.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
    // Initial mount creates WebGL context once; class/armor updates handled dynamically above
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cls = HERO_CLASSES[classId];

  return (
    <div className="bg-[#0e1522] border border-[#b98942]/60 rounded-xl overflow-hidden flex flex-col shadow-xl">
      <div className="px-3.5 py-2.5 bg-[#151e2e] border-b border-[#b98942]/40 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[10px] font-mono-num uppercase tracking-wider text-amber-400">
            {cls.name}
          </div>
          <div className="text-sm font-semibold text-[#f3ede0] truncate">
            {playerName.trim() || 'Héroe'}
          </div>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-[#9fb0c7] shrink-0">
          <RotateCw className="w-3 h-3 text-amber-400" />
          <span>Rotar 3D</span>
        </div>
      </div>

      {/* Isolated 3D WebGL Canvas (No backdrop-blur overlays) */}
      <div
        className={`relative w-full ${compact ? 'h-56' : 'h-72 sm:h-80'} bg-[#16243b] select-none cursor-grab active:cursor-grabbing`}
        onPointerDown={(e) => {
          dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
          (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
          yawOffsetRef.current += dx * 0.012;
          pitchOffsetRef.current = THREE.MathUtils.clamp(
            pitchOffsetRef.current + dy * 0.006,
            -0.15,
            0.55
          );
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
        onPointerCancel={() => {
          dragRef.current.active = false;
        }}
      >
        <div ref={mountRef} className="w-full h-full" />

        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2 pointer-events-none">
          <div className="px-2 py-1 rounded bg-[#0d1420]/90 border border-[#b98942]/50 text-[10px] text-[#e6edf3] truncate">
            <span style={{ color: RARITY_COLORS[armorTier] }}>
              {armorTier === 'common' ? 'Civil / Aprendiz (Sin equipo)' : PREVIEW_ARMOR_NAMES[classId][armorTier]}
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-[#0d1420]/90 border border-[#b98942]/50 text-[10px] font-mono-num text-amber-300 shrink-0 flex items-center gap-1">
            {classId === 'vanguard' ? <Shield className="w-3 h-3" /> : <Sword className="w-3 h-3" />}
            <span>{cls.basicAttack.name}</span>
          </div>
        </div>
      </div>

      {/* Interactive Emotes + Armor Rarity Tier Preview */}
      <div className="p-3 bg-[#161b22] border-t border-[#30363d] space-y-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-[#8b949e] mr-1">Pose:</span>
          {EMOTES.map((em) => (
            <button
              key={em.id}
              type="button"
              onClick={() => setEmote(em.id)}
              className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                emote === em.id
                  ? 'bg-amber-500 border-amber-400 text-[#0d1117]'
                  : 'bg-[#0d1117] border-[#30363d] text-[#c9d1d9] hover:border-[#484f58]'
              }`}
            >
              {em.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold text-[#8b949e] flex items-center gap-1 mr-1">
            <Sparkles className="w-3 h-3 text-purple-400" />
            <span>Armadura:</span>
          </span>
          {RARITY_TIERS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setArmorTier(r)}
              className={`px-2 py-1 rounded text-[10px] font-semibold border transition-colors cursor-pointer ${
                armorTier === r
                  ? 'bg-[#1f2937] border-amber-400 text-white'
                  : 'bg-[#0d1117] border-[#30363d] text-[#8b949e] hover:text-[#e6edf3]'
              }`}
              style={armorTier === r ? { color: RARITY_COLORS[r] } : undefined}
            >
              {RARITY_LABELS[r]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
