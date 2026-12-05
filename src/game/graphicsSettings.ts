export type GraphicsPresetId = 'low' | 'medium' | 'high';

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  shadows: boolean;
  bloom: boolean;
  particles: boolean;
  vegetation: boolean;
  showFps: boolean;
}

export interface GraphicsEngineParams {
  preset: GraphicsPresetId;
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024 | 2048;
  bloomEnabled: boolean;
  bokehEnabled: boolean;
  particleDensity: number; // 0 .. 1
  vegetationEnabled: boolean;
  farVegetationEnabled: boolean;
  textureMaxSize: 256 | 1024;
  showFps: boolean;
}

const STORAGE_KEY = 'rpg_con_amigos_graphics_v1';

export function getPresetGraphicsSettings(
  preset: GraphicsPresetId,
  showFps = false
): GraphicsSettings {
  if (preset === 'low') {
    return {
      preset: 'low',
      shadows: false,
      bloom: false,
      particles: true,
      vegetation: true,
      showFps,
    };
  }
  if (preset === 'medium') {
    return {
      preset: 'medium',
      shadows: true,
      bloom: true,
      particles: true,
      vegetation: true,
      showFps,
    };
  }
  return {
    preset: 'high',
    shadows: true,
    bloom: true,
    particles: true,
    vegetation: true,
    showFps,
  };
}

export function deriveGraphicsEngineParams(
  settings: GraphicsSettings
): GraphicsEngineParams {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const pixelRatio =
    settings.preset === 'low'
      ? 0.75
      : settings.preset === 'medium'
      ? 1.0
      : Math.min(dpr, 2);

  const shadowMapSize: 512 | 1024 | 2048 =
    settings.preset === 'high' ? 2048 : settings.preset === 'medium' ? 1024 : 512;

  const particleDensity = !settings.particles
    ? 0
    : settings.preset === 'low'
    ? 0.25
    : settings.preset === 'medium'
    ? 0.65
    : 1.0;

  return {
    preset: settings.preset,
    pixelRatio,
    shadowsEnabled: settings.shadows,
    shadowMapSize,
    bloomEnabled: settings.bloom,
    // BokehPass renders the full scene a second time + 20-tap blur; disabled to prevent <30 FPS dips
    bokehEnabled: false,
    particleDensity,
    vegetationEnabled: settings.vegetation,
    farVegetationEnabled: settings.vegetation && settings.preset !== 'low',
    textureMaxSize: settings.preset === 'low' ? 256 : 1024,
    showFps: settings.showFps,
  };
}

export function loadGraphicsSettings(): GraphicsSettings {
  const fallbackPreset: GraphicsPresetId = 'medium';
  if (typeof localStorage === 'undefined') {
    return getPresetGraphicsSettings(fallbackPreset);
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return getPresetGraphicsSettings(fallbackPreset);
    }
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const preset: GraphicsPresetId =
      parsed.preset === 'low' || parsed.preset === 'medium' || parsed.preset === 'high'
        ? parsed.preset
        : fallbackPreset;
    const base = getPresetGraphicsSettings(preset, Boolean(parsed.showFps));
    return {
      preset,
      shadows: typeof parsed.shadows === 'boolean' ? parsed.shadows : base.shadows,
      bloom: typeof parsed.bloom === 'boolean' ? parsed.bloom : base.bloom,
      particles: typeof parsed.particles === 'boolean' ? parsed.particles : base.particles,
      vegetation: typeof parsed.vegetation === 'boolean' ? parsed.vegetation : base.vegetation,
      showFps: typeof parsed.showFps === 'boolean' ? parsed.showFps : base.showFps,
    };
  } catch {
    return getPresetGraphicsSettings(fallbackPreset);
  }
}

export function saveGraphicsSettings(settings: GraphicsSettings): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}
