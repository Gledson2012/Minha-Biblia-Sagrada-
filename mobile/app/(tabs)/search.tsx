import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../src/contexts/ThemeContext';
import { bibleApi } from '../../src/services/api';
import { FlatVerse, PaginationMeta } from '../../src/types/bible';
import { parseQuickReference } from '../../src/utils/referenceParser';
import { VerseCard } from '../../src/components/VerseCard';
import { EmptyState } from '../../src/components/EmptyState';

const SUGGESTIONS = ['João 3:16-17', 'Salmos 23:1', 'amor', 'fé', 'esperança', 'pastor'];
const PAGE_SIZE = 20;

export default function SearchScreen() {
  const router = useRouter();
  const { colors, selectedBibleId } = useAppTheme();

  const [input, setInput] = useState('');
  const [results, setResults] = useState<FlatVerse[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [quickMatch, setQuickMatch] = useState<FlatVerse | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(async (rawQuery: string) => {
    const q = rawQuery.trim();
    if (!q) return;

    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    setQuickMatch(null);
    setSearchedQuery(q);

    try {
      const parsedRef = parseQuickReference(q);

      if (parsedRef) {
        try {
          if (parsedRef.verse && parsedRef.verseEnd) {
            const refChapter = await bibleApi.getReferenceChapter(
              parsedRef.bookName,
              parsedRef.chapter,
              selectedBibleId
            );
            const rangeRes = await bibleApi.getChapterVerses(
              refChapter.book.id,
              parsedRef.chapter,
              {
                bibleId: selectedBibleId,
                verse: parsedRef.verse,
                verseEnd: parsedRef.verseEnd,
              }
            );
            const mapped: FlatVerse[] = rangeRes.verses.map((v) => ({
              book_id: rangeRes.book.id,
              book_number: rangeRes.book.number,
              book_name: rangeRes.book.name,
              book_short_name: rangeRes.book.short_name,
              testament: rangeRes.book.testament,
              chapter_number: rangeRes.chapter,
              verse_number: v.number,
              text: v.text,
            }));
            setResults(mapped);
            setMeta({
              page: 1,
              limit: mapped.length,
              total: mapped.length,
              totalPages: 1,
              query: q,
            });
            return;
          } else if (parsedRef.verse) {
            const refRes = await bibleApi.getReferenceVerse(
              parsedRef.bookName,
              parsedRef.chapter,
              parsedRef.verse,
              selectedBibleId
            );
            setQuickMatch({
              book_id: refRes.book.id,
              book_number: refRes.book.number,
              book_name: refRes.book.name,
              book_short_name: refRes.book.short_name,
              testament: refRes.book.testament,
              chapter_number: refRes.chapter,
              verse_number: refRes.verse.number,
              text: refRes.verse.text,
            });
            setResults([]);
            setMeta(null);
            return;
          } else {
            const chRes = await bibleApi.getReferenceChapter(
              parsedRef.bookName,
              parsedRef.chapter,
              selectedBibleId
            );
            const mapped: FlatVerse[] = chRes.verses.map((v) => ({
              book_id: chRes.book.id,
              book_number: chRes.book.number,
              book_name: chRes.book.name,
              book_short_name: chRes.book.short_name,
              testament: chRes.book.testament,
              chapter_number: chRes.chapter,
              verse_number: v.number,
              text: v.text,
            }));
            setResults(mapped);
            setMeta({
              page: 1,
              limit: mapped.length,
              total: mapped.length,
              totalPages: 1,
              query: q,
            });
            return;
          }
        } catch {
          // If quick reference doesn't match a known book, fall through to FTS5 search
        }
      }

      const res = await bibleApi.searchVerses(q, {
        bibleId: selectedBibleId,
        limit: PAGE_SIZE,
        offset: 0,
      });
      setResults(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar versículos.');
      setResults([]);
      setMeta(null);
    } finally {
      setLoading(false);
    }
  }, [selectedBibleId]);

  const loadMore = async () => {
    if (!meta || loadingMore || results.length >= meta.total || !searchedQuery) return;
    setLoadingMore(true);
    try {
      const res = await bibleApi.searchVerses(searchedQuery, {
        bibleId: selectedBibleId,
        limit: PAGE_SIZE,
        offset: results.length,
      });
      setResults((prev) => [...prev, ...res.data]);
      setMeta(res.meta);
    } catch {
      // Ignore silent pagination errors
    } finally {
      setLoadingMore(false);
    }
  };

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
      <View style={styles.searchBarRow}>
        <View
          style={[
            styles.inputWrap,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ex: João 3:16, Salmos 23 ou palavra..."
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text }]}
            returnKeyType="search"
            onSubmitEditing={() => void runSearch(input)}
          />
          {input.length > 0 ? (
            <Pressable
              onPress={() => {
                setInput('');
                setResults([]);
                setQuickMatch(null);
                setMeta(null);
                setSearchedQuery('');
                setError(null);
              }}
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={() => void runSearch(input)}
          disabled={!input.trim() || loading}
          style={({ pressed }) => [
            styles.searchBtn,
            {
              backgroundColor: colors.primary,
              opacity: !input.trim() || loading ? 0.5 : pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.searchBtnText, { color: colors.primaryText }]}>Ir</Text>
        </Pressable>
      </View>

      {!searchedQuery && !loading ? (
        <View style={styles.suggestionsWrap}>
          <Text style={[styles.suggestionsTitle, { color: colors.textSecondary }]}>
            Sugestões rápidas
          </Text>
          <View style={styles.chipsWrap}>
            {SUGGESTIONS.map((item) => (
              <Pressable
                key={item}
                onPress={() => {
                  setInput(item);
                  void runSearch(item);
                }}
                style={[
                  styles.chip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.chipText, { color: colors.text }]}>{item}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingLabel, { color: colors.textSecondary }]}>
            Buscando nas Escrituras...
          </Text>
        </View>
      ) : error ? (
        <EmptyState
          icon="alert-circle-outline"
          title="Erro na busca"
          description={error}
          actionLabel="Tentar novamente"
          onAction={() => void runSearch(searchedQuery)}
        />
      ) : quickMatch ? (
        <View style={styles.quickMatchWrap}>
          <VerseCard
            bookId={quickMatch.book_id}
            bookName={quickMatch.book_name}
            bookShortName={quickMatch.book_short_name}
            chapter={quickMatch.chapter_number}
            verse={quickMatch.verse_number}
            text={quickMatch.text}
            badge="Referência"
            onPress={() =>
              openReader(
                quickMatch.book_id,
                quickMatch.chapter_number,
                quickMatch.verse_number
              )
            }
          />
        </View>
      ) : searchedQuery ? (
        <FlatList
          data={results}
          keyExtractor={(item, idx) =>
            `${item.book_id}:${item.chapter_number}:${item.verse_number}:${idx}`
          }
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            meta ? (
              <Text style={[styles.resultsCount, { color: colors.textMuted }]}>
                {meta.total === 0
                  ? `Nenhum resultado para "${searchedQuery}"`
                  : `${meta.total} ${meta.total === 1 ? 'versículo encontrado' : 'versículos encontrados'} para "${searchedQuery}"`}
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              icon="search-outline"
              title="Nada encontrado"
              description="Tente outra palavra ou digite uma referência como João 3:16."
            />
          }
          renderItem={({ item }) => (
            <VerseCard
              bookId={item.book_id}
              bookName={item.book_name}
              bookShortName={item.book_short_name}
              chapter={item.chapter_number}
              verse={item.verse_number}
              text={item.text}
              onPress={() =>
                openReader(item.book_id, item.chapter_number, item.verse_number)
              }
            />
          )}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator
                style={styles.footerLoader}
                size="small"
                color={colors.primary}
              />
            ) : null
          }
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchBarRow: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: 10,
    gap: 8,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 46,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  searchBtn: {
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  suggestionsWrap: {
    padding: 16,
    gap: 10,
  },
  suggestionsTitle: {
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingLabel: {
    fontSize: 14,
  },
  quickMatchWrap: {
    padding: 16,
  },
  listContent: {
    padding: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  resultsCount: {
    fontSize: 13,
    marginBottom: 4,
  },
  footerLoader: {
    marginVertical: 16,
  },
});
