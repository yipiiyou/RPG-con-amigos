import { Backpack, BedDouble, Compass, Flame, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { getTerrainMinimapCanvas } from '../game/threeRenderer.ts';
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
  WORLD_WAYSTONES,
  createWorldMap,
  getSafeCityAt,
} from '../shared/worldMap.ts';

interface WorldMapModalProps {
  player: PlayerEntity;
  dungeons: DungeonInstance[];
  deathBags: DeathBag[];
  onClose: () => void;
  onTeleport: (waystoneId: string) => void;
  onRest: () => void;
}

export function WorldMapModal({
  player,
  dungeons,
  deathBags,
  onClose,
  onTeleport,
  onRest,
}: WorldMapModalProps) {
  const overviewRef = useRef<HTMLCanvasElement | null>(null);
  const activeDungeon = player.activeDungeonId
    ? dungeons.find((d) => d.id === player.activeDungeonId) ?? null
    : null;
  const ptx = activeDungeon ? activeDungeon.tx : Math.floor(player.x / TILE_SIZE);
  const pty = activeDungeon ? activeDungeon.ty : Math.floor(player.y / TILE_SIZE);
  const safeCity = activeDungeon ? null : getSafeCityAt(ptx, pty);

  useEffect(() => {
    const canvas = overviewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const { map } = createWorldMap();
    const terrain = getTerrainMinimapCanvas(map);
    const cw = canvas.width;
    const ch = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(terrain, 0, 0, cw, ch);

    const sx = cw / MAP_WIDTH;
    const sy = ch / MAP_HEIGHT;

    // Draw Safe Cities
    for (const city of SAFE_CITIES) {
      const rx = city.x0 * sx;
      const ry = city.y0 * sy;
      const rw = Math.max(8, (city.x1 - city.x0) * sx);
      const rh = Math.max(8, (city.y1 - city.y0) * sy);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = city.id === safeCity?.id ? '#fde047' : '#34d399';
      ctx.lineWidth = city.id === safeCity?.id ? 2 : 1.25;
      ctx.strokeRect(rx, ry, rw, rh);
    }

    // Draw Waystones
    for (const ws of WORLD_WAYSTONES) {
      const discovered = player.discoveredWaystones.includes(ws.id);
      const wx = ws.tx * sx;
      const wy = ws.ty * sy;
      ctx.fillStyle = discovered ? '#38bdf8' : '#64748b';
      ctx.fillRect(wx - 2.5, wy - 2.5, 5, 5);
    }

    // Demon King Citadel marker
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(DEMON_KING_SPAWN_TX * sx, DEMON_KING_SPAWN_TY * sy, 4, 0, Math.PI * 2);
    ctx.fill();

    // Active Dungeons diamonds
    for (const d of dungeons) {
      const dx = d.tx * sx;
      const dy = d.ty * sy;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = d.color || '#e879f9';
      ctx.fillRect(-3.5, -3.5, 7, 7);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.strokeRect(-3.5, -3.5, 7, 7);
      ctx.restore();
    }

    // Dropped Death Bags (overworld only)
    for (const bag of deathBags) {
      if (bag.dungeonId) continue;
      const bx = (bag.x / TILE_SIZE) * sx;
      const by = (bag.y / TILE_SIZE) * sy;
      const isMine = bag.ownerId === player.id;
      ctx.fillStyle = isMine ? '#f59e0b' : '#cbd5e1';
      ctx.fillRect(bx - 4, by - 4, 8, 8);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx - 4, by - 4, 8, 8);
    }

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
  }, [ptx, pty, safeCity?.id, player.discoveredWaystones, player.id, dungeons, deathBags]);

  const discoveredSafeCities = SAFE_CITIES.filter((c) =>
    player.discoveredWaystones.includes(c.waystoneId)
  );
  const nearestDiscoveredCity = discoveredSafeCities[0] ?? SAFE_CITIES[0];
  const myBags = deathBags.filter((b) => b.ownerId === player.id);
  const lastCity = SAFE_CITIES.find((c) => c.id === player.lastSafeCityId) ?? SAFE_CITIES[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#0b1018] border-2 border-[#b98942]/70 rounded-xl max-w-5xl w-full h-[min(92vh,840px)] flex flex-col overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-[#101622] border-b border-[#30363d] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-sm sm:text-base text-[#e6edf3] truncate">
                Continente de RPG con amigos y Ciudades Seguras
              </h2>
              <p className="text-[11px] sm:text-xs text-[#8b949e] truncate">
                Archipiélago orgánico 5400×3600 con 8 biomas conectados y 7 Ciudades Seguras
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

        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
        {/* Continent Overview Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-[#0d1117] border border-[#30363d] rounded-lg p-3">
          <div className="lg:col-span-7 flex flex-col items-center">
            <canvas
              ref={overviewRef}
              width={480}
              height={320}
              className="w-full max-w-[480px] aspect-[3/2] rounded border border-[#30363d] pixelated"
            />
            <div className="flex flex-wrap items-center justify-center gap-4 mt-2 text-[11px] text-[#8b949e]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-emerald-400/60 border border-emerald-400" />
                Ciudad Segura
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-sky-400" />
                Portal Descubierto
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block bg-amber-300 border border-white" />
                Tu Posición ({ptx}, {pty})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rotate-45 inline-block bg-purple-400 border border-white" />
                Mazmorra Activa ({dungeons.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 inline-block bg-amber-500 border border-white" />
                Mochila Caída ({myBags.length})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block bg-red-500" />
                Ciudadela Demoníaca
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-2">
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
                return (
                  <div
                    key={city.id}
                    className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded border ${
                      here
                        ? 'bg-emerald-950/40 border-emerald-400'
                        : 'bg-[#161b22] border-[#30363d]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#e6edf3] truncate">
                        {city.name}
                      </div>
                      <div className="text-[10px] text-[#8b949e] truncate">
                        {city.region} · {city.innName} · ({city.centerTx}, {city.centerTy})
                      </div>
                    </div>
                    {here ? (
                      <span className="text-[10px] font-semibold text-emerald-300 shrink-0">
                        Aquí
                      </span>
                    ) : discovered ? (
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
                return (
                  <div
                    key={ws.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#e6edf3] truncate">
                        {ws.name}
                      </div>
                      <div className="text-[11px] font-mono-num text-amber-400">
                        {ws.levelRange} · ({ws.tx}, {ws.ty})
                      </div>
                    </div>
                    {discovered ? (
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
                      • <strong className="text-emerald-300">Gremio de Aventureros</strong>: Regístrate en cada ciudad para desbloquear sus misiones y fabricar recetas.
                    </li>
                    <li>
                      • <strong className="text-amber-300">Posada ({safeCity.innName})</strong>: Posadero con descanso 100%, cambio de Áureos, Piedras de Retorno y pociones.
                    </li>
                    <li>
                      • <strong className="text-amber-300">Armería y Mercader</strong>: Armero con armaduras, armas, anillos, forja de monstruos y encantamiento +1 a +5.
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
