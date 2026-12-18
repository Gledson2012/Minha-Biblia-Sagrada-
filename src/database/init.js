const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { getConfiguredBibleVersions, importBibleVersion } = require('./loader');

function resolveDbPath() {
  if (process.env.DB_PATH) {
    return process.env.DB_PATH;
  }
  // No Vercel, /tmp é o único diretório gravável
  if (process.env.VERCEL) {
    return '/tmp/bible.db';
  }
  return path.join(__dirname, '../../data/bible.db');
}

let db = null;
let currentDbPath = null;

function getDb() {
  const targetPath = resolveDbPath();

  if (db && currentDbPath !== targetPath) {
    db.close();
    db = null;
  }

  if (!db) {
    const dbDir = path.dirname(targetPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }

    db = new Database(targetPath);
    currentDbPath = targetPath;
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
    db.pragma('foreign_keys = ON');
  }

  return db;
}

function initDb() {
  const database = getDb();

  // Bibles table (versions/translations)
  database.exec(`
    CREATE TABLE IF NOT EXISTS bibles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      language TEXT NOT NULL DEFAULT 'pt',
      testaments TEXT,
      copyright TEXT
    )
  `);

  // Books table
  database.exec(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bible_id TEXT NOT NULL,
      number INTEGER NOT NULL,
      testament TEXT NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      chapters_count INTEGER NOT NULL,
      FOREIGN KEY (bible_id) REFERENCES bibles(id)
    )
  `);

  // Chapters table
  database.exec(`
    CREATE TABLE IF NOT EXISTS chapters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bible_id TEXT NOT NULL,
      book_id INTEGER NOT NULL,
      number INTEGER NOT NULL,
      verses_count INTEGER NOT NULL,
      FOREIGN KEY (bible_id) REFERENCES bibles(id),
      FOREIGN KEY (book_id) REFERENCES books(id)
    )
  `);

  // Verses table
  database.exec(`
    CREATE TABLE IF NOT EXISTS verses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bible_id TEXT NOT NULL,
      book_id INTEGER NOT NULL,
      chapter_id INTEGER NOT NULL,
      number INTEGER NOT NULL,
      text TEXT NOT NULL,
      FOREIGN KEY (bible_id) REFERENCES bibles(id),
      FOREIGN KEY (book_id) REFERENCES books(id),
      FOREIGN KEY (chapter_id) REFERENCES chapters(id)
    )
  `);

  // FTS5 virtual table for full-text search
  database.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS verses_fts USING fts5(
      text,
      content='verses',
      content_rowid='id'
    )
  `);

  // Indexes for query performance
  database.exec(`
    CREATE INDEX IF NOT EXISTS idx_books_bible_id ON books(bible_id);
    CREATE INDEX IF NOT EXISTS idx_books_number ON books(number);
    CREATE INDEX IF NOT EXISTS idx_chapters_bible_id ON chapters(bible_id);
    CREATE INDEX IF NOT EXISTS idx_chapters_book_id ON chapters(book_id);
    CREATE INDEX IF NOT EXISTS idx_verses_bible_id ON verses(bible_id);
    CREATE INDEX IF NOT EXISTS idx_verses_book_id ON verses(book_id);
    CREATE INDEX IF NOT EXISTS idx_verses_chapter_id ON verses(chapter_id);
    CREATE INDEX IF NOT EXISTS idx_verses_number ON verses(number);
  `);

  // Seed data before creating FTS5 triggers for fastest bulk import,
  // then rebuild the FTS5 index once in bulk.
  const seededNow = seedData(database);

  // Keep FTS5 in sync for future mutations
  database.exec(`
    CREATE TRIGGER IF NOT EXISTS verses_fts_insert AFTER INSERT ON verses BEGIN
      INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
    END;
    CREATE TRIGGER IF NOT EXISTS verses_fts_delete AFTER DELETE ON verses BEGIN
      INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
    END;
    CREATE TRIGGER IF NOT EXISTS verses_fts_update AFTER UPDATE ON verses BEGIN
      INSERT INTO verses_fts(verses_fts, rowid, text) VALUES('delete', old.id, old.text);
      INSERT INTO verses_fts(rowid, text) VALUES (new.id, new.text);
    END;
  `);

  if (seededNow) {
    database.exec("INSERT INTO verses_fts(verses_fts) VALUES('rebuild')");
  }
}

function seedData(database) {
  const existingRows = database.prepare('SELECT id FROM bibles').all();
  let existingIds = new Set(existingRows.map((row) => row.id));

  if (existingIds.size > 0) {
    // Automatically upgrade legacy databases that still contain placeholder verses
    const legacyPlaceholders = database.prepare(
      "SELECT COUNT(*) as count FROM verses WHERE text LIKE '%Texto bíblico da versão Almeida Corrigida Fiel.%'"
    ).get();

    if (legacyPlaceholders.count > 0) {
      const clearLegacy = database.transaction(() => {
        database.exec(`
          DELETE FROM verses;
          DELETE FROM chapters;
          DELETE FROM books;
          DELETE FROM bibles;
          DELETE FROM sqlite_sequence WHERE name IN ('books', 'chapters', 'verses');
        `);
      });
      clearLegacy();
      existingIds = new Set();
    }
  }

  const configuredVersions = getConfiguredBibleVersions();
  let importedAny = false;

  for (const version of configuredVersions) {
    if (!existingIds.has(version.id)) {
      importBibleVersion(database, version);
      importedAny = true;
    }
  }

  return importedAny;
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
    currentDbPath = null;
  }
}

module.exports = { getDb, initDb, closeDb, resolveDbPath };
