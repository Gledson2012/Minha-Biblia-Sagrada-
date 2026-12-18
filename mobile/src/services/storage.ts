import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  HighlightedVerse,
  ReadingProgress,
  SavedVerse,
  ThemePreference,
} from '../types/bible';
import { FONT_SIZE_DEFAULT } from '../constants/theme';

const KEYS = {
  FAVORITES: '@minha_biblia:favorites',
  HIGHLIGHTS: '@minha_biblia:highlights',
  LAST_READ: '@minha_biblia:last_read',
  THEME: '@minha_biblia:theme',
  FONT_SIZE: '@minha_biblia:font_size',
  API_URL: '@minha_biblia:api_url',
  BIBLE_ID: '@minha_biblia:bible_id',
} as const;

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  getFavorites: () => readJson<SavedVerse[]>(KEYS.FAVORITES, []),
  saveFavorites: (items: SavedVerse[]) => writeJson(KEYS.FAVORITES, items),

  getHighlights: () => readJson<HighlightedVerse[]>(KEYS.HIGHLIGHTS, []),
  saveHighlights: (items: HighlightedVerse[]) => writeJson(KEYS.HIGHLIGHTS, items),

  getLastRead: () => readJson<ReadingProgress | null>(KEYS.LAST_READ, null),
  saveLastRead: (progress: ReadingProgress | null) =>
    progress
      ? writeJson(KEYS.LAST_READ, progress)
      : AsyncStorage.removeItem(KEYS.LAST_READ),

  getThemePreference: async (): Promise<ThemePreference> => {
    const raw = await AsyncStorage.getItem(KEYS.THEME);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
    return 'system';
  },
  saveThemePreference: (pref: ThemePreference) => AsyncStorage.setItem(KEYS.THEME, pref),

  getFontSize: async (): Promise<number> => {
    const raw = await AsyncStorage.getItem(KEYS.FONT_SIZE);
    const parsed = raw ? Number(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : FONT_SIZE_DEFAULT;
  },
  saveFontSize: (size: number) => AsyncStorage.setItem(KEYS.FONT_SIZE, String(size)),

  getCustomApiUrl: async (): Promise<string | null> => {
    const raw = await AsyncStorage.getItem(KEYS.API_URL);
    return raw && raw.trim().length > 0 ? raw.trim() : null;
  },
  saveCustomApiUrl: async (url: string | null): Promise<void> => {
    if (!url || url.trim().length === 0) {
      await AsyncStorage.removeItem(KEYS.API_URL);
      return;
    }
    await AsyncStorage.setItem(KEYS.API_URL, url.trim().replace(/\/+$/, ''));
  },

  getSelectedBibleId: async (): Promise<string> => {
    const raw = await AsyncStorage.getItem(KEYS.BIBLE_ID);
    return raw && raw.trim().length > 0 ? raw.trim() : 'almeida';
  },
  saveSelectedBibleId: (bibleId: string) =>
    AsyncStorage.setItem(KEYS.BIBLE_ID, bibleId.trim()),

  clearUserData: async (): Promise<void> => {
    await AsyncStorage.multiRemove([KEYS.FAVORITES, KEYS.HIGHLIGHTS, KEYS.LAST_READ]);
  },
};
