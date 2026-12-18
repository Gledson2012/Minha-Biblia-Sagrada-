import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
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
import { Book, Testament } from '../../src/types/bible';
import { LoadingState } from '../../src/components/LoadingState';
import { EmptyState } from '../../src/components/EmptyState';
import { ChapterPickerModal } from '../../src/components/ChapterPickerModal';

type TestamentFilter = 'all' | Testament;

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export default function BibleBooksScreen() {
  const router = useRouter();
  const { colors, apiUrl, selectedBibleId } = useAppTheme();

  const [books, setBooks] = useState<Book[]>([]);
  const [filter, setFilter] = useState<TestamentFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await bibleApi.getBooks({ bibleId: selectedBibleId, limit: 100 });
      setBooks(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar livros.');
    } finally {
      setLoading(false);
    }
  }, [selectedBibleId]);

  useEffect(() => {
    void loadBooks();
  }, [apiUrl, loadBooks]);

  const filteredBooks = useMemo(() => {
    const normalizedQuery = normalizeText(query.trim());
    return books.filter((book) => {
      if (filter !== 'all' && book.testament !== filter) return false;
      if (!normalizedQuery) return true;
      return (
        normalizeText(book.name).includes(normalizedQuery) ||
        normalizeText(book.short_name).includes(normalizedQuery)
      );
    });
  }, [books, filter, query]);

  const openChapter = (book: Book, chapter: number) => {
    router.push({
      pathname: '/reader/[bookId]/[chapter]',
      params: {
        bookId: String(book.id),
        chapter: String(chapter),
      },
    });
  };

  if (loading) {
    return <LoadingState message="Carregando livros da Bíblia..." />;
  }

  if (error) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <EmptyState
          icon="cloud-offline-outline"
          title="Não foi possível carregar os livros"
          description={error}
          actionLabel="Tentar novamente"
          onAction={() => void loadBooks()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.controls}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Filtrar livro (ex: Salmos, João, Rm)..."
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.tabsRow}>
          {(
            [
              { id: 'all', label: `Todos (${books.length})` },
              { id: 'Antigo Testamento', label: 'Antigo (39)' },
              { id: 'Novo Testamento', label: 'Novo (27)' },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setFilter(item.id)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    { color: active ? colors.primaryText : colors.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <FlatList
        data={filteredBooks}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyState
            icon="book-outline"
            title="Nenhum livro encontrado"
            description="Tente outro termo de filtro."
          />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedBook(item)}
            style={({ pressed }) => [
              styles.bookRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
          >
            <View style={[styles.abbrevBadge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.abbrevText, { color: colors.primary }]}>
                {item.short_name}
              </Text>
            </View>

            <View style={styles.bookInfo}>
              <Text style={[styles.bookName, { color: colors.text }]}>{item.name}</Text>
              <Text style={[styles.bookMeta, { color: colors.textMuted }]}>
                {item.testament} • {item.chapters_count}{' '}
                {item.chapters_count === 1 ? 'capítulo' : 'capítulos'}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        )}
      />

      {selectedBook ? (
        <ChapterPickerModal
          visible={Boolean(selectedBook)}
          bookId={selectedBook.id}
          bookName={selectedBook.name}
          chaptersCount={selectedBook.chapters_count}
          currentChapter={0}
          onSelectChapter={(chapter) => openChapter(selectedBook, chapter)}
          onClose={() => setSelectedBook(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  controls: {
    padding: 16,
    paddingBottom: 10,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 8,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  abbrevBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  abbrevText: {
    fontSize: 13,
    fontWeight: '700',
  },
  bookInfo: {
    flex: 1,
    gap: 2,
  },
  bookName: {
    fontSize: 16,
    fontWeight: '600',
  },
  bookMeta: {
    fontSize: 12,
  },
});
