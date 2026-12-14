import { Database } from "bun:sqlite";
import { resolve } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { eq } from "drizzle-orm";
import { DEFAULT_UNDERCOVER_WORDS } from "@gemoji/game-undercover/words";
import { DEFAULT_RANDOM_WORDS } from "@gemoji/shared/words";
import * as schema from "./schema";

const DEFAULT_DB_PATH = resolve(import.meta.dir, "../../gemoji.sqlite");
const DB_PATH =
  process.env.DATABASE_PATH ??
  (process.env.NODE_ENV === "test" ? ":memory:" : DEFAULT_DB_PATH);

export const sqlite = new Database(DB_PATH, { create: true });
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS word_pairs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word_a TEXT NOT NULL,
    word_b TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'id',
    is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(word_a, word_b, language)
  );

  CREATE TABLE IF NOT EXISTS random_words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'id',
    is_active INTEGER NOT NULL DEFAULT 1,
    UNIQUE(word, language)
  );

  CREATE TABLE IF NOT EXISTS match_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id TEXT NOT NULL,
    player_count INTEGER NOT NULL,
    duration_sec INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

export const db = drizzle(sqlite, { schema });

export function seedDefaultWordsIfEmpty(): number {
  const existingRows = sqlite
    .query("SELECT id, word_a as wordA, word_b as wordB FROM word_pairs WHERE language = 'id'")
    .all() as Array<{ id: number; wordA: string; wordB: string }>;

  const desiredKeys = new Set(
    DEFAULT_UNDERCOVER_WORDS.map((p) => `${p.wordA}::${p.wordB}`),
  );
  const existingKeys = new Set(existingRows.map((r) => `${r.wordA}::${r.wordB}`));

  const needsSync =
    existingRows.length !== DEFAULT_UNDERCOVER_WORDS.length ||
    existingRows.some((r) => !desiredKeys.has(`${r.wordA}::${r.wordB}`)) ||
    DEFAULT_UNDERCOVER_WORDS.some((p) => !existingKeys.has(`${p.wordA}::${p.wordB}`));

  if (!needsSync) return existingRows.length;

  const del = sqlite.prepare("DELETE FROM word_pairs WHERE language = 'id'");
  const insert = sqlite.prepare(
    "INSERT OR IGNORE INTO word_pairs (word_a, word_b, language, is_active) VALUES (?, ?, 'id', 1)",
  );
  const tx = sqlite.transaction(() => {
    del.run();
    for (const pair of DEFAULT_UNDERCOVER_WORDS) {
      insert.run(pair.wordA, pair.wordB);
    }
  });
  tx();

  const after = sqlite.query("SELECT COUNT(*) as count FROM word_pairs").get() as { count: number };
  return after.count;
}

export function pickLibraryWordPairFromDb(usedKeys: Set<string>): { wordA: string; wordB: string } | null {
  const rows = db
    .select({ wordA: schema.wordPairs.wordA, wordB: schema.wordPairs.wordB })
    .from(schema.wordPairs)
    .where(eq(schema.wordPairs.isActive, true))
    .all();

  if (rows.length === 0) return null;

  const normalize = (w: string) => w.trim().toLowerCase().replace(/\s+/g, " ");
  const unused = rows.filter((r) => !usedKeys.has(`${normalize(r.wordA)}::${normalize(r.wordB)}`));
  const source = unused.length > 0 ? unused : rows;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? null;
}

export function seedRandomWordsIfEmpty(): number {
  const existing = sqlite.query("SELECT COUNT(*) as count FROM random_words").get() as {
    count: number;
  };
  if (existing.count > 0) return existing.count;

  const insert = sqlite.prepare(
    "INSERT OR IGNORE INTO random_words (word, language, is_active) VALUES (?, 'id', 1)",
  );
  const tx = sqlite.transaction(() => {
    for (const word of DEFAULT_RANDOM_WORDS) {
      insert.run(word);
    }
  });
  tx();

  const after = sqlite.query("SELECT COUNT(*) as count FROM random_words").get() as {
    count: number;
  };
  return after.count;
}

export function getAllRandomWordsFromDb(): string[] {
  const rows = db
    .select({ word: schema.randomWords.word })
    .from(schema.randomWords)
    .where(eq(schema.randomWords.isActive, true))
    .all();
  return rows.map((r) => r.word);
}
