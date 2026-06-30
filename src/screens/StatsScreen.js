import React, { useState, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getAllWords, getGlobalStats } from '../db/database';
import { Card, SectionLabel, StatBox, MiniBar, Divider, EmptyState } from '../components/ui';
import { Colors, Typography, Spacing, Radius } from '../utils/theme';

export default function StatsScreen() {
  const [globalStats, setGlobalStats] = useState(null);
  const [wordStats, setWordStats]   = useState([]);

  useFocusEffect(useCallback(() => {
    (async () => {
      const [gs, words] = await Promise.all([getGlobalStats(), getAllWords()]);
      setGlobalStats(gs);
      const withStats = words
        .filter(w => (w.total_w2m + w.total_m2w) > 0)
        .map(w => ({
          ...w,
          totalAttempts: w.total_w2m + w.total_m2w,
          totalCorrect:  w.correct_w2m + w.correct_m2w,
          pct: Math.round(((w.correct_w2m + w.correct_m2w) / (w.total_w2m + w.total_m2w)) * 100),
        }))
        .sort((a, b) => a.pct - b.pct);
      setWordStats(withStats);
    })();
  }, []));

  const totalAcc = globalStats?.total
    ? Math.round((globalStats.correct / globalStats.total) * 100)
    : null;

  const renderWordStat = useCallback(({ item }) => {
    const color = item.pct >= 80 ? Colors.correct : item.pct >= 50 ? Colors.goldAccent : Colors.wrong;
    return (
      <View style={styles.statRow}>
        <View style={styles.statWordCol}>
          <Text style={styles.statWord}>{item.word}</Text>
          <MiniBar pct={item.pct} color={color} />
        </View>
        <Text style={styles.statAttempts}>{item.totalCorrect}/{item.totalAttempts}</Text>
        <Text style={[styles.statPct, { color }]}>{item.pct}%</Text>
      </View>
    );
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Global stats */}
      <SectionLabel label="Overall" />
      <View style={styles.statBoxRow}>
        <StatBox value={globalStats?.total ?? 0}       label="Answered"     color={Colors.primary} />
        <StatBox value={totalAcc !== null ? `${totalAcc}%` : '—'} label="Accuracy" color={Colors.correct} />
        <StatBox value={globalStats?.best_streak ?? 0} label="Best streak"  color={Colors.goldAccent} />
      </View>

      <Divider style={{ marginVertical: Spacing.lg }} />

      {/* Per word */}
      <SectionLabel label="Per-word performance" />
      {wordStats.length === 0
        ? <EmptyState icon="📊" title="No data yet" subtitle="Complete a quiz session to see per-word stats here." />
        : wordStats.map(item => (
            <View key={item.id}>
              {renderWordStat({ item })}
              <Divider />
            </View>
          ))
      }
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen:      { flex: 1, backgroundColor: Colors.background },
  content:     { padding: Spacing.lg, paddingBottom: 90 },
  statBoxRow:  { flexDirection: 'row', marginBottom: Spacing.lg },
  statRow:     { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.sm, backgroundColor: Colors.surface },
  statWordCol: { flex: 1, paddingRight: Spacing.md, gap: 5 },
  statWord:    { ...Typography.titleMedium },
  statAttempts:{ ...Typography.bodySmall, minWidth: 36, textAlign: 'right', marginRight: Spacing.sm },
  statPct:     { ...Typography.labelLarge, minWidth: 38, textAlign: 'right' },
});
