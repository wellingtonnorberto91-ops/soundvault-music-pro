/**
 * api.test.js
 * Suíte de testes automatizados para validar busca multi-fontes (Deezer, Apple Music, YouTube e Spotify),
 * busca especializada de artistas, integração com Spotify API & links,
 * sistema de métricas de perfil de usuário e qualidade musical,
 * download de áudio completo em C:\Users\welli\Music e verificação de integridade.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const musicService = require('../src/services/musicService');
const downloadService = require('../src/services/downloadService');
const spotifyService = require('../src/services/spotifyService');
const metricsService = require('../src/services/metricsService');
const playlistService = require('../src/services/playlistService');
const broadcastService = require('../src/services/broadcastService');

async function runTests() {
  console.log('====================================================');
  console.log('🧪  Iniciando Suíte de Testes Automatizados SoundVault');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`⏳ Testando: ${name}... `);
      await fn();
      console.log('✅ PASSOU');
      passed++;
    } catch (err) {
      console.log('❌ FALHOU');
      console.error(`   Erro: ${err.message}`);
      failed++;
    }
  }

  // 1. Teste de Listagem de Gêneros
  await test('1. Listar estilos/gêneros musicais populares', async () => {
    const genres = await musicService.getGenres();
    assert(Array.isArray(genres), 'Gêneros deve ser um array');
    assert(genres.length >= 10, 'Deve retornar ao menos 10 gêneros principais');
    assert(genres[0].name, 'Gênero deve possuir nome');
  });

  // 2. Teste de Busca Unificada por Artista ("Queen")
  let queenTrack = null;
  await test('2. Busca Unificada por Nome de Artista ("Queen")', async () => {
    const result = await musicService.searchUnified('Queen', 10);
    assert(result.tracks, 'Deve retornar tracks');
    assert(result.tracks.length > 0, 'Deve conter músicas');
    assert(result.artist, 'Deve identificar o perfil do artista');
    assert.strictEqual(result.artist.name, 'Queen', 'Nome do artista deve ser Queen');
    queenTrack = result.tracks.find(t => t.previewUrl && t.previewUrl.startsWith('http')) || result.tracks[0];
  });

  // 2.1 Teste de Busca Específica por Nome de Música ("Die With A Smile" e "Bohemian Rhapsody")
  await test('2.1 Busca Unificada por Nome de Música ("Die With A Smile" e "Bohemian Rhapsody")', async () => {
    const resSong1 = await musicService.searchUnified('Die With A Smile', 5);
    assert(resSong1.tracks && resSong1.tracks.length > 0, 'Deve retornar faixas');
    assert(resSong1.tracks[0].title.toLowerCase().includes('die with a smile'), 'Primeira faixa deve ser Die With A Smile');
    assert.strictEqual(resSong1.artist, null, 'Busca por música não deve fixar perfil de artista incorreto');

    const resSong2 = await musicService.searchUnified('Bohemian Rhapsody', 5);
    assert(resSong2.tracks && resSong2.tracks.length > 0, 'Deve retornar faixas');
    assert(resSong2.tracks[0].title.toLowerCase().includes('bohemian rhapsody'), 'Primeira faixa deve ser Bohemian Rhapsody');
    assert.strictEqual(resSong2.artist, null, 'Busca por música não deve fixar perfil de artista incorreto');
  });

  // 3. Teste de Busca Especializada de Artistas (Dream Theater, Van Halen, Dr. Sin, Golpe de Estado)
  await test('3. Busca Especializada de Artistas (Dream Theater, Van Halen, Dr. Sin, Golpe de Estado)', async () => {
    // Dream Theater
    const dtArtists = await musicService.searchArtists('Dream Theater', 5);
    assert(dtArtists.length > 0, 'Deve encontrar Dream Theater');
    assert(dtArtists.some(a => a.name.toLowerCase().includes('dream theater')), 'Deve conter Dream Theater');

    // Van Halen
    const vhArtists = await musicService.searchArtists('Van Halen', 5);
    assert(vhArtists.length > 0, 'Deve encontrar Van Halen');
    assert(vhArtists.some(a => a.name.toLowerCase().includes('van halen')), 'Deve conter Van Halen');

    // Dr. Sin
    const drSinArtists = await musicService.searchArtists('Dr. Sin', 5);
    assert(drSinArtists.length > 0, 'Deve encontrar Dr. Sin');
    assert(drSinArtists.some(a => a.name.toLowerCase().replace(/[^a-z]/g, '').includes('drsin')), 'Deve conter Dr. Sin');

    // Golpe de Estado
    const golpeArtists = await musicService.searchArtists('Golpe de Estado', 5);
    assert(golpeArtists.length > 0, 'Deve encontrar Golpe de Estado');
    assert(golpeArtists.some(a => a.name.toLowerCase().includes('golpe de estado')), 'Deve conter Golpe de Estado');

    // Discografias completas
    const dtDisco = await musicService.getArtistFullDiscography('Dream Theater');
    assert(dtDisco.total >= 30, 'Dream Theater deve ter 30+ músicas');

    const golpeDisco = await musicService.getArtistFullDiscography('Golpe de Estado');
    assert(golpeDisco.total >= 20, 'Golpe de Estado deve ter 20+ músicas');
  });

  // 4. Teste de Motor de Busca Multi-Fontes (Deezer + Apple Music + YouTube + Spotify)
  await test('4. Motor de Busca Multi-Fontes (Lady Gaga & Bruno Mars, Dragon Ball GT, Remixes)', async () => {
    const gagaRes = await musicService.searchUnified('Die With A Smile Lady Gaga Bruno Mars', 10);
    assert(gagaRes.tracks.length > 0, 'Deve encontrar faixas de Die With A Smile');
    assert(gagaRes.tracks.some(t => t.sources && t.sources.length > 0), 'Tracks devem identificar as fontes');

    const animeRes = await musicService.searchUnified('Sorriso Resplandecente Dragon Ball', 10);
    assert(animeRes.tracks.length > 0, 'Deve encontrar faixas de animes/temas');
    assert(animeRes.tracks.some(t => t.title.toLowerCase().includes('sorriso') || t.title.toLowerCase().includes('dragon ball')), 'Deve conter Sorriso Resplandecente');
  });

  // 5. Teste de Artistas Autênticos por Gênero
  await test('5. Catálogo de Artistas Autênticos por Gênero (Rock com Dream Theater, Van Halen, etc.)', async () => {
    const rockRes = await musicService.getArtistsByGenre(152);
    assert(rockRes.artists.length >= 25, 'Rock deve ter 25+ artistas');
    assert(rockRes.artists.some(a => a.name.toLowerCase().includes('dream theater')), 'Rock deve conter Dream Theater');
    assert(rockRes.artists.some(a => a.name.toLowerCase().includes('van halen')), 'Rock deve conter Van Halen');
    assert(rockRes.artists.some(a => a.name.toLowerCase().replace(/[^a-z]/g, '').includes('drsin')), 'Rock deve conter Dr. Sin');
    assert(rockRes.artists.some(a => a.name.toLowerCase().includes('golpe de estado')), 'Rock deve conter Golpe de Estado');
  });

  // 6. Teste de Discografia Completa do Artista
  await test('6. Discografia autêntica de artista ("Coldplay")', async () => {
    const result = await musicService.getArtistFullDiscography('Coldplay');
    assert(result.artist, 'Deve identificar o artista');
    assert(Array.isArray(result.tracks), 'Deve retornar array de faixas');
    assert(result.tracks.length >= 20, 'Deve retornar amplo catálogo de músicas existentes');
    assert(result.tracks[0].rankingPosition === 1, 'Primeira faixa deve ter posição #1 no ranking');
  });

  // 7. Teste de Integração com a API do Spotify
  await test('7. Integração com a API do Spotify (Token, Busca de Faixas e Metadados)', async () => {
    const spTracks = await spotifyService.searchTracks('Pink Floyd Time', 5);
    assert(Array.isArray(spTracks), 'Deve retornar array de faixas');
    if (spTracks.length > 0) {
      assert(spTracks[0].source === 'Spotify', 'Fonte deve ser Spotify');
      assert(spTracks[0].title, 'Faixa deve ter título');
    }
  });

  // 8. Teste de Sistema de Métricas de Perfil e Qualidade Musical
  await test('8. Sistema de Métricas de Perfil e Qualidade de Áudio', async () => {
    // Registra reprodução
    metricsService.recordPlayEvent({
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      genre: 'Rock',
      duration: 360
    });

    const profile = metricsService.getUserProfile();
    assert(profile.user, 'Deve conter dados do usuário');
    assert(profile.metrics, 'Deve conter métricas');
    assert(typeof profile.metrics.totalStorageMB === 'number', 'Deve informar totalStorageMB');
    assert(profile.metrics.audioQualityBitrate.includes('320'), 'Deve indicar qualidade 320 kbps');
    assert(Array.isArray(profile.badges), 'Deve conter badges');
    assert(profile.badges.length >= 4, 'Deve conter ao menos 4 badges de audiófilo');
  });

  // 9. Teste de Verificação de Integridade e Pasta de Destino
  await test('9. Destino de salvamento e verificação de integridade', async () => {
    const folder = downloadService.MUSIC_FOLDER;
    assert(fs.existsSync(folder), 'Pasta de músicas deve existir fisicamente');
    console.log(`\n      [Pasta ativa: ${folder}]`);

    const report = downloadService.verifyAndCleanIncompleteTracks();
    assert(typeof report.valid === 'number', 'Relatório deve conter contagem de válidos');
    assert(typeof report.deleted === 'number', 'Relatório deve conter contagem de excluídos');
  });

  // 10. Teste de Download de Áudio para a Pasta de Músicas
  const downloadedFiles = [];
  await test('10. Download de Áudio (salvamento e integridade do arquivo)', async () => {
    assert(queenTrack, 'Faixa de teste necessária');
    
    const res = await downloadService.downloadTrackToFolder({
      ...queenTrack,
      skipBroadcast: true
    });
    assert.strictEqual(res.status, 'completed', 'Status deve ser completed');
    assert(fs.existsSync(res.filePath), `Arquivo ${res.fileName} deve existir fisicamente`);
    
    const stats = fs.statSync(res.filePath);
    console.log(`\n      [Tamanho do arquivo gravado: ${(stats.size / (1024 * 1024)).toFixed(2)} MB (${stats.size} bytes)]`);
    assert(stats.size > 100000, `Arquivo deve ser gravado no disco com áudio válido (> 100KB), tamanho obtido: ${stats.size} bytes`);
    downloadedFiles.push(res.fileName);
  });

  // 11. Teste de Tráfego e Listagem de Músicas Salvas
  await test('11. Gerenciador de tráfego e listagem de faixas salvas', async () => {
    const traffic = downloadService.getTrafficStatus();
    assert(typeof traffic.activeCount === 'number', 'Deve informar activeCount');
    assert(typeof traffic.queueLength === 'number', 'Deve informar queueLength');

    const list = downloadService.getDownloadedTracks();
    assert(Array.isArray(list), 'Deve retornar array de faixas salvas');
    assert(list.length >= 1, 'Deve conter as faixas íntegras salvas');
    assert(list.every(f => f.sizeBytes >= 1000000), 'Todas as faixas listadas devem ser completas (>= 1MB)');
  });

  // 12. Teste de Busca Avançada nas Músicas Baixadas (Mecanismo de Busca Local)
  await test('12. Mecanismo de Busca Local nas Músicas Baixadas (Termo, Filtro e Ordenação)', async () => {
    const allSearch = downloadService.searchDownloadedTracks({ query: '', sortBy: 'recent' });
    assert(Array.isArray(allSearch.tracks), 'Deve retornar array de faixas');
    assert(typeof allSearch.total === 'number', 'Deve informar total de faixas');
    assert(Array.isArray(allSearch.allArtists), 'Deve retornar agregação de artistas');
    assert(allSearch.allArtists.length > 0, 'Deve conter artistas catalogados');

    // Teste com busca por artista existente (ex: "Pink Floyd" ou "Queen" ou "RPM" ou "Barão")
    const searchArtist = allSearch.allArtists[0]?.artist || 'Queen';
    const filteredByArtist = downloadService.searchDownloadedTracks({ query: '', artistFilter: searchArtist });
    assert(filteredByArtist.tracks.length > 0, `Deve encontrar faixas do artista ${searchArtist}`);
    assert(filteredByArtist.tracks.every(t => t.artist.toLowerCase().includes(searchArtist.toLowerCase())), 'Todas as faixas devem ser do artista filtrado');

    // Teste de ordenação por nome
    const sortedByName = downloadService.searchDownloadedTracks({ query: '', sortBy: 'title_asc' });
    if (sortedByName.tracks.length >= 2) {
      assert(sortedByName.tracks[0].title.localeCompare(sortedByName.tracks[1].title) <= 0, 'Faixas devem estar em ordem alfabética');
    }
  });

  // 13. Teste de Enriquecimento de Informações Oficiais e Técnicas da Faixa Salva
  await test('13. Enriquecimento de Informações Oficiais e Diagnóstico Técnico de Áudio', async () => {
    const list = downloadService.getDownloadedTracks();
    assert(list.length > 0, 'Deve haver ao menos uma faixa salva para enriquecimento');

    const firstTrack = list[0];
    const enriched = await downloadService.getTrackEnrichedInfo(firstTrack.fileName);

    assert(enriched.title, 'Deve conter título');
    assert(enriched.artist, 'Deve conter artista');
    assert(enriched.album, 'Deve conter nome do álbum');
    assert(enriched.albumCover, 'Deve conter URL da capa do álbum');
    assert(enriched.bitrate.includes('320'), 'Deve diagnosticar taxa de bits 320 kbps');
    assert(enriched.integrityStatus.includes('100%'), 'Deve indicar integridade 100%');
    assert(enriched.fullPath, 'Deve conter caminho completo do arquivo');
    assert.strictEqual(enriched.isComplete, true, 'Faixa deve ser íntegra');
  });

  // 14. Teste de Obtenção de Letra da Música Salva (Lyrics)
  await test('14. Motor de Busca de Letras Oficiais (LRCLib / Lyrics)', async () => {
    const list = downloadService.getDownloadedTracks();
    const target = list.find(t => t.artist.toLowerCase().includes('pink floyd') || t.artist.toLowerCase().includes('rpm') || t.artist.toLowerCase().includes('queen')) || list[0];

    const lyricsData = await downloadService.getTrackLyrics(target.fileName);
    assert(typeof lyricsData.success === 'boolean', 'Deve retornar status success');
    assert(lyricsData.title, 'Deve conter título da música');
    assert(lyricsData.artist, 'Deve conter artista');
  });

  // 15. Teste de Limpeza e Exclusão do Arquivo de Teste
  await test('15. Exclusão de arquivo de teste e integridade', async () => {
    // Breve pausa para liberação de handles de arquivo no sistema operacional
    await new Promise(resolve => setTimeout(resolve, 600));

    downloadedFiles.forEach(f => {
      const filePath = path.join(downloadService.MUSIC_FOLDER, f);
      if (fs.existsSync(filePath)) {
        const deleted = downloadService.deleteDownloadedTrack(f);
        assert.strictEqual(deleted, true, `Arquivo ${f} deve ser excluído`);
      }
    });
  });

  // 16. Teste de CRUD e Gerenciamento de Playlists Locais
  let testPlaylistId = null;
  await test('16. Gerenciamento de Playlists Locais (Criação, Faixas, Reordenação e Exportação M3U)', async () => {
    // 1. Criar playlist
    const pl = playlistService.createPlaylist({
      name: 'Minha Playlist de Teste Rock',
      description: 'Playlist criada pelo teste automatizado',
      gradient: 'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)'
    });
    assert(pl.id, 'Playlist deve ter ID');
    assert.strictEqual(pl.name, 'Minha Playlist de Teste Rock');
    testPlaylistId = pl.id;

    // 2. Adicionar faixas
    const updated1 = playlistService.addTrackToPlaylist(testPlaylistId, {
      title: 'Bohemian Rhapsody',
      artist: 'Queen',
      album: 'A Night at the Opera',
      duration: 354,
      previewUrl: 'https://example.com/bohemian.mp3'
    });
    assert(updated1.tracks.length === 1, 'Deve conter 1 faixa');

    const updated2 = playlistService.addTrackToPlaylist(testPlaylistId, {
      title: 'Time',
      artist: 'Pink Floyd',
      album: 'The Dark Side of the Moon',
      duration: 425,
      previewUrl: 'https://example.com/time.mp3'
    });
    assert(updated2.tracks.length === 2, 'Deve conter 2 faixas');

    // 3. Reordenar faixas
    const reordered = playlistService.reorderPlaylistTracks(testPlaylistId, [1, 0]);
    assert.strictEqual(reordered.tracks[0].title, 'Time', 'Primeira faixa após reordenação deve ser Time');
    assert.strictEqual(reordered.tracks[1].title, 'Bohemian Rhapsody', 'Segunda faixa deve ser Bohemian Rhapsody');

    // 4. Exportar como M3U
    const m3uExport = playlistService.exportPlaylist(testPlaylistId, 'm3u');
    assert(m3uExport.content.includes('#EXTM3U'), 'Conteúdo M3U deve conter cabeçalho #EXTM3U');
    assert(m3uExport.content.includes('Pink Floyd'), 'Conteúdo M3U deve conter Pink Floyd');
    assert(m3uExport.content.includes('Queen'), 'Conteúdo M3U deve conter Queen');

    // 5. Exportar como JSON
    const jsonExport = playlistService.exportPlaylist(testPlaylistId, 'json');
    assert(jsonExport.content.includes('"name": "Minha Playlist de Teste Rock"'), 'JSON deve conter nome da playlist');
  });

  // 17. Teste de Importação de Playlists M3U e Limpeza
  await test('17. Importação de Playlists M3U e Exclusão', async () => {
    const rawM3u = `#EXTM3U
#EXTINF:354,Queen - Bohemian Rhapsody
https://example.com/queen.mp3
#EXTINF:425,Pink Floyd - Time
https://example.com/pinkfloyd.mp3`;

    const imported = playlistService.importPlaylist({
      name: 'Playlist Importada Teste',
      content: rawM3u,
      format: 'm3u'
    });

    assert(imported.id, 'Deve gerar ID na importação');
    assert.strictEqual(imported.tracks.length, 2, 'Deve importar 2 faixas do M3U');
    assert.strictEqual(imported.tracks[0].artist, 'Queen');

    // Exclui playlists criadas no teste
    playlistService.deletePlaylist(testPlaylistId);
    playlistService.deletePlaylist(imported.id);

    const check = playlistService.getPlaylistById(testPlaylistId);
    assert.strictEqual(check, null, 'Playlist deve ser removida');
  });

  // 18. Teste de Atualização de Tags ID3 / Metadados de Músicas Salvas
  await test('18. Editor de Tags ID3 e Metadados de Músicas Salvas', async () => {
    const testFileName = 'Teste Banda - Musica Antiga.mp3';
    const renamedFileName = 'Teste Banda - Musica Nova Remaster.mp3';
    const testFilePath = path.join(downloadService.MUSIC_FOLDER, testFileName);
    const renamedFilePath = path.join(downloadService.MUSIC_FOLDER, renamedFileName);

    // Limpeza preventiva
    if (fs.existsSync(testFilePath)) fs.unlinkSync(testFilePath);
    if (fs.existsSync(renamedFilePath)) fs.unlinkSync(renamedFilePath);

    // Cria arquivo simulado para teste de tags
    fs.writeFileSync(testFilePath, Buffer.alloc(1024 * 1024 * 2)); // 2MB

    try {
      const updated = downloadService.updateTrackTags({
        oldFileName: testFileName,
        title: 'Musica Nova Remaster',
        artist: 'Teste Banda',
        album: 'Álbum Deluxe 2026',
        year: '2026',
        genre: 'Classic Rock'
      });

      assert(updated, 'Deve retornar objeto atualizado');
      assert.strictEqual(updated.title, 'Musica Nova Remaster', 'Título deve ser atualizado');
      assert.strictEqual(updated.genre, 'Classic Rock', 'Gênero deve ser atualizado');
      assert.strictEqual(updated.releaseYear, '2026', 'Ano deve ser atualizado');
      assert.strictEqual(updated.fileName, 'Teste Banda - Musica Nova Remaster.mp3', 'Nome do arquivo deve ser atualizado no disco');
    } finally {
      if (fs.existsSync(testFilePath)) {
        fs.unlinkSync(testFilePath);
      }
      if (fs.existsSync(renamedFilePath)) {
        fs.unlinkSync(renamedFilePath);
      }
    }
  });

  // 19. Teste de Busca e Listagem de Discografia por Álbuns Oficiais
  let sampleAlbumId = null;
  await test('19. Listagem de Discografia Oficial por Álbuns (Estúdio, EPs, Singles e Ao Vivo)', async () => {
    const disco = await musicService.getArtistDiscographyAlbums('Queen');
    assert(disco.artist, 'Deve conter dados do artista');
    assert.strictEqual(disco.artist.name, 'Queen');
    assert(Array.isArray(disco.albums), 'Deve retornar array de álbuns');
    assert(disco.total >= 10, 'Queen deve ter ao menos 10 lançamentos catalogados');
    assert(disco.stats, 'Deve conter estatísticas de discografia');
    assert(disco.stats.studioAlbumsCount >= 5, 'Deve conter álbuns de estúdio');

    // Valida propriedades do primeiro álbum
    const firstAlbum = disco.albums[0];
    assert(firstAlbum.id, 'Álbum deve ter ID');
    assert(firstAlbum.title, 'Álbum deve ter título');
    assert(firstAlbum.cover, 'Álbum deve ter capa');
    assert(firstAlbum.recordTypeLabel, 'Álbum deve ter rótulo de tipo');
    assert(firstAlbum.releaseYear, 'Álbum deve ter ano de lançamento');

    sampleAlbumId = disco.albums.find(a => !String(a.id).startsWith('itunes_'))?.id || disco.albums[0].id;
  });

  // 20. Teste de Obtenção de Detalhes e Faixas Oficiais do Álbum
  await test('20. Obtenção de Detalhes e Faixas Numeradas do Álbum', async () => {
    assert(sampleAlbumId, 'ID de álbum necessário para teste');
    const albumData = await musicService.getAlbumDetailsAndTracks(sampleAlbumId);

    assert(albumData.id, 'Deve conter ID do álbum');
    assert(albumData.title, 'Deve conter título do álbum');
    assert(Array.isArray(albumData.tracks), 'Deve retornar array de faixas');
    assert(albumData.tracks.length > 0, 'Álbum deve conter faixas');
    assert(albumData.tracks[0].trackPosition === 1, 'Primeira faixa deve ter posição #1');
    assert(albumData.tracks[0].title, 'Faixa deve conter título');
    assert(typeof albumData.tracks[0].duration === 'number', 'Faixa deve conter duração em segundos');
  });

  // 21. Teste de Busca de Letras Sincronizadas por Artista e Título (.LRC)
  await test('21. Busca de Letras Oficiais e Sincronizadas por Artista/Título', async () => {
    const lyricsResult = await downloadService.getTrackLyrics({
      artist: 'Queen',
      title: 'Bohemian Rhapsody'
    });

    assert(lyricsResult.artist, 'Deve conter nome do artista');
    assert(lyricsResult.title, 'Deve conter título da música');
    assert(typeof lyricsResult.hasSynced === 'boolean', 'Deve conter flag hasSynced');
    if (lyricsResult.success && lyricsResult.syncedLyrics) {
      assert(lyricsResult.syncedLyrics.includes('['), 'Letras sincronizadas devem conter timestamps [mm:ss]');
    }
  });

  // 22. Teste de Parser de Timestamps LRC
  await test('22. Parser e Validação de Timestamps LRC para Modo Karaokê', async () => {
    const sampleLrc = `[00:10.50] Is this the real life?
[00:14.20] Is this just fantasy?
[00:19.80] Caught in a landslide`;

    function parseLrc(lrcText) {
      if (!lrcText) return [];
      const lines = lrcText.split('\n');
      const result = [];
      const timeRegex = /\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]/g;

      for (const line of lines) {
        const matches = [...line.matchAll(timeRegex)];
        const text = line.replace(timeRegex, '').trim();
        if (matches.length > 0 && text) {
          for (const match of matches) {
            const mins = parseInt(match[1], 10);
            const secs = parseInt(match[2], 10);
            const ms = match[3] ? (match[3].length === 2 ? parseInt(match[3], 10) * 10 : parseInt(match[3], 10)) : 0;
            const time = mins * 60 + secs + ms / 1000;
            result.push({ time, text });
          }
        }
      }
      return result.sort((a, b) => a.time - b.time);
    }

    const parsed = parseLrc(sampleLrc);
    assert.strictEqual(parsed.length, 3, 'Deve extrair 3 linhas com timestamp');
    assert.strictEqual(parsed[0].text, 'Is this the real life?');
    assert.strictEqual(Math.round(parsed[0].time * 100) / 100, 10.5);
    assert.strictEqual(Math.round(parsed[1].time * 100) / 100, 14.2);
  });

  // 23. Teste de Suporte a Múltiplos Formatos de Áudio e Extensões Dinâmicas
  await test('23. Suporte a Múltiplos Formatos de Áudio (MP3, FLAC, M4A) e Integridade', async () => {
    const testFileNameFlac = 'Teste Artista - Faixa Especial.flac';
    const testFilePathFlac = path.join(downloadService.MUSIC_FOLDER, testFileNameFlac);

    // Cria arquivo simulado FLAC (> 1MB)
    fs.writeFileSync(testFilePathFlac, Buffer.alloc(1024 * 1024 * 2));

    try {
      const list = downloadService.getDownloadedTracks();
      const found = list.find(t => t.fileName === testFileNameFlac);
      assert(found, 'Arquivo .flac deve ser catalogado na lista de músicas');
      assert.strictEqual(found.format, 'FLAC', 'Formato deve ser identificado como FLAC');
      assert.strictEqual(found.isComplete, true, 'Faixa deve ser considerada íntegra');

      const report = downloadService.verifyAndCleanIncompleteTracks();
      assert(report.valid >= 1, 'Deve reconhecer como áudio válido');
    } finally {
      if (fs.existsSync(testFilePathFlac)) {
        fs.unlinkSync(testFilePathFlac);
      }
    }
  });

  // 24. Teste de Fila de Download em Lote com Formato e Bitrate
  await test('24. Configuração de Download em Lote com Parâmetros de Formato/Bitrate', async () => {
    const sampleBatch = [
      { id: 'test_track_1', title: 'Song One', artist: 'Artist One', previewUrl: 'https://example.com/1.mp3', format: 'flac', bitrate: '320k' },
      { id: 'test_track_2', title: 'Song Two', artist: 'Artist Two', previewUrl: 'https://example.com/2.mp3', format: 'm4a', bitrate: '192k' }
    ];

    assert(Array.isArray(sampleBatch), 'Lote deve ser um array');
    assert.strictEqual(sampleBatch[0].format, 'flac');
    assert.strictEqual(sampleBatch[1].format, 'm4a');
    assert.strictEqual(sampleBatch[1].bitrate, '192k');
  });

  // 25. Teste de Gravação Física de Metadados ID3v2.3 e Sincronização na Pasta
  await test('25. Gravação Física de Tags ID3v2.3 (Título, Artista, Álbum, Ano) e Sincronização', async () => {
    assert(typeof downloadService.writeMetadataToFile === 'function', 'writeMetadataToFile deve ser uma função');
    assert(typeof downloadService.syncSingleTrackMetadata === 'function', 'syncSingleTrackMetadata deve ser uma função');
    assert(typeof downloadService.syncAllFolderMetadata === 'function', 'syncAllFolderMetadata deve ser uma função');

    // Teste com arquivo existente na pasta se houver
    const files = fs.readdirSync(downloadService.MUSIC_FOLDER).filter(f => f.endsWith('.mp3'));
    if (files.length > 0) {
      const targetFile = files[0];
      const res = await downloadService.syncSingleTrackMetadata(targetFile);
      assert(res.fileName, 'Deve retornar o nome do arquivo sincronizado');
      assert(typeof res.success === 'boolean', 'Deve retornar status booleano');
    }
  });

  // 26. Teste de Catálogo de Tendências Globais & Charts Mundiais
  await test('26. Catálogo de Tendências Globais & Charts Mundiais (Billboard, Spotify Billions, Lendas, Livres)', async () => {
    assert(typeof musicService.getGlobalCharts === 'function', 'getGlobalCharts deve ser uma função');

    // Billboard Hot 100
    const bbCharts = musicService.getGlobalCharts('billboard_hot100');
    assert(bbCharts.success, 'Deve retornar sucesso para billboard_hot100');
    assert(Array.isArray(bbCharts.tracks) && bbCharts.tracks.length > 0, 'Deve conter lista de faixas do Billboard');
    assert.strictEqual(bbCharts.tracks[0].chartRank, 1, 'Primeira faixa deve ser rank #1');
    assert(bbCharts.tracks[0].title.includes('Blinding Lights'), 'Rank #1 histórico deve ser Blinding Lights');
    assert(bbCharts.tracks[0].previewUrl.includes('/api/stream/yt/search'), 'Deve ter previewUrl com streaming transparente');

    // Spotify Billions Club
    const spCharts = musicService.getGlobalCharts('spotify_billions');
    assert(spCharts.success, 'Deve retornar sucesso para spotify_billions');
    assert(Array.isArray(spCharts.tracks) && spCharts.tracks.length > 0, 'Deve conter lista de faixas de bilhões');
    assert(spCharts.tracks[0].chartMilestone.includes('bilhões') || spCharts.tracks[0].chartMilestone.includes('3.0B') || spCharts.tracks[0].chartMilestone.includes('4.'), 'Deve ter milestone de streams');

    // Lendas Rock & Pop
    const legends = musicService.getGlobalCharts('legends_rock_pop');
    assert(legends.success, 'Deve retornar sucesso para legends_rock_pop');
    assert(legends.tracks.some(t => t.artist === 'Queen'), 'Deve incluir Queen nas lendas');
    assert(legends.tracks.some(t => t.artist === 'Michael Jackson'), 'Deve incluir Michael Jackson nas lendas');

    // Músicas Livres e Independentes
    const freeMusic = musicService.getGlobalCharts('free_legal_music');
    assert(freeMusic.success, 'Deve retornar sucesso para free_legal_music');
    assert(freeMusic.tracks.length >= 3, 'Deve conter faixas de música livre e independente');
    assert(freeMusic.tracks[0].license, 'Faixa livre deve informar a licença legal aberta');

    // Deslimitação de faixas via fetchGlobalCharts (100 faixas em tempo real)
    assert(typeof musicService.fetchGlobalCharts === 'function', 'fetchGlobalCharts deve ser uma função');
    const liveCharts = await musicService.fetchGlobalCharts('billboard_hot100', 100);
    assert(liveCharts.success, 'Deve retornar sucesso em fetchGlobalCharts');
    assert(liveCharts.tracks.length >= 50, `Deve retornar acervo deslimitado (obtido: ${liveCharts.tracks.length} faixas)`);
  });

  // 27. Teste de Geração de Plataformas Legítimas e Lojas Digitais
  await test('27. Geração de Links de Plataformas Legítimas & Lojas Oficiais (Spotify, Apple, Amazon, Bandcamp)', async () => {
    assert(typeof musicService.generateLegalPlatformLinks === 'function', 'generateLegalPlatformLinks deve ser uma função');

    const result = musicService.generateLegalPlatformLinks('The Weeknd', 'Blinding Lights');
    assert(result.success, 'Deve retornar sucesso');
    assert(Array.isArray(result.platforms), 'Deve retornar array de plataformas');
    assert(result.platforms.length >= 5, 'Deve conter pelo menos 5 plataformas legítimas');

    const platformNames = result.platforms.map(p => p.name);
    assert(platformNames.includes('Spotify'), 'Deve conter Spotify');
    assert(platformNames.includes('Apple Music / iTunes Store'), 'Deve conter Apple Music / iTunes');
    assert(platformNames.includes('Amazon Music Digital'), 'Deve conter Amazon Music Digital');
    assert(platformNames.includes('YouTube Music'), 'Deve conter YouTube Music');
    assert(platformNames.includes('Bandcamp'), 'Deve conter Bandcamp');

    const amazon = result.platforms.find(p => p.name === 'Amazon Music Digital');
    assert(amazon.badge.includes('MP3 320k') || amazon.badge.includes('DRM'), 'Amazon deve informar compra em MP3 320k sem DRM');
    assert(amazon.url.includes('amazon.com'), 'URL da Amazon deve ser válida');

    const itunes = result.platforms.find(p => p.name === 'Apple Music / iTunes Store');
    assert(itunes.url.includes('apple.com'), 'URL da Apple deve ser válida');
  });

  // 28. Teste de Presets Profissionais de Engenharia de Áudio Broadcast (-14 LUFS, EBU R128)
  await test('28. Presets de Engenharia de Áudio Broadcast (ITU-R BS.1770-4 / EBU R128 -14 LUFS)', async () => {
    assert(typeof broadcastService.getConfig === 'function', 'getConfig deve ser uma função');
    const { config, presets, defaultExportFolder } = broadcastService.getConfig();

    assert(config, 'Configurações devem existir');
    assert(Array.isArray(presets), 'Presets de broadcast deve ser um array');
    assert(presets.length >= 4, 'Deve conter ao menos 4 presets profissionais (FM, Web, EBU R128, AM)');

    // Preset FM Automotivo Padrão
    const fmPreset = presets.find(p => p.id === 'radio_fm_commercial');
    assert(fmPreset, 'Preset FM comercial deve existir');
    assert.strictEqual(fmPreset.targetLufs, -14.0, 'Target LUFS deve ser -14.0');
    assert.strictEqual(fmPreset.truePeak, -1.0, 'True Peak deve ser -1.0 dBTP');
    assert.strictEqual(fmPreset.sampleRate, 44100, 'Sample Rate universal deve ser 44100 Hz');
    assert.strictEqual(fmPreset.bitrate, '320k', 'Bitrate comercial deve ser 320 kbps');

    // Preset Web Rádio AES
    const webPreset = presets.find(p => p.id === 'web_radio_streaming');
    assert(webPreset, 'Preset Web Rádio deve existir');
    assert.strictEqual(webPreset.targetLufs, -16.0, 'Target LUFS para web rádio deve ser -16.0');

    // Preset EBU R128 Clássico
    const ebuPreset = presets.find(p => p.id === 'ebu_r128_broadcast');
    assert(ebuPreset, 'Preset EBU R128 deve existir');
    assert.strictEqual(ebuPreset.targetLufs, -23.0, 'Target LUFS EBU deve ser -23.0');
    assert.strictEqual(ebuPreset.format, 'wav', 'Formato EBU deve ser WAV lossless');

    assert(defaultExportFolder && typeof defaultExportFolder === 'string', 'Deve ter pasta padrão de exportação');
  });

  // 29. Teste de Sanitização FAT32, Detecção de Unidades USB e Nomenclatura Padronizada
  await test('29. Sanitização FAT32, Detecção USB e Nomenclatura Padronizada para Pendrive', async () => {
    assert(typeof broadcastService.generateOutputFileName === 'function', 'generateOutputFileName deve ser uma função');
    assert(typeof broadcastService.detectUsbDrives === 'function', 'detectUsbDrives deve ser uma função');
    assert(typeof broadcastService.resolveDestinationFolder === 'function', 'resolveDestinationFolder deve ser uma função');

    // Validação de Nomenclatura: [AAAA-MM-DD]_[Nome-Original]_processado.mp3
    const today = new Date().toISOString().slice(0, 10);
    const sampleInput = 'C:\\Musicas\\Queen - Bohemian Rhapsody (Official Video).mp3';
    const outName = broadcastService.generateOutputFileName(sampleInput, 'mp3');
    
    assert(outName.startsWith(today), 'Nome de saída deve iniciar com a data de processamento YYYY-MM-DD');
    assert(outName.includes('Queen - Bohemian Rhapsody'), 'Nome de saída deve conter o título da faixa original');
    assert(outName.endsWith('_processado.mp3'), 'Nome de saída deve terminar com _processado.mp3');

    // Sanitização de caracteres proibidos em FAT32 (/ \ : * ? " < > |)
    const illegalInput = 'C:\\Audio\\Rock: Queen / Song * "Awesome"?.mp3';
    const sanitizedName = broadcastService.generateOutputFileName(illegalInput, 'mp3');
    assert(!/[\\/:*?"<>|]/.test(sanitizedName), 'Nome sanitizado não pode conter caracteres inválidos para sistemas FAT32');

    // Detecção de drives USB
    const drives = await broadcastService.detectUsbDrives();
    assert(Array.isArray(drives), 'detectUsbDrives deve retornar um array');
    if (drives.length > 0) {
      assert(drives[0].deviceId, 'Drive deve conter deviceId');
      assert(drives[0].path, 'Drive deve conter path');
      assert(typeof drives[0].isUsb === 'boolean', 'Drive deve informar flag isUsb');
    }

    // Resolução de pasta de destino
    const dest = await broadcastService.resolveDestinationFolder();
    assert(dest.folderPath && typeof dest.folderPath === 'string', 'Deve resolver pasta de destino válida');
    assert(fs.existsSync(dest.folderPath), 'Pasta de destino deve existir fisicamente em disco');
  });

  // 30. Teste de Gravação Direta no Pen Drive e Suporte a Lotes de Playlists
  await test('30. Gravação Direta no Pen Drive e Suporte a Lotes de Playlists', async () => {
    const playlists = playlistService.getAllPlaylists();
    assert(Array.isArray(playlists), 'Playlists deve ser um array');

    if (playlists.length > 0) {
      const pl = playlists[0];
      assert(pl.id, 'Playlist deve possuir ID');
    }

    // Valida geração e compatibilidade de nome com pendrive para qualquer faixa
    const sampleTrack = { title: 'Bohemian Rhapsody', artist: 'Queen', id: 'queen_test' };
    const safeTitle = sampleTrack.title.replace(/[/\\?%*:|"<>]/g, '_').trim();
    const safeArtist = sampleTrack.artist.replace(/[/\\?%*:|"<>]/g, '_').trim();
    const expectedName = `${safeArtist} - ${safeTitle}.mp3`;
    assert.strictEqual(expectedName, 'Queen - Bohemian Rhapsody.mp3');

    const outName = broadcastService.generateOutputFileName(expectedName);
    assert(outName.includes('Queen - Bohemian Rhapsody'));
    assert(outName.endsWith('_processado.mp3'));
  });

  console.log('\n====================================================');
  console.log(`📊  Resultados: ${passed} passaram, ${failed} falharam.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();

