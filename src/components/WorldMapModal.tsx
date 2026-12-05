import {
  Backpack,
  BedDouble,
  Compass,
  Flame,
  Lock,
  Navigation,
  ShieldCheck,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { FogOfWarManager } from '../game/fogOfWar.ts';
import { getTerrainMinimapCanvas } from '../game/threeRenderer.ts';
import {
  type RecommendedDestination,
  WORLD_BORDER_CONTOURS,
  WORLD_BORDER_GATES,
  getRecommendedDestination,
  isRegionUnlockedForPlayer,
} from '../shared/progression.ts';
import type { DeathBag, DungeonInstance, PlayerEntity } from '../shared/types.ts';
import {
  DEMON_KING_SPAWN_TX,
  DEMON_KING_SPAWN_TY,
  DUNGEON_ZONES,
  MAP_HEIGHT,
  MAP_WIDTH,
  MAX_DUNGEONS_PER_ZONE,
  SAFE_CITIES,
  TILE_SIZE,
  WORLD_BUILDINGS,
  WORLD_WAYSTONES,
  createWorldMap,
  getDetailedBiomeAt,
  getSafeCityAt,
} from '../shared/worldMap.ts';

interface WorldMapModalProps {
  player: PlayerEntity;
  dungeons: DungeonInstance[];
  deathBags: DeathBag[];
  fog?: FogOfWarManager | null;
  recommendedDest?: RecommendedDestination | null;
  demonKingDefeated?: boolean;
  onClose: () => void;
  onTeleport: (waystoneId: string) => void;
  onRest: () => void;
}

export function WorldMapModal({
  player,
  dungeons,
  deathBags,
  fog = null,
  recommendedDest = null,
  demonKingDefeated = false,
  onClose,
  onTeleport,
  onRest,
}: WorldMapModalProps) {
  const overviewRef = useRef<HTMLCanvasElement | null>(null);
  const staticLayerRef = useRef<HTMLCanvasElement | null>(null);
  const activeDungeon = player.activeDungeonId
    ? dungeons.find((d) => d.id === player.activeDungeonId) ?? null
    : null;
  const ptx = activeDungeon ? activeDungeon.tx : Math.floor(player.x / TILE_SIZE);
  const pty = activeDungeon ? activeDungeon.ty : Math.floor(player.y / TILE_SIZE);
  const safeCity = activeDungeon ? null : getSafeCityAt(ptx, pty);
  const resolvedDest =
    recommendedDest ?? getRecommendedDestination(player, demonKingDefeated);
  const exploredPct = fog ? fog.getExploredPercent() : 100;

  useEffect(() => {
    const canvas = overviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    let baseCanvas = staticLayerRef.current;
    if (!baseCanvas || baseCanvas.width !== cw || baseCanvas.height !== ch) {
      baseCanvas = document.createElement('canvas');
      baseCanvas.width = cw;
      baseCanvas.height = ch;
      staticLayerRef.current = baseCanvas;
    }
    const bctx = baseCanvas.getContext('2d');
    if (!bctx) return;

    const { map } = createWorldMap();
    const terrain = getTerrainMinimapCanvas(map);
    bctx.imageSmoothingEnabled = false;
    bctx.clearRect(0, 0, cw, ch);
    bctx.drawImage(terrain, 0, 0, cw, ch);

    const sx = cw / MAP_WIDTH;
    const sy = ch / MAP_HEIGHT;

    // Draw Safe Cities (hidden under fog except Aldea del Alba)
    for (const city of SAFE_CITIES) {
      if (
        fog &&
        city.id !== 'city_alba' &&
        !fog.isTileExplored(city.centerTx, city.centerTy)
      ) {
        continue;
      }
      const rx = city.x0 * sx;
      const ry = city.y0 * sy;
      const rw = Math.max(8, (city.x1 - city.x0) * sx);
      const rh = Math.max(8, (city.y1 - city.y0) * sy);
      bctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
      bctx.fillRect(rx, ry, rw, rh);
      bctx.strokeStyle = city.id === safeCity?.id ? '#fde047' : '#34d399';
      bctx.lineWidth = city.id === safeCity?.id ? 2 : 1.25;
      bctx.strokeRect(rx, ry, rw, rh);
    }

    // Separate Blacksmith (Herrería) & Adventurers Guild (Gremio) markers per city
    for (const b of WORLD_BUILDINGS) {
      if (b.kind !== 'guild' && b.kind !== 'guild_hall') continue;
      if (fog && !fog.isTileExplored(b.tx, b.ty)) continue;
      const bx = (b.tx + b.w * 0.5) * sx;
      const by = (b.ty + b.h * 0.5) * sy;
      if (b.kind === 'guild') {
        bctx.fillStyle = '#f97316';
        bctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
        bctx.strokeStyle = '#fef08a';
        bctx.lineWidth = 1;
        bctx.strokeRect(bx - 2.5, by - 2.5, 5, 5);
      } else {
        bctx.save();
        bctx.translate(bx, by);
        bctx.rotate(Math.PI / 4);
        bctx.fillStyle = '#10b981';
        bctx.fillRect(-3, -3, 6, 6);
        bctx.strokeStyle = '#fde047';
        bctx.lineWidth = 1;
        bctx.strokeRect(-3, -3, 6, 6);
        bctx.restore();
      }
    }

    // Draw Waystones (explored only)
    for (const ws of WORLD_WAYSTONES) {
      if (fog && !fog.isTileExplored(ws.tx, ws.ty)) continue;
      const discovered = player.discoveredWaystones.includes(ws.id);
      const wx = ws.tx * sx;
      const wy = ws.ty * sy;
      bctx.fillStyle = discovered ? '#38bdf8' : '#64748b';
      bctx.fillRect(wx - 2.5, wy - 2.5, 5, 5);
    }

    // Demon King Citadel marker (revealed when explored or targeted at Lv. 1700+)
    if (
      !fog ||
      fog.isTileExplored(DEMON_KING_SPAWN_TX, DEMON_KING_SPAWN_TY) ||
      resolvedDest.iconKind === 'citadel'
    ) {
      bctx.fillStyle = '#ef4444';
      bctx.beginPath();
      bctx.arc(DEMON_KING_SPAWN_TX * sx, DEMON_KING_SPAWN_TY * sy, 4, 0, Math.PI * 2);
      bctx.fill();
    }

    // Active Dungeons diamonds (explored only)
    for (const d of dungeons) {
      if (fog && !fog.isTileExplored(d.tx, d.ty)) continue;
      const dx = d.tx * sx;
      const dy = d.ty * sy;
      bctx.save();
      bctx.translate(dx, dy);
      bctx.rotate(Math.PI / 4);
      bctx.fillStyle = d.color || '#e879f9';
      bctx.fillRect(-3.5, -3.5, 7, 7);
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 1;
      bctx.strokeRect(-3.5, -3.5, 7, 7);
      bctx.restore();
    }

    // Fog of War overlay over continent terrain & unexplored POIs
    if (fog) {
      bctx.imageSmoothingEnabled = true;
      bctx.drawImage(fog.canvas, 0, 0, cw, ch);
      bctx.imageSmoothingEnabled = false;
    }

    // Dashed red dangerous frontier contours for locked biomes
    bctx.save();
    bctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
    bctx.lineWidth = 1.35;
    bctx.setLineDash([4, 3]);
    bctx.beginPath();
    for (const seg of WORLD_BORDER_CONTOURS) {
      if (isRegionUnlockedForPlayer(player, seg.highBiome)) continue;
      bctx.moveTo(seg.x1 * sx, seg.y1 * sy);
      bctx.lineTo(seg.x2 * sx, seg.y2 * sy);
    }
    bctx.stroke();
    bctx.restore();

    // Road Border Gates (show locked gates bordering reachable regions + explored gates)
    bctx.save();
    bctx.font = 'bold 8px monospace';
    bctx.textBaseline = 'middle';
    for (const gate of WORLD_BORDER_GATES) {
      const unlocked = isRegionUnlockedForPlayer(player, gate.toBiome);
      const frontierVisible =
        !fog ||
        fog.isTileExplored(gate.tx, gate.ty) ||
        (!unlocked && isRegionUnlockedForPlayer(player, gate.fromBiome));
      if (!frontierVisible) continue;

      const gx = gate.tx * sx;
      const gy = gate.ty * sy;
      bctx.fillStyle = unlocked ? '#10b981' : '#ef4444';
      bctx.fillRect(gx - 2.5, gy - 2.5, 5, 5);
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 0.9;
      bctx.strokeRect(gx - 2.5, gy - 2.5, 5, 5);

      if (!unlocked) {
        const label = `Nv.${gate.requiredLevel}`;
        const tw = bctx.measureText(label).width + 6;
        const bx = Math.max(2, Math.min(cw - tw - 2, gx - tw * 0.5));
        const by = Math.max(9, gy - 10);
        bctx.fillStyle = 'rgba(42, 8, 12, 0.92)';
        bctx.fillRect(bx, by - 5.5, tw, 11);
        bctx.strokeStyle = '#ef4444';
        bctx.lineWidth = 0.8;
        bctx.strokeRect(bx, by - 5.5, tw, 11);
        bctx.fillStyle = '#fecaca';
        bctx.fillText(label, bx + 3, by);
      }
    }
    bctx.restore();

    // Dropped Death Bags (always visible so player can recover gear)
    for (const bag of deathBags) {
      if (bag.dungeonId) continue;
      const bx = (bag.x / TILE_SIZE) * sx;
      const by = (bag.y / TILE_SIZE) * sy;
      const isMine = bag.ownerId === player.id;
      bctx.fillStyle = isMine ? '#f59e0b' : '#cbd5e1';
      bctx.fillRect(bx - 4, by - 4, 8, 8);
      bctx.strokeStyle = '#ffffff';
      bctx.lineWidth = 1.5;
      bctx.strokeRect(bx - 4, by - 4, 8, 8);
    }

    let rafId = 0;
    const renderDynamicFrame = () => {
      ctx.clearRect(0, 0, cw, ch);
      ctx.drawImage(baseCanvas!, 0, 0);

      // Pulsing Recommended Destination Beacon (Gold / Sky)
      const rx = resolvedDest.tx * sx;
      const ry = resolvedDest.ty * sy;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.005);

      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(rx, ry, 7 + pulse * 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 4 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Hero marker
      const hx = ptx * sx;
      const hy = pty * sy;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(hx, hy, 3, 0, Math.PI * 2);
      ctx.fill();

      rafId = requestAnimationFrame(renderDynamicFrame);
    };

    renderDynamicFrame();
    return () => cancelAnimationFrame(rafId);
  }, [
    ptx,
    pty,
    safeCity?.id,
    player.discoveredWaystones,
    player.id,
    player.level,
    player.unlockedRegions,
    dungeons,
    deathBags,
    fog,
    resolvedDest.tx,
    resolvedDest.ty,
    resolvedDest.iconKind,
  ]);

  const discoveredSafeCities = SAFE_CITIES.filter((c) =>
    player.discoveredWaystones.includes(c.waystoneId)
  );
  const nearestDiscoveredCity = discoveredSafeCities[0] ?? SAFE_CITIES[0];
  const myBags = deathBags.filter((b) => b.ownerId === player.id);
  const lastCity = SAFE_CITIES.find((c) => c.id === player.lastSafeCityId) ?? SAFE_CITIES[0];
  const destDistM = Math.round(Math.hypot(resolvedDest.tx - ptx, resolvedDest.ty - pty) * 2);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-1.5 sm:p-4 touch-none"
      onTouchStart={(e) => e.stopPropagation()}
      onClick={onClose}
    >
      <div
        className="bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl max-w-5xl w-full h-[min(92dvh,840px)] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-[#e6edf3] truncate">
                Continente de RPG con amigos · Explorado {exploredPct}%
              </h2>
              <p className="text-[11px] sm:text-xs text-[#8b949e] truncate">
                Archipiélago 5400×3600 · Despeja la Niebla de Guerra y sigue la ruta de niveles
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-red-400 text-[#e6edf3] cursor-pointer shrink-0"
            aria-label="Cerrar mapa"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y overscroll-contain p-3 sm:p-5 space-y-4">
        {/* Continent Overview Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#0d1117] border border-[#30363d] rounded-lg p-3">
          <div className="lg:col-span-7 flex flex-col items-center">
            <canvas
              ref={overviewRef}
              width={480}
              height={320}
              className="w-full max-w-[480px] aspect-[3/2] rounded border border-[#30363d] pixelated"
            />
            <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 mt-2 text-[11px] text-[#8b949e]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-emerald-400/60 border border-emerald-400" />
                Ciudad Segura
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-orange-500 border border-yellow-200" />
                Herrería
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 inline-block bg-emerald-500 border border-yellow-300" />
                Gremio
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-500 ring-2 ring-sky-400" />
                Destino Recomendado
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-3.5 h-0.5 inline-block border-t-2 border-dashed border-red-500" />
                Frontera Bloqueada
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-[#050911] border border-[#30363d]" />
                Sin Explorar
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-300 border border-white" />
                Tú ({ptx}, {pty})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 inline-block bg-purple-400 border border-white" />
                Mazmorra ({dungeons.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-amber-500 border border-white" />
                Mochila ({myBags.length})
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2">
            <div className="p-2.5 rounded border border-amber-400/75 bg-[#121824] text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-amber-300 truncate">
                  <Navigation className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span className="truncate">{resolvedDest.subtitle}</span>
                </span>
                <span className="font-mono-num text-[11px] font-semibold text-sky-300 shrink-0">
                  {destDistM}m
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#e6edf3] truncate">{resolvedDest.title}</span>
                <span className="font-mono-num text-[10px] text-amber-300 shrink-0">
                  {resolvedDest.levelRange}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-[#8b949e]">
                <span>Coords ({resolvedDest.tx}, {resolvedDest.ty})</span>
                <span
                  className={
                    resolvedDest.isUnlocked ? 'text-emerald-400 font-semibold' : 'text-red-300'
                  }
                >
                  {resolvedDest.isUnlocked
                    ? 'Paso Desbloqueado'
                    : `Bloqueado · Nv. ${resolvedDest.requiredLevel} o Jefe anterior`}
                </span>
              </div>
            </div>

            {myBags.length > 0 && (
              <div className="p-2.5 rounded border border-amber-400/70 bg-amber-950/35 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Backpack className="w-4 h-4 shrink-0" />
                  <span>Mochila Caída sin recuperar ({myBags.length})</span>
                </div>
                {myBags.map((b) => {
                  const btx = Math.floor(b.x / TILE_SIZE);
                  const bty = Math.floor(b.y / TILE_SIZE);
                  return (
                    <div key={b.id} className="text-[11px] font-mono-num text-amber-100/90">
                      Coords ({btx}, {bty}) · {b.items.length} obj · {b.gold} oro · Última ciudad: {lastCity.name}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Ciudades Seguras ({discoveredSafeCities.length}/{SAFE_CITIES.length} Descubiertas)</span>
            </div>
            <div className="space-y-1.5 max-h-[270px] overflow-y-auto pr-1">
              {SAFE_CITIES.map((city) => {
                const discovered = player.discoveredWaystones.includes(city.waystoneId);
                const here = safeCity?.id === city.id;
                const cityBiome = getDetailedBiomeAt(city.centerTx, city.centerTy);
                const unlocked = isRegionUnlockedForPlayer(player, cityBiome);
                return (
                  <div
                    key={city.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border ${
                      here
                        ? 'bg-emerald-950/40 border-emerald-400'
                        : !unlocked
                        ? 'bg-[#121015] border-red-900/50'
                        : 'bg-[#161b22] border-[#30363d]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#e6edf3] truncate flex items-center gap-1">
                        {!unlocked && <Lock className="w-3 h-3 text-red-400 shrink-0" />}
                        <span className="truncate">{city.name}</span>
                      </div>
                      <div className="text-[10px] text-[#8b949e] truncate">
                        {city.region} · {city.innName} · ({city.centerTx}, {city.centerTy})
                      </div>
                    </div>
                    {here ? (
                      <span className="text-[10px] font-semibold text-emerald-300 shrink-0">
                        Aquí
                      </span>
                    ) : discovered && unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTeleport(city.waystoneId);
                          onClose();
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded cursor-pointer shrink-0"
                      >
                        Viajar
                      </button>
                    ) : !unlocked ? (
                      <span className="text-[10px] font-mono-num text-red-300 shrink-0 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" />
                        {city.levelRange.replace('Zona Segura · ', '')}
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono-num text-amber-400/80 shrink-0">
                        {city.levelRange.replace('Zona Segura · ', '')}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Overworld Dungeons per Zone */}
        <div className="bg-[#0d1117] border border-[#30363d] rounded-lg p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-purple-300 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-purple-400" />
              <span>
                Mazmorras Activas por Zona (Máx. {MAX_DUNGEONS_PER_ZONE}/zona · Desaparecen al completarse)
              </span>
            </div>
            <span className="text-[11px] font-mono-num text-[#8b949e]">
              Total Activas: {dungeons.length}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {DUNGEON_ZONES.map((z) => {
              const list = dungeons.filter((d) => d.zoneId === z.id);
              return (
                <div
                  key={z.id}
                  className="p-2 bg-[#161b22] border border-[#30363d] rounded space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold" style={{ color: z.color }}>
                      {z.name}
                    </span>
                    <span className="font-mono-num text-[#8b949e]">
                      {list.length}/{MAX_DUNGEONS_PER_ZONE} Activas
                    </span>
                  </div>
                  {list.length === 0 ? (
                    <div className="text-[10px] text-[#6e7681] italic">
                      Generando nueva mazmorra...
                    </div>
                  ) : (
                    list.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 text-[10px] px-2 py-1 rounded bg-[#0d1117] border border-[#30363d]"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#e6edf3] truncate">{d.name}</div>
                          <div className="font-mono-num text-[#8b949e]">
                            Nv.{d.level} · Piso {d.floor}/{d.maxFloors} · ({d.tx}, {d.ty})
                          </div>
                        </div>
                        <span className="font-mono-num text-amber-300 shrink-0">
                          {d.portalOpen ? 'Portal ✓' : `${d.remainingMobs}/${d.totalMobs}`}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* All Waystones / Regions */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#8b949e]">
              Todos los Portales del Continente ({player.discoveredWaystones.length}/{WORLD_WAYSTONES.length})
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {WORLD_WAYSTONES.map((ws) => {
                const discovered = player.discoveredWaystones.includes(ws.id);
                const wsBiome = getDetailedBiomeAt(ws.tx, ws.ty);
                const unlocked = isRegionUnlockedForPlayer(player, wsBiome);
                return (
                  <div
                    key={ws.id}
                    className={`flex items-center justify-between gap-3 px-3 py-2 bg-[#0d1117] border rounded-lg ${
                      unlocked ? 'border-[#30363d]' : 'border-red-900/50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#e6edf3] truncate flex items-center gap-1">
                        {!unlocked && <Lock className="w-3 h-3 text-red-400 shrink-0" />}
                        <span className="truncate">{ws.name}</span>
                      </div>
                      <div className="text-[11px] font-mono-num text-amber-400">
                        {ws.levelRange} · ({ws.tx}, {ws.ty})
                      </div>
                    </div>
                    {discovered && unlocked ? (
                      <button
                        type="button"
                        onClick={() => {
                          onTeleport(ws.id);
                          onClose();
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white rounded cursor-pointer shrink-0"
                      >
                        Viajar
                      </button>
                    ) : !unlocked ? (
                      <span className="text-[11px] text-red-300 shrink-0 flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        Bloqueado
                      </span>
                    ) : (
                      <span className="text-[11px] text-[#6e7681] shrink-0">Sin descubrir</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Safe City Trade & Rest */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#8b949e]">
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                <span>
                  {safeCity ? `Comercio y Posada · ${safeCity.name}` : 'Mercader y Posada de Ciudad Segura'}
                </span>
              </div>
              <span className="text-xs font-mono-num text-amber-400 font-bold">
                Oro: {player.gold}
              </span>
            </div>

            {activeDungeon ? (
              <div className="p-4 bg-purple-950/35 border border-purple-400/70 rounded-lg text-xs text-purple-100 space-y-2">
                <div className="font-semibold text-purple-300">
                  Dentro de Mazmorra: {activeDungeon.name} (Piso {activeDungeon.floor}/{activeDungeon.maxFloors})
                </div>
                <p className="text-[#c9d1d9] leading-relaxed">
                  Estás en una instancia generada aparte del continente. Derrota al jefe final para teletransportarte afuera, o usa una <strong className="text-purple-300">Piedra de Retorno</strong> (sin cerrar la mazmorra).
                </p>
              </div>
            ) : !safeCity ? (
              <div className="p-4 bg-[#0d1117] border border-[#30363d] rounded-lg text-xs text-[#8b949e] space-y-2.5">
                <p>
                  Entra en cualquiera de las <strong className="text-emerald-300">7 Ciudades Seguras</strong> del continente para descansar dentro de su posada y comerciar equipo o pociones sin riesgo de monstruos.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onTeleport(nearestDiscoveredCity.waystoneId);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded cursor-pointer"
                >
                  Viajar a {nearestDiscoveredCity.name}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Rest at Inn Card */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-emerald-950/35 border border-emerald-500/60 rounded-lg">
                  <div className="flex items-center gap-2.5">
                    <BedDouble className="w-4 h-4 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-emerald-200">
                        Descansar en {safeCity.innName}
                      </div>
                      <div className="text-[11px] text-emerald-300/80">
                        Entra a {safeCity.innName} y habla con el posadero (<span className="font-mono-num text-white">[G]</span>) para restaurar 100% Vida, Maná y Energía.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onRest}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer shrink-0"
                  >
                    Descansar
                  </button>
                </div>

                {/* Shop Guide inside city */}
                <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2 text-xs">
                  <div className="font-semibold text-amber-300">
                    Tiendas Abiertas en {safeCity.name} (Entra por la puerta)
                  </div>
                  <p className="text-[#8b949e] leading-relaxed">
                    Para comprar equipo, pociones, aprender tomos o encantar tus objetos, entra en cada
                    edificio y pulsa <span className="text-emerald-300 font-semibold">[G]</span> junto al
                    dueño que atiende adentro:
                  </p>
                  <ul className="space-y-1 text-[11px] text-[#c9d1d9]">
                    <li>
                      • <strong className="text-emerald-300">Gremio de Aventureros (Noreste)</strong>: Edificio independiente con el Maestro del Gremio al frente para misiones, rangos y recetas.
                    </li>
                    <li>
                      • <strong className="text-orange-300">Herrería y Forja (Suroeste)</strong>: Edificio separado con Herreros y Armeros para forja de monstruos, reparaciones y encantamiento +1 a +5.
                    </li>
                    <li>
                      • <strong className="text-amber-300">Posada ({safeCity.innName}) y Mercado</strong>: Descanso 100%, pociones, Piedras de Retorno y casa de cambio de Áureos.
                    </li>
                    <li>
                      • <strong className="text-amber-300">Sagrario y Maestros</strong>: Maestros de clase con misiones avanzadas y tomos arcanos.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}
