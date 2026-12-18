const express = require('express');
const { getDb } = require('../database/init');
const { validateQuery, bibleIdSchema } = require('../validator');

const router = express.Router();

/**
 * @swagger
 * /api/v1/verse-of-the-day:
 *   get:
 *     summary: Retorna o versículo do dia
 *     tags: [Verse of the Day]
 *     parameters:
 *       - in: query
 *         name: bibleId
 *         schema:
 *           type: string
 *         description: ID da versão bíblica
 *     responses:
 *       200:
 *         description: Versículo do dia
 *       400:
 *         description: Parâmetros inválidos
 *       404:
 *         description: Nenhum versículo encontrado
 */
router.get('/', (req, res) => {
  try {
    const { result, errors } = validateQuery(req.query, {
      bibleId: bibleIdSchema
    });

    if (errors.length > 0) {
      return res.status(400).json({
        status: 'error',
        error: `Parâmetros inválidos: ${errors.join(', ')}`
      });
    }

    const { bibleId } = result;
    const db = getDb();

    const conditions = ['1=1'];
    const params = [];

    if (bibleId) {
      conditions.push('v.bible_id = ?');
      params.push(bibleId);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const total = db.prepare(`
      SELECT COUNT(*) as total
      FROM verses v
      ${whereClause}
    `).get(...params).total;

    if (total === 0) {
      return res.status(404).json({
        status: 'error',
        error: 'Nenhum versículo encontrado'
      });
    }

    // Deterministic daily selection distributed across the entire Bible
    const now = new Date();
    const year = now.getUTCFullYear();
    const startOfYear = Date.UTC(year, 0, 0);
    const todayUtc = Date.UTC(year, now.getUTCMonth(), now.getUTCDate());
    const dayOfYear = Math.floor((todayUtc - startOfYear) / (1000 * 60 * 60 * 24));
    // Prime multiplier spreads consecutive days across different books
    const offset = ((year * 397) + (dayOfYear * 83)) % total;

    const verse = db.prepare(`
      SELECT v.number as verse_number, v.text,
             c.number as chapter_number,
             b.id as book_id, b.number as book_number, b.name as book_name, b.short_name as book_short_name, b.testament
      FROM verses v
      JOIN chapters c ON v.chapter_id = c.id
      JOIN books b ON v.book_id = b.id
      ${whereClause}
      ORDER BY b.number, c.number, v.number
      LIMIT 1 OFFSET ?
    `).get(...params, offset);

    res.json({
      status: 'success',
      data: verse
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      error: 'Erro ao buscar o versículo do dia'
    });
  }
});

module.exports = router;
