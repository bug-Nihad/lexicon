import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity,
  StyleSheet, Alert, Keyboard, RefreshControl, ScrollView,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { getAllWords, addWord, deleteWord, getSetting } from '../db/database';
import { lookupMeaning, geminiErrorMessage } from '../utils/gemini';
import {
  Card, FilledButton, OutlinedButton, IconButton,
  SectionLabel, Divider, EmptyState, MiniBar, Toast,
} from '../components/ui';
import { Colors, Typography, Spacing, Radius, Shadow } from '../utils/theme';

export default function WordsScreen() {
  const [words, setWords] = useState([]);
  const [newWord, setNewWord] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState({ visible: false, message: '' });
  const meaningRef = useRef(null);
  let toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast({ visible: true, message });
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2400);
  }, []);

  const load = useCallback(async () => {
    const rows = await getAllWords();
    setWords(rows);
  }, []);

  useEffect(() => { load(); }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handleAdd = useCallback(async () => {
    const w = newWord.trim();
    let m = newMeaning.trim();
    if (!w) { showToast('Enter a word first'); return; }

    if (!m) {
      const apiKey = await getSetting('gemini_key');
      if (!apiKey) {
        showToast('Leave meaning blank needs a Gemini key — add one in Settings');
        return;
      }
      setLookingUp(true);
      Keyboard.dismiss();
      const result = await lookupMeaning(apiKey, w);
      setLookingUp(false);
      if (!result.ok) { showToast(geminiErrorMessage(result)); return; }
      m = result.text;
      setNewMeaning(m);
    }

    const result = await addWord(w, m);
    if (result.ok) {
      setNewWord('');
      setNewMeaning('');
      await load();
      showToast(`Added "${w}"`);
    } else if (result.error === 'duplicate') {
      showToast('That word already exists');
    } else {
      showToast('Could not add word');
    }
  }, [newWord, newMeaning, load, showToast]);

  const handleDelete = useCallback((id, word) => {
    Alert.alert('Remove word', `Remove "${word}" from your list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => { await deleteWord(id); await load(); },
      },
    ]);
  }, [load]);

  const handleImport = useCallback(async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/plain', '*/*'] });
      if (result.canceled) return;
      const content = await FileSystem.readAsStringAsync(result.assets[0].uri);
      const lines = content.split(/\r?\n/).filter(l => l.trim());
      let added = 0, skipped = 0;
      for (const line of lines) {
        if (/^word\s*[,\t]/i.test(line)) continue;
        const parts = line.includes('\t') ? line.split('\t') : line.split(/,(.+)/);
        const word = (parts[0] ?? '').replace(/^["']|["']$/g, '').trim();
        const meaning = (parts[1] ?? '').replace(/^["']|["']$/g, '').trim();
        if (!word || !meaning) { skipped++; continue; }
        const r = await addWord(word, meaning);
        r.ok ? added++ : skipped++;
      }
      await load();
      showToast(`Imported ${added} word${added !== 1 ? 's' : ''}${skipped ? `, skipped ${skipped}` : ''}`);
    } catch (e) {
      showToast('Could not read that file');
    }
  }, [load, showToast]);

  const renderWord = useCallback(({ item }) => {
    const totalAttempts = item.total_w2m + item.total_m2w;
    const totalCorrect = item.correct_w2m + item.correct_m2w;
    const pct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : null;
    const barColor = pct === null ? Colors.outline : pct >= 80 ? Colors.correct : pct >= 50 ? Colors.goldAccent : Colors.wrong;

    return (
      <View style={styles.wordRow}>
        <View style={styles.wordMain}>
          <Text style={styles.wordText}>{item.word}</Text>
          <Text style={styles.meaningText} numberOfLines={2}>{item.meaning}</Text>
          {item.sentence ? (
            <Text style={styles.sentencePreview} numberOfLines={1}>💬 {item.sentence}</Text>
          ) : null}
          {pct !== null && (
            <View style={styles.barRow}>
              <MiniBar pct={pct} color={barColor} />
              <Text style={[styles.pctLabel, { color: barColor }]}>{pct}%</Text>
            </View>
          )}
        </View>
        <IconButton icon="🗑" size={18} color={Colors.onSurfaceDim} onPress={() => handleDelete(item.id, item.word)} />
      </View>
    );
  }, [handleDelete]);

  return (
    <View style={styles.screen}>
      {/* Add row */}
      <Card style={styles.addCard} elevated>
        <SectionLabel label="Add word" />
        <TextInput
          style={styles.input}
          placeholder="Word (e.g. ephemeral)"
          placeholderTextColor={Colors.onSurfaceDim}
          value={newWord}
          onChangeText={setNewWord}
          returnKeyType="next"
          onSubmitEditing={() => meaningRef.current?.focus()}
          autoCorrect={false}
        />
        <TextInput
          ref={meaningRef}
          style={[styles.input, { marginTop: Spacing.sm }]}
          placeholder="Meaning — leave blank to auto-fill"
          placeholderTextColor={Colors.onSurfaceDim}
          value={newMeaning}
          onChangeText={setNewMeaning}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <View style={styles.addActions}>
          <FilledButton label={lookingUp ? 'Looking up…' : 'Add word'} onPress={handleAdd} loading={lookingUp} style={{ flex: 1 }} />
          <OutlinedButton label="Import CSV" onPress={handleImport} style={{ marginLeft: Spacing.sm }} />
        </View>
      </Card>

      <Divider style={{ marginHorizontal: Spacing.lg }} />

      <FlatList
        data={words}
        keyExtractor={item => String(item.id)}
        renderItem={renderWord}
        contentContainerStyle={{ padding: Spacing.lg, paddingBottom: 90 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListEmptyComponent={
          <EmptyState icon="📝" title="No words yet" subtitle="Add a word above or import a CSV file (word,meaning — one pair per line)" />
        }
        ItemSeparatorComponent={() => <Divider />}
      />

      <Toast message={toast.message} visible={toast.visible} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  addCard: { margin: Spacing.lg, marginBottom: 0 },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    ...Typography.bodyLarge,
    backgroundColor: Colors.surfaceVar,
  },
  addActions: { flexDirection: 'row', marginTop: Spacing.md },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
  },
  wordMain: { flex: 1, paddingRight: Spacing.sm },
  wordText: { ...Typography.titleMedium, marginBottom: 2 },
  meaningText: { ...Typography.bodyMedium, lineHeight: 20 },
  sentencePreview: { ...Typography.bodySmall, color: Colors.primary, marginTop: 4, fontStyle: 'italic' },
  barRow: { flexDirection: 'row', alignItems: 'center', marginTop: 5, gap: 6 },
  pctLabel: { ...Typography.labelSmall, minWidth: 28 },
});
