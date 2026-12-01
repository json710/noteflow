import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const defaultPath = fileURLToPath(new URL('../data/notes.db', import.meta.url));
export function openDatabase(path = process.env.DATABASE_PATH || defaultPath) {
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new Database(path);
  db.pragma('busy_timeout = 5000');
  db.pragma('journal_mode = WAL');
  db.exec(`CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, content TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'Uncategorized', is_favorite INTEGER NOT NULL DEFAULT 0 CHECK(is_favorite IN (0,1)), created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS notes_category_idx ON notes(category); CREATE INDEX IF NOT EXISTS notes_updated_idx ON notes(updated_at);`);
  return db;
}
