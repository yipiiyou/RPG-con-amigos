import {
  Backpack,
  Compass,
  Crosshair,
  Gamepad2,
  Mic,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';

interface TutorialModalProps {
  onClose: () => void;
}

export function TutorialModal({ onClose }: TutorialModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-4 cursor-default"
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#0b111d] border-2 border-[#b98942]/80 rounded-xl shadow-[0_0_40px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#101726] border-b border-[#b98942]/45 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="font-pixel text-base text-[#f5efe2]">
                Guía Inicial · RPG con amigos
              </h2>
              <p className="text-[11px] text-[#9fb0c7]">
                Domina el combate exacto, los conjuros por voz, la mochila cuadrícula y el juego cooperativo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded bg-[#0d1117] border border-[#30363d] hover:border-amber-400 text-[#e6edf3] cursor-pointer"
            aria-label="Cerrar tutorial"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <Crosshair className="w-4 h-4 shrink-0" />
                <span>Movimiento y Mira Exacta</span>
              </div>
              <p className="text-[#c9d1d9] leading-relaxed">
                Muévete con <span className="font-mono-num text-white font-semibold">W A S D</span> y apunta con la mira 3D.
                Tus ataques básicos (<span className="font-mono-num text-white font-semibold">Clic Izq.</span>) y proyectiles
                salen exactamente hacia la dirección y altura de tu mira. Pulsa{' '}
                <span className="font-mono-num text-white font-semibold">Espacio</span> para saltar.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-sky-300">
                <Mic className="w-4 h-4 shrink-0" />
                <span>Grimorio y Conjuros por Voz</span>
              </div>
              <p className="text-[#c9d1d9] leading-relaxed">
                Pulsa <span className="font-mono-num text-white font-semibold">[1–9]</span> o abre el{' '}
                <span className="font-mono-num text-white font-semibold">[K] Grimorio</span> para preparar un hechizo.
                Recita el conjuro en español y pronuncia su nombre para lanzarlo hacia tu mira. A maestría 10 basta decir el nombre.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-emerald-300">
                <Backpack className="w-4 h-4 shrink-0" />
                <span>Menús Independientes [I] [B] [J]</span>
              </div>
              <p className="text-[#c9d1d9] leading-relaxed">
                <span className="font-mono-num text-white font-semibold">[I] Inventario</span> (equipo y mochila 10×6),{' '}
                <span className="font-mono-num text-white font-semibold">[B] Héroe</span> (atributos y estadísticas),{' '}
                <span className="font-mono-num text-white font-semibold">[J] Misiones y Gremio</span>,{' '}
                <span className="font-mono-num text-white font-semibold">[M] Mapa</span> y{' '}
                <span className="font-mono-num text-white font-semibold">[ESC] Opciones</span>.
              </p>
            </div>

            <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-rose-300">
                <Swords className="w-4 h-4 shrink-0" />
                <span>Inmunidades, Estados y Mazmorras</span>
              </div>
              <p className="text-[#c9d1d9] leading-relaxed">
                Ciertos enemigos elementales y jefes especiales son inmunes a su propio elemento o a estados como quemadura o parálisis.
                El Sanador puede curar vida y limpiar estados alterados. Cada zona reaparece tras 10 minutos, aunque invocadores pueden traer refuerzos.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#b98942]/45 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-amber-200">
              <Compass className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Ciudades, Botín y Mazmorras de 5 Pisos</span>
            </div>
            <p className="text-[#c9d1d9] leading-relaxed">
              Todo el botín caído (armas, armaduras, materiales, pociones e ítems de misión) y las hierbas se recogen automáticamente por magnetismo al caminar cerca. Pulsa <span className="font-mono-num text-white font-semibold">[G]</span> solo para hablar con aldeanos, herreros, mercaderes o usar portales de mazmorra. Para descansar, entra a la posada de una ciudad y habla con el posadero.
              Las mazmorras teletransportan a mundos de varios pisos; usa una <span className="font-mono-num text-purple-300 font-semibold">Piedra de Retorno</span> para salir sin cerrar la mazmorra o derrota al jefe final.
              Usa el botón de <span className="font-mono-num text-emerald-300 font-semibold">Guardar</span> arriba para gestionar tus 3 ranuras (además del auto-guardado cada 45s y sincronización en la nube).
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0d1117] border border-emerald-500/40 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-emerald-300">
              <Gamepad2 className="w-4 h-4 shrink-0" />
              <span>Mando Xbox y Crossplay PC ↔ Xbox Series S/X</span>
            </div>
            <p className="text-[#c9d1d9] leading-relaxed">
              Conecta un mando Xbox en PC o Xbox Dev Mode: <span className="font-mono-num text-white">Stick Izq.</span> mover,{' '}
              <span className="font-mono-num text-white">Stick Der.</span> cámara,{' '}
              <span className="font-mono-num text-white">RT</span> ataque básico,{' '}
              <span className="font-mono-num text-white">A</span> saltar,{' '}
              <span className="font-mono-num text-white">B</span> hablar / portal,{' '}
              <span className="font-mono-num text-white">LT</span> poción de vida y{' '}
              <span className="font-mono-num text-white">X / Y / LB / RB</span> ranuras 1–4.
            </p>
          </div>
        </div>

        <div className="px-5 py-3 bg-[#101726] border-t border-[#30363d] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-[#8b949e]">
            Puedes volver a abrir esta guía en cualquier momento con el botón <strong className="text-amber-300">[?]</strong> arriba.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-[#0d1117] rounded-lg cursor-pointer transition-colors"
          >
            ¡Entendido, a jugar!
          </button>
        </div>
      </div>
    </div>
  );
}
