import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../../src/contexts/ThemeContext';
import { useLibrary } from '../../../src/contexts/LibraryContext';
import { bibleApi } from '../../../src/services/api';
import { ChapterVersesResponse, VerseItem } from '../../../src/types/bible';
import { LoadingState } from '../../../src/components/LoadingState';
import { EmptyState } from '../../../src/components/EmptyState';
import { ChapterPickerModal } from '../../../src/components/ChapterPickerModal';
import { HighlightPickerModal } from '../../../src/components/HighlightPickerModal';

export default function ReaderScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    bookId: string;
    chapter: string;
    verse?: string;
  }>();

  const bookId = Number(params.bookId) || 1;
  const chapterNum = Number(params.chapter) || 1;
  const focusedVerse = params.verse ? Number(params.verse) : null;

  const { colors, fontSize, selectedBibleId, increaseFontSize, decreaseFontSize } = useAppTheme();
  const { isFavorite, getHighlightColor, toggleFavorite, setHighlight, updateLastRead } =
    useLibrary();

  const listRef = useRef<FlatList<VerseItem>>(null);
  const [data, setData] = useState<ChapterVersesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chapterPickerVisible, setChapterPickerVisible] = useState(false);
  const [activeVerse, setActiveVerse] = useState<VerseItem | null>(null);

  const loadChapter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await bibleApi.getChapterVerses(bookId, chapterNum, {
        bibleId: selectedBibleId,
      });
      setData(response);
      void updateLastRead({
        bookId: response.book.id,
        bookName: response.book.name,
        bookShortName: response.book.short_name,
        chapter: response.chapter,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar capítulo.');
    } finally {
      setLoading(false);
    }
  }, [bookId, chapterNum, selectedBibleId, updateLastRead]);

  useEffect(() => {
    void loadChapter();
  }, [loadChapter]);

  // Scroll to target verse if navigated from Search, Favorites or Verse of the Day
  useEffect(() => {
    if (!data || !focusedVerse) return;
    const index = data.verses.findIndex((v) => v.number === focusedVerse);
    if (index >= 0) {
      const timer = setTimeout(() => {
        listRef.current?.scrollToIndex({
          index,
          animated: true,
          viewPosition: 0.25,
        });
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [data, focusedVerse]);

  const navigateTo = (targetBookId: number, targetChapter: number) => {
    router.replace({
      pathname: '/reader/[bookId]/[chapter]',
      params: {
        bookId: String(targetBookId),
        chapter: String(targetChapter),
      },
    });
  };

  const handlePrevChapter = async () => {
    if (chapterNum > 1) {
      navigateTo(bookId, chapterNum - 1);
      return;
    }
    if (data && data.book.number > 1) {
      try {
        const prevBook = await bibleApi.getBookById(bookId - 1);
        navigateTo(prevBook.id, prevBook.chapters_count);
      } catch {
        // Ignore if previous book id is not contiguous
      }
    }
  };

  const handleNextChapter = async () => {
    if (data && chapterNum < data.book.chapters_count) {
      navigateTo(bookId, chapterNum + 1);
      return;
    }
    if (data && data.book.number < 66) {
      try {
        const nextBook = await bibleApi.getBookById(bookId + 1);
        navigateTo(nextBook.id, 1);
      } catch {
        // Ignore if next book id is not contiguous
      }
    }
  };

  const hasPrev = chapterNum > 1 || Boolean(data && data.book.number > 1);
  const hasNext = Boolean(
    data && (chapterNum < data.book.chapters_count || data.book.number < 66)
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              onPress={() => setChapterPickerVisible(true)}
              style={styles.headerTitleBtn}
            >
              <Text style={[styles.headerTitleText, { color: colors.text }]}>
                {data ? `${data.book.name} ${chapterNum}` : `Capítulo ${chapterNum}`}
              </Text>
              <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
            </Pressable>
          ),
          headerRight: () => (
            <View style={styles.headerControls}>
              <Pressable onPress={() => void decreaseFontSize()} hitSlop={8}>
                <Text style={[styles.fontAction, { color: colors.text }]}>A-</Text>
              </Pressable>
              <Pressable onPress={() => void increaseFontSize()} hitSlop={8}>
                <Text style={[styles.fontAction, { color: colors.text }]}>A+</Text>
              </Pressable>
            </View>
          ),
        }}
      />

      {loading ? (
        <LoadingState message="Abrindo capítulo..." />
      ) : error || !data ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Erro ao carregar capítulo"
          description={error ?? 'Capítulo não encontrado.'}
          actionLabel="Tentar novamente"
          onAction={() => void loadChapter()}
        />
      ) : (
        <>
          <FlatList
            ref={listRef}
            data={data.verses}
            keyExtractor={(item) => String(item.number)}
            contentContainerStyle={styles.listContent}
            onScrollToIndexFailed={({ index }) => {
              setTimeout(() => {
                listRef.current?.scrollToOffset({
                  offset: Math.max(0, index * 72),
                  animated: true,
                });
              }, 150);
            }}
            ListHeaderComponent={
              <View style={styles.chapterHeader}>
                <Text style={[styles.bookBadge, { color: colors.primary }]}>
                  {data.book.testament}
                </Text>
                <Text style={[styles.chapterHeading, { color: colors.text }]}>
                  {data.book.name} {chapterNum}
                </Text>
                <Text style={[styles.hintText, { color: colors.textMuted }]}>
                  Toque em um versículo para destacar, favoritar ou compartilhar
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const highlight = getHighlightColor(data.book.id, chapterNum, item.number);
              const favored = isFavorite(data.book.id, chapterNum, item.number);
              const isFocused = focusedVerse === item.number;

              return (
                <Pressable
                  onPress={() => setActiveVerse(item)}
                  style={({ pressed }) => [
                    styles.verseRow,
                    highlight && { backgroundColor: colors.highlights[highlight].bg },
                    isFocused && {
                      borderLeftWidth: 3,
                      borderLeftColor: colors.primary,
                      backgroundColor: highlight
                        ? colors.highlights[highlight].bg
                        : colors.primarySoft,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Text
                    style={[
                      styles.verseText,
                      {
                        color: colors.text,
                        fontSize,
                        lineHeight: Math.round(fontSize * 1.62),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.verseNumber,
                        { color: colors.primary, fontSize: Math.max(12, fontSize - 4) },
                      ]}
                    >
                      {item.number}{' '}
                    </Text>
                    {item.text}
                  </Text>

                  {favored ? (
                    <Ionicons
                      name="heart"
                      size={14}
                      color={colors.danger}
                      style={styles.heartIcon}
                    />
                  ) : null}
                </Pressable>
              );
            }}
          />

          {/* Barra inferior de navegação entre capítulos */}
          <View
            style={[
              styles.bottomNav,
              { backgroundColor: colors.surface, borderTopColor: colors.border },
            ]}
          >
            <Pressable
              disabled={!hasPrev}
              onPress={() => void handlePrevChapter()}
              style={[styles.navBtn, !hasPrev && styles.navBtnDisabled]}
            >
              <Ionicons name="chevron-back" size={18} color={colors.primary} />
              <Text style={[styles.navText, { color: colors.primary }]}>Anterior</Text>
            </Pressable>

            <Pressable
              onPress={() => setChapterPickerVisible(true)}
              style={[styles.chapterPill, { backgroundColor: colors.primarySoft }]}
            >
              <Text style={[styles.chapterPillText, { color: colors.primary }]}>
                Cap. {chapterNum} / {data.book.chapters_count}
              </Text>
            </Pressable>

            <Pressable
              disabled={!hasNext}
              onPress={() => void handleNextChapter()}
              style={[styles.navBtn, !hasNext && styles.navBtnDisabled]}
            >
              <Text style={[styles.navText, { color: colors.primary }]}>Próximo</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.primary} />
            </Pressable>
          </View>

          <ChapterPickerModal
            visible={chapterPickerVisible}
            bookId={data.book.id}
            bookName={data.book.name}
            chaptersCount={data.book.chapters_count}
            currentChapter={chapterNum}
            onSelectChapter={(targetChapter) => navigateTo(bookId, targetChapter)}
            onClose={() => setChapterPickerVisible(false)}
          />

          {activeVerse ? (
            <HighlightPickerModal
              visible={Boolean(activeVerse)}
              reference={`${data.book.name} ${chapterNum}:${activeVerse.number}`}
              verseText={activeVerse.text}
              currentColor={getHighlightColor(data.book.id, chapterNum, activeVerse.number)}
              isFavorite={isFavorite(data.book.id, chapterNum, activeVerse.number)}
              onSelectColor={(color) => {
                void setHighlight(
                  {
                    bookId: data.book.id,
                    bookName: data.book.name,
                    bookShortName: data.book.short_name,
                    chapter: chapterNum,
                    verse: activeVerse.number,
                    text: activeVerse.text,
                  },
                  color
                );
              }}
              onToggleFavorite={() => {
                void toggleFavorite({
                  bookId: data.book.id,
                  bookName: data.book.name,
                  bookShortName: data.book.short_name,
                  chapter: chapterNum,
                  verse: activeVerse.number,
                  text: activeVerse.text,
                });
              }}
              onClose={() => setActiveVerse(null)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  headerTitleText: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  fontAction: {
    fontSize: 15,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 28,
  },
  chapterHeader: {
    marginBottom: 18,
    gap: 4,
  },
  bookBadge: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  chapterHeading: {
    fontSize: 26,
    fontWeight: '800',
  },
  hintText: {
    fontSize: 12,
    marginTop: 2,
  },
  verseRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    marginBottom: 4,
  },
  verseText: {
    flex: 1,
  },
  verseNumber: {
    fontWeight: '800',
  },
  heartIcon: {
    marginLeft: 6,
    marginTop: 6,
  },
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  navBtnDisabled: {
    opacity: 0.3,
  },
  navText: {
    fontSize: 14,
    fontWeight: '600',
  },
  chapterPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chapterPillText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
