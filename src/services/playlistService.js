/**
 * playlistService.js
 * Serviço completo para gerenciamento e persistência de playlists locais.
 * Suporta criação, edição, exclusão, reordenação, exportação e importação (.m3u / .json).
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '../../data');
const PLAYLISTS_FILE = path.join(DATA_DIR, 'playlists.json');

// Garante que o diretório data existe
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Cores e gradientes pré-definidos para capas de playlists
const GRADIENT_PRESETS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)',
  'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #10b981 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)'
];

/**
 * Lê todas as playlists do arquivo JSON
 * @returns {Array} Lista de playlists
 */
function readPlaylistsData() {
  try {
    if (!fs.existsSync(PLAYLISTS_FILE)) {
      // Cria playlists padrão se o arquivo não existir
      const initialPlaylists = [
        {
          id: 'favorites',
          name: '⭐ Minhas Favoritas',
          description: 'Músicas favoritas salvas para reprodução rápida',
          gradient: GRADIENT_PRESETS[0],
          icon: 'star',
          isSystem: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tracks: []
        },
        {
          id: 'rock-classics',
          name: '🎸 Rock & Heavy Metal',
          description: 'Coleção com os maiores clássicos do rock nacional e internacional',
          gradient: GRADIENT_PRESETS[3],
          icon: 'flame',
          isSystem: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tracks: []
        }
      ];
      fs.writeFileSync(PLAYLISTS_FILE, JSON.stringify(initialPlaylists, null, 2), 'utf-8');
      return initialPlaylists;
    }
    const raw = fs.readFileSync(PLAYLISTS_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch (error) {
    console.error('[PlaylistService] Erro ao ler playlists.json:', error);
    return [];
  }
}

/**
 * Salva a lista de playlists no arquivo JSON
 * @param {Array} playlists 
 */
function savePlaylistsData(playlists) {
  try {
    fs.writeFileSync(PLAYLISTS_FILE, JSON.stringify(playlists, null, 2), 'utf-8');
    return true;
  } catch (error) {
    console.error('[PlaylistService] Erro ao salvar playlists.json:', error);
    return false;
  }
}

/**
 * Obtém todas as playlists com resumo e estatísticas
 */
function getAllPlaylists() {
  const playlists = readPlaylistsData();
  return playlists.map(p => {
    const totalTracks = Array.isArray(p.tracks) ? p.tracks.length : 0;
    const totalDurationSec = (p.tracks || []).reduce((acc, t) => acc + (t.duration || 0), 0);
    const covers = (p.tracks || [])
      .map(t => t.cover || t.coverMedium || t.albumCover)
      .filter(Boolean)
      .slice(0, 4);

    return {
      id: p.id,
      name: p.name,
      description: p.description || '',
      gradient: p.gradient || GRADIENT_PRESETS[0],
      icon: p.icon || 'music',
      isSystem: !!p.isSystem,
      totalTracks,
      totalDurationSec,
      totalDurationFormatted: formatDuration(totalDurationSec),
      sampleCovers: covers,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt
    };
  });
}

/**
 * Obtém os dados completos de uma playlist específica por ID
 * @param {string} id 
 */
function getPlaylistById(id) {
  const playlists = readPlaylistsData();
  const playlist = playlists.find(p => p.id === id);
  if (!playlist) return null;

  const totalDurationSec = (playlist.tracks || []).reduce((acc, t) => acc + (t.duration || 0), 0);
  return {
    ...playlist,
    totalTracks: (playlist.tracks || []).length,
    totalDurationSec,
    totalDurationFormatted: formatDuration(totalDurationSec)
  };
}

/**
 * Cria uma nova playlist personalizada
 * @param {Object} data { name, description, gradient }
 */
function createPlaylist(data) {
  if (!data || !data.name || !data.name.trim()) {
    throw new Error('O nome da playlist é obrigatório.');
  }

  const playlists = readPlaylistsData();
  const id = 'pl_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
  const randomGradient = GRADIENT_PRESETS[Math.floor(Math.random() * GRADIENT_PRESETS.length)];

  const newPlaylist = {
    id,
    name: data.name.trim(),
    description: (data.description || '').trim(),
    gradient: data.gradient || randomGradient,
    icon: data.icon || 'disc-3',
    isSystem: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    tracks: Array.isArray(data.tracks) ? data.tracks : []
  };

  playlists.push(newPlaylist);
  savePlaylistsData(playlists);
  return newPlaylist;
}

/**
 * Atualiza os dados de uma playlist existente
 * @param {string} id 
 * @param {Object} data 
 */
function updatePlaylist(id, data) {
  const playlists = readPlaylistsData();
  const index = playlists.findIndex(p => p.id === id);
  if (index === -1) {
    throw new Error('Playlist não encontrada.');
  }

  const pl = playlists[index];
  if (data.name && data.name.trim()) {
    pl.name = data.name.trim();
  }
  if (typeof data.description === 'string') {
    pl.description = data.description.trim();
  }
  if (data.gradient) {
    pl.gradient = data.gradient;
  }
  if (data.icon) {
    pl.icon = data.icon;
  }
  pl.updatedAt = new Date().toISOString();

  playlists[index] = pl;
  savePlaylistsData(playlists);
  return pl;
}

/**
 * Exclui uma playlist por ID
 * @param {string} id 
 */
function deletePlaylist(id) {
  const playlists = readPlaylistsData();
  const index = playlists.findIndex(p => p.id === id);
  if (index === -1) {
    throw new Error('Playlist não encontrada.');
  }

  if (playlists[index].isSystem) {
    throw new Error('Não é possível excluir uma playlist padrão do sistema.');
  }

  playlists.splice(index, 1);
  savePlaylistsData(playlists);
  return true;
}

/**
 * Adiciona uma faixa musical a uma playlist
 * @param {string} playlistId 
 * @param {Object} trackInfo 
 */
function addTrackToPlaylist(playlistId, trackInfo) {
  if (!trackInfo || !trackInfo.title) {
    throw new Error('Informações da faixa inválidas.');
  }

  const playlists = readPlaylistsData();
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) {
    throw new Error('Playlist não encontrada.');
  }

  const pl = playlists[index];
  if (!Array.isArray(pl.tracks)) {
    pl.tracks = [];
  }

  // Verifica se já existe na playlist
  const alreadyExists = pl.tracks.some(t => {
    if (trackInfo.id && t.id === trackInfo.id) return true;
    if (trackInfo.fileName && t.fileName === trackInfo.fileName) return true;
    return (
      (t.title || '').toLowerCase() === (trackInfo.title || '').toLowerCase() &&
      (t.artist || '').toLowerCase() === (trackInfo.artist || '').toLowerCase()
    );
  });

  if (alreadyExists) {
    throw new Error('Esta música já está presente na playlist.');
  }

  const normalizedTrack = {
    id: trackInfo.id || 'track_' + Date.now(),
    title: trackInfo.title,
    artist: trackInfo.artist || 'Artista Desconhecido',
    album: trackInfo.album || '',
    duration: parseInt(trackInfo.duration, 10) || 0,
    cover: trackInfo.cover || trackInfo.coverMedium || trackInfo.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&q=80',
    previewUrl: trackInfo.previewUrl || '',
    fileName: trackInfo.fileName || null,
    source: trackInfo.source || 'Local',
    addedAt: new Date().toISOString()
  };

  pl.tracks.push(normalizedTrack);
  pl.updatedAt = new Date().toISOString();

  playlists[index] = pl;
  savePlaylistsData(playlists);
  return pl;
}

/**
 * Remove uma música da playlist pelo ID ou índice
 * @param {string} playlistId 
 * @param {string|number} trackIdentifier 
 */
function removeTrackFromPlaylist(playlistId, trackIdentifier) {
  const playlists = readPlaylistsData();
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) {
    throw new Error('Playlist não encontrada.');
  }

  const pl = playlists[index];
  if (!Array.isArray(pl.tracks)) {
    pl.tracks = [];
    return pl;
  }

  if (typeof trackIdentifier === 'number' || !isNaN(parseInt(trackIdentifier, 10)) && trackIdentifier.toString().length < 5) {
    const idx = parseInt(trackIdentifier, 10);
    if (idx >= 0 && idx < pl.tracks.length) {
      pl.tracks.splice(idx, 1);
    }
  } else {
    pl.tracks = pl.tracks.filter(t => t.id !== trackIdentifier && t.fileName !== trackIdentifier);
  }

  pl.updatedAt = new Date().toISOString();
  playlists[index] = pl;
  savePlaylistsData(playlists);
  return pl;
}

