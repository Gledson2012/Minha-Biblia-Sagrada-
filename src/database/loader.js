const fs = require('fs');
const path = require('path');

// Canonical metadata for the 66 books in Portuguese (ACF)
const CANONICAL_BOOKS = [
  // Old Testament (1..39)
  { number: 1, testament: 'Antigo Testamento', name: 'Gênesis', short_name: 'Gn' },
  { number: 2, testament: 'Antigo Testamento', name: 'Êxodo', short_name: 'Ex' },
  { number: 3, testament: 'Antigo Testamento', name: 'Levítico', short_name: 'Lv' },
  { number: 4, testament: 'Antigo Testamento', name: 'Números', short_name: 'Nm' },
  { number: 5, testament: 'Antigo Testamento', name: 'Deuteronômio', short_name: 'Dt' },
  { number: 6, testament: 'Antigo Testamento', name: 'Josué', short_name: 'Js' },
  { number: 7, testament: 'Antigo Testamento', name: 'Juízes', short_name: 'Jz' },
  { number: 8, testament: 'Antigo Testamento', name: 'Rute', short_name: 'Rt' },
  { number: 9, testament: 'Antigo Testamento', name: '1 Samuel', short_name: '1Sm' },
  { number: 10, testament: 'Antigo Testamento', name: '2 Samuel', short_name: '2Sm' },
  { number: 11, testament: 'Antigo Testamento', name: '1 Reis', short_name: '1Rs' },
  { number: 12, testament: 'Antigo Testamento', name: '2 Reis', short_name: '2Rs' },
  { number: 13, testament: 'Antigo Testamento', name: '1 Crônicas', short_name: '1Cr' },
  { number: 14, testament: 'Antigo Testamento', name: '2 Crônicas', short_name: '2Cr' },
  { number: 15, testament: 'Antigo Testamento', name: 'Esdras', short_name: 'Ed' },
  { number: 16, testament: 'Antigo Testamento', name: 'Neemias', short_name: 'Ne' },
  { number: 17, testament: 'Antigo Testamento', name: 'Ester', short_name: 'Et' },
  { number: 18, testament: 'Antigo Testamento', name: 'Jó', short_name: 'Jó' },
  { number: 19, testament: 'Antigo Testamento', name: 'Salmos', short_name: 'Sl' },
  { number: 20, testament: 'Antigo Testamento', name: 'Provérbios', short_name: 'Pv' },
  { number: 21, testament: 'Antigo Testamento', name: 'Eclesiastes', short_name: 'Ec' },
  { number: 22, testament: 'Antigo Testamento', name: 'Cântico dos Cânticos', short_name: 'Ct' },
  { number: 23, testament: 'Antigo Testamento', name: 'Isaías', short_name: 'Is' },
  { number: 24, testament: 'Antigo Testamento', name: 'Jeremias', short_name: 'Jr' },
  { number: 25, testament: 'Antigo Testamento', name: 'Lamentações', short_name: 'Lm' },
  { number: 26, testament: 'Antigo Testamento', name: 'Ezequiel', short_name: 'Ez' },
  { number: 27, testament: 'Antigo Testamento', name: 'Daniel', short_name: 'Dn' },
  { number: 28, testament: 'Antigo Testamento', name: 'Oseias', short_name: 'Os' },
  { number: 29, testament: 'Antigo Testamento', name: 'Joel', short_name: 'Jl' },
  { number: 30, testament: 'Antigo Testamento', name: 'Amós', short_name: 'Am' },
  { number: 31, testament: 'Antigo Testamento', name: 'Obadias', short_name: 'Ob' },
  { number: 32, testament: 'Antigo Testamento', name: 'Jonas', short_name: 'Jn' },
  { number: 33, testament: 'Antigo Testamento', name: 'Miqueias', short_name: 'Mq' },
  { number: 34, testament: 'Antigo Testamento', name: 'Naum', short_name: 'Na' },
  { number: 35, testament: 'Antigo Testamento', name: 'Habacuque', short_name: 'Hc' },
  { number: 36, testament: 'Antigo Testamento', name: 'Sofonias', short_name: 'Sf' },
  { number: 37, testament: 'Antigo Testamento', name: 'Ageu', short_name: 'Ag' },
  { number: 38, testament: 'Antigo Testamento', name: 'Zacarias', short_name: 'Zc' },
  { number: 39, testament: 'Antigo Testamento', name: 'Malaquias', short_name: 'Ml' },
  // New Testament (40..66)
  { number: 40, testament: 'Novo Testamento', name: 'Mateus', short_name: 'Mt' },
  { number: 41, testament: 'Novo Testamento', name: 'Marcos', short_name: 'Mc' },
  { number: 42, testament: 'Novo Testamento', name: 'Lucas', short_name: 'Lc' },
  { number: 43, testament: 'Novo Testamento', name: 'João', short_name: 'Jo' },
  { number: 44, testament: 'Novo Testamento', name: 'Atos dos Apóstolos', short_name: 'At' },
  { number: 45, testament: 'Novo Testamento', name: 'Romanos', short_name: 'Rm' },
  { number: 46, testament: 'Novo Testamento', name: '1 Coríntios', short_name: '1Co' },
  { number: 47, testament: 'Novo Testamento', name: '2 Coríntios', short_name: '2Co' },
  { number: 48, testament: 'Novo Testamento', name: 'Gálatas', short_name: 'Gl' },
  { number: 49, testament: 'Novo Testamento', name: 'Efésios', short_name: 'Ef' },
  { number: 50, testament: 'Novo Testamento', name: 'Filipenses', short_name: 'Fp' },
  { number: 51, testament: 'Novo Testamento', name: 'Colossenses', short_name: 'Cl' },
  { number: 52, testament: 'Novo Testamento', name: '1 Tessalonicenses', short_name: '1Ts' },
  { number: 53, testament: 'Novo Testamento', name: '2 Tessalonicenses', short_name: '2Ts' },
  { number: 54, testament: 'Novo Testamento', name: '1 Timóteo', short_name: '1Tm' },
  { number: 55, testament: 'Novo Testamento', name: '2 Timóteo', short_name: '2Tm' },
  { number: 56, testament: 'Novo Testamento', name: 'Tito', short_name: 'Tt' },
  { number: 57, testament: 'Novo Testamento', name: 'Filemom', short_name: 'Fm' },
  { number: 58, testament: 'Novo Testamento', name: 'Hebreus', short_name: 'Hb' },
  { number: 59, testament: 'Novo Testamento', name: 'Tiago', short_name: 'Tg' },
  { number: 60, testament: 'Novo Testamento', name: '1 Pedro', short_name: '1Pe' },
  { number: 61, testament: 'Novo Testamento', name: '2 Pedro', short_name: '2Pe' },
  { number: 62, testament: 'Novo Testamento', name: '1 João', short_name: '1Jo' },
  { number: 63, testament: 'Novo Testamento', name: '2 João', short_name: '2Jo' },
  { number: 64, testament: 'Novo Testamento', name: '3 João', short_name: '3Jo' },
  { number: 65, testament: 'Novo Testamento', name: 'Judas', short_name: 'Jd' },
  { number: 66, testament: 'Novo Testamento', name: 'Apocalipse', short_name: 'Ap' }
];

