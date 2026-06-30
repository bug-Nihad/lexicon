import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView,
  StyleSheet, Animated, ActivityIndicator,
} from 'react-native';
import {
  getAllWords, recordAnswer, updateBestStreak,
  storeSentence, getWordWithSentence, getSetting,
} from '../db/database';
import { generateSentence, geminiErrorMessage } from '../utils/gemini';
import {
  Card, FilledButton, OutlinedButton, Chip,
  EmptyState, Toast, IconButton,
} from '../components/ui';
import { Colors, Typography, Spacing, Radius, Shadow } from '../utils/theme';

const MODES = [
  { key: 'mixed',  label: 'Mixed' },
  { key: 'w2m',    label: 'Word → Meaning' },
  { key: 'm2w',    label: 'Meaning → Word' },
  { key: 'weak',   label: 'Weak words' },
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function QuizScreen() {
  const [phase, setPhase] = useState('setup'); // setup | quiz | done
  const [allWords, setAllWords] = useState([]);
  const [mode, setMode] = useState('mixed');
  const [session, setSession] = useState(null);   // { items, idx, correct, streak }
  const [chosen, setChosen] = useState(null);      // index of chosen option
  const [options, setOptions] = useState([]);
  const [correctIdx, setCorrectIdx] = useState(null);
  const [sentence, setSentence] = useState(null);
  const [sentenceLoading, setSentenceLoading] = useState(false);
  const [sentenceError, setSentenceError] = useState(null);
  const [toast, setToast] = useState({ visible: false, message: '' });
  const progressAnim = useRef(new Animated.Value(0)).current;
  let toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast({ visible: true, message });
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2400);
  }, []);

  useEffect(() => {
    getAllWords().then(setAllWords);
  }, []);

  const buildSession = useCallback(async (selectedMode) => {
    let pool = [...allWords];
    if (selectedMode === 'weak') {
      pool = pool.filter(w => (w.total_w2m + w.total_m2w) > 0);
      pool.sort((a, b) => {
        const accA = (a.correct_w2m + a.correct_m2w) / (a.total_w2m + a.total_m2w);
        const accB = (b.correct_w2m + b.correct_m2w) / (b.total_w2m + b.total_m2w);
        return accA - accB;
      });
      pool = pool.slice(0, 12);
    } else {
      pool = shuffle(pool).slice(0, Math.min(pool.length, 12));
    }
    const items = pool.map(w => ({
      ...w,
      direction: selectedMode === 'w2m' ? 'w2m'
                : selectedMode === 'm2w' ? 'm2w'
                : Math.random() < 0.5 ? 'w2m' : 'm2w',
    }));
    return { items, idx: 0, correct: 0, streak: 0 };
  }, [allWords]);

  const makeOptions = useCallback((currentItem, wordPool) => {
    const isW2M = currentItem.direction === 'w2m';
    const correctVal = isW2M ? currentItem.meaning : currentItem.word;
    const distractors = shuffle(
      wordPool
        .filter(w => w.id !== currentItem.id)
        .map(w => isW2M ? w.meaning : w.word)
        .filter(v => v !== correctVal)
    ).slice(0, 3);
    const opts = shuffle([correctVal, ...distractors]);
    return { opts, correctIdx: opts.indexOf(correctVal) };
  }, []);

  const startQuiz = useCallback(async () => {
    if (allWords.length < 2) { showToast('Add at least 2 words to start a quiz'); return; }
    const sess = await buildSession(mode);
    setSession(sess);
    setPhase('quiz');
    presentCard(sess, sess.items, allWords);
  }, [allWords, mode, buildSession]);

  const presentCard = useCallback((sess, items, wordPool) => {
    setChosen(null);
    setSentence(null);
    setSentenceError(null);
    const { opts, correctIdx } = makeOptions(items[sess.idx], wordPool);
    setOptions(opts);
    setCorrectIdx(correctIdx);
    Animated.timing(progressAnim, {
      toValue: sess.idx / items.length,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [makeOptions, progressAnim]);

  const fetchOrLoadSentence = useCallback(async (item) => {
    setSentenceLoading(true);
    setSentenceError(null);
    try {
      // First: check if a stored sentence already exists
      const row = await getWordWithSentence(item.id);
      if (row?.sentence) {
        setSentence({ text: row.sentence, fromCache: true });
        setSentenceLoading(false);
        return;
      }
      // No stored sentence — generate one
      const apiKey = await getSetting('gemini_key');
      const result = await generateSentence(apiKey, item.word, item.meaning);
      if (result.ok) {
        await storeSentence(item.id, result.text);
        setSentence({ text: result.text, fromCache: false });
      } else {
        setSentenceError(geminiErrorMessage(result));
      }
    } catch (e) {
      setSentenceError('Could not load sentence');
    } finally {
      setSentenceLoading(false);
    }
  }, []);

  const regenerateSentence = useCallback(async (item) => {
    setSentenceLoading(true);
    setSentenceError(null);
    setSentence(null);
    try {
      const apiKey = await getSetting('gemini_key');
      const result = await generateSentence(apiKey, item.word, item.meaning);
      if (result.ok) {
        await storeSentence(item.id, result.text);
        setSentence({ text: result.text, fromCache: false });
      } else {
        setSentenceError(geminiErrorMessage(result));
      }
    } catch (e) {
      setSentenceError('Could not generate sentence');
    } finally {
      setSentenceLoading(false);
    }
  }, []);

  const handleAnswer = useCallback(async (optionIdx) => {
    if (chosen !== null) return;
    setChosen(optionIdx);
    const isCorrect = optionIdx === correctIdx;
    const currentItem = session.items[session.idx];
    await recordAnswer(currentItem.id, currentItem.direction, isCorrect);

    const newStreak = isCorrect ? session.streak + 1 : 0;
    if (newStreak > 0) await updateBestStreak(newStreak);

    setSession(prev => ({
      ...prev,
      correct: prev.correct + (isCorrect ? 1 : 0),
      streak: newStreak,
    }));

    // Fetch/load sentence after answering
    fetchOrLoadSentence(currentItem);
  }, [chosen, correctIdx, session, fetchOrLoadSentence]);

  const handleNext = useCallback(() => {
    const nextIdx = session.idx + 1;
    if (nextIdx >= session.items.length) {
      Animated.timing(progressAnim, { toValue: 1, duration: 300, useNativeDriver: false }).start();
      setPhase('done');
      return;
    }
    const nextSess = { ...session, idx: nextIdx };
    setSession(nextSess);
    presentCard(nextSess, session.items, allWords);
  }, [session, allWords, progressAnim, presentCard]);

  const handleRestart = useCallback(async () => {
    const words = await getAllWords();
    setAllWords(words);
    setPhase('setup');
    setSession(null);
  }, []);

  // ── Render: Setup ──────────────────────────────────────────────────────────
  if (phase === 'setup') {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.setupContent}>
        {allWords.length === 0
          ? <EmptyState icon="📚" title="No words yet" subtitle="Go to the Words tab to add some vocabulary first." />
          : <>
            <Text style={styles.setupTitle}>Choose a quiz mode</Text>
            <View style={styles.modeGrid}>
              {MODES.map(m => (
                <TouchableOpacity
                  key={m.key}
                  style={[styles.modeCard, mode === m.key && styles.modeCardSelected]}
                  onPress={() => setMode(m.key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.modeLabel, mode === m.key && styles.modeLabelSelected]}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.wordCountHint}>{allWords.length} word{allWords.length !== 1 ? 's' : ''} in your list</Text>
            <FilledButton label="Start quiz" onPress={startQuiz} style={{ marginTop: Spacing.lg }} />
          </>
        }
      </ScrollView>
    );
  }

  // ── Render: Done ───────────────────────────────────────────────────────────
  if (phase === 'done') {
    const total = session.items.length;
    const pct = Math.round((session.correct / total) * 100);
    const emoji = pct === 100 ? '🎉' : pct >= 75 ? '✅' : pct >= 50 ? '👍' : '📖';
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.doneContent}>
        <Text style={styles.doneEmoji}>{emoji}</Text>
        <Text style={styles.doneTitle}>{pct === 100 ? 'Perfect run!' : pct >= 75 ? 'Great session' : pct >= 50 ? 'Session complete' : 'Keep drilling'}</Text>
        <Text style={styles.doneSub}>{session.correct} of {total} correct ({pct}%)</Text>
        <FilledButton label="New session" onPress={handleRestart} style={{ marginTop: Spacing.xl }} />
      </ScrollView>
    );
  }

  // ── Render: Quiz ───────────────────────────────────────────────────────────
  const currentItem = session?.items[session.idx];
  if (!currentItem) return null;
  const isW2M = currentItem.direction === 'w2m';
  const revealed = chosen !== null;

  return (
    <View style={styles.screen}>
      {/* Progress bar */}
      <View style={styles.progressBg}>
        <Animated.View style={[styles.progressFill, {
          width: progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
        }]} />
      </View>

      <ScrollView contentContainerStyle={styles.quizContent} showsVerticalScrollIndicator={false}>
        {/* Meta row */}
        <View style={styles.metaRow}>
          <Text style={styles.metaText}>Card {session.idx + 1} / {session.items.length}</Text>
          <Text style={styles.streakText}>🔥 {session.streak}</Text>
        </View>

        {/* Question card */}
        <Card style={styles.questionCard} elevated>
          <Text style={styles.dirLabel}>{isW2M ? 'WORD → MEANING' : 'MEANING → WORD'}</Text>
          <Text style={[styles.prompt, !isW2M && styles.promptDef]}>
            {isW2M ? currentItem.word : currentItem.meaning}
          </Text>
        </Card>

        {/* Options */}
        {options.map((opt, idx) => {
          let optStyle = styles.option;
          let textStyle = styles.optionText;
          if (revealed) {
            if (idx === correctIdx) { optStyle = styles.optionCorrect; textStyle = styles.optionTextCorrect; }
            else if (idx === chosen) { optStyle = styles.optionWrong; textStyle = styles.optionTextWrong; }
            else { optStyle = styles.optionDim; }
          }
          return (
            <TouchableOpacity
              key={idx}
              style={[styles.optionBase, optStyle]}
              onPress={() => handleAnswer(idx)}
              disabled={revealed}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionLetter, revealed && idx === correctIdx && { color: Colors.correct }]}>
                {String.fromCharCode(65 + idx)}
              </Text>
              <Text style={[styles.optionText, textStyle]}>{opt}</Text>
            </TouchableOpacity>
          );
        })}

        {/* Sentence panel — shown after answering */}
        {revealed && (
          <Card style={styles.sentenceCard}>
            <View style={styles.sentenceHeader}>
              <Text style={styles.sentenceLabel}>💬 Example sentence</Text>
              {!sentenceLoading && (
                <TouchableOpacity onPress={() => regenerateSentence(currentItem)} hitSlop={8}>
                  <Text style={styles.refreshBtn}>↺ Refresh</Text>
                </TouchableOpacity>
              )}
            </View>
            {sentenceLoading && <ActivityIndicator color={Colors.primary} style={{ marginVertical: 8 }} />}
            {sentence && !sentenceLoading && (
              <>
                <Text style={styles.sentenceText}>{sentence.text}</Text>
                {sentence.fromCache && <Text style={styles.cacheHint}>Saved • tap ↺ to regenerate</Text>}
              </>
            )}
            {sentenceError && !sentenceLoading && (
              <Text style={styles.sentenceError}>{sentenceError}</Text>
            )}
          </Card>
        )}

        {/* Next button */}
        {revealed && (
          <FilledButton
            label={session.idx + 1 >= session.items.length ? 'See results' : 'Next →'}
            onPress={handleNext}
            style={{ marginTop: Spacing.md }}
          />
        )}
        <View style={{ height: 40 }} />
      </ScrollView>

      <Toast message={toast.message} visible={toast.visible} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  setupContent: { padding: Spacing.lg, paddingBottom: 90 },
  setupTitle: { ...Typography.headlineMedium, marginBottom: Spacing.lg, marginTop: Spacing.sm },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  modeCard: {
    flex: 1, minWidth: '45%',
    borderRadius: Radius.md,
    borderWidth: 1.5,
    borderColor: Colors.outline,
    backgroundColor: Colors.surface,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadow.sm,
  },
  modeCardSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary + '12' },
  modeLabel: { ...Typography.titleMedium, color: Colors.onSurfaceVar },
  modeLabelSelected: { color: Colors.primary },
  wordCountHint: { ...Typography.bodySmall, marginTop: Spacing.lg, textAlign: 'center' },
  doneContent: { padding: Spacing.xl, alignItems: 'center', paddingTop: 60 },
  doneEmoji: { fontSize: 56, marginBottom: Spacing.md },
  doneTitle: { ...Typography.displayMedium, textAlign: 'center', marginBottom: Spacing.sm },
  doneSub: { ...Typography.bodyLarge, color: Colors.onSurfaceVar, textAlign: 'center' },
  progressBg: { height: 4, backgroundColor: Colors.outlineVar },
  progressFill: { height: 4, backgroundColor: Colors.primary },
  quizContent: { padding: Spacing.lg },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.md },
  metaText: { ...Typography.bodySmall },
  streakText: { ...Typography.labelLarge, color: Colors.goldAccent, fontSize: 14 },
  questionCard: { marginBottom: Spacing.md },
  dirLabel: { ...Typography.labelSmall, color: Colors.primary, marginBottom: Spacing.sm },
  prompt: { ...Typography.displayMedium, lineHeight: 34 },
  promptDef: { ...Typography.headlineMedium, fontStyle: 'italic', lineHeight: 28 },
  optionBase: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  option: { borderColor: Colors.outline },
  optionCorrect: { borderColor: Colors.correct, backgroundColor: Colors.correctBg },
  optionWrong: { borderColor: Colors.wrong, backgroundColor: Colors.wrongBg },
  optionDim: { borderColor: Colors.outlineVar, opacity: 0.45 },
  optionLetter: { ...Typography.labelSmall, color: Colors.onSurfaceDim, marginRight: 10, minWidth: 16 },
  optionText: { ...Typography.bodyLarge, flex: 1 },
  optionTextCorrect: { color: Colors.correct, fontWeight: '600' },
  optionTextWrong: { color: Colors.wrong },
  sentenceCard: { marginTop: Spacing.md, backgroundColor: Colors.goldBg, borderRadius: Radius.md },
  sentenceHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  sentenceLabel: { ...Typography.labelLarge, color: Colors.goldAccent },
  refreshBtn: { ...Typography.bodySmall, color: Colors.primary, fontWeight: '600' },
  sentenceText: { ...Typography.bodyLarge, fontStyle: 'italic', lineHeight: 22, color: Colors.onSurface },
  sentenceError: { ...Typography.bodySmall, color: Colors.error },
  cacheHint: { ...Typography.labelSmall, color: Colors.goldAccent, marginTop: 6 },
});
