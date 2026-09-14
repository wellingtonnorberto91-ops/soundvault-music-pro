/**
 * server.js
 * Ponto de entrada do backend do SongFinder & Downloader MP3
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const apiRoutes = require('./src/routes/api');
const { ensureMusicFolderExists } = require('./src/services/downloadService');

const app = express();
const PORT = process.env.PORT || 3030;

// Garante que o diretório de músicas existe
const musicDir = ensureMusicFolderExists();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir arquivos estáticos do frontend
app.use(express.static(path.join(__dirname, 'public')));

// Rotas da API
app.use('/api', apiRoutes);

// Fallback para SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Tratamento de erros global
app.use((err, req, res, next) => {
  console.error('[ServerError]', err);
  res.status(500).json({
    success: false,
    error: 'Ocorreu um erro interno no servidor.',
    details: err.message
  });
});

// Inicialização do servidor
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`🎵  SongFinder & Downloader MP3 rodando com sucesso!`);
  console.log(`🌐  Acesse no navegador: http://localhost:${PORT}`);
  console.log(`📁  Pasta de downloads: ${musicDir}`);
  console.log(`======================================================\n`);
});