const DEFAULT_BIBLES_DIR = path.join(__dirname, '../../data/bibles');

const DEFAULT_BIBLE_VERSIONS = [
  {
    id: 'almeida',
    name: 'Almeida Corrigida Fiel',
    description: 'Versão Almeida Corrigida Fiel (ACF) - Português',
    language: 'pt',
    testaments: 'Antigo Testamento, Novo Testamento',
    copyright: 'Domínio público',
    datasetPath: path.join(DEFAULT_BIBLES_DIR, 'pt_acf.json')
  }
];

// Discover default + optional extra versions declared in data/bibles/versions.json
function getConfiguredBibleVersions(biblesDir = process.env.BIBLES_DIR || DEFAULT_BIBLES_DIR) {
  const versions = [...DEFAULT_BIBLE_VERSIONS];
  const manifestPath = path.join(biblesDir, 'versions.json');

  if (!fs.existsSync(manifestPath)) {
    return versions;
  }

  const raw = fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, '');
  const extras = JSON.parse(raw);

  if (!Array.isArray(extras)) {
    throw new Error(`Manifesto de versões inválido (${manifestPath}): esperado array JSON`);
  }

  const knownIds = new Set(versions.map((v) => v.id));

  for (const entry of extras) {
    if (!entry || typeof entry.id !== 'string' || !entry.id.trim()) {
      throw new Error(`Entrada inválida em ${manifestPath}: campo "id" é obrigatório`);
    }
    if (typeof entry.name !== 'string' || !entry.name.trim()) {
      throw new Error(`Entrada inválida em ${manifestPath} (${entry.id}): campo "name" é obrigatório`);
    }
    if (typeof entry.file !== 'string' || !entry.file.trim()) {
      throw new Error(`Entrada inválida em ${manifestPath} (${entry.id}): campo "file" é obrigatório`);
    }

    const id = entry.id.trim();
    if (knownIds.has(id)) {
      continue;
    }

    const datasetPath = path.isAbsolute(entry.file)
      ? entry.file
      : path.resolve(biblesDir, entry.file);

    versions.push({
      id,
      name: entry.name.trim(),
      description: entry.description || `${entry.name.trim()}`,
      language: entry.language || 'pt',
      testaments: entry.testaments || 'Antigo Testamento, Novo Testamento',
      copyright: entry.copyright || 'Domínio público',
      datasetPath
    });
    knownIds.add(id);
  }

  return versions;
}