/**
 * Reordena as músicas de uma playlist
 * @param {string} playlistId 
 * @param {Array} newTracksOrIndices 
 */
function reorderPlaylistTracks(playlistId, newTracksOrIndices) {
  if (!Array.isArray(newTracksOrIndices)) {
    throw new Error('Lista de músicas inválida.');
  }

  const playlists = readPlaylistsData();
  const index = playlists.findIndex(p => p.id === playlistId);
  if (index === -1) {
    throw new Error('Playlist não encontrada.');
  }

  const currentTracks = playlists[index].tracks || [];
  let finalTracks = [];

  if (newTracksOrIndices.length > 0 && typeof newTracksOrIndices[0] === 'number') {
    // Array de índices numéricos: [1, 0, 2]
    finalTracks = newTracksOrIndices.map(i => currentTracks[i]).filter(Boolean);
  } else if (newTracksOrIndices.length > 0 && typeof newTracksOrIndices[0] === 'string') {
    // Array de IDs de tracks
    finalTracks = newTracksOrIndices.map(id => currentTracks.find(t => t.id === id || t.fileName === id)).filter(Boolean);
  } else {
    // Array de objetos de tracks
    finalTracks = newTracksOrIndices;
  }

  playlists[index].tracks = finalTracks;
  playlists[index].updatedAt = new Date().toISOString();
  savePlaylistsData(playlists);
  return playlists[index];
}

