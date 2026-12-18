import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../contexts/ThemeContext';
import { useLibrary } from '../contexts/LibraryContext';
import { HighlightColor } from '../types/bible';
import { shareVerseText } from '../utils/share';

interface VerseCardProps {
  bookId: number;
  bookName: string;
  bookShortName: string;
  chapter: number;
  verse: number;
  text: string;
  badge?: string;
  highlightColor?: HighlightColor | null;
  onPress?: () => void;
}

export function VerseCard({
  bookId,
  bookName,
  bookShortName,
  chapter,
  verse,
  text,
  badge,
  highlightColor,
  onPress,
}: VerseCardProps) {
  const { colors } = useAppTheme();
  const { isFavorite, toggleFavorite } = useLibrary();

  const favored = isFavorite(bookId, chapter, verse);
  const reference = `${bookName} ${chapter}:${verse}`;
  const cardBg = highlightColor ? colors.highlights[highlightColor].bg : colors.surface;

  const handleShare = async () => {
    await shareVerseText(reference, text);
  };

  const handleToggleFavorite = () => {
    void toggleFavorite({
      bookId,
      bookName,
      bookShortName,
      chapter,
      verse,
      text,
    });
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor: colors.border,
          opacity: pressed && onPress ? 0.92 : 1,
        },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {badge ? (
            <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.badgeText, { color: colors.primary }]}>{badge}</Text>
            </View>
          ) : null}
          <Text style={[styles.reference, { color: colors.primary }]}>{reference}</Text>
        </View>

        <View style={styles.actions}>
          <Pressable onPress={handleToggleFavorite} hitSlop={8} accessibilityLabel="Favoritar versículo">
            <Ionicons
              name={favored ? 'heart' : 'heart-outline'}
              size={20}
              color={favored ? colors.danger : colors.textMuted}
            />
          </Pressable>
          <Pressable onPress={handleShare} hitSlop={8} accessibilityLabel="Compartilhar versículo">
            <Ionicons name="share-social-outline" size={19} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <Text style={[styles.text, { color: colors.text }]}>{text}</Text>

      {onPress ? (
        <View style={styles.footer}>
          <Text style={[styles.footerLink, { color: colors.textSecondary }]}>
            Ler capítulo completo
          </Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textSecondary} />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  reference: {
    fontSize: 14,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  text: {
    fontSize: 16,
    lineHeight: 24,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 2,
  },
  footerLink: {
    fontSize: 12,
    fontWeight: '600',
  },
});
