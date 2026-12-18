import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAppTheme } from '../../src/contexts/ThemeContext';
import { useLibrary } from '../../src/contexts/LibraryContext';
import { HIGHLIGHT_ORDER } from '../../src/constants/theme';
import { HighlightColor } from '../../src/types/bible';
import { VerseCard } from '../../src/components/VerseCard';
import { EmptyState } from '../../src/components/EmptyState';

type TabMode = 'favorites' | 'highlights';

export default function FavoritesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { favorites, highlights, getHighlightColor } = useLibrary();

  const [tab, setTab] = useState<TabMode>('favorites');
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'all'>('all');

  const filteredHighlights = useMemo(() => {
    if (colorFilter === 'all') return highlights;
    return highlights.filter((item) => item.color === colorFilter);
  }, [highlights, colorFilter]);

  const openReader = (bookId: number, chapter: number, verse: number) => {
    router.push({
      pathname: '/reader/[bookId]/[chapter]',
      params: {
        bookId: String(bookId),
        chapter: String(chapter),
        verse: String(verse),
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.switcherWrap}>
        <View
          style={[
            styles.switcher,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => setTab('favorites')}
            style={[
              styles.switchBtn,
              tab === 'favorites' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.switchText,
                { color: tab === 'favorites' ? colors.primaryText : colors.textSecondary },
              ]}
            >
              Favoritos ({favorites.length})
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab('highlights')}
            style={[
              styles.switchBtn,
              tab === 'highlights' && { backgroundColor: colors.primary },
            ]}
          >
            <Text
              style={[
                styles.switchText,
                { color: tab === 'highlights' ? colors.primaryText : colors.textSecondary },
              ]}
            >
              Destaques ({highlights.length})
            </Text>
          </Pressable>
        </View>

        {tab === 'highlights' ? (
          <View style={styles.colorRow}>
            <Pressable
              onPress={() => setColorFilter('all')}
              style={[
                styles.allColorChip,
                {
                  backgroundColor: colorFilter === 'all' ? colors.primary : colors.surface,
                  borderColor: colorFilter === 'all' ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.allColorText,
                  { color: colorFilter === 'all' ? colors.primaryText : colors.textSecondary },
                ]}
              >
                Todas
              </Text>
            </Pressable>

            {HIGHLIGHT_ORDER.map((colorKey) => {
              const active = colorFilter === colorKey;
              return (
                <Pressable
                  key={colorKey}
                  onPress={() => setColorFilter(active ? 'all' : colorKey)}
                  style={[
                    styles.colorDot,
                    {
                      backgroundColor: colors.highlights[colorKey].swatch,
                      borderColor: active ? colors.text : 'transparent',
                    },
                  ]}
                  accessibilityLabel={`Filtrar cor ${colors.highlights[colorKey].label}`}
                />
              );
            })}
          </View>
        ) : null}
      </View>

      {tab === 'favorites' ? (
        <FlatList
          data={favorites}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="heart-outline"
              title="Nenhum versículo favorito"
              description="Toque no coração em qualquer versículo para salvá-lo aqui."
              actionLabel="Explorar a Bíblia"
              onAction={() => router.push('/(tabs)/bible')}
            />
          }
          renderItem={({ item }) => (
            <VerseCard
              bookId={item.bookId}
              bookName={item.bookName}
              bookShortName={item.bookShortName}
              chapter={item.chapter}
              verse={item.verse}
              text={item.text}
              highlightColor={getHighlightColor(item.bookId, item.chapter, item.verse)}
              onPress={() => openReader(item.bookId, item.chapter, item.verse)}
            />
          )}
        />
      ) : (
        <FlatList
          data={filteredHighlights}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon="color-palette-outline"
              title="Nenhum versículo destacado"
              description="Durante a leitura de um capítulo, toque em qualquer versículo para aplicar uma cor de marca-texto."
              actionLabel="Abrir leitor"
              onAction={() => router.push('/(tabs)/bible')}
            />
          }
          renderItem={({ item }) => (
            <VerseCard
              bookId={item.bookId}
              bookName={item.bookName}
              bookShortName={item.bookShortName}
              chapter={item.chapter}
              verse={item.verse}
              text={item.text}
              highlightColor={item.color}
              badge={colors.highlights[item.color].label}
              onPress={() => openReader(item.bookId, item.chapter, item.verse)}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  switcherWrap: {
    padding: 16,
    paddingBottom: 10,
    gap: 12,
  },
  switcher: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  switchBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  switchText: {
    fontSize: 13,
    fontWeight: '700',
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  allColorChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  allColorText: {
    fontSize: 12,
    fontWeight: '600',
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2.5,
  },
  listContent: {
    padding: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
});
