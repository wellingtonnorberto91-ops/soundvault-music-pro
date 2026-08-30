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
    
    const res = await downloadService.downloadTrackToFolder(queenTrack);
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
    downloadedFiles.forEach(f => {
      const filePath = path.join(downloadService.MUSIC_FOLDER, f);
      if (fs.existsSync(filePath)) {
        const deleted = downloadService.deleteDownloadedTrack(f);
        assert.strictEqual(deleted, true, `Arquivo ${f} deve ser excluído`);
      }
    });
  });

  console.log('\n====================================================');
  console.log(`📊  Resultados: ${passed} passaram, ${failed} falharam.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
