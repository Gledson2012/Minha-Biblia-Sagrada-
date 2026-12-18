const express = require('express');
const { getDb } = require('../database/init');
const { validateQuery, bibleIdSchema, testamentSchema } = require('../validator');

const router = express.Router();

/**
 * @swagger
 * /api/v1/random-verse:
 *   get:
 *     summary: Retorna um versículo aleatório
 *     tags: [Random]
 *     parameters:
 *       - in: query
 *         name: bibleId
 *         schema:
 *           type: string
 *         description: ID da versão bíblica
 *       - in: query
 *         name: testament
 *         schema:
 *           type: string
 *           enum: [Antigo Testamento, Novo Testamento]
 *         description: Filtrar por testamento
 *     responses:
 *       200:
 *         description: Versículo aleatório
 *       400:
 *         description: Parâmetros inválidos
 *       404:
 *         description: Nenhum versículo encontrado
 */
router.get('/', (req, res) => {
  try {
    const { result, errors } = validateQuery(req.query, {
      bibleId: bibleIdSchema,
      testament: testamentSchema
    });

    if (errors.length > 0) {
      return res.status(400).json({
        status: 'error',
        error: `Parâmetros inválidos: ${errors.join(', ')}`
      });
    }

    const { bibleId, testament } = result;
    const db = getDb();

    const conditions = ['1=1'];
    const params = [];

    if (bibleId) {
      conditions.push('v.bible_id = ?');
      params.push(bibleId);
    }

    if (testament) {
      conditions.push('b.testament = ?');
      params.push(testament);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const total = db.prepare(`
      SELECT COUNT(*) as total
      FROM verses v
      JOIN books b ON v.book_id = b.id
      ${whereClause}
    `).get(...params).total;

    if (total === 0) {
      return res.status(404).json({
        status: 'error',
        error: 'Nenhum versículo encontrado'
      });
    }

    const randomOffset = Math.floor(Math.random() * total);

    const verse = db.prepare(`
      SELECT v.number as verse_number, v.text,
             c.number as chapter_number,
             b.id as book_id, b.number as book_number, b.name as book_name, b.short_name as book_short_name, b.testament
      FROM verses v
      JOIN chapters c ON v.chapter_id = c.id
      JOIN books b ON v.book_id = b.id
      ${whereClause}
      LIMIT 1 OFFSET ?
    `).get(...params, randomOffset);

    res.set('Cache-Control', 'no-store');
    res.json({
      status: 'success',
      data: verse
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Erro ao buscar o versículo aleatório'
    });
  }
});

module.exports = router;
