import React, { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../contexts/ThemeContext';
import { bibleApi } from '../services/api';
import { ChapterSummary } from '../types/bible';

interface ChapterPickerModalProps {
  visible: boolean;
  bookId: number;
  bookName: string;
  chaptersCount: number;
  currentChapter: number;
  onSelectChapter: (chapter: number) => void;
  onClose: () => void;
}

export function ChapterPickerModal({
  visible,
  bookId,
  bookName,
  chaptersCount,
  currentChapter,
  onSelectChapter,
  onClose,
}: ChapterPickerModalProps) {
  const { colors, selectedBibleId } = useAppTheme();
  const [summaries, setSummaries] = useState<ChapterSummary[]>([]);

  useEffect(() => {
    if (!visible || !bookId) return;
    let active = true;
    bibleApi
      .getChapters(bookId, selectedBibleId)
      .then((list) => {
        if (active) setSummaries(list);
      })
      .catch(() => {
        if (active) setSummaries([]);
      });
    return () => {
      active = false;
    };
  }, [visible, bookId, selectedBibleId]);

  const chapters =
    summaries.length > 0
      ? summaries.map((c) => ({ number: c.number, versesCount: c.verses_count }))
      : Array.from({ length: chaptersCount }, (_, i) => ({
          number: i + 1,
          versesCount: undefined as number | undefined,
        }));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.text }]}>{bookName}</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                Selecione o capítulo ({chaptersCount})
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.textMuted} />
            </Pressable>
          </View>

          <FlatList
            data={chapters}
            keyExtractor={(item) => String(item.number)}
            numColumns={5}
            contentContainerStyle={styles.grid}
            columnWrapperStyle={styles.row}
            renderItem={({ item }) => {
              const active = item.number === currentChapter;
              return (
                <Pressable
                  onPress={() => {
                    onSelectChapter(item.number);
                    onClose();
                  }}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.cellText,
                      { color: active ? colors.primaryText : colors.text },
                    ]}
                  >
                    {item.number}
                  </Text>
                  {item.versesCount ? (
                    <Text
                      style={[
                        styles.versesHint,
                        { color: active ? colors.primaryText : colors.textMuted },
                      ]}
                    >
                      {item.versesCount}v
                    </Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '72%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  grid: {
    paddingBottom: 24,
    gap: 10,
  },
  row: {
    gap: 10,
  },
  cell: {
    flex: 1,
    maxWidth: '18.5%',
    aspectRatio: 1,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  cellText: {
    fontSize: 15,
    fontWeight: '700',
  },
  versesHint: {
    fontSize: 10,
    opacity: 0.8,
  },
});