/**
 * Exporta uma playlist no formato .m3u ou .json
 * @param {string} playlistId 
 * @param {string} format 'm3u' ou 'json'
 */
function exportPlaylist(playlistId, format = 'm3u') {
  const playlist = getPlaylistById(playlistId);
  if (!playlist) {
    throw new Error('Playlist não encontrada.');
  }

  if (format === 'json') {
    return {
      contentType: 'application/json',
      fileName: `${sanitizeFilename(playlist.name)}.json`,
      content: JSON.stringify(playlist, null, 2)
    };
  }

  // Formato M3U Extendido padrão
  let m3u = '#EXTM3U\n';
  m3u += `#PLAYLIST:${playlist.name}\n\n`;

  (playlist.tracks || []).forEach(t => {
    const duration = t.duration || -1;
    const title = `${t.artist} - ${t.title}`;
    m3u += `#EXTINF:${duration},${title}\n`;
    if (t.fileName) {
      m3u += `${t.fileName}\n\n`;
    } else if (t.previewUrl) {
      m3u += `${t.previewUrl}\n\n`;
    } else {
      m3u += `${title}.mp3\n\n`;
    }
  });

  return {
    contentType: 'audio/x-mpegurl',
    fileName: `${sanitizeFilename(playlist.name)}.m3u`,
    content: m3u
  };
}

/**
 * Importa uma playlist a partir de conteúdo M3U ou JSON
 * @param {Object} param0 { name, content, format }
 */
function importPlaylist({ name, content, format }) {
  if (!content) {
    throw new Error('Conteúdo do arquivo não fornecido.');
  }

  let playlistName = name || 'Playlist Importada';
  let tracks = [];

  if (format === 'json' || content.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(content);
      playlistName = parsed.name || playlistName;
      tracks = Array.isArray(parsed.tracks) ? parsed.tracks : [];
    } catch (e) {
      throw new Error('Formato JSON inválido.');
    }
  } else {
    // Parser M3U
    const lines = content.split('\n');
    let currentTrack = null;

    for (let line of lines) {
      line = line.trim();
      if (!line) continue;

      if (line.startsWith('#EXTM3U')) continue;
      if (line.startsWith('#PLAYLIST:')) {
        playlistName = line.replace('#PLAYLIST:', '').trim();
        continue;
      }

      if (line.startsWith('#EXTINF:')) {
        const parts = line.replace('#EXTINF:', '').split(',');
        const duration = parseInt(parts[0], 10) || 0;
        const fullTitle = parts.slice(1).join(',').trim();
        const splitTitle = fullTitle.split(' - ');
        
        currentTrack = {
          id: 'imported_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
          artist: splitTitle.length > 1 ? splitTitle[0].trim() : 'Artista',
          title: splitTitle.length > 1 ? splitTitle.slice(1).join(' - ').trim() : fullTitle,
          duration,
          cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&q=80',
          source: 'Importada'
        };
      } else if (!line.startsWith('#')) {
        if (currentTrack) {
          currentTrack.fileName = line.endsWith('.mp3') ? line : `${currentTrack.artist} - ${currentTrack.title}.mp3`;
          tracks.push(currentTrack);
          currentTrack = null;
        } else {
          // Linha direta com nome de arquivo
          const cleanName = line.replace(/\.mp3$/i, '');
          const parts = cleanName.split(' - ');
          tracks.push({
            id: 'imported_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
            artist: parts.length > 1 ? parts[0].trim() : 'Artista',
            title: parts.length > 1 ? parts.slice(1).join(' - ').trim() : cleanName,
            fileName: line.endsWith('.mp3') ? line : `${line}.mp3`,
            duration: 0,
            cover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&q=80',
            source: 'Importada'
          });
        }
      }
    }
  }

  const created = createPlaylist({
    name: playlistName,
    description: `Importada em ${new Date().toLocaleDateString('pt-BR')} com ${tracks.length} músicas`,
    tracks
  });

  return created;
}

/**
 * Sanitiza nome de arquivo
 */
function sanitizeFilename(input) {
  return (input || 'Playlist')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Formata segundos em mm:ss ou hh:mm:ss
 */
function formatDuration(totalSeconds) {
  if (!totalSeconds || totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${minutes}min`;
  }
  return `${minutes} min`;
}

module.exports = {
  getAllPlaylists,
  getPlaylistById,
  createPlaylist,
  updatePlaylist,
  deletePlaylist,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  reorderPlaylistTracks,
  exportPlaylist,
  importPlaylist,
  GRADIENT_PRESETS
};
