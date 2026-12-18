import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '../../src/contexts/ThemeContext';
import { useLibrary } from '../../src/contexts/LibraryContext';
import { bibleApi, getSwaggerDocsUrl } from '../../src/services/api';
import { ThemePreference } from '../../src/types/bible';

export default function SettingsScreen() {
  const {
    preference,
    colors,
    fontSize,
    apiUrl,
    bibles,
    selectedBibleId,
    setPreference,
    increaseFontSize,
    decreaseFontSize,
    resetFontSize,
    updateApiUrl,
    setSelectedBibleId,
  } = useAppTheme();
  const { favorites, highlights, clearAllData } = useLibrary();

  const [urlInput, setUrlInput] = useState(apiUrl);
  const [testingApi, setTestingApi] = useState(false);
  const [apiStatus, setApiStatus] = useState<string | null>(null);

  useEffect(() => {
    setUrlInput(apiUrl);
  }, [apiUrl]);

  const handleTestApi = async () => {
    setTestingApi(true);
    try {
      const health = await bibleApi.getHealth();
      setApiStatus(
        `Conectado (API v${health.version} • ${health.database.versesCount.toLocaleString('pt-BR')} versículos)`
      );
    } catch (err) {
      setApiStatus(err instanceof Error ? err.message : 'Falha ao conectar.');
    } finally {
      setTestingApi(false);
    }
  };

  const handleSaveApiUrl = async () => {
    const trimmed = urlInput.trim();
    await updateApiUrl(trimmed.length > 0 ? trimmed : null);
    setApiStatus('URL salva. Testando conexão...');
    await handleTestApi();
  };

  const handleOpenDocs = async () => {
    const docsUrl = getSwaggerDocsUrl();
    try {
      await Linking.openURL(docsUrl);
    } catch {
      setApiStatus(`Documentação disponível em: ${docsUrl}`);
    }
  };

  const handleClearData = () => {
    const message =
      'Isso removerá seus favoritos, destaques e histórico de leitura salvos neste dispositivo. Deseja continuar?';

    if (Platform.OS === 'web') {
      const confirmed =
        typeof globalThis.confirm === 'function' ? globalThis.confirm(message) : true;
      if (confirmed) {
        void clearAllData();
      }
      return;
    }

    Alert.alert('Limpar dados locais', message, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Limpar',
        style: 'destructive',
        onPress: () => {
          void clearAllData();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* Versão da Bíblia */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Versão da Bíblia</Text>
        {bibles.length === 0 ? (
          <Text style={[styles.helperText, { color: colors.textMuted }]}>
            Conecte à API para listar as versões disponíveis (padrão: almeida).
          </Text>
        ) : (
          <View style={styles.versionsList}>
            {bibles.map((bible) => {
              const active = bible.id === selectedBibleId;
              return (
                <Pressable
                  key={bible.id}
                  onPress={() => void setSelectedBibleId(bible.id)}
                  style={[
                    styles.versionItem,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <View style={styles.versionInfo}>
                    <Text style={[styles.versionName, { color: colors.text }]}>
                      {bible.name}
                    </Text>
                    {bible.description ? (
                      <Text style={[styles.versionDesc, { color: colors.textSecondary }]}>
                        {bible.description}
                      </Text>
                    ) : null}
                    {bible.copyright ? (
                      <Text style={[styles.versionMeta, { color: colors.textMuted }]}>
                        {bible.language.toUpperCase()} • {bible.copyright}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={active ? colors.primary : colors.textMuted}
                  />
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {/* Aparência */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Aparência</Text>
        <View style={styles.themeRow}>
          {(
            [
              { id: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
              { id: 'light', label: 'Claro', icon: 'sunny-outline' },
              { id: 'dark', label: 'Escuro', icon: 'moon-outline' },
            ] as const
          ).map((item) => {
            const active = preference === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => void setPreference(item.id as ThemePreference)}
                style={[
                  styles.themeOption,
                  {
                    backgroundColor: active ? colors.primary : colors.surfaceElevated,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={18}
                  color={active ? colors.primaryText : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.themeLabel,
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

      {/* Tamanho da fonte */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Tamanho da fonte ({fontSize}px)
          </Text>
          <Pressable onPress={() => void resetFontSize()}>
            <Text style={[styles.resetLink, { color: colors.primary }]}>Padrão</Text>
          </Pressable>
        </View>

        <View style={styles.fontControls}>
          <Pressable
            onPress={() => void decreaseFontSize()}
            style={[
              styles.fontBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.fontBtnText, { color: colors.text }]}>A−</Text>
          </Pressable>
          <Pressable
            onPress={() => void increaseFontSize()}
            style={[
              styles.fontBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.fontBtnText, { color: colors.text }]}>A+</Text>
          </Pressable>
        </View>

        <Text
          style={[
            styles.fontPreview,
            { color: colors.text, fontSize, lineHeight: Math.round(fontSize * 1.55) },
          ]}
        >
          “Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.”
        </Text>
      </View>

      {/* Servidor da API */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Servidor da API</Text>
          <Pressable onPress={() => void handleOpenDocs()}>
            <Text style={[styles.resetLink, { color: colors.primary }]}>Abrir /docs</Text>
          </Pressable>
        </View>

        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          Swagger: {getSwaggerDocsUrl()}
        </Text>

        <TextInput
          value={urlInput}
          onChangeText={setUrlInput}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="http://localhost:3000/api/v1"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.urlInput,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />

        <View style={styles.apiActions}>
          <Pressable
            onPress={() => void handleSaveApiUrl()}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
              Salvar e Testar
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void handleTestApi()}
            disabled={testingApi}
            style={[
              styles.secondaryBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            {testingApi ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>Testar</Text>
            )}
          </Pressable>
        </View>

        {apiStatus ? (
          <Text style={[styles.statusText, { color: colors.textSecondary }]}>
            {apiStatus}
          </Text>
        ) : null}
      </View>

      {/* Dados locais */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Armazenamento Local</Text>
        <Text style={[styles.helperText, { color: colors.textMuted }]}>
          {favorites.length} favoritos • {highlights.length} versículos destacados salvos no
          dispositivo.
        </Text>
        <Pressable
          onPress={handleClearData}
          style={[styles.dangerBtn, { borderColor: colors.danger }]}
        >
          <Ionicons name="trash-outline" size={18} color={colors.danger} />
          <Text style={[styles.dangerText, { color: colors.danger }]}>
            Limpar favoritos, destaques e histórico
          </Text>
        </Pressable>
      </View>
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
    gap: 16,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  resetLink: {
    fontSize: 13,
    fontWeight: '600',
  },
  versionsList: {
    gap: 8,
  },
  versionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  versionInfo: {
    flex: 1,
    gap: 2,
  },
  versionName: {
    fontSize: 15,
    fontWeight: '700',
  },
  versionDesc: {
    fontSize: 13,
  },
  versionMeta: {
    fontSize: 11,
    marginTop: 2,
  },
  themeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  themeOption: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 4,
  },
  themeLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  fontControls: {
    flexDirection: 'row',
    gap: 10,
  },
  fontBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  fontBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  fontPreview: {
    fontStyle: 'italic',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 18,
  },
  urlInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  apiActions: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 2,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  statusText: {
    fontSize: 13,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
  },
  dangerText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
