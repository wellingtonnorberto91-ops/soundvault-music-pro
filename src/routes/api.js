/**
 * api.js
 * Rotas da API RESTful para busca, reprodução e download de músicas.
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');

const musicService = require('../services/musicService');
const downloadService = require('../services/downloadService');
const spotifyService = require('../services/spotifyService');
const metricsService = require('../services/metricsService');
const playlistService = require('../services/playlistService');
const broadcastService = require('../services/broadcastService');

/**
 * GET /api/spotify/resolve
 * Resolve link de faixa, álbum ou playlist do Spotify
 */
router.get('/spotify/resolve', async (req, res) => {
  try {
    const { url } = req.query;
    if (!url) {
      return res.status(400).json({ success: false, error: 'O parâmetro "url" é obrigatório.' });
    }
    const result = await spotifyService.resolveSpotifyUrl(url);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/spotify/resolve:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/metrics/profile
 * Retorna estatísticas completas do usuário, qualidade e acervo
 */
router.get('/metrics/profile', (req, res) => {
  try {
    const profile = metricsService.getUserProfile();
    res.json({ success: true, data: profile });
  } catch (error) {
    console.error('Erro na rota /api/metrics/profile:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/metrics/play
 * Registra reprodução de uma faixa para métricas analíticas
 */
router.post('/metrics/play', (req, res) => {
  try {
    const { track } = req.body;
    if (track) {
      metricsService.recordPlayEvent(track);
    }
    res.json({ success: true });
  } catch (error) {
    console.error('Erro na rota /api/metrics/play:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/genres
 * Retorna os gêneros musicais disponíveis
 */
router.get('/genres', async (req, res) => {
  try {
    const genres = await musicService.getGenres();
    res.json({ success: true, data: genres });
  } catch (error) {
    console.error('Erro na rota /genres:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artists/search
 * Pesquisa artistas em múltiplas bases (Deezer + Apple Music)
 * Query params: q (string), limit (number)
 */
router.get('/artists/search', async (req, res) => {
  try {
    const { q, limit } = req.query;
    if (!q) {
      return res.json({ success: true, data: [] });
    }
    const artists = await musicService.searchArtists(q, parseInt(limit, 10) || 100);
    res.json({ success: true, data: artists });
  } catch (error) {
    console.error('Erro na rota /api/artists/search:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/genre/:genreId/artists
 * Retorna todos os artistas existentes do gênero musical selecionado
 */
router.get('/genre/:genreId/artists', async (req, res) => {
  try {
    const { genreId } = req.params;
    const result = await musicService.getArtistsByGenre(genreId);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(`Erro ao listar artistas do gênero ${req.params.genreId}:`, error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artist/tracks
 * Retorna todas as músicas da discografia de um artista via query param
 * Query params: name (string) ou id (string)
 */
router.get('/artist/tracks', async (req, res) => {
  try {
    const artistIdent = req.query.name || req.query.id || req.query.q;
    if (!artistIdent) {
      return res.status(400).json({
        success: false,
        error: 'O parâmetro "name" ou "id" é obrigatório.'
      });
    }
    const result = await musicService.getArtistFullDiscography(artistIdent);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/artist/tracks:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artist/:artistId/tracks
 * Retorna todas as músicas da discografia de um artista (ordenadas da mais para a menos tocada)
 */
router.get('/artist/:artistId/tracks', async (req, res) => {
  try {
    const { artistId } = req.params;
    const result = await musicService.getArtistFullDiscography(artistId);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(`Erro ao listar faixas do artista ${req.params.artistId}:`, error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artist/top
 * Busca os maiores sucessos e discografia de um artista
 * Query params: name (string)
 */
router.get('/artist/top', async (req, res) => {
  try {
    const { name } = req.query;
    if (!name) {
      return res.status(400).json({
        success: false,
        error: 'O parâmetro "name" (nome do artista) é obrigatório.'
      });
    }

    const result = await musicService.getArtistFullDiscography(name);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /artist/top:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artist/discography
 * Retorna a discografia completa do artista organizada por álbuns oficiais
 * Query params: name (string) ou id (string)
 */
router.get('/artist/discography', async (req, res) => {
  try {
    const artistIdent = req.query.name || req.query.id || req.query.q;
    if (!artistIdent) {
      return res.status(400).json({
        success: false,
        error: 'O parâmetro "name" ou "id" é obrigatório.'
      });
    }
    const result = await musicService.getArtistDiscographyAlbums(artistIdent);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/artist/discography:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/artist/:artistId/discography
 * Retorna todos os álbuns da discografia de um artista por ID
 */
router.get('/artist/:artistId/discography', async (req, res) => {
  try {
    const { artistId } = req.params;
    const result = await musicService.getArtistDiscographyAlbums(artistId);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(`Erro ao listar discografia do artista ${req.params.artistId}:`, error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/album/:albumId/tracks
 * Retorna as faixas completas de um álbum específico
 */
router.get('/album/:albumId/tracks', async (req, res) => {
  try {
    const { albumId } = req.params;
    const result = await musicService.getAlbumDetailsAndTracks(albumId);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error(`Erro ao obter faixas do álbum ${req.params.albumId}:`, error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/genre/top
 * Busca os maiores sucessos por gênero
 * Query params: genreId (number), limit (number)
 */
router.get('/genre/top', async (req, res) => {
  try {
    const { genreId, limit } = req.query;
    const result = await musicService.getTopTracksByGenre(genreId || 0, parseInt(limit, 10) || 100);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /genre/top:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/search
 * Busca unificada inteligente (Nome da Música OU Nome do Artista OU Álbum)
 * Query params: q (string), limit (number)
 */
router.get('/search', async (req, res) => {
  try {
    const { q, limit } = req.query;
    const result = await musicService.searchUnified(q || '', parseInt(limit, 10) || 100);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /search:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/download/auto
 * Realiza o download automático de 1 música para a pasta de músicas
 * Body: { id, title, artist, previewUrl, duration }
 */
router.post('/download/auto', async (req, res) => {
  try {
    const trackInfo = req.body;
    if (!trackInfo || (!trackInfo.previewUrl && !trackInfo.title)) {
      return res.status(400).json({
        success: false,
        error: 'Dados da faixa ou título não fornecidos.'
      });
    }

    const result = await downloadService.downloadTrackToFolder(trackInfo);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /download/auto:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/download/batch
 * Realiza o download simultâneo de múltiplas músicas em paralelo controlado por fila
 * Body: { tracks: Array<trackInfo> }
 */
router.post('/download/batch', async (req, res) => {
  try {
    const { tracks, format, bitrate } = req.body;
    if (!Array.isArray(tracks) || tracks.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Nenhuma lista de músicas fornecida para download.'
      });
    }

    // Executa os downloads via fila inteligente repassando formato e qualidade
    const results = await Promise.allSettled(
      tracks.map(t => downloadService.downloadTrackToFolder({
        ...t,
        format: t.format || format,
        bitrate: t.bitrate || bitrate
      }))
    );

    const completed = [];
    const failed = [];

    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') {
        completed.push(r.value);
      } else {
        failed.push({
          track: tracks[idx],
          error: r.reason?.message || 'Erro desconhecido'
        });
      }
    });

    res.json({
      success: true,
      data: {
        total: tracks.length,
        completedCount: completed.length,
        failedCount: failed.length,
        completed,
        failed
      }
    });
  } catch (error) {
    console.error('Erro na rota /download/batch:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/download/direct
 * Fornece download direto para o navegador do usuário
 * Query: url (string), title (string), artist (string)
 */
router.get('/download/direct', async (req, res) => {
  try {
    const { url, title, artist } = req.query;

    if (!url) {
      return res.status(400).send('URL de áudio não fornecida.');
    }

    const safeArtist = downloadService.sanitizeFilename(artist || 'Artista');
    const safeTitle = downloadService.sanitizeFilename(title || 'Musica');
    const fileName = `${safeArtist} - ${safeTitle}.mp3`;
    const localFilePath = path.join(downloadService.MUSIC_FOLDER, fileName);

    // Se já estiver baixado em alta definição, serve o arquivo local
    if (fs.existsSync(localFilePath)) {
      const stats = fs.statSync(localFilePath);
      if (stats.size >= downloadService.MIN_COMPLETE_FILE_SIZE) {
        res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', stats.size);
        return fs.createReadStream(localFilePath).pipe(res);
      }
    }

    const audioResponse = await fetch(url);
    if (!audioResponse.ok) {
      return res.status(audioResponse.status).send('Não foi possível obter o arquivo de áudio para download.');
    }

    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.setHeader('Content-Type', 'audio/mpeg');

    const contentLength = audioResponse.headers.get('content-length');
    if (contentLength) {
      res.setHeader('Content-Length', contentLength);
    }

    const arrayBuffer = await audioResponse.arrayBuffer();
    res.send(Buffer.from(arrayBuffer));
  } catch (error) {
    console.error('Erro na rota /download/direct:', error);
    res.status(500).send(`Erro no download direto: ${error.message}`);
  }
});

/**
 * GET /api/download/progress/:id
 * Server-Sent Events (SSE) para transmissão de progresso do download em tempo real
 */
router.get('/download/progress/:id', (req, res) => {
  const downloadId = req.params.id;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const onProgress = (data) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
    if (data.status === 'completed' || data.status === 'error') {
      downloadService.downloadEvents.removeListener(`progress:${downloadId}`, onProgress);
      res.end();
    }
  };

  downloadService.downloadEvents.on(`progress:${downloadId}`, onProgress);

  req.on('close', () => {
    downloadService.downloadEvents.removeListener(`progress:${downloadId}`, onProgress);
  });
});

/**
 * GET /api/downloads/traffic
 * Retorna o status de tráfego atual de downloads (ativos e fila)
 */
router.get('/downloads/traffic', (req, res) => {
  try {
    const traffic = downloadService.getTrafficStatus();
    res.json({ success: true, data: traffic });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/downloads/verify
 * Dispara verificação de integridade e limpeza de faixas incompletas
 */
router.post('/downloads/verify', (req, res) => {
  try {
    const report = downloadService.verifyAndCleanIncompleteTracks();
    const list = downloadService.getDownloadedTracks();
    res.json({
      success: true,
      data: {
        report,
        total: list.length,
        files: list
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/downloads/search
 * Busca e filtra músicas salvas na biblioteca local
 * Query params: q (termo de busca), sortBy (critério de ordenação), artist (filtro por artista)
 */
router.get('/downloads/search', (req, res) => {
  try {
    const { q, sortBy, artist } = req.query;
    const searchResult = downloadService.searchDownloadedTracks({
      query: q || '',
      sortBy: sortBy || 'recent',
      artistFilter: artist || null
    });
    res.json({ success: true, data: searchResult });
  } catch (error) {
    console.error('Erro na rota /api/downloads/search:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/downloads/info/:fileName (ou query param ?fileName=...)
 * Retorna todos os metadados enriquecidos (capa HD, álbum, ano, artista, dados técnicos)
 */
router.get('/downloads/info/:fileName?', async (req, res) => {
  try {
    const fileName = req.params.fileName || req.query.fileName || req.query.file;
    if (!fileName) {
      return res.status(400).json({ success: false, error: 'O parâmetro "fileName" é obrigatório.' });
    }
    const info = await downloadService.getTrackEnrichedInfo(decodeURIComponent(fileName));
    res.json({ success: true, data: info });
  } catch (error) {
    console.error('Erro na rota /api/downloads/info:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/music/lyrics
 * Consulta universal de letras (com suporte a letras sincronizadas .LRC)
 * Query params: artist, title, fileName
 */
router.get('/music/lyrics', async (req, res) => {
  try {
    const { artist, title, fileName } = req.query;
    if (!artist && !title && !fileName) {
      return res.status(400).json({ success: false, error: 'Forneça "artist" e "title" ou "fileName".' });
    }
    const lyricsData = await downloadService.getTrackLyrics({
      artist: artist ? decodeURIComponent(artist) : undefined,
      title: title ? decodeURIComponent(title) : undefined,
      fileName: fileName ? decodeURIComponent(fileName) : undefined
    });
    res.json({ success: true, data: lyricsData });
  } catch (error) {
    console.error('Erro na rota /api/music/lyrics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/downloads/lyrics/:fileName (ou query param ?fileName=... ou ?artist=...&title=...)
 * Retorna a letra completa da música salva ou em reprodução
 */
router.get('/downloads/lyrics/:fileName?', async (req, res) => {
  try {
    const fileName = req.params.fileName || req.query.fileName || req.query.file;
    const { artist, title } = req.query;

    if (!fileName && (!artist || !title)) {
      return res.status(400).json({ success: false, error: 'O parâmetro "fileName" ou "artist" e "title" é obrigatório.' });
    }

    const lyricsData = await downloadService.getTrackLyrics({
      fileName: fileName ? decodeURIComponent(fileName) : undefined,
      artist: artist ? decodeURIComponent(artist) : undefined,
      title: title ? decodeURIComponent(title) : undefined
    });
    res.json({ success: true, data: lyricsData });
  } catch (error) {
    console.error('Erro na rota /api/downloads/lyrics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/downloads/enrich-all
 * Dispara enriquecimento em lote das faixas locais em segundo plano
 */
router.post('/downloads/enrich-all', async (req, res) => {
  try {
    const result = await downloadService.enrichAllDownloadedTracks();
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/downloads/enrich-all:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/downloads/list
 * Lista todas as músicas salvas na pasta de Músicas
 */
router.get('/downloads/list', (req, res) => {
  try {
    const list = downloadService.getDownloadedTracks();
    const folderPath = downloadService.MUSIC_FOLDER;
    res.json({
      success: true,
      data: {
        folderPath,
        total: list.length,
        files: list
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/downloads/:fileName
 * Exclui uma música da pasta de músicas
 */
router.delete('/downloads/:fileName', (req, res) => {
  try {
    const { fileName } = req.params;
    const success = downloadService.deleteDownloadedTrack(decodeURIComponent(fileName));
    if (success) {
      res.json({ success: true, message: 'Música excluída com sucesso.' });
    } else {
      res.status(404).json({ success: false, error: 'Arquivo não encontrado.' });
    }
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/downloads/open-folder
 * Abre a pasta de músicas no Windows Explorer
 */
router.post('/downloads/open-folder', (req, res) => {
  try {
    const folderPath = downloadService.openMusicFolderInExplorer();
    res.json({
      success: true,
      message: `Pasta aberta no Explorer: ${folderPath}`,
      folderPath
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/downloads/stream/:fileName
 * Reproduz arquivo MP3 salvo localmente
 */
router.get('/downloads/stream/:fileName', (req, res) => {
  try {
    const safeName = path.basename(decodeURIComponent(req.params.fileName));
    const filePath = path.join(downloadService.MUSIC_FOLDER, safeName);

    if (!fs.existsSync(filePath)) {
      return res.status(404).send('Arquivo local não encontrado.');
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(filePath, { start, end });
      const head = {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': 'audio/mpeg',
      };
      res.writeHead(206, head);
      file.pipe(res);
    } else {
      const head = {
        'Content-Length': fileSize,
        'Content-Type': 'audio/mpeg',
      };
      res.writeHead(200, head);
      fs.createReadStream(filePath).pipe(res);
    }
  } catch (error) {
    res.status(500).send(`Erro ao reproduzir arquivo local: ${error.message}`);
  }
});

/**
 * POST /api/downloads/tags/update
 * Atualiza os metadados (Tags ID3) de uma faixa e renomeia o arquivo físico se necessário
 */
router.post('/downloads/tags/update', async (req, res) => {
  try {
    const updated = await downloadService.updateTrackTags(req.body);
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Erro na rota /api/downloads/tags/update:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/downloads/metadata/sync-all
 * Sincroniza e grava fisicamente tags ID3v2.3 e capas em todas as músicas salvas na pasta
 */
router.post('/downloads/metadata/sync-all', async (req, res) => {
  try {
    const result = await downloadService.syncAllFolderMetadata();
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/downloads/metadata/sync-all:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/downloads/metadata/sync-track
 * Sincroniza e grava tags ID3v2.3 em uma faixa específica da pasta
 */
router.post('/downloads/metadata/sync-track', async (req, res) => {
  try {
    const { fileName } = req.body;
    if (!fileName) {
      return res.status(400).json({ success: false, error: 'Nome do arquivo não fornecido.' });
    }
    const result = await downloadService.syncSingleTrackMetadata(fileName);
    res.json({ success: true, data: result });
  } catch (error) {
    console.error('Erro na rota /api/downloads/metadata/sync-track:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/playlists
 * Retorna todas as playlists do usuário com estatísticas
 */
router.get('/playlists', (req, res) => {
  try {
    const playlists = playlistService.getAllPlaylists();
    res.json({ success: true, data: playlists });
  } catch (error) {
    console.error('Erro na rota GET /api/playlists:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/playlists
 * Cria uma nova playlist personalizada
 */
router.post('/playlists', (req, res) => {
  try {
    const newPlaylist = playlistService.createPlaylist(req.body);
    res.status(201).json({ success: true, data: newPlaylist });
  } catch (error) {
    console.error('Erro na rota POST /api/playlists:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/playlists/:id
 * Retorna detalhes completos de uma playlist e suas faixas
 */
router.get('/playlists/:id', (req, res) => {
  try {
    const playlist = playlistService.getPlaylistById(req.params.id);
    if (!playlist) {
      return res.status(404).json({ success: false, error: 'Playlist não encontrada.' });
    }
    res.json({ success: true, data: playlist });
  } catch (error) {
    console.error(`Erro na rota GET /api/playlists/${req.params.id}:`, error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * PUT /api/playlists/:id
 * Atualiza nome, descrição ou estilo da playlist
 */
router.put('/playlists/:id', (req, res) => {
  try {
    const updated = playlistService.updatePlaylist(req.params.id, req.body);
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error(`Erro na rota PUT /api/playlists/${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/playlists/:id
 * Exclui uma playlist
 */
router.delete('/playlists/:id', (req, res) => {
  try {
    playlistService.deletePlaylist(req.params.id);
    res.json({ success: true, message: 'Playlist excluída com sucesso.' });
  } catch (error) {
    console.error(`Erro na rota DELETE /api/playlists/${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/playlists/:id/tracks
 * Adiciona uma música à playlist
 */
router.post('/playlists/:id/tracks', (req, res) => {
  try {
    const updated = playlistService.addTrackToPlaylist(req.params.id, req.body);
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error(`Erro ao adicionar música na playlist ${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * DELETE /api/playlists/:id/tracks/:trackIdentifier
 * Remove uma música da playlist
 */
router.delete('/playlists/:id/tracks/:trackIdentifier', (req, res) => {
  try {
    const updated = playlistService.removeTrackFromPlaylist(req.params.id, req.params.trackIdentifier);
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error(`Erro ao remover música da playlist ${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/playlists/:id/reorder
 * Reordena as músicas de uma playlist
 */
router.post('/playlists/:id/reorder', (req, res) => {
  try {
    const { tracks } = req.body;
    const updated = playlistService.reorderPlaylistTracks(req.params.id, tracks);
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error(`Erro ao reordenar playlist ${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/playlists/:id/export
 * Exporta playlist como arquivo .m3u ou .json para download
 */
router.get('/playlists/:id/export', (req, res) => {
  try {
    const format = req.query.format || 'm3u';
    const result = playlistService.exportPlaylist(req.params.id, format);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(result.fileName)}"`);
    res.setHeader('Content-Type', result.contentType);
    res.send(result.content);
  } catch (error) {
    console.error(`Erro ao exportar playlist ${req.params.id}:`, error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/playlists/import
 * Importa playlist a partir de M3U ou JSON
 */
router.post('/playlists/import', (req, res) => {
  try {
    const created = playlistService.importPlaylist(req.body);
    res.status(201).json({ success: true, data: created });
  } catch (error) {
    console.error('Erro ao importar playlist:', error);
    res.status(400).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/stream/yt/:videoId
 * Streaming direto de áudio para faixas provenientes do YouTube / Web
 */
router.get('/stream/yt/:videoId', async (req, res) => {
  try {
    const { videoId } = req.params;
    const directUrl = await downloadService.getDirectAudioStreamUrl(videoId);
    if (directUrl) {
      return res.redirect(directUrl);
    }
    res.status(404).send('Áudio direto não encontrado.');
  } catch (error) {
    res.status(500).send(`Erro no streaming de áudio: ${error.message}`);
  }
});

/**
 * GET /api/charts/global
 * Retorna as coleções de tendências e paradas mundiais (Billboard, Billions Club, Lendas, Independentes, Top 100 Mundial)
 * Suporta parâmetro 'limit' (padrão: 100, sem limitação de 20 faixas)
 */
router.get('/charts/global', async (req, res) => {
  try {
    const category = req.query.category || 'billboard_hot100';
    const limit = parseInt(req.query.limit || '100', 10);
    const chartsData = await musicService.fetchGlobalCharts(category, limit);
    res.json(chartsData);
  } catch (error) {
    console.error('Erro na rota /api/charts/global:', error);
    try {
      const fallback = musicService.getGlobalCharts(req.query.category || 'billboard_hot100');
      res.json(fallback);
    } catch (fallbackErr) {
      res.status(500).json({ success: false, error: error.message });
    }
  }
});

/**
 * GET /api/track/legal-links
 * Retorna os links diretos para plataformas de streaming e lojas digitais legítimas
 */
router.get('/track/legal-links', (req, res) => {
  try {
    const { artist, title } = req.query;
    if (!artist || !title) {
      return res.status(400).json({ success: false, error: 'Artista e título são obrigatórios.' });
    }
    const result = musicService.generateLegalPlatformLinks(artist, title);
    res.json(result);
  } catch (error) {
    console.error('Erro na rota /api/track/legal-links:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * ============================================================================
 * ROTAS DE ENGENHARIA DE ÁUDIO PARA BROADCAST & EXPORTAÇÃO PARA PENDRIVE RÁDIO
 * ============================================================================
 */

/**
 * GET /api/broadcast/config
 * Retorna configurações ativas, presets e pasta padrão de exportação
 */
router.get('/broadcast/config', (req, res) => {
  try {
    const data = broadcastService.getConfig();
    res.json({ success: true, data });
  } catch (error) {
    console.error('Erro na rota /api/broadcast/config:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/config
 * Atualiza parâmetros de nivelamento, formato e destino
 */
router.post('/broadcast/config', (req, res) => {
  try {
    const updated = broadcastService.updateConfig(req.body || {});
    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Erro ao atualizar /api/broadcast/config:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/broadcast/drives
 * Detecta pendrives USB e unidades removíveis conectadas no Windows
 */
router.get('/broadcast/drives', async (req, res) => {
  try {
    const drives = await broadcastService.detectUsbDrives();
    res.json({ success: true, drives });
  } catch (error) {
    console.error('Erro na rota /api/broadcast/drives:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/process-file
 * Nivelamento profissional ITU-R BS.1770-4 (-14 LUFS) e cópia para pendrive
 */
router.post('/broadcast/process-file', async (req, res) => {
  try {
    const { filePath, fileName, options } = req.body;
    let targetPath = filePath;

    if (!targetPath && fileName) {
      targetPath = path.join(downloadService.MUSIC_FOLDER, path.basename(fileName));
    }

    if (!targetPath || !fs.existsSync(targetPath)) {
      return res.status(400).json({ success: false, error: 'Arquivo de áudio não encontrado para processamento.' });
    }

    const report = await broadcastService.processAudioForBroadcast(targetPath, options || {});
    res.json({ success: true, data: report });
  } catch (error) {
    console.error('Erro ao processar arquivo para rádio:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/process-track
 * Nivelamento e gravação de faixa no Pen Drive (baixa primeiro se ainda não estiver salva)
 */
router.post('/broadcast/process-track', async (req, res) => {
  try {
    const { track, options } = req.body;
    if (!track) {
      return res.status(400).json({ success: false, error: 'Faixa não informada para gravação no pendrive.' });
    }

    const safeTitle = (track.title || 'Musica').replace(/[/\\?%*:|"<>]/g, '_').trim();
    const safeArtist = (track.artist || 'Artista').replace(/[/\\?%*:|"<>]/g, '_').trim();
    const expectedName = `${safeArtist} - ${safeTitle}.mp3`;
    let targetPath = path.join(downloadService.MUSIC_FOLDER, expectedName);

    if (!fs.existsSync(targetPath)) {
      const allDownloaded = downloadService.getDownloadedTracks();
      const match = allDownloaded.find(d => 
        (d.title && d.title.toLowerCase() === (track.title || '').toLowerCase() && d.artist && d.artist.toLowerCase() === (track.artist || '').toLowerCase())
      );
      if (match && match.fullPath && fs.existsSync(match.fullPath)) {
        targetPath = match.fullPath;
      } else {
        // Realiza download da faixa primeiro
        const dlResult = await downloadService.downloadTrack(track);
        if (dlResult && dlResult.filePath && fs.existsSync(dlResult.filePath)) {
          targetPath = dlResult.filePath;
        } else {
          return res.status(500).json({ success: false, error: 'Não foi possível baixar a faixa para gravação no pendrive.' });
        }
      }
    }

    const report = await broadcastService.processAudioForBroadcast(targetPath, options || {});
    res.json({ success: true, data: report });
  } catch (error) {
    console.error('Erro na rota /api/broadcast/process-track:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/process-batch
 * Nivelamento e exportação em lote para o pendrive (suporta processAll, playlistId ou lista de arquivos)
 */
router.post('/broadcast/process-batch', async (req, res) => {
  try {
    const { files, processAll, playlistId, options } = req.body;
    let fileList = files || [];

    if (processAll) {
      const allDownloaded = downloadService.getDownloadedTracks();
      fileList = allDownloaded.map(t => t.fullPath || path.join(downloadService.MUSIC_FOLDER, t.fileName));
    } else if (playlistId) {
      const pl = playlistService.getPlaylistById(playlistId);
      if (pl && Array.isArray(pl.tracks)) {
        const allDownloaded = downloadService.getDownloadedTracks();
        fileList = [];
        for (const t of pl.tracks) {
          const match = allDownloaded.find(d => 
            d.fileName === t.fileName || 
            (d.title && d.title.toLowerCase() === (t.title || '').toLowerCase() && d.artist && d.artist.toLowerCase() === (t.artist || '').toLowerCase())
          );
          if (match && match.fullPath && fs.existsSync(match.fullPath)) {
            fileList.push(match.fullPath);
          } else if (t.fileName && fs.existsSync(path.join(downloadService.MUSIC_FOLDER, t.fileName))) {
            fileList.push(path.join(downloadService.MUSIC_FOLDER, t.fileName));
          }
        }
      }
    }

    if (!Array.isArray(fileList) || fileList.length === 0) {
      return res.status(400).json({ success: false, error: 'Nenhum arquivo válido encontrado para gravação no pendrive.' });
    }

    // Processamento assíncrono
    const results = await broadcastService.processBatch(fileList, options || {});
    const successCount = results.filter(r => r.success).length;

    res.json({
      success: true,
      total: fileList.length,
      successCount,
      failedCount: fileList.length - successCount,
      results
    });
  } catch (error) {
    console.error('Erro no processamento em lote para rádio:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/watcher/toggle
 * Ativa ou desativa o observador automático de pastas
 */
router.post('/broadcast/watcher/toggle', (req, res) => {
  try {
    const { enabled, folderPath } = req.body;
    let status = false;

    if (enabled) {
      status = broadcastService.startFolderWatcher(folderPath);
    } else {
      status = broadcastService.stopFolderWatcher();
    }

    res.json({ success: true, watcherEnabled: enabled ? status : false });
  } catch (error) {
    console.error('Erro na rota /api/broadcast/watcher/toggle:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * GET /api/broadcast/logs
 * Retorna histórico de telemetria e relatórios de processamento
 */
router.get('/broadcast/logs', (req, res) => {
  try {
    const limit = parseInt(req.query.limit, 10) || 50;
    const logs = broadcastService.getLogs(limit);
    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/clear-logs
 * Limpa o histórico de relatórios
 */
router.post('/broadcast/clear-logs', (req, res) => {
  try {
    broadcastService.clearLogs();
    res.json({ success: true, message: 'Logs limpos com sucesso.' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * POST /api/broadcast/open-folder
 * Abre a pasta do pendrive ou destino no Windows Explorer
 */
router.post('/broadcast/open-folder', async (req, res) => {
  try {
    const { folderPath } = req.body;
    const openedPath = await broadcastService.openRadioFolderInExplorer(folderPath);
    res.json({ success: true, folderPath: openedPath });
  } catch (error) {
    console.error('Erro ao abrir pasta no Explorer:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
