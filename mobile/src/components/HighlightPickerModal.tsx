import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HIGHLIGHT_ORDER } from '../constants/theme';
import { useAppTheme } from '../contexts/ThemeContext';
import { HighlightColor } from '../types/bible';
import { shareVerseText } from '../utils/share';

interface HighlightPickerModalProps {
  visible: boolean;
  reference: string;
  verseText: string;
  currentColor: HighlightColor | null;
  isFavorite: boolean;
  onSelectColor: (color: HighlightColor | null) => void;
  onToggleFavorite: () => void;
  onClose: () => void;
}

export function HighlightPickerModal({
  visible,
  reference,
  verseText,
  currentColor,
  isFavorite,
  onSelectColor,
  onToggleFavorite,
  onClose,
}: HighlightPickerModalProps) {
  const { colors } = useAppTheme();

  const handleShare = async () => {
    await shareVerseText(reference, verseText);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.header}>
            <Text style={[styles.reference, { color: colors.primary }]}>{reference}</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>

          <Text style={[styles.preview, { color: colors.textSecondary }]} numberOfLines={3}>
            “{verseText}”
          </Text>

          <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
            Destacar versículo
          </Text>
          <View style={styles.swatches}>
            {HIGHLIGHT_ORDER.map((colorKey) => {
              const selected = currentColor === colorKey;
              return (
                <Pressable
                  key={colorKey}
                  onPress={() => {
                    onSelectColor(selected ? null : colorKey);
                    onClose();
                  }}
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: colors.highlights[colorKey].swatch,
                      borderColor: selected ? colors.text : 'transparent',
                    },
                  ]}
                  accessibilityLabel={`Destacar em ${colors.highlights[colorKey].label}`}
                >
                  {selected ? <Ionicons name="checkmark" size={18} color="#FFFFFF" /> : null}
                </Pressable>
              );
            })}

            {currentColor ? (
              <Pressable
                onPress={() => {
                  onSelectColor(null);
                  onClose();
                }}
                style={[styles.clearSwatch, { borderColor: colors.border }]}
                accessibilityLabel="Remover destaque"
              >
                <Ionicons name="ban-outline" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => {
                onToggleFavorite();
                onClose();
              }}
              style={[styles.actionBtn, { backgroundColor: colors.surfaceElevated }]}
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={20}
                color={isFavorite ? colors.danger : colors.text}
              />
              <Text style={[styles.actionText, { color: colors.text }]}>
                {isFavorite ? 'Remover favorito' : 'Favoritar'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleShare}
              style={[styles.actionBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="share-social-outline" size={20} color={colors.primaryText} />
              <Text style={[styles.actionText, { color: colors.primaryText }]}>
                Compartilhar
              </Text>
            </Pressable>
          </View>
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
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 20,
    paddingBottom: 32,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reference: {
    fontSize: 16,
    fontWeight: '700',
  },
  preview: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  swatches: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  swatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearSwatch: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
