import AsyncStorage from '@react-native-async-storage/async-storage';
import { Preferences } from '@/core/types';

export const PREFERENCES_KEY = 'clap-light.preferences.v1';
export const DEFAULT_PREFERENCES: Preferences = { schemaVersion: 1, sensitivity: 50, releaseMs: 700, responseMode: 'fade' };

export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const value = JSON.parse(raw) as Partial<Preferences>;
    if (value.schemaVersion !== 1 || !Number.isInteger(value.sensitivity) || value.sensitivity! < 0 || value.sensitivity! > 100 ||
      !Number.isInteger(value.releaseMs) || value.releaseMs! < 200 || value.releaseMs! > 2000 ||
      (value.responseMode !== 'fade' && value.responseMode !== 'hold')) return DEFAULT_PREFERENCES;
    return value as Preferences;
  } catch { return DEFAULT_PREFERENCES; }
}

export const loadPreferences = async () => parsePreferences(await AsyncStorage.getItem(PREFERENCES_KEY));
export const savePreferences = (preferences: Preferences) => AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
export const clearPreferences = () => AsyncStorage.removeItem(PREFERENCES_KEY);
