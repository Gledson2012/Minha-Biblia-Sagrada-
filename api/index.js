// Vercel serverless handler para Bíblia Sagrada API
// Este arquivo é o entry point do Vercel para o app Express

const fs = require('fs');

let app;
let isInitialized = false;

function cleanupDbFiles(dbPath) {
  for (const suffix of ['', '-wal', '-shm']) {
    const filePath = `${dbPath}${suffix}`;
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

// Inicialização lazy do banco de dados no cold start (reutiliza /tmp/bible.db se íntegro)
function ensureInitialized() {
  if (!isInitialized) {
    const { initDb, closeDb, resolveDbPath } = require('../src/database/init');
    const dbPath = resolveDbPath();

    try {
      initDb();
    } catch (_err) {
      // Se o banco em /tmp estiver corrompido, limpa completamente e recria
      closeDb();
      cleanupDbFiles(dbPath);
      initDb();
    }

    app = require('../src/index');
    isInitialized = true;
  }
}

// Exporta a função serverless
module.exports = (req, res) => {
  ensureInitialized();
  return app(req, res);
};
