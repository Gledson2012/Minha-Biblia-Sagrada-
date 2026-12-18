const request = require('supertest');
const path = require('path');
const fs = require('fs');

const TEST_DB_PATH = path.join(__dirname, 'test.db');

let app;
let dbModule;
let middlewareModule;

function removeDbFiles(dbPath) {
  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${dbPath}${suffix}`;
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

beforeAll(() => {
  process.env.NODE_ENV = 'test';
  process.env.DB_PATH = TEST_DB_PATH;
  removeDbFiles(TEST_DB_PATH);

  jest.resetModules();

  dbModule = require('../src/database/init');
  middlewareModule = require('../src/middleware');
  dbModule.initDb();
  app = require('../src/index');
});

afterAll(() => {
  if (middlewareModule) {
    middlewareModule.closeCache();
  }
  if (dbModule) {
    dbModule.closeDb();
  }
  removeDbFiles(TEST_DB_PATH);
  delete process.env.DB_PATH;
});

describe('Database Path Resolution', () => {
  let savedEnv;

  beforeEach(() => {
    savedEnv = { ...process.env };
  });

  afterEach(() => {
    process.env = savedEnv;
  });

  test('respects DB_PATH over VERCEL and NODE_ENV', () => {
    process.env.DB_PATH = '/custom/path/bible.db';
    process.env.VERCEL = '1';
    process.env.NODE_ENV = 'production';
    expect(dbModule.resolveDbPath()).toBe('/custom/path/bible.db');
  });

  test('uses /tmp/bible.db only when VERCEL is set', () => {
    delete process.env.DB_PATH;
    process.env.VERCEL = '1';
    expect(dbModule.resolveDbPath()).toBe('/tmp/bible.db');
  });

  test('keeps data/bible.db in non-Vercel production (Docker/Render/Fly)', () => {
    delete process.env.DB_PATH;
    delete process.env.VERCEL;
    process.env.NODE_ENV = 'production';
    expect(dbModule.resolveDbPath()).toMatch(/data[/\\]bible\.db$/);
  });
});

describe('Health Endpoint & Security Headers', () => {
  test('GET /api/v1/health returns ok with full ACF verse count and no-store', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.version).toBe('2.0.0');
    expect(res.body.database).toBeDefined();
    expect(res.body.database.connected).toBe(true);
    expect(res.body.database.versesCount).toBe(31106);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  test('GET /api/v1/health is not cached across requests', async () => {
    const res1 = await request(app).get('/api/v1/health');
    await new Promise((resolve) => setTimeout(resolve, 15));
    const res2 = await request(app).get('/api/v1/health');
    expect(res1.body.timestamp).not.toBe(res2.body.timestamp);
  });

  test('GET /swagger.json exposes OpenAPI spec including /api/v1/health', async () => {
    const res = await request(app).get('/swagger.json');
    expect(res.statusCode).toBe(200);
    expect(res.body.openapi).toBe('3.0.0');
    expect(res.body.paths['/api/v1/health']).toBeDefined();
    expect(res.body.paths['/api/v1/books']).toBeDefined();
  });
});

describe('Bibles Endpoint', () => {
  test('GET /api/v1/bibles returns list', async () => {
    const res = await request(app).get('/api/v1/bibles');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('success');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  test('GET /api/v1/bibles/almeida returns details', async () => {
    const res = await request(app).get('/api/v1/bibles/almeida');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.id).toBe('almeida');
    expect(res.body.data.name).toBe('Almeida Corrigida Fiel');
  });

  test('GET /api/v1/bibles/nonexistent returns 404', async () => {
    const res = await request(app).get('/api/v1/bibles/nonexistent');
    expect(res.statusCode).toBe(404);
  });
});

describe('Books Endpoint', () => {
  test('GET /api/v1/books returns paginated list', async () => {
    const res = await request(app).get('/api/v1/books');
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('success');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.meta).toBeDefined();
    expect(res.body.meta.total).toBe(66);
  });

  test('GET /api/v1/books?testament=Novo Testamento filters correctly', async () => {
    const res = await request(app).get('/api/v1/books?testament=Novo Testamento');
    expect(res.statusCode).toBe(200);
    expect(res.body.meta.total).toBe(27);
    res.body.data.forEach((book) => {
      expect(book.testament).toBe('Novo Testamento');
    });
  });

  test('GET /api/v1/books with pagination', async () => {
    const res = await request(app).get('/api/v1/books?limit=10&offset=20');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBeLessThanOrEqual(10);
    expect(res.body.meta.page).toBe(3);
  });

  test('GET /api/v1/books returns 400 for invalid query params (Zod v4)', async () => {
    const cases = [
      '/api/v1/books?limit=abc',
      '/api/v1/books?limit=0',
      '/api/v1/books?limit=500',
      '/api/v1/books?offset=-5',
      '/api/v1/books?testament=Invalido'
    ];

    for (const url of cases) {
      const res = await request(app).get(url);
      expect(res.statusCode).toBe(400);
      expect(res.body.status).toBe('error');
    }
  });

  test('GET /api/v1/books/1 returns Genesis', async () => {
    const res = await request(app).get('/api/v1/books/1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.name).toBe('Gênesis');
  });

  test('GET /api/v1/books/abc returns 400', async () => {
    const res = await request(app).get('/api/v1/books/abc');
    expect(res.statusCode).toBe(400);
  });
});

describe('Chapters Endpoint', () => {
  test('GET /api/v1/chapters?bookId=1 returns 50 chapters', async () => {
    const res = await request(app).get('/api/v1/chapters?bookId=1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBe(50);
  });

  test('GET /api/v1/chapters without bookId returns 400', async () => {
    const res = await request(app).get('/api/v1/chapters');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/chapters?bookId=abc returns 400', async () => {
    const res = await request(app).get('/api/v1/chapters?bookId=abc');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/chapters/1 returns chapter with 31 verses', async () => {
    const res = await request(app).get('/api/v1/chapters/1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verses.length).toBe(31);
  });

  test('GET /api/v1/chapters/invalid returns 400', async () => {
    const res = await request(app).get('/api/v1/chapters/invalid');
    expect(res.statusCode).toBe(400);
  });
});

describe('Verses Endpoint', () => {
  test('GET /api/v1/verses?bookId=1&chapter=1&verse=1 returns Genesis 1:1', async () => {
    const res = await request(app).get('/api/v1/verses?bookId=1&chapter=1&verse=1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verses[0].text).toContain('No princípio criou Deus');
  });

  test('GET /api/v1/verses?bookId=43&chapter=3&verse=16 returns João 3:16', async () => {
    const res = await request(app).get('/api/v1/verses?bookId=43&chapter=3&verse=16');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verses[0].text).toContain('Porque Deus amou o mundo');
  });

  test('GET /api/v1/verses supports verseEnd range', async () => {
    const res = await request(app).get('/api/v1/verses?bookId=1&chapter=1&verse=1&verseEnd=3');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verses.map((v) => v.number)).toEqual([1, 2, 3]);
  });

  test('GET /api/v1/verses with verseEnd without verse returns 400', async () => {
    const res = await request(app).get('/api/v1/verses?bookId=1&chapter=1&verseEnd=3');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/verses with verseEnd < verse returns 400', async () => {
    const res = await request(app).get('/api/v1/verses?bookId=1&chapter=1&verse=5&verseEnd=2');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/verses without bookId returns 400', async () => {
    const res = await request(app).get('/api/v1/verses');
    expect(res.statusCode).toBe(400);
  });
});

describe('Reference Endpoint', () => {
  test('GET /api/v1/reference/Joao/3/16 returns João 3:16', async () => {
    const res = await request(app).get('/api/v1/reference/Joao/3/16');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.book.number).toBe(43);
    expect(res.body.data.verse.text).toContain('Porque Deus amou o mundo');
  });

  test('GET /api/v1/reference/Genesis/1/1 returns Gênesis 1:1', async () => {
    const res = await request(app).get('/api/v1/reference/Genesis/1/1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verse.text).toContain('No princípio criou Deus');
  });

  test('GET /api/v1/reference/Salmos/23/1 returns Salmo 23:1', async () => {
    const res = await request(app).get('/api/v1/reference/Salmos/23/1');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verse.text).toContain('O Senhor é o meu pastor');
  });

  test('disambiguates Jó (18) vs Jo/João (43)', async () => {
    const joAccented = await request(app).get(`/api/v1/reference/${encodeURIComponent('Jó')}/1/1`);
    expect(joAccented.statusCode).toBe(200);
    expect(joAccented.body.data.book.number).toBe(18);
    expect(joAccented.body.data.book.name).toBe('Jó');

    const jobEnglish = await request(app).get('/api/v1/reference/Job/1/1');
    expect(jobEnglish.statusCode).toBe(200);
    expect(jobEnglish.body.data.book.number).toBe(18);

    const joAbbrev = await request(app).get('/api/v1/reference/Jo/3/16');
    expect(joAbbrev.statusCode).toBe(200);
    expect(joAbbrev.body.data.book.number).toBe(43);
    expect(joAbbrev.body.data.book.name).toBe('João');
  });

  test('resolves 1 Timóteo, 2 Timóteo, and Cantares properly', async () => {
    const tim1 = await request(app).get('/api/v1/reference/1-timoteo/1/1');
    expect(tim1.statusCode).toBe(200);
    expect(tim1.body.data.book.number).toBe(54);

    const tim2 = await request(app).get('/api/v1/reference/2-timoteo/3/16');
    expect(tim2.statusCode).toBe(200);
    expect(tim2.body.data.book.number).toBe(55);
    expect(tim2.body.data.verse.text).toContain('Escritura');

    const cant = await request(app).get('/api/v1/reference/Cantares/1/1');
    expect(cant.statusCode).toBe(200);
    expect(cant.body.data.book.number).toBe(22);
  });

  test('GET /api/v1/reference/Joao/3 returns entire chapter', async () => {
    const res = await request(app).get('/api/v1/reference/Joao/3');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data.verses)).toBe(true);
    expect(res.body.data.verses.length).toBe(36);
    expect(res.body.data.book.chapters_count).toBe(21);
  });

  test('GET /api/v1/reference/Joao/3/16-18 returns verse range', async () => {
    const res = await request(app).get('/api/v1/reference/Joao/3/16-18');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.book.number).toBe(43);
    expect(res.body.data.chapter).toBe(3);
    expect(res.body.data.verse).toBeUndefined();
    expect(res.body.data.verses.map((v) => v.number)).toEqual([16, 17, 18]);
    expect(res.body.data.verses[0].text).toContain('Porque Deus amou o mundo');
  });

  test('GET /api/v1/reference/Joao/3/16-16 returns single-element range', async () => {
    const res = await request(app).get('/api/v1/reference/Joao/3/16-16');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.verses.map((v) => v.number)).toEqual([16]);
  });

  test('reference range error cases and empty bibleId return 400/404', async () => {
    const reversedRange = await request(app).get('/api/v1/reference/Joao/3/18-16');
    expect(reversedRange.statusCode).toBe(400);

    const zeroRange = await request(app).get('/api/v1/reference/Joao/3/0-5');
    expect(zeroRange.statusCode).toBe(400);

    const malformedRange = await request(app).get('/api/v1/reference/Joao/3/16-abc');
    expect(malformedRange.statusCode).toBe(400);

    const outOfBoundsRange = await request(app).get('/api/v1/reference/Joao/3/900-905');
    expect(outOfBoundsRange.statusCode).toBe(404);

    const emptyBibleId = await request(app).get('/api/v1/reference/Joao/3/16?bibleId=');
    expect(emptyBibleId.statusCode).toBe(400);
  });

  test('error cases return clean 400/404 without double-send crash', async () => {
    const badBook = await request(app).get('/api/v1/reference/InvalidBook/1/1');
    expect(badBook.statusCode).toBe(404);

    const badChapter = await request(app).get('/api/v1/reference/Joao/abc/1');
    expect(badChapter.statusCode).toBe(400);

    const missingChapter = await request(app).get('/api/v1/reference/Joao/999');
    expect(missingChapter.statusCode).toBe(404);

    const badVerse = await request(app).get('/api/v1/reference/Joao/3/0');
    expect(badVerse.statusCode).toBe(400);

    const missingVerse = await request(app).get('/api/v1/reference/Joao/3/999');
    expect(missingVerse.statusCode).toBe(404);
  });
});

describe('Random Verse Endpoint', () => {
  test('GET /api/v1/random-verse returns a verse and is not cached', async () => {
    const texts = new Set();
    for (let i = 0; i < 5; i++) {
      const res = await request(app).get('/api/v1/random-verse');
      expect(res.statusCode).toBe(200);
      expect(res.body.data.text).toBeDefined();
      expect(res.body.data.book_name).toBeDefined();
      expect(res.headers['cache-control']).toBe('no-store');
      texts.add(`${res.body.data.book_id}:${res.body.data.chapter_number}:${res.body.data.verse_number}`);
    }
    expect(texts.size).toBeGreaterThan(1);
  });

  test('GET /api/v1/random-verse?testament=Novo Testamento filters correctly', async () => {
    const res = await request(app).get('/api/v1/random-verse?testament=Novo Testamento');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.testament).toBe('Novo Testamento');
  });

  test('GET /api/v1/random-verse with invalid testament returns 400', async () => {
    const res = await request(app).get('/api/v1/random-verse?testament=Invalido');
    expect(res.statusCode).toBe(400);
  });
});

describe('Verse of the Day Endpoint', () => {
  test('GET /api/v1/verse-of-the-day returns a real deterministic verse', async () => {
    const res1 = await request(app).get('/api/v1/verse-of-the-day');
    const res2 = await request(app).get('/api/v1/verse-of-the-day');
    expect(res1.statusCode).toBe(200);
    expect(res1.body.data.text).toBeDefined();
    expect(res1.body.data.text).not.toContain('Texto bíblico da versão');
    expect(res1.body.data).toEqual(res2.body.data);
  });

  test('GET /api/v1/verse-of-the-day?bibleId=nonexistent returns 404', async () => {
    const res = await request(app).get('/api/v1/verse-of-the-day?bibleId=nonexistent');
    expect(res.statusCode).toBe(404);
  });
});

describe('Search Endpoint', () => {
  test('GET /api/v1/search?q=Deus returns results', async () => {
    const res = await request(app).get('/api/v1/search?q=Deus');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.meta.query).toBe('Deus');
  });

  test('GET /api/v1/search?q=amor returns results', async () => {
    const res = await request(app).get('/api/v1/search?q=amor');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  test('GET /api/v1/search handles FTS5 special characters safely without 500', async () => {
    const specialQueries = ['"Deus"', 'Deus -mundo', 'NOT', '(amor)', 'Deus*', '100%'];
    for (const q of specialQueries) {
      const res = await request(app).get('/api/v1/search').query({ q });
      expect(res.statusCode).toBe(200);
      expect(res.body.status).toBe('success');
      expect(Array.isArray(res.body.data)).toBe(true);
    }
  });

  test('GET /api/v1/search without q returns 400', async () => {
    const res = await request(app).get('/api/v1/search');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/search with invalid limit returns 400', async () => {
    const res = await request(app).get('/api/v1/search?q=Deus&limit=0');
    expect(res.statusCode).toBe(400);
  });

  test('GET /api/v1/search?q=Deus&limit=5&offset=0 has pagination', async () => {
    const res = await request(app).get('/api/v1/search?q=Deus&limit=5&offset=0');
    expect(res.statusCode).toBe(200);
    expect(res.body.data.length).toBeLessThanOrEqual(5);
    expect(res.body.meta.page).toBe(1);
  });

  test('GET /api/v1/search filters by bookId (FTS5 and LIKE fallback)', async () => {
    const ftsRes = await request(app).get('/api/v1/search?q=pastor&bookId=19');
    expect(ftsRes.statusCode).toBe(200);
    expect(ftsRes.body.data.length).toBeGreaterThan(0);
    ftsRes.body.data.forEach((v) => {
      expect(v.book_id).toBe(19);
      expect(v.book_name).toBe('Salmos');
    });

    // Substring query forces LIKE fallback
    const likeRes = await request(app).get('/api/v1/search?q=princíp&bookId=1');
    expect(likeRes.statusCode).toBe(200);
    expect(likeRes.body.data.length).toBeGreaterThan(0);
    likeRes.body.data.forEach((v) => {
      expect(v.book_id).toBe(1);
    });
  });

  test('GET /api/v1/search filters by testament (FTS5 and LIKE fallback)', async () => {
    const ftsRes = await request(app)
      .get('/api/v1/search')
      .query({ q: 'amor', testament: 'Novo Testamento', limit: 25 });
    expect(ftsRes.statusCode).toBe(200);
    expect(ftsRes.body.data.length).toBeGreaterThan(0);
    ftsRes.body.data.forEach((v) => {
      expect(v.testament).toBe('Novo Testamento');
    });

    const likeRes = await request(app)
      .get('/api/v1/search')
      .query({ q: 'princíp', testament: 'Antigo Testamento', limit: 25 });
    expect(likeRes.statusCode).toBe(200);
    expect(likeRes.body.data.length).toBeGreaterThan(0);
    likeRes.body.data.forEach((v) => {
      expect(v.testament).toBe('Antigo Testamento');
    });

    // Conflicting bookId (Gênesis = AT) + Novo Testamento yields empty result
    const conflictRes = await request(app)
      .get('/api/v1/search')
      .query({ q: 'Deus', bookId: 1, testament: 'Novo Testamento' });
    expect(conflictRes.statusCode).toBe(200);
    expect(conflictRes.body.meta.total).toBe(0);
    expect(conflictRes.body.data).toEqual([]);
  });

  test('GET /api/v1/search returns 400 for invalid bookId or testament', async () => {
    const badBook = await request(app).get('/api/v1/search?q=Deus&bookId=abc');
    expect(badBook.statusCode).toBe(400);

    const badTestament = await request(app).get('/api/v1/search?q=Deus&testament=Invalido');
    expect(badTestament.statusCode).toBe(400);
  });
});

describe('Multi-Version Manifest Loader', () => {
  test('getConfiguredBibleVersions merges optional versions.json entries', () => {
    const os = require('os');
    const { getConfiguredBibleVersions } = require('../src/database/loader');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bibles-manifest-'));

    try {
      const acfPath = path.join(__dirname, '../data/bibles/pt_acf.json');
      fs.writeFileSync(
        path.join(tmpDir, 'versions.json'),
        JSON.stringify([
          {
            id: 'almeida-alt',
            name: 'Almeida Alternativa',
            language: 'pt',
            file: acfPath
          }
        ])
      );

      const versions = getConfiguredBibleVersions(tmpDir);
      expect(versions.map((v) => v.id)).toEqual(['almeida', 'almeida-alt']);
      expect(versions[1].datasetPath).toBe(acfPath);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe('ACF Dataset Integrity', () => {
  test('contains all 66 books, 1189 chapters, 31106 real verses, and zero placeholders', () => {
    const db = dbModule.getDb();
    const booksCount = db.prepare('SELECT COUNT(*) as count FROM books').get().count;
    const chaptersCount = db.prepare('SELECT COUNT(*) as count FROM chapters').get().count;
    const versesCount = db.prepare('SELECT COUNT(*) as count FROM verses').get().count;
    const placeholders = db.prepare(
      "SELECT COUNT(*) as count FROM verses WHERE text LIKE '%Texto bíblico da versão%'"
    ).get().count;

    expect(booksCount).toBe(66);
    expect(chaptersCount).toBe(1189);
    expect(versesCount).toBe(31106);
    expect(placeholders).toBe(0);
  });

  test('Salmos 119 has 176 verses and authentic ACF text at verse 105', () => {
    const db = dbModule.getDb();
    const verses = db.prepare(`
      SELECT v.number, v.text
      FROM verses v
      JOIN chapters c ON v.chapter_id = c.id
      JOIN books b ON c.book_id = b.id
      WHERE b.name = 'Salmos' AND c.number = 119
      ORDER BY v.number
    `).all();

    expect(verses.length).toBe(176);
    expect(verses[104].number).toBe(105);
    expect(verses[104].text).toContain('Lâmpada para os meus pés');
  });

  test('Provérbios 3 has 35 unique verse numbers', () => {
    const db = dbModule.getDb();
    const verses = db.prepare(`
      SELECT v.number, v.text
      FROM verses v
      JOIN chapters c ON v.chapter_id = c.id
      JOIN books b ON c.book_id = b.id
      WHERE b.name = 'Provérbios' AND c.number = 3
      ORDER BY v.number
    `).all();

    expect(verses.length).toBe(35);
    const numbers = verses.map((v) => v.number);
    expect(numbers.length).toBe(new Set(numbers).size);
  });
});

describe('404 Handler', () => {
  test('GET /nonexistent returns 404', async () => {
    const res = await request(app).get('/nonexistent');
    expect(res.statusCode).toBe(404);
  });
});

describe('Root Endpoint', () => {
  test('GET / returns API info', async () => {
    const res = await request(app).get('/');
    expect(res.statusCode).toBe(200);
    expect(res.body.name).toBe('Bíblia Sagrada API');
    expect(res.body.version).toBe('2.0.0');
    expect(res.body.endpoints.reference).toBeDefined();
  });
});
