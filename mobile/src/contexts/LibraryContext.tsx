import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  HighlightColor,
  HighlightedVerse,
  ReadingProgress,
  SavedVerse,
} from '../types/bible';
import { storage } from '../services/storage';

export function buildVerseKey(bookId: number, chapter: number, verse: number): string {
  return `${bookId}:${chapter}:${verse}`;
}

export interface VersePayload {
  bookId: number;
  bookName: string;
  bookShortName: string;
  chapter: number;
  verse: number;
  text: string;
}

interface LibraryContextValue {
  favorites: SavedVerse[];
  highlights: HighlightedVerse[];
  lastRead: ReadingProgress | null;
  hydrated: boolean;
  isFavorite: (bookId: number, chapter: number, verse: number) => boolean;
  getHighlightColor: (bookId: number, chapter: number, verse: number) => HighlightColor | null;
  toggleFavorite: (payload: VersePayload) => Promise<void>;
  setHighlight: (payload: VersePayload, color: HighlightColor | null) => Promise<void>;
  updateLastRead: (progress: Omit<ReadingProgress, 'updatedAt'>) => Promise<void>;
  clearAllData: () => Promise<void>;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<SavedVerse[]>([]);
  const [highlights, setHighlights] = useState<HighlightedVerse[]>([]);
  const [lastRead, setLastRead] = useState<ReadingProgress | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const [savedFavs, savedHighlights, savedProgress] = await Promise.all([
        storage.getFavorites(),
        storage.getHighlights(),
        storage.getLastRead(),
      ]);
      if (!active) return;
      setFavorites(savedFavs);
      setHighlights(savedHighlights);
      setLastRead(savedProgress);
      setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const favoriteKeys = useMemo(
    () => new Set(favorites.map((item) => item.key)),
    [favorites]
  );

  const highlightMap = useMemo(() => {
    const map = new Map<string, HighlightColor>();
    for (const item of highlights) {
      map.set(item.key, item.color);
    }
    return map;
  }, [highlights]);

  const isFavorite = useCallback(
    (bookId: number, chapter: number, verse: number) =>
      favoriteKeys.has(buildVerseKey(bookId, chapter, verse)),
    [favoriteKeys]
  );

  const getHighlightColor = useCallback(
    (bookId: number, chapter: number, verse: number) =>
      highlightMap.get(buildVerseKey(bookId, chapter, verse)) ?? null,
    [highlightMap]
  );

  const toggleFavorite = useCallback(async (payload: VersePayload) => {
    const key = buildVerseKey(payload.bookId, payload.chapter, payload.verse);
    setFavorites((prev) => {
      const exists = prev.some((item) => item.key === key);
      const next = exists
        ? prev.filter((item) => item.key !== key)
        : [
            {
              key,
              ...payload,
              savedAt: new Date().toISOString(),
            },
            ...prev,
          ];
      void storage.saveFavorites(next);
      return next;
    });
  }, []);

  const setHighlight = useCallback(
    async (payload: VersePayload, color: HighlightColor | null) => {
      const key = buildVerseKey(payload.bookId, payload.chapter, payload.verse);
      setHighlights((prev) => {
        const filtered = prev.filter((item) => item.key !== key);
        const next = color
          ? [
              {
                key,
                ...payload,
                color,
                savedAt: new Date().toISOString(),
              },
              ...filtered,
            ]
          : filtered;
        void storage.saveHighlights(next);
        return next;
      });
    },
    []
  );

  const updateLastRead = useCallback(
    async (progress: Omit<ReadingProgress, 'updatedAt'>) => {
      const next: ReadingProgress = {
        ...progress,
        updatedAt: new Date().toISOString(),
      };
      setLastRead(next);
      await storage.saveLastRead(next);
    },
    []
  );

  const clearAllData = useCallback(async () => {
    setFavorites([]);
    setHighlights([]);
    setLastRead(null);
    await storage.clearUserData();
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      favorites,
      highlights,
      lastRead,
      hydrated,
      isFavorite,
      getHighlightColor,
      toggleFavorite,
      setHighlight,
      updateLastRead,
      clearAllData,
    }),
    [
      favorites,
      highlights,
      lastRead,
      hydrated,
      isFavorite,
      getHighlightColor,
      toggleFavorite,
      setHighlight,
      updateLastRead,
      clearAllData,
    ]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary deve ser usado dentro de LibraryProvider');
  }
  return ctx;
}
