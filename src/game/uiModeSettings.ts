export type TouchUiPreference = 'pc' | 'mobile';

const UI_MODE_STORAGE_KEY = 'rpg_con_amigos_ui_mode_v1';

function isCapacitorAndroidApp(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
}

export function loadTouchUiPreference(): TouchUiPreference {
  const defaultPref: TouchUiPreference = isCapacitorAndroidApp() ? 'mobile' : 'pc';
  if (typeof localStorage === 'undefined') return defaultPref;
  try {
    const raw = localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (raw === 'mobile' || raw === 'pc') {
      return raw;
    }
    return defaultPref;
  } catch {
    return defaultPref;
  }
}

export function saveTouchUiPreference(pref: TouchUiPreference): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(UI_MODE_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

export function resolveIsMobileUi(pref: TouchUiPreference): boolean {
  return pref === 'mobile';
}
