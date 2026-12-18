import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../src/contexts/ThemeContext';
import { useLibrary } from '../../src/contexts/LibraryContext';
import { bibleApi } from '../../src/services/api';
import { FlatVerse, Testament } from '../../src/types/bible';
import { VerseCard } from '../../src/components/VerseCard';
import { EmptyState } from '../../src/components/EmptyState';

type RandomFilter = 'all' | Testament;

export default function HomeScreen() {
  const router = useRouter();
  const { colors, apiUrl, selectedBibleId, selectedBible } = useAppTheme();
  const { lastRead, favorites, highlights } = useLibrary();

  const [dailyVerse, setDailyVerse] = useState<FlatVerse | null>(null);
  const [randomVerse, setRandomVerse] = useState<FlatVerse | null>(null);
  const [randomFilter, setRandomFilter] = useState<RandomFilter>('all');
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingRandom, setLoadingRandom] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (filter: RandomFilter, bibleId: string) => {
    setError(null);
    try {
      const [votd, rnd] = await Promise.all([
        bibleApi.getVerseOfTheDay(bibleId),
        bibleApi.getRandomVerse({
          bibleId,
          testament: filter === 'all' ? undefined : filter,
        }),
      ]);
      setDailyVerse(votd);
      setRandomVerse(rnd);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar dados.');
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(randomFilter, selectedBibleId);
  }, [apiUrl, selectedBibleId, loadData]);

  const handleDrawRandom = async (filter: RandomFilter = randomFilter) => {
    setLoadingRandom(true);
    try {
      const rnd = await bibleApi.getRandomVerse({
        bibleId: selectedBibleId,
        testament: filter === 'all' ? undefined : filter,
      });
      setRandomVerse(rnd);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao sortear versículo.');
    } finally {
      setLoadingRandom(false);
    }
  };

  const openReader = (bookId: number, chapter: number, verse?: number) => {
    router.push({
      pathname: '/reader/[bookId]/[chapter]',
      params: {
        bookId: String(bookId),
        chapter: String(chapter),
        ...(verse ? { verse: String(verse) } : {}),
      },
    });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void loadData(randomFilter, selectedBibleId);
          }}
          tintColor={colors.primary}
        />
      }
    >
      {/* Continuar leitura */}
      <Pressable
        onPress={() =>
          lastRead
            ? openReader(lastRead.bookId, lastRead.chapter)
            : openReader(1, 1)
        }
        style={({ pressed }) => [
          styles.continueBanner,
          {
            backgroundColor: colors.primary,
            opacity: pressed ? 0.92 : 1,
          },
        ]}
      >
        <View style={styles.continueTextWrap}>
          <Text style={[styles.continueLabel, { color: colors.primaryText }]}>
            {lastRead ? 'CONTINUAR LEITURA' : 'COMEÇAR A LER'}
          </Text>
          <Text style={[styles.continueTitle, { color: colors.primaryText }]}>
            {lastRead
              ? `${lastRead.bookName} — Capítulo ${lastRead.chapter}`
              : 'Gênesis — Capítulo 1'}
          </Text>
        </View>
        <Ionicons name="arrow-forward-circle" size={32} color={colors.primaryText} />
      </Pressable>

      {/* Resumo da biblioteca local */}
      <View style={styles.statsRow}>
        <Pressable
          onPress={() => router.push('/(tabs)/favorites')}
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="heart" size={20} color={colors.danger} />
          <Text style={[styles.statNumber, { color: colors.text }]}>{favorites.length}</Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>Favoritos</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(tabs)/favorites')}
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="color-palette" size={20} color={colors.accent} />
          <Text style={[styles.statNumber, { color: colors.text }]}>{highlights.length}</Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>Destaques</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/(tabs)/bible')}
          style={[
            styles.statCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="library" size={20} color={colors.primary} />
          <Text style={[styles.statNumber, { color: colors.text }]}>66</Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]} numberOfLines={1}>
            {selectedBible ? selectedBible.id.toUpperCase() : 'ACF'}
          </Text>
        </Pressable>
      </View>

      {error ? (
        <EmptyState
          icon="cloud-offline-outline"
          title="Sem conexão com a API"
          description={error}
          actionLabel="Tentar novamente"
          onAction={() => {
            setLoadingInitial(true);
            void loadData(randomFilter, selectedBibleId);
          }}
        />
      ) : loadingInitial ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
            Carregando Palavra do dia...
          </Text>
        </View>
      ) : (
        <>
          {/* Versículo do Dia */}
          {dailyVerse ? (
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Versículo do Dia
              </Text>
              <VerseCard
                bookId={dailyVerse.book_id}
                bookName={dailyVerse.book_name}
                bookShortName={dailyVerse.book_short_name}
                chapter={dailyVerse.chapter_number}
                verse={dailyVerse.verse_number}
                text={dailyVerse.text}
                badge="Hoje"
                onPress={() =>
                  openReader(
                    dailyVerse.book_id,
                    dailyVerse.chapter_number,
                    dailyVerse.verse_number
                  )
                }
              />
            </View>
          ) : null}

          {/* Versículo Aleatório */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Versículo Aleatório
              </Text>
              <Pressable
                onPress={() => void handleDrawRandom()}
                disabled={loadingRandom}
                style={({ pressed }) => [
                  styles.shuffleBtn,
                  {
                    backgroundColor: colors.primarySoft,
                    opacity: pressed || loadingRandom ? 0.7 : 1,
                  },
                ]}
              >
                {loadingRandom ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="shuffle" size={16} color={colors.primary} />
                )}
                <Text style={[styles.shuffleText, { color: colors.primary }]}>
                  Sortear
                </Text>
              </Pressable>
            </View>

            <View style={styles.chipsRow}>
              {(
                [
                  { id: 'all', label: 'Toda a Bíblia' },
                  { id: 'Antigo Testamento', label: 'Antigo Testamento' },
                  { id: 'Novo Testamento', label: 'Novo Testamento' },
                ] as const
              ).map((item) => {
                const active = randomFilter === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => {
                      setRandomFilter(item.id);
                      void handleDrawRandom(item.id);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: active ? colors.primaryText : colors.textSecondary },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {randomVerse ? (
              <VerseCard
                bookId={randomVerse.book_id}
                bookName={randomVerse.book_name}
                bookShortName={randomVerse.book_short_name}
                chapter={randomVerse.chapter_number}
                verse={randomVerse.verse_number}
                text={randomVerse.text}
                badge={randomVerse.testament === 'Novo Testamento' ? 'NT' : 'AT'}
                onPress={() =>
                  openReader(
                    randomVerse.book_id,
                    randomVerse.chapter_number,
                    randomVerse.verse_number
                  )
                }
              />
            ) : null}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 20,
  },
  continueBanner: {
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  continueTextWrap: {
    flex: 1,
    gap: 4,
  },
  continueLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    opacity: 0.85,
  },
  continueTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
  },
  section: {
    gap: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  shuffleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  shuffleText: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
  },
});
