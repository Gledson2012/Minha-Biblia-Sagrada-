import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import {
  AppColors,
  DARK_COLORS,
  FONT_SIZE_DEFAULT,
  FONT_SIZE_MAX,
  FONT_SIZE_MIN,
  LIGHT_COLORS,
} from '../constants/theme';
import { BibleVersion, ThemePreference } from '../types/bible';
import { storage } from '../services/storage';
import { bibleApi, getApiBaseUrl, setApiBaseUrl } from '../services/api';

interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  colors: AppColors;
  fontSize: number;
  apiUrl: string;
  bibles: BibleVersion[];
  selectedBibleId: string;
  selectedBible: BibleVersion | null;
  setPreference: (pref: ThemePreference) => Promise<void>;
  increaseFontSize: () => Promise<void>;
  decreaseFontSize: () => Promise<void>;
  resetFontSize: () => Promise<void>;
  updateApiUrl: (url: string | null) => Promise<void>;
  setSelectedBibleId: (bibleId: string) => Promise<void>;
  refreshBibles: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [fontSize, setFontSizeState] = useState<number>(FONT_SIZE_DEFAULT);
  const [apiUrl, setApiUrlState] = useState<string>(getApiBaseUrl());
  const [bibles, setBibles] = useState<BibleVersion[]>([]);
  const [selectedBibleId, setSelectedBibleIdState] = useState<string>('almeida');

  const refreshBibles = useCallback(async () => {
    try {
      const list = await bibleApi.getBibles();
      setBibles(list);
      if (list.length > 0) {
        setSelectedBibleIdState((current) => {
          const exists = list.some((b) => b.id === current);
          return exists ? current : list[0].id;
        });
      }
    } catch {
      // Keep previous list if offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const [savedPref, savedFont, savedUrl, savedBibleId] = await Promise.all([
        storage.getThemePreference(),
        storage.getFontSize(),
        storage.getCustomApiUrl(),
        storage.getSelectedBibleId(),
      ]);
      if (!active) return;
      setPreferenceState(savedPref);
      setFontSizeState(Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, savedFont)));
      setSelectedBibleIdState(savedBibleId);
      if (savedUrl) {
        setApiBaseUrl(savedUrl);
        setApiUrlState(savedUrl);
      }
      await refreshBibles();
    })();
    return () => {
      active = false;
    };
  }, [refreshBibles]);

  const isDark =
    preference === 'dark' || (preference === 'system' && systemScheme === 'dark');

  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const selectedBible = useMemo(
    () => bibles.find((b) => b.id === selectedBibleId) ?? null,
    [bibles, selectedBibleId]
  );

  const setPreference = useCallback(async (pref: ThemePreference) => {
    setPreferenceState(pref);
    await storage.saveThemePreference(pref);
  }, []);

  const increaseFontSize = useCallback(async () => {
    setFontSizeState((prev) => {
      const next = Math.min(FONT_SIZE_MAX, prev + 2);
      void storage.saveFontSize(next);
      return next;
    });
  }, []);

  const decreaseFontSize = useCallback(async () => {
    setFontSizeState((prev) => {
      const next = Math.max(FONT_SIZE_MIN, prev - 2);
      void storage.saveFontSize(next);
      return next;
    });
  }, []);

  const resetFontSize = useCallback(async () => {
    setFontSizeState(FONT_SIZE_DEFAULT);
    await storage.saveFontSize(FONT_SIZE_DEFAULT);
  }, []);

  const updateApiUrl = useCallback(
    async (url: string | null) => {
      await storage.saveCustomApiUrl(url);
      setApiBaseUrl(url);
      setApiUrlState(getApiBaseUrl());
      await refreshBibles();
    },
    [refreshBibles]
  );

  const setSelectedBibleId = useCallback(async (bibleId: string) => {
    setSelectedBibleIdState(bibleId);
    await storage.saveSelectedBibleId(bibleId);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      isDark,
      colors,
      fontSize,
      apiUrl,
      bibles,
      selectedBibleId,
      selectedBible,
      setPreference,
      increaseFontSize,
      decreaseFontSize,
      resetFontSize,
      updateApiUrl,
      setSelectedBibleId,
      refreshBibles,
    }),
    [
      preference,
      isDark,
      colors,
      fontSize,
      apiUrl,
      bibles,
      selectedBibleId,
      selectedBible,
      setPreference,
      increaseFontSize,
      decreaseFontSize,
      resetFontSize,
      updateApiUrl,
      setSelectedBibleId,
      refreshBibles,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme deve ser usado dentro de ThemeProvider');
  }
  return ctx;
}
