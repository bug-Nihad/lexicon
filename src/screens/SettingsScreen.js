import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TextInput, StyleSheet, ScrollView, Switch,
} from 'react-native';
import { getSetting, setSetting } from '../db/database';
import { generateSentence, geminiErrorMessage } from '../utils/gemini';
import { Card, FilledButton, OutlinedButton, SectionLabel, Toast } from '../components/ui';
import { Colors, Typography, Spacing, Radius } from '../utils/theme';

export default function SettingsScreen() {
  const [apiKey, setApiKey]       = useState('');
  const [savedKey, setSavedKey]   = useState('');
  const [testing, setTesting]     = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok, message }
  const [toast, setToast]         = useState({ visible: false, message: '' });
  let toastTimer = null;

  const showToast = useCallback((message) => {
    clearTimeout(toastTimer);
    setToast({ visible: true, message });
    toastTimer = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2400);
  }, []);

  useEffect(() => {
    getSetting('gemini_key').then(k => {
      if (k) { setSavedKey(k); setApiKey(k); }
    });
  }, []);

  const handleSave = useCallback(async () => {
    const trimmed = apiKey.trim();
    if (!trimmed) { showToast('Enter a key first'); return; }
    await setSetting('gemini_key', trimmed);
    setSavedKey(trimmed);
    setTestResult(null);
    showToast('API key saved');
  }, [apiKey, showToast]);

  const handleTest = useCallback(async () => {
    const key = apiKey.trim();
    if (!key) { showToast('Enter a key first'); return; }
    setTesting(true);
    setTestResult(null);
    const result = await generateSentence(key, 'benevolent', 'well meaning and kindly');
    setTesting(false);
    if (result.ok) {
      setTestResult({ ok: true, message: `✓ Working! Sample: "${result.text}"` });
    } else {
      setTestResult({ ok: false, message: geminiErrorMessage(result) });
    }
  }, [apiKey]);

  const handleClear = useCallback(async () => {
    await setSetting('gemini_key', '');
    setApiKey('');
    setSavedKey('');
    setTestResult(null);
    showToast('API key cleared');
  }, [showToast]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* API key section */}
      <Card elevated>
        <SectionLabel label="Gemini API Key" />
        <Text style={styles.body}>
          Powers example sentence generation and auto-lookup of meanings. Free tier (1,500 req/day) — no credit card needed.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="AIzaSy…"
          placeholderTextColor={Colors.onSurfaceDim}
          value={apiKey}
          onChangeText={setApiKey}
          autoCorrect={false}
          autoCapitalize="none"
          secureTextEntry={false}
        />

        {savedKey ? (
          <Text style={styles.savedHint}>Saved key ends in …{savedKey.slice(-6)}</Text>
        ) : (
          <Text style={styles.noKeyHint}>No key saved yet</Text>
        )}

        {testResult && (
          <Text style={[styles.testResult, { color: testResult.ok ? Colors.correct : Colors.error }]}>
            {testResult.message}
          </Text>
        )}

        <View style={styles.btnRow}>
          <FilledButton label="Save key" onPress={handleSave} style={{ flex: 1 }} />
          <OutlinedButton label={testing ? 'Testing…' : 'Test'} onPress={handleTest} style={{ marginLeft: Spacing.sm }} />
        </View>
        {savedKey ? (
          <OutlinedButton label="Clear saved key" onPress={handleClear} color={Colors.error} style={{ marginTop: Spacing.sm }} />
        ) : null}
      </Card>

      {/* How to get a key */}
      <Card style={{ marginTop: Spacing.md }}>
        <SectionLabel label="How to get a free key" />
        {[
          ['1', 'Go to aistudio.google.com/apikey and sign in with any Google account'],
          ['2', 'Click "Create API key" — no credit card required'],
          ['3', 'Copy the key (starts with AIza) and paste it above'],
          ['4', 'Important: on the key page, click Edit → API restrictions → restrict to "Generative Language API" → Save. Google now requires this for keys to remain valid.'],
        ].map(([num, text]) => (
          <View key={num} style={styles.stepRow}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>{num}</Text></View>
            <Text style={styles.stepText}>{text}</Text>
          </View>
        ))}
        <Text style={[styles.body, { marginTop: Spacing.md, color: Colors.onSurfaceDim }]}>
          Free tier: 1,500 requests/day on Gemini 2.5 Flash Lite — well within normal use. No charges occur on the free tier.
        </Text>
      </Card>

      {/* Sentence storage info */}
      <Card style={{ marginTop: Spacing.md }}>
        <SectionLabel label="About example sentences" />
        <Text style={styles.body}>
          When you answer a quiz question, the app fetches an example sentence from Gemini and stores it in the local database. Next time you see the same word, the stored sentence is shown instantly — no API call needed.{'\n\n'}
          You can tap <Text style={{ fontWeight: '600' }}>↺ Refresh</Text> on any sentence during a quiz to generate a fresh one, which will then replace the stored version.
        </Text>
      </Card>

      <View style={{ height: 60 }} />
      <Toast message={toast.message} visible={toast.visible} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen:     { flex: 1, backgroundColor: Colors.background },
  content:    { padding: Spacing.lg },
  body:       { ...Typography.bodyMedium, lineHeight: 20, marginBottom: Spacing.md },
  input: {
    borderWidth: 1,
    borderColor: Colors.outline,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    ...Typography.bodyMedium,
    fontFamily: 'monospace',
    backgroundColor: Colors.surfaceVar,
    marginBottom: Spacing.sm,
  },
  savedHint:  { ...Typography.bodySmall, color: Colors.correct, marginBottom: Spacing.sm },
  noKeyHint:  { ...Typography.bodySmall, color: Colors.onSurfaceDim, marginBottom: Spacing.sm },
  testResult: { ...Typography.bodySmall, lineHeight: 18, marginBottom: Spacing.sm },
  btnRow:     { flexDirection: 'row', marginTop: Spacing.sm },
  stepRow:    { flexDirection: 'row', marginBottom: Spacing.md, alignItems: 'flex-start' },
  stepNum: {
    width: 22, height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.sm,
    marginTop: 1,
  },
  stepNumText: { ...Typography.labelSmall, color: Colors.onPrimary, fontWeight: '700' },
  stepText:    { ...Typography.bodyMedium, flex: 1, lineHeight: 20 },
});
