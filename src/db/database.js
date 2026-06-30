import * as SQLite from 'expo-sqlite';

let db = null;

export async function getDb() {
  if (!db) {
    db = await SQLite.openDatabaseAsync('lexicard.db');
  }
  return db;
}

export async function initDb() {
  const db = await getDb();
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS words (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT NOT NULL,
      meaning TEXT NOT NULL,
      sentence TEXT,
      sentence_updated_at INTEGER,
      created_at INTEGER DEFAULT (strftime('%s', 'now')),
      UNIQUE(word, meaning)
    );

    CREATE TABLE IF NOT EXISTS stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
      direction TEXT NOT NULL CHECK(direction IN ('w2m','m2w')),
      correct INTEGER DEFAULT 0,
      total INTEGER DEFAULT 0,
      UNIQUE(word_id, direction)
    );

    CREATE TABLE IF NOT EXISTS session_stats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      total INTEGER DEFAULT 0,
      correct INTEGER DEFAULT 0,
      best_streak INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    INSERT OR IGNORE INTO session_stats (id, total, correct, best_streak) VALUES (1, 0, 0, 0);
  `);
}

// ── Words ─────────────────────────────────────────────────────────────────────

export async function getAllWords() {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT w.*, 
            COALESCE(s1.correct,0) as correct_w2m, COALESCE(s1.total,0) as total_w2m,
            COALESCE(s2.correct,0) as correct_m2w, COALESCE(s2.total,0) as total_m2w
     FROM words w
     LEFT JOIN stats s1 ON s1.word_id = w.id AND s1.direction = 'w2m'
     LEFT JOIN stats s2 ON s2.word_id = w.id AND s2.direction = 'm2w'
     ORDER BY w.created_at DESC`
  );
}

export async function addWord(word, meaning) {
  const db = await getDb();
  try {
    const result = await db.runAsync(
      `INSERT INTO words (word, meaning) VALUES (?, ?)`,
      [word.trim(), meaning.trim()]
    );
    return { ok: true, id: result.lastInsertRowId };
  } catch (e) {
    if (e.message?.includes('UNIQUE')) return { ok: false, error: 'duplicate' };
    return { ok: false, error: e.message };
  }
}

export async function deleteWord(id) {
  const db = await getDb();
  await db.runAsync(`DELETE FROM words WHERE id = ?`, [id]);
}

export async function updateWordMeaning(id, meaning) {
  const db = await getDb();
  await db.runAsync(`UPDATE words SET meaning = ? WHERE id = ?`, [meaning, id]);
}

// ── Sentences ─────────────────────────────────────────────────────────────────

export async function storeSentence(wordId, sentence) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE words SET sentence = ?, sentence_updated_at = strftime('%s','now') WHERE id = ?`,
    [sentence, wordId]
  );
}

export async function getWordWithSentence(wordId) {
  const db = await getDb();
  return db.getFirstAsync(`SELECT * FROM words WHERE id = ?`, [wordId]);
}

// ── Stats ─────────────────────────────────────────────────────────────────────

export async function recordAnswer(wordId, direction, isCorrect) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO stats (word_id, direction, correct, total)
     VALUES (?, ?, ?, 1)
     ON CONFLICT(word_id, direction) DO UPDATE SET
       correct = correct + ?,
       total   = total + 1`,
    [wordId, direction, isCorrect ? 1 : 0, isCorrect ? 1 : 0]
  );
  await db.runAsync(
    `UPDATE session_stats SET total = total + 1, correct = correct + ? WHERE id = 1`,
    [isCorrect ? 1 : 0]
  );
}

export async function updateBestStreak(streak) {
  const db = await getDb();
  await db.runAsync(
    `UPDATE session_stats SET best_streak = MAX(best_streak, ?) WHERE id = 1`,
    [streak]
  );
}

export async function getGlobalStats() {
  const db = await getDb();
  return db.getFirstAsync(`SELECT * FROM session_stats WHERE id = 1`);
}

export async function getWeakWords(limit = 10) {
  const db = await getDb();
  return db.getAllAsync(
    `SELECT w.*,
            COALESCE(s1.correct + s2.correct, 0) as total_correct,
            COALESCE(s1.total   + s2.total,   0) as total_attempts
     FROM words w
     LEFT JOIN stats s1 ON s1.word_id = w.id AND s1.direction = 'w2m'
     LEFT JOIN stats s2 ON s2.word_id = w.id AND s2.direction = 'm2w'
     WHERE COALESCE(s1.total + s2.total, 0) > 0
     ORDER BY CAST(COALESCE(s1.correct + s2.correct, 0) AS REAL)
            / CAST(COALESCE(s1.total   + s2.total,   0) AS REAL) ASC
     LIMIT ?`,
    [limit]
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────

export async function getSetting(key) {
  const db = await getDb();
  const row = await db.getFirstAsync(`SELECT value FROM settings WHERE key = ?`, [key]);
  return row?.value ?? null;
}

export async function setSetting(key, value) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, value]
  );
}
