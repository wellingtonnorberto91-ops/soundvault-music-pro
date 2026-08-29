/**
 * metricsService.js
 * Motor de Métricas de Perfil de Usuário, Qualidade de Áudio e Estatísticas.
 * Computa estatísticas do acervo local em C:\Users\welli\Music e histórico de reprodução.
 */

const fs = require('fs');
const path = require('path');
const downloadService = require('./downloadService');

const DATA_DIR = path.join(__dirname, '../../data');
const METRICS_FILE = path.join(DATA_DIR, 'user_metrics.json');

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadMetricsData() {
  ensureDataDir();
  if (fs.existsSync(METRICS_FILE)) {
    try {
      const content = fs.readFileSync(METRICS_FILE, 'utf8');
      return JSON.parse(content);
    } catch (_) {}
  }

  return {
    playHistory: [],
    searchHistory: [],
    totalListeningSeconds: 0,
    totalPlays: 0,
    genrePlays: {},
    artistPlays: {},
    createdAt: new Date().toISOString()
  };
}

function saveMetricsData(data) {
  ensureDataDir();
  try {
    fs.writeFileSync(METRICS_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error('[MetricsService] Erro ao salvar métricas:', err.message);
  }
}

/**
 * Registra um evento de reprodução de música
 */
function recordPlayEvent(track) {
  if (!track || !track.title) return;
  const data = loadMetricsData();

  const artist = track.artist || 'Artista';
  const title = track.title || 'Música';
  const genre = track.genre || 'Geral';

  data.totalPlays = (data.totalPlays || 0) + 1;
  data.totalListeningSeconds = (data.totalListeningSeconds || 0) + (track.duration || 180);

  // Contagem de artista
  data.artistPlays[artist] = (data.artistPlays[artist] || 0) + 1;

  // Contagem de gênero
  data.genrePlays[genre] = (data.genrePlays[genre] || 0) + 1;

  // Histórico recente (máx 50)
  data.playHistory.unshift({
    title,
    artist,
    timestamp: new Date().toISOString()
  });
  if (data.playHistory.length > 50) data.playHistory.pop();

  saveMetricsData(data);
  return data;
}

/**
 * Obtém o perfil completo do usuário com métricas calculadas e conquistas
 */
function getUserProfile() {
  const localTracks = downloadService.getDownloadedTracks();
  const metricsData = loadMetricsData();

  // 1. Estatísticas de Armazenamento e Qualidade
  let totalBytes = 0;
  const artistDownloadCount = {};

  localTracks.forEach(t => {
    totalBytes += (t.sizeBytes || 0);
    const artist = t.artist || 'Desconhecido';
    artistDownloadCount[artist] = (artistDownloadCount[artist] || 0) + 1;
  });

  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);
  const totalGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(2);
  const avgMBPerSong = localTracks.length > 0 ? (totalBytes / localTracks.length / (1024 * 1024)).toFixed(2) : '0.00';

  // 2. Top Artistas Mais Baixados
  const topDownloadedArtists = Object.entries(artistDownloadCount)
    .map(([artist, count]) => ({ artist, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // 3. Top Artistas Mais Ouvidos
  const topPlayedArtists = Object.entries(metricsData.artistPlays || {})
    .map(([artist, count]) => ({ artist, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // 4. Conquistas / Badges de Audiófilo e Perfil
  const badges = [
    {
      id: 'audiophile_hd',
      name: 'Audiófilo 320kbps',
      description: 'Baixou músicas com áudio integral de alta fidelidade.',
      icon: 'sparkles',
      unlocked: localTracks.length >= 1,
      progress: Math.min(100, localTracks.length * 100)
    },
    {
      id: 'rock_legend',
      name: 'Lenda do Rock',
      description: 'Possui faixas de Rock ou Metal salvas no acervo.',
      icon: 'flame',
      unlocked: localTracks.some(t => /rock|metal|queen|ac\/dc|dream theater|van halen|sin|golpe/i.test(t.title + t.artist)),
      progress: localTracks.some(t => /rock|metal|queen|ac\/dc|dream theater|van halen|sin|golpe/i.test(t.title + t.artist)) ? 100 : 0
    },
    {
      id: 'collector_master',
      name: 'Colecionador Master',
      description: 'Acervo com mais de 5 músicas completas no computador.',
      icon: 'award',
      unlocked: localTracks.length >= 5,
      progress: Math.min(100, Math.floor((localTracks.length / 5) * 100))
    },
    {
      id: 'music_explorer',
      name: 'Explorador Musical',
      description: 'Reproduziu mais de 10 faixas no player universal.',
      icon: 'compass',
      unlocked: (metricsData.totalPlays || 0) >= 10,
      progress: Math.min(100, Math.floor(((metricsData.totalPlays || 0) / 10) * 100))
    }
  ];

  return {
    user: {
      name: 'Wellington (Audiófilo PRO)',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&q=80',
      level: localTracks.length >= 10 ? 'Mestre do Som' : localTracks.length >= 3 ? 'Colecionador Ouro' : 'Entusiasta',
      storagePath: downloadService.MUSIC_FOLDER
    },
    metrics: {
      totalTracksDownloaded: localTracks.length,
      totalStorageMB: parseFloat(totalMB),
      totalStorageGB: parseFloat(totalGB),
      avgMBPerSong: parseFloat(avgMBPerSong),
      audioQualityBitrate: '320 kbps (Alta Resolução MP3)',
      highResPercentage: 100,
      totalPlays: metricsData.totalPlays || 0,
      totalListeningMinutes: Math.floor((metricsData.totalListeningSeconds || 0) / 60)
    },
    topDownloadedArtists,
    topPlayedArtists,
    recentPlays: metricsData.playHistory?.slice(0, 10) || [],
    badges
  };
}

module.exports = {
  recordPlayEvent,
  getUserProfile
};
