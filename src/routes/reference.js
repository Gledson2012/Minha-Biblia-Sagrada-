const express = require('express');
const { getDb } = require('../database/init');
const { getBookIdByName, parsePositiveInt } = require('../validator');

const router = express.Router();

/**
 * @swagger
 * /api/v1/reference/{bookName}/{chapter}:
 *   get:
 *     summary: "Busca capítulo completo por referência (nome do livro)"
 *     description: "Retorna todos os versículos de um capítulo usando o nome do livro (suporta nomes com e sem acentos e abreviações)."
 *     tags: [Reference]
 *     parameters:
 *       - in: path
 *         name: bookName
 *         required: true
 *         schema:
 *           type: string
 *         description: "Nome ou abreviação do livro (ex: Joao, Genesis, Salmos, Jó)"
 *       - in: path
 *         name: chapter
 *         required: true
 *         schema:
 *           type: integer
 *         description: "Número do capítulo"
 *       - in: query
 *         name: bibleId
 *         schema:
 *           type: string
 *         description: "ID da versão bíblica (opcional)"
 *     responses:
 *       200:
 *         description: "Capítulo encontrado"
 *       400:
 *         description: "Parâmetros inválidos"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: "Livro ou capítulo não encontrado"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

/**
 * @swagger
 * /api/v1/reference/{bookName}/{chapter}/{verse}:
 *   get:
 *     summary: "Busca versículo por referência (nome do livro)"
 *     description: "Busca um versículo específico usando o nome do livro em vez do ID numérico. Suporta nomes com e sem acentos."
 *     tags: [Reference]
 *     parameters:
 *       - in: path
 *         name: bookName
 *         required: true
 *         schema:
 *           type: string
 *         description: "Nome do livro (ex: Joao, Genesis, Salmos, Jó)"
 *       - in: path
 *         name: chapter
 *         required: true
 *         schema:
 *           type: integer
 *         description: "Número do capítulo"
 *       - in: path
 *         name: verse
 *         required: true
 *         schema:
 *           type: integer
 *         description: "Número do versículo"
 *       - in: query
 *         name: bibleId
 *         schema:
 *           type: string
 *         description: "ID da versão bíblica (opcional)"
 *     responses:
 *       200:
 *         description: "Versículo encontrado"
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: object
 *                   properties:
 *                     book:
 *                       type: object
 *                     chapter:
 *                       type: integer
 *                     verse:
 *                       type: object
 *       400:
 *         description: "Parâmetros inválidos"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: "Livro ou versículo não encontrado"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Helper function to resolve book and chapter without sending HTTP responses directly
function resolveBookAndChapter(bookName, chapter, bibleId) {
  const bookNumber = getBookIdByName(bookName);
  if (!bookNumber) {
    return {
      error: {
        status: 404,
        message: `Livro "${bookName}" não encontrado. Verifique o nome do livro.`
      }
    };
  }

  const chapterNum = parsePositiveInt(chapter);
  if (!chapterNum) {
    return {
      error: {
        status: 400,
        message: 'Número do capítulo inválido'
      }
    };
  }

  const db = getDb();

  let bookQuery = `
    SELECT id, number, name, short_name, testament, chapters_count
    FROM books
    WHERE number = ?
  `;
  const bookParams = [bookNumber];

  if (bibleId) {
    bookQuery += ' AND bible_id = ?';
    bookParams.push(bibleId);
  }

  bookQuery += ' ORDER BY id LIMIT 1';

  const book = db.prepare(bookQuery).get(...bookParams);
  if (!book) {
    return {
      error: {
        status: 404,
        message: `Livro "${bookName}" não encontrado para a versão informada.`
      }
    };
  }

  const chapterData = db.prepare(`
    SELECT id
    FROM chapters
    WHERE book_id = ? AND number = ?
  `).get(book.id, chapterNum);

  if (!chapterData) {
    return {
      error: {
        status: 404,
        message: `Capítulo ${chapterNum} não encontrado no livro ${book.name}`
      }
    };
  }

  return { chapterNum, chapterData, book, db };
}

// GET /:bookName/:chapter - returns entire chapter
router.get('/:bookName/:chapter', (req, res) => {
  try {
    const { bookName, chapter } = req.params;
    const { bibleId } = req.query;

    const resolved = resolveBookAndChapter(bookName, chapter, bibleId);
    if (resolved.error) {
      return res.status(resolved.error.status).json({
        status: 'error',
        error: resolved.error.message
      });
    }

    const { chapterNum, chapterData, book, db } = resolved;

    const verses = db.prepare(`
      SELECT number, text
      FROM verses
      WHERE chapter_id = ?
      ORDER BY number
    `).all(chapterData.id);

    res.json({
      status: 'success',
      data: {
        book: {
          id: book.id,
          number: book.number,
          name: book.name,
          short_name: book.short_name,
          testament: book.testament
        },
        chapter: chapterNum,
        verses
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Erro ao buscar a referência'
    });
  }
});

// GET /:bookName/:chapter/:verse - returns specific verse
router.get('/:bookName/:chapter/:verse', (req, res) => {
  try {
    const { bookName, chapter, verse } = req.params;
    const { bibleId } = req.query;

    const resolved = resolveBookAndChapter(bookName, chapter, bibleId);
    if (resolved.error) {
      return res.status(resolved.error.status).json({
        status: 'error',
        error: resolved.error.message
      });
    }

    const { chapterNum, chapterData, book, db } = resolved;

    const verseNum = parsePositiveInt(verse);
    if (!verseNum) {
      return res.status(400).json({
        status: 'error',
        error: 'Número do versículo inválido'
      });
    }

    const verseData = db.prepare(`
      SELECT number, text
      FROM verses
      WHERE chapter_id = ? AND number = ?
    `).get(chapterData.id, verseNum);

    if (!verseData) {
      return res.status(404).json({
        status: 'error',
        error: `Versículo ${verseNum} não encontrado`
      });
    }

    res.json({
      status: 'success',
      data: {
        book: {
          id: book.id,
          number: book.number,
          name: book.name,
          short_name: book.short_name,
          testament: book.testament
        },
        chapter: chapterNum,
        verse: verseData
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Erro ao buscar a referência'
    });
  }
});

module.exports = router;