// Load and validate a Bible JSON dataset (array of 66 books with chapters: string[][])
function loadBibleDataset(datasetPath) {
  if (!fs.existsSync(datasetPath)) {
    throw new Error(`Dataset bíblico não encontrado: ${datasetPath}`);
  }

  const raw = fs.readFileSync(datasetPath, 'utf8').replace(/^\uFEFF/, '');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed) || parsed.length !== CANONICAL_BOOKS.length) {
    throw new Error(
      `Dataset bíblico inválido (${datasetPath}): esperado array com ${CANONICAL_BOOKS.length} livros`
    );
  }

  return parsed.map((entry, idx) => {
    const canonical = CANONICAL_BOOKS[idx];
    if (!Array.isArray(entry.chapters) || entry.chapters.length === 0) {
      throw new Error(`Livro inválido no dataset (${canonical.name}): capítulos ausentes`);
    }
    return {
      ...canonical,
      chapters: entry.chapters
    };
  });
}

// Import a Bible version into SQLite inside a single atomic transaction
function importBibleVersion(database, versionConfig) {
  const books = loadBibleDataset(versionConfig.datasetPath);

  const insertBible = database.prepare(`
    INSERT INTO bibles (id, name, description, language, testaments, copyright)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertBook = database.prepare(`
    INSERT INTO books (bible_id, number, testament, name, short_name, chapters_count)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertChapter = database.prepare(`
    INSERT INTO chapters (bible_id, book_id, number, verses_count)
    VALUES (?, ?, ?, ?)
  `);

  const insertVerse = database.prepare(`
    INSERT INTO verses (bible_id, book_id, chapter_id, number, text)
    VALUES (?, ?, ?, ?, ?)
  `);

  const runImport = database.transaction(() => {
    insertBible.run(
      versionConfig.id,
      versionConfig.name,
      versionConfig.description,
      versionConfig.language,
      versionConfig.testaments,
      versionConfig.copyright
    );

    for (const book of books) {
      const bookResult = insertBook.run(
        versionConfig.id,
        book.number,
        book.testament,
        book.name,
        book.short_name,
        book.chapters.length
      );
      const bookId = bookResult.lastInsertRowid;

      for (let chapterIdx = 0; chapterIdx < book.chapters.length; chapterIdx++) {
        const chapterVerses = book.chapters[chapterIdx];
        const chapterNumber = chapterIdx + 1;

        const chapterResult = insertChapter.run(
          versionConfig.id,
          bookId,
          chapterNumber,
          chapterVerses.length
        );
        const chapterId = chapterResult.lastInsertRowid;

        for (let verseIdx = 0; verseIdx < chapterVerses.length; verseIdx++) {
          const text = String(chapterVerses[verseIdx]).trim();
          insertVerse.run(versionConfig.id, bookId, chapterId, verseIdx + 1, text);
        }
      }
    }
  });

  runImport();
}

module.exports = {
  CANONICAL_BOOKS,
  DEFAULT_BIBLE_VERSIONS,
  getConfiguredBibleVersions,
  loadBibleDataset,
  importBibleVersion
};
