const express = require('express');
const { getDb } = require('../database/init');
const {
  validateQuery,
  bibleIdSchema,
  bookIdSchema,
  testamentSchema,
  limitSchema,
  offsetSchema,
  sanitizeFtsQuery,
  escapeLikePattern
} = require('../validator');

const router = express.Router();

/**
 * @swagger
 * /api/v1/search:
 *   get:
 *     summary: Busca versículos por palavra ou frase (FTS5)
 *     description: Usa busca full-text (FTS5) do SQLite para resultados mais precisos e rápidos, com fallback automático para LIKE.
 *     tags: [Search]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Palavra ou frase para buscar
 *       - in: query
 *         name: bibleId
 *         schema:
 *           type: string
 *         description: ID da versão bíblica
 *       - in: query
 *         name: bookId
 *         schema:
 *           type: integer
 *         description: Filtrar resultados por ID do livro
 *       - in: query
 *         name: testament
 *         schema:
 *           type: string
 *           enum: [Antigo Testamento, Novo Testamento]
 *         description: Filtrar resultados por testamento
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 20
 *         description: Número máximo de resultados
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Offset para paginação
 *     responses:
 *       200:
 *         description: Resultados da busca
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                 data:
 *                   type: array
 *                 meta:
 *                   type: object
 *                   properties:
 *                     page:
 *                       type: integer
 *                     limit:
 *                       type: integer
 *                     total:
 *                       type: integer
 *                     totalPages:
 *                       type: integer
 *                     query:
 *                       type: string
 *       400:
 *         description: Parâmetros inválidos
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */
router.get('/', (req, res) => {
  try {
    const rawQ = Array.isArray(req.query.q) ? req.query.q[0] : req.query.q;

    if (typeof rawQ !== 'string' || rawQ.trim().length === 0) {
      return res.status(400).json({
        status: 'error',
        error: 'O parâmetro q (query) é obrigatório'
      });
    }

    const { result, errors } = validateQuery(req.query, {
      bibleId: bibleIdSchema,
      bookId: bookIdSchema,
      testament: testamentSchema,
      limit: limitSchema,
      offset: offsetSchema
    });

    if (errors.length > 0) {
      return res.status(400).json({
        status: 'error',
        error: `Parâmetros inválidos: ${errors.join(', ')}`
      });
    }

    const q = rawQ.trim();
    const { bibleId, bookId, testament, limit = 20, offset = 0 } = result;
    const db = getDb();

    let results = [];
    let total = 0;

    // 1. Primary search with SQLite FTS5 (sanitized so special chars never break syntax)
    const ftsMatch = sanitizeFtsQuery(q);
    if (ftsMatch) {
      try {
        const ftsConditions = ['verses_fts MATCH ?'];
        const ftsParams = [ftsMatch];

        if (bibleId) {
          ftsConditions.push('v.bible_id = ?');
          ftsParams.push(bibleId);
        }

        if (bookId) {
          ftsConditions.push('v.book_id = ?');
          ftsParams.push(bookId);
        }

        if (testament) {
          ftsConditions.push('b.testament = ?');
          ftsParams.push(testament);
        }

        const ftsWhere = `WHERE ${ftsConditions.join(' AND ')}`;

        total = db.prepare(`
          SELECT COUNT(*) as total
          FROM verses v
          INNER JOIN verses_fts vf ON v.id = vf.rowid
          JOIN books b ON v.book_id = b.id
          ${ftsWhere}
        `).get(...ftsParams).total;

        if (total > 0) {
          results = db.prepare(`
            SELECT v.id, v.number as verse_number, v.text,
                   c.number as chapter_number,
                   b.id as book_id, b.number as book_number, b.name as book_name,
                   b.short_name as book_short_name, b.testament,
                   rank
            FROM verses v
            INNER JOIN verses_fts vf ON v.id = vf.rowid
            JOIN chapters c ON v.chapter_id = c.id
            JOIN books b ON v.book_id = b.id
            ${ftsWhere}
            ORDER BY rank
            LIMIT ? OFFSET ?
          `).all(...ftsParams, limit, offset);
        }
      } catch (_ftsError) {
        // Fallback to LIKE search if FTS5 rejects the expression
        total = 0;
        results = [];
      }
    }

    // 2. Fallback to escaped LIKE search when FTS5 returns no matches
    if (total === 0) {
      const likeConditions = ["v.text LIKE ? ESCAPE '\\'"];
      const likeParams = [`%${escapeLikePattern(q)}%`];

      if (bibleId) {
        likeConditions.push('v.bible_id = ?');
        likeParams.push(bibleId);
      }

      if (bookId) {
        likeConditions.push('v.book_id = ?');
        likeParams.push(bookId);
      }

      if (testament) {
        likeConditions.push('b.testament = ?');
        likeParams.push(testament);
      }

      const likeWhere = `WHERE ${likeConditions.join(' AND ')}`;

      total = db.prepare(`
        SELECT COUNT(*) as total
        FROM verses v
        JOIN books b ON v.book_id = b.id
        ${likeWhere}
      `).get(...likeParams).total;

      if (total > 0) {
        results = db.prepare(`
          SELECT v.id, v.number as verse_number, v.text,
                 c.number as chapter_number,
                 b.id as book_id, b.number as book_number, b.name as book_name,
                 b.short_name as book_short_name, b.testament
          FROM verses v
          JOIN chapters c ON v.chapter_id = c.id
          JOIN books b ON v.book_id = b.id
          ${likeWhere}
          ORDER BY b.number, c.number, v.number
          LIMIT ? OFFSET ?
        `).all(...likeParams, limit, offset);
      }
    }

    res.json({
      status: 'success',
      data: results,
      meta: {
        page: Math.floor(offset / limit) + 1,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        query: q
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Erro ao buscar os versículos'
    });
  }
});

module.exports = router;
