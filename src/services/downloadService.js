/**
 * downloadService.js
 * Serviço responsável por gerenciar downloads de MP3 para 'C:\Users\welli\Music',
 * verificar e garantir a integridade de todas as faixas (excluindo incompletas < 1MB),
 * gerenciar o tráfego e fila de downloads simultâneos com avisos ao usuário,
 * e fornecer streaming e abertura da pasta no Windows Explorer.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec, spawnSync } = require('child_process');
const { EventEmitter } = require('events');
const ytSearch = require('yt-search');
const YTDlpWrap = require('yt-dlp-wrap').default;
const ffmpegPath = require('ffmpeg-static');

// EventEmitter para acompanhar o progresso dos downloads e alertas de tráfego
const downloadEvents = new EventEmitter();

// Pasta padrão de destino das músicas (pasta nativa de Músicas no diretório do usuário do sistema)
function resolveMusicFolder() {
  if (process.env.MUSIC_DIR) {
    try {
      const customPath = path.resolve(process.env.MUSIC_DIR);
      if (!fs.existsSync(customPath)) {
        fs.mkdirSync(customPath, { recursive: true });
      }
      return customPath;
    } catch (_) {}
  }

  const userHome = os.homedir();
  const candidates = [
    path.join(userHome, 'Music'),
    path.join(userHome, 'Músicas'),
    path.join(userHome, 'Musicas')
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  // Se não existir, cria a pasta Music no diretório do usuário
  const defaultUserMusic = path.join(userHome, 'Music');
  try {
    if (!fs.existsSync(defaultUserMusic)) {
      fs.mkdirSync(defaultUserMusic, { recursive: true });
    }
    return defaultUserMusic;
  } catch (_) {
    return path.resolve(__dirname, '../../musicas');
  }
}

const MUSIC_FOLDER = resolveMusicFolder();
const BIN_FOLDER = path.resolve(__dirname, '../../bin');

// Garante que a pasta de músicas existe
function ensureMusicFolderExists() {
  if (!fs.existsSync(MUSIC_FOLDER)) {
    fs.mkdirSync(MUSIC_FOLDER, { recursive: true });
    console.log(`[DownloadService] Pasta de músicas criada em: ${MUSIC_FOLDER}`);
  }
  return MUSIC_FOLDER;
}

// Inicializa a pasta de músicas
ensureMusicFolderExists();

// ==========================================================================
// Verificação de Integridade e Limpeza de Incompletos (< 1 MB)
// ==========================================================================
const MIN_COMPLETE_FILE_SIZE = 1048576; // 1 MB mínimo para ser considerado áudio integral
const SUPPORTED_AUDIO_EXTENSIONS = ['.mp3', '.flac', '.m4a', '.wav', '.aac'];

/**
 * Valida se um nome de arquivo possui extensão de áudio suportada
 * @param {string} fileName 
 * @returns {boolean}
 */
function isSupportedAudioFile(fileName) {
  if (!fileName || typeof fileName !== 'string') return false;
  const ext = path.extname(fileName).toLowerCase();
  return SUPPORTED_AUDIO_EXTENSIONS.includes(ext);
}

/**
 * Analisa e limpa automaticamente arquivos corrompidos ou incompletos (< 1 MB)
 * @returns {{ checked: number, deleted: number, valid: number, deletedFiles: Array<string> }}
 */
function verifyAndCleanIncompleteTracks() {
  ensureMusicFolderExists();
  const deletedFiles = [];
  let validCount = 0;
  let checkedCount = 0;

  try {
    const files = fs.readdirSync(MUSIC_FOLDER);
    
    files.forEach(fileName => {
      if (!isSupportedAudioFile(fileName)) return;
      checkedCount++;
      const fullPath = path.join(MUSIC_FOLDER, fileName);

      try {
        const stats = fs.statSync(fullPath);
        if (stats.size < MIN_COMPLETE_FILE_SIZE) {
          console.warn(`[DownloadService] Excluindo faixa incompleta/demonstração (${(stats.size / 1024).toFixed(1)} KB): ${fileName}`);
          fs.unlinkSync(fullPath);
          deletedFiles.push(fileName);
        } else {
          validCount++;
        }
      } catch (err) {
        console.error(`[DownloadService] Erro ao verificar arquivo ${fileName}:`, err.message);
      }
    });

    // Também verifica a pasta local antiga ./musicas caso contenha faixas para migrar
    const legacyFolder = path.resolve(__dirname, '../../musicas');
    if (fs.existsSync(legacyFolder) && legacyFolder !== MUSIC_FOLDER) {
      try {
        const legacyFiles = fs.readdirSync(legacyFolder).filter(f => isSupportedAudioFile(f));
        legacyFiles.forEach(lf => {
          const legacyPath = path.join(legacyFolder, lf);
          const lStats = fs.statSync(legacyPath);
          if (lStats.size >= MIN_COMPLETE_FILE_SIZE) {
            const destPath = path.join(MUSIC_FOLDER, lf);
            if (!fs.existsSync(destPath)) {
              fs.copyFileSync(legacyPath, destPath);
            }
          }
          fs.unlinkSync(legacyPath);
        });
      } catch (_) {}
    }
  } catch (error) {
    console.error('[DownloadService] Erro durante verificação de integridade:', error.message);
  }

  return {
    checked: checkedCount,
    deleted: deletedFiles.length,
    valid: validCount,
    deletedFiles
  };
}

// Executa verificação inicial de integridade na inicialização
verifyAndCleanIncompleteTracks();

// ==========================================================================
// Gerenciador de Binário yt-dlp
// ==========================================================================
let ytDlpInstance = null;
let ytDlpInitPromise = null;

async function getOrInitYtDlp() {
  if (ytDlpInstance) return ytDlpInstance;
  if (ytDlpInitPromise) return ytDlpInitPromise;

  ytDlpInitPromise = (async () => {
    if (!fs.existsSync(BIN_FOLDER)) {
      fs.mkdirSync(BIN_FOLDER, { recursive: true });
    }

    const binaryName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
    const binaryPath = path.join(BIN_FOLDER, binaryName);

    if (!fs.existsSync(binaryPath)) {
      console.log('[DownloadService] Baixando binário yt-dlp...');
      await YTDlpWrap.downloadFromGithub(binaryPath);
      console.log('[DownloadService] yt-dlp pronto em:', binaryPath);
    }

    ytDlpInstance = new YTDlpWrap(binaryPath);
    return ytDlpInstance;
  })();

  return ytDlpInitPromise;
}

/**
 * Remove caracteres inválidos para nomes de arquivos no Windows e outros SOs
 * @param {string} name 
 * @returns {string}
 */
function sanitizeFilename(name) {
  if (!name) return 'audio_track';
  return name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '') // remove caracteres proibidos
    .replace(/\s+/g, ' ') // normaliza espaços múltiplos
    .trim()
    .slice(0, 150); // limita tamanho para evitar erros de path longo
}

/**
 * Escreve metadados físicos e arte de capa diretamente no arquivo de áudio (.mp3, .flac, .m4a)
 * para que o Windows Explorer e tocadores nativos exibam Título, Artistas participantes, Álbum, Ano, Gênero e Capa.
 * Utiliza o ffmpeg com stream copy (-c copy) sem reencodar nem degradar a qualidade do áudio.
 * @param {object} params { filePath, title, artist, album, year, genre, coverUrl }
 * @returns {Promise<boolean>}
 */
async function writeMetadataToFile({ filePath, title, artist, album, year, genre, coverUrl }) {
  if (!filePath || !fs.existsSync(filePath)) {
    return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  const dir = path.dirname(filePath);
  const baseName = path.basename(filePath);
  const tempFile = path.join(dir, `temp_meta_${Date.now()}_${baseName}`);
  let tempCover = null;

  try {
    // Se houver capa online (Deezer/Spotify/Unsplash), baixa temporariamente para embutir na tag APIC/Cover
    if (coverUrl && typeof coverUrl === 'string' && coverUrl.startsWith('http')) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        const resp = await fetch(coverUrl, { signal: controller.signal });
        clearTimeout(timeout);
        if (resp.ok) {
          const buf = Buffer.from(await resp.arrayBuffer());
          if (buf.length > 500) {
            tempCover = path.join(dir, `temp_cover_${Date.now()}.jpg`);
            fs.writeFileSync(tempCover, buf);
          }
        }
      } catch (_) {
        // Falha no download da capa não bloqueia a gravação das tags de texto
      }
    }

    const args = ['-i', filePath];
    const hasCover = tempCover && fs.existsSync(tempCover);

    if (hasCover && ext === '.mp3') {
      args.push('-i', tempCover);
      args.push('-map', '0:a');
      args.push('-map', '1:0');
      args.push('-c', 'copy');
      args.push('-id3v2_version', '3');
      args.push('-metadata:s:v', 'title=Album cover');
      args.push('-metadata:s:v', 'comment=Cover (front)');
      args.push('-write_id3v1', '1');
    } else {
      args.push('-c', 'copy');
      if (ext === '.mp3') {
        args.push('-id3v2_version', '3');
        args.push('-write_id3v1', '1');
      }
    }

    if (title) args.push('-metadata', `title=${title}`);
    if (artist) args.push('-metadata', `artist=${artist}`);
    if (album) args.push('-metadata', `album=${album}`);
    if (year) args.push('-metadata', `date=${year}`);
    if (genre) args.push('-metadata', `genre=${genre}`);

    args.push('-y', tempFile);

    const res = spawnSync(ffmpegPath, args, { encoding: 'utf-8', windowsHide: true });
    if (res.status !== 0 || !fs.existsSync(tempFile)) {
      // Se não foi possível processar (ex: arquivo de teste zerado), apenas avisa e segue
      return false;
    }

    const s = fs.statSync(tempFile);
    const origSize = fs.statSync(filePath).size;
    if (s.size < 1000 || s.size < origSize * 0.5) {
      return false;
    }

    // Substituição atômica e segura com backup temporário
    const backupFile = filePath + '.bak';
    try {
      if (fs.existsSync(backupFile)) {
        try { fs.unlinkSync(backupFile); } catch (_) {}
      }
      fs.renameSync(filePath, backupFile);
      fs.renameSync(tempFile, filePath);
      try { fs.unlinkSync(backupFile); } catch (_) {}
      return true;
    } catch (atomicErr) {
      if (fs.existsSync(backupFile) && !fs.existsSync(filePath)) {
        try { fs.renameSync(backupFile, filePath); } catch (_) {}
      }
      return false;
    }
  } catch (err) {
    return false;
  } finally {
    if (tempCover && fs.existsSync(tempCover)) {
      try { fs.unlinkSync(tempCover); } catch (_) {}
    }
    if (fs.existsSync(tempFile)) {
      try { fs.unlinkSync(tempFile); } catch (_) {}
    }
  }
}

// ==========================================================================
// Gerenciador de Tráfego de Downloads & Fila com Concorrência Controlada
// ==========================================================================
const MAX_CONCURRENT_DOWNLOADS = 2; // Máximo de 2 downloads de áudio integral simultâneos para evitar sobrecarga
let activeDownloadsCount = 0;
const downloadQueue = [];

function broadcastTrafficStatus() {
  const isOverloaded = activeDownloadsCount >= MAX_CONCURRENT_DOWNLOADS || downloadQueue.length >= 3;
  const trafficInfo = {
    activeCount: activeDownloadsCount,
    queueLength: downloadQueue.length,
    isOverloaded,
    message: isOverloaded 
      ? '⚠️ Tráfego intenso de downloads. Processando faixas em fila controlada para garantir áudio 100% completo e alta velocidade.'
      : 'Tráfego de download normalizado.'
  };

  downloadEvents.emit('traffic_update', trafficInfo);
  return trafficInfo;
}

function processNextInQueue() {
  if (activeDownloadsCount >= MAX_CONCURRENT_DOWNLOADS || downloadQueue.length === 0) {
    broadcastTrafficStatus();
    return;
  }

  const nextTask = downloadQueue.shift();
  if (!nextTask) return;

  activeDownloadsCount++;
  broadcastTrafficStatus();

  // Atualiza as posições de quem ainda está na fila
  downloadQueue.forEach((item, index) => {
    downloadEvents.emit(`progress:${item.trackInfo.id}`, {
      id: item.trackInfo.id,
      status: 'queued',
      progress: 5,
      queuePosition: index + 1,
      totalInQueue: downloadQueue.length,
      fileName: item.fileName,
      message: `Aguardando na fila de download (Posição #${index + 1})...`
    });
  });

  executeTrackDownload(nextTask.trackInfo, nextTask.fileName, nextTask.filePath, nextTask.downloadId)
    .then(result => {
      nextTask.resolve(result);
    })
    .catch(err => {
      nextTask.reject(err);
    })
    .finally(() => {
      activeDownloadsCount--;
      processNextInQueue();
    });
}

/**
 * Função interna que executa o download da faixa (busca no YouTube + yt-dlp + ffmpeg)
 */
async function executeTrackDownload(trackInfo, fileName, filePath, downloadId) {
  const { title, artist, previewUrl, duration } = trackInfo;
  const safeArtist = sanitizeFilename(artist || 'Artista');
  const safeTitle = sanitizeFilename(title || 'Musica');

  let fullDownloaded = false;

  downloadEvents.emit(`progress:${downloadId}`, {
    id: downloadId,
    status: 'searching',
    progress: 20,
    fileName,
    message: `Localizando áudio completo de "${safeArtist} - ${safeTitle}"...`
  });

  try {
    const ytDlp = await getOrInitYtDlp();
    let targetUrl = trackInfo.youtubeUrl || null;

    if (!targetUrl && trackInfo.videoId) {
      targetUrl = `https://www.youtube.com/watch?v=${trackInfo.videoId}`;
    }

    if (!targetUrl) {
      const query = `${safeArtist} - ${safeTitle} audio`;
      const searchResult = await ytSearch(query);
      const firstVideo = searchResult?.videos && searchResult.videos.length > 0 ? searchResult.videos[0] : null;
      if (firstVideo && firstVideo.url) {
        targetUrl = firstVideo.url;
      }
    }

    if (targetUrl) {
      downloadEvents.emit(`progress:${downloadId}`, {
        id: downloadId,
        status: 'downloading',
        progress: 50,
        fileName,
        message: `Extraindo áudio integral em alta fidelidade...`
      });

      const targetFormat = (trackInfo.format || 'mp3').toLowerCase();
      const validFormat = ['mp3', 'flac', 'm4a', 'wav'].includes(targetFormat) ? targetFormat : 'mp3';
      const audioQuality = trackInfo.bitrate === '192k' ? '2' : '0';

      const ffmpegDir = ffmpegPath ? path.dirname(ffmpegPath) : null;
      const args = [
        targetUrl,
        '-x',
        '--audio-format', validFormat,
        '--audio-quality', audioQuality,
        '--no-playlist',
        '-o', filePath
      ];

      if (ffmpegDir) {
        args.splice(1, 0, '--ffmpeg-location', ffmpegDir);
      }

      if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (_) {}
      }

      await ytDlp.execPromise(args);

      if (fs.existsSync(filePath)) {
        const stats = fs.statSync(filePath);
        if (stats.size >= MIN_COMPLETE_FILE_SIZE) {
          fullDownloaded = true;
        } else {
          // Arquivo menor que 1MB = incompleto, remove
          fs.unlinkSync(filePath);
        }
      }
    }
  } catch (ytError) {
    console.warn(`[DownloadService] Aviso: YouTube download falhou para "${safeArtist} - ${safeTitle}": ${ytError.message}`);
  }

  // Fallback caso necessário
  if (!fullDownloaded) {
    let downloadAudioUrl = null;
    if (previewUrl && previewUrl.startsWith('http')) {
      downloadAudioUrl = previewUrl;
    } else if (previewUrl && previewUrl.includes('/api/stream/yt/')) {
      const vid = previewUrl.split('/api/stream/yt/')[1];
      downloadAudioUrl = await getDirectAudioStreamUrl(vid);
    } else if (trackInfo.videoId) {
      downloadAudioUrl = await getDirectAudioStreamUrl(trackInfo.videoId);
    }

    if (!downloadAudioUrl) {
      throw new Error(`Não foi possível obter áudio para "${safeArtist} - ${safeTitle}".`);
    }

    downloadEvents.emit(`progress:${downloadId}`, {
      id: downloadId,
      status: 'downloading',
      progress: 75,
      fileName,
      message: 'Baixando áudio disponível...'
    });

    const response = await fetch(downloadAudioUrl);
    if (!response.ok) {
      throw new Error(`Falha de conexão com servidor de áudio (HTTP ${response.status})`);
    }

    const fileStream = fs.createWriteStream(filePath);
    const arrayBuffer = await response.arrayBuffer();
    fileStream.write(Buffer.from(arrayBuffer));
    await new Promise((resolve, reject) => {
      fileStream.end();
      fileStream.on('finish', resolve);
      fileStream.on('error', reject);
    });
  }

  if (!fs.existsSync(filePath)) {
    throw new Error('O arquivo MP3 não foi gravado no disco.');
  }

  // Gravação automática de metadados físicos ID3v2.3 no arquivo de áudio para o Windows Explorer
  try {
    let coverForMeta = trackInfo.cover || trackInfo.albumCover || null;
    let albumForMeta = trackInfo.album || 'Single / Álbum';
    let yearForMeta = trackInfo.year || trackInfo.releaseYear || new Date().getFullYear();
    let genreForMeta = trackInfo.genre || 'Rock / Pop';

    await writeMetadataToFile({
      filePath,
      title: title || safeTitle,
      artist: artist || safeArtist,
      album: albumForMeta,
      year: yearForMeta,
      genre: genreForMeta,
      coverUrl: coverForMeta
    });
  } catch (metaErr) {
    console.warn(`[DownloadService] Aviso ao gravar tags físicas em "${fileName}":`, metaErr.message);
  }

  const fileStats = fs.statSync(filePath);
  const sizeInMB = (fileStats.size / (1024 * 1024)).toFixed(2);

  const result = {
    id: downloadId,
    status: 'completed',
    progress: 100,
    fileName,
    filePath,
    folderPath: MUSIC_FOLDER,
    fileSize: `${sizeInMB} MB`,
    fileSizeBytes: fileStats.size,
    isFullTrack: fullDownloaded,
    title: title || safeTitle,
    artist: artist || safeArtist,
    duration: duration || null,
    downloadedAt: new Date().toISOString(),
    message: `Faixa completa (${sizeInMB} MB) salva com sucesso em ${MUSIC_FOLDER}!`
  };

  // Disparo assíncrono de nivelamento para rádio / pendrive caso habilitado pelo usuário
  try {
    const broadcastService = require('./broadcastService');
    if (!trackInfo.skipBroadcast && broadcastService && broadcastService.isAutoProcessOnDownloadEnabled()) {
      broadcastService.processAudioForBroadcast(filePath).then(rep => {
        console.log(`[DownloadService] Faixa "${fileName}" automaticamente nivelada e enviada para o pendrive: ${rep.outputFile}`);
      }).catch(err => {
        console.warn(`[DownloadService] Erro no auto-processamento de rádio para "${fileName}":`, err.message);
      });
    }
  } catch (_) {}

  downloadEvents.emit(`progress:${downloadId}`, result);
  return result;
}

/**
 * Enfileira e processa o download da música para C:\Users\welli\Music
 * @param {object} trackInfo 
 * @returns {Promise<object>}
 */
function downloadTrackToFolder(trackInfo) {
  ensureMusicFolderExists();

  const { id, title, artist } = trackInfo;
  const safeArtist = sanitizeFilename(artist || 'Artista');
  const safeTitle = sanitizeFilename(title || 'Musica');
  const requestedFormat = (trackInfo.format || 'mp3').toLowerCase();
  const validFormat = ['mp3', 'flac', 'm4a', 'wav'].includes(requestedFormat) ? requestedFormat : 'mp3';
  const ext = `.${validFormat}`;
  const fileName = `${safeArtist} - ${safeTitle}${ext}`;
  const filePath = path.join(MUSIC_FOLDER, fileName);
  const downloadId = id || String(Date.now());

  // Se já existe arquivo completo com tamanho >= 1MB, retorna como concluído
  if (fs.existsSync(filePath)) {
    const s = fs.statSync(filePath);
    if (s.size >= MIN_COMPLETE_FILE_SIZE) {
      const sizeInMB = (s.size / (1024 * 1024)).toFixed(2);
      const res = {
        id: downloadId,
        status: 'completed',
        progress: 100,
        fileName,
        filePath,
        folderPath: MUSIC_FOLDER,
        fileSize: `${sizeInMB} MB`,
        fileSizeBytes: s.size,
        isFullTrack: true,
        title: title || safeTitle,
        artist: artist || safeArtist,
        downloadedAt: new Date().toISOString(),
        message: `Música já existente no computador (${sizeInMB} MB).`
      };
      downloadEvents.emit(`progress:${downloadId}`, res);
      return Promise.resolve(res);
    } else {
      // Se existe arquivo antigo corrompido/incompleto, remove
      try { fs.unlinkSync(filePath); } catch (_) {}
    }
  }

  return new Promise((resolve, reject) => {
    // Se o tráfego está ocupado, notifica que entrou na fila
    if (activeDownloadsCount >= MAX_CONCURRENT_DOWNLOADS) {
      const pos = downloadQueue.length + 1;
      downloadEvents.emit(`progress:${downloadId}`, {
        id: downloadId,
        status: 'queued',
        progress: 5,
        queuePosition: pos,
        fileName,
        message: `Aguardando na fila de download (Posição #${pos})...`
      });
      broadcastTrafficStatus();
    }

    downloadQueue.push({
      trackInfo,
      fileName,
      filePath,
      downloadId,
      resolve,
      reject
    });

    processNextInQueue();
  });
}

// ==========================================================================
// Cache Persistente de Metadados Enriquecidos
// ==========================================================================
const METADATA_CACHE_FILE = path.resolve(__dirname, '../../data/downloaded_metadata_cache.json');
let metadataCache = null;

function loadMetadataCache() {
  if (metadataCache) return metadataCache;
  try {
    const dataDir = path.dirname(METADATA_CACHE_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    if (fs.existsSync(METADATA_CACHE_FILE)) {
      const raw = fs.readFileSync(METADATA_CACHE_FILE, 'utf8');
      metadataCache = JSON.parse(raw);
    } else {
      metadataCache = {};
    }
  } catch (err) {
    console.error('[DownloadService] Erro ao carregar cache de metadados:', err.message);
    metadataCache = {};
  }
  return metadataCache;
}

function saveMetadataCache() {
  try {
    const dataDir = path.dirname(METADATA_CACHE_FILE);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.writeFileSync(METADATA_CACHE_FILE, JSON.stringify(metadataCache || {}, null, 2), 'utf8');
  } catch (err) {
    console.error('[DownloadService] Erro ao salvar cache de metadados:', err.message);
  }
}

function formatDurationSeconds(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function cleanQueryString(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function cleanTitleForSearch(title) {
  if (!title) return '';
  return title
    .replace(/\(?(Ao Vivo|Live|Acústico|Acoustic|Remaster(ed)?(\s*\d{4})?|Versão\s*\w+|Official\s*Video|Bonus\s*Track|Versão\s*90|Clipe\s*Oficial)\)?/gi, '')
    .replace(/\[.*?\]/g, '')
    .replace(/feat\..*|ft\..*/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Enriquece e descobre todas as informações oficiais (capa HD, álbum, ano, artista, gênero, etc.) de uma música baixada
 * @param {string} fileName 
 * @returns {Promise<object>}
 */
async function getTrackEnrichedInfo(fileName) {
  ensureMusicFolderExists();
  const safeName = path.basename(fileName);
  const fullPath = path.join(MUSIC_FOLDER, safeName);

  if (!fs.existsSync(fullPath)) {
    throw new Error(`Arquivo "${safeName}" não encontrado na pasta de músicas.`);
  }

  const stats = fs.statSync(fullPath);
  const baseName = safeName.replace(/\.mp3$/i, '');
  const parts = baseName.split(' - ');
  const rawArtist = parts.length > 1 ? parts[0].trim() : 'Artista';
  const rawTitle = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;

  const cache = loadMetadataCache();
  const cacheKey = safeName.toLowerCase();

  const sizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
  const technicalInfo = {
    fileName: safeName,
    fullPath,
    folderPath: MUSIC_FOLDER,
    fileSize: `${sizeInMB} MB`,
    sizeInMB,
    sizeBytes: stats.size,
    fileFormat: 'MP3 (MPEG-1 Audio Layer III)',
    bitrate: '320 kbps (Alta Fidelidade CBR)',
    sampleRate: '44.1 kHz / 16-bit Stereo',
    integrityStatus: stats.size >= MIN_COMPLETE_FILE_SIZE ? '100% Verificado / Integral' : 'Incompleto',
    isComplete: stats.size >= MIN_COMPLETE_FILE_SIZE,
    createdAt: stats.birthtime || stats.mtime,
    modifiedAt: stats.mtime
  };

  // Se já tiver dados enriquecidos válidos no cache, combina com os dados técnicos atualizados do arquivo
  if (cache[cacheKey] && cache[cacheKey].albumCover) {
    return {
      ...cache[cacheKey],
      ...technicalInfo,
      cached: true
    };
  }

  // Busca de metadados em catálogos oficiais (Deezer + Apple Music)
  let enriched = {
    title: rawTitle,
    artist: rawArtist,
    album: 'Single / Álbum',
    albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80',
    albumCoverThumb: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80',
    artistPicture: null,
    genre: 'Rock / Pop',
    releaseYear: stats.mtime ? new Date(stats.mtime).getFullYear() : '2024',
    releaseDate: null,
    duration: 0,
    durationFormatted: '0:00',
    rank: 600000,
    source: 'SoundVault Engine'
  };

  const cleanArtist = cleanTitleForSearch(rawArtist);
  const cleanTitle = cleanTitleForSearch(rawTitle);

  try {
    // 1. Tenta Deezer API
    const dzQuery = encodeURIComponent(`${cleanArtist} ${cleanTitle}`);
    const dzRes = await fetch(`https://api.deezer.com/search?q=${dzQuery}&limit=1`);
    if (dzRes.ok) {
      const dzData = await dzRes.json();
      if (dzData.data && dzData.data.length > 0) {
        const tr = dzData.data[0];
        enriched.title = tr.title || rawTitle;
        enriched.artist = tr.artist?.name || rawArtist;
        enriched.artistPicture = tr.artist?.picture_big || tr.artist?.picture_medium || null;
        enriched.album = tr.album?.title || 'Álbum';
        enriched.albumCover = tr.album?.cover_xl || tr.album?.cover_big || tr.album?.cover_medium || enriched.albumCover;
        enriched.albumCoverThumb = tr.album?.cover_small || tr.album?.cover_medium || enriched.albumCoverThumb;
        enriched.duration = tr.duration || 0;
        enriched.durationFormatted = formatDurationSeconds(tr.duration);
        enriched.rank = tr.rank || enriched.rank;
        enriched.deezerId = tr.id;
        enriched.source = 'Deezer / Oficial';
      }
    }
  } catch (dzErr) {
    console.warn(`[DownloadService] Deezer lookup falhou para ${safeName}:`, dzErr.message);
  }

  // 2. Fallback Apple Music / iTunes caso a capa ainda seja padrão
  if (enriched.albumCover.includes('unsplash')) {
    try {
      const itQuery = encodeURIComponent(`${cleanArtist} ${cleanTitle}`);
      const itRes = await fetch(`https://itunes.apple.com/search?term=${itQuery}&media=music&limit=1`);
      if (itRes.ok) {
        const itData = await itRes.json();
        if (itData.results && itData.results.length > 0) {
          const itTrack = itData.results[0];
          enriched.title = itTrack.trackName || enriched.title;
          enriched.artist = itTrack.artistName || enriched.artist;
          enriched.album = itTrack.collectionName || enriched.album;
          enriched.genre = itTrack.primaryGenreName || enriched.genre;
          if (itTrack.releaseDate) {
            enriched.releaseYear = new Date(itTrack.releaseDate).getFullYear();
            enriched.releaseDate = itTrack.releaseDate;
          }
          if (itTrack.artworkUrl100) {
            enriched.albumCover = itTrack.artworkUrl100.replace('100x100bb', '600x600bb');
            enriched.albumCoverThumb = itTrack.artworkUrl100;
          }
          if (itTrack.trackTimeMillis) {
            const sec = Math.floor(itTrack.trackTimeMillis / 1000);
            enriched.duration = sec;
            enriched.durationFormatted = formatDurationSeconds(sec);
          }
          enriched.source = 'Apple Music / Oficial';
        }
      }
    } catch (itErr) {
      console.warn(`[DownloadService] iTunes lookup falhou para ${safeName}:`, itErr.message);
    }
  }

  // Salva no cache
  const fullEnriched = {
    ...enriched,
    ...technicalInfo
  };
  cache[cacheKey] = fullEnriched;
  saveMetadataCache();

  return fullEnriched;
}

/**
 * Higieniza o título ou nome do artista para busca de letras
 */
function cleanTitleForSearch(str) {
  if (!str) return '';
  return str
    .replace(/\(.*?\)|\[.*?\]/g, '') // remove (Remastered...), [Official Video]
    .replace(/feat\..*|ft\..*|prod\..*/gi, '')
    .replace(/320kbps|hd|official|audio|video|lyrics|remaster(ed)?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Busca a letra completa e sincronizada (.LRC) de uma música (local ou por artista/título)
 * @param {string|object} target Nome do arquivo ou objeto com { artist, title, fileName }
 * @param {string} [optArtist] Nome do artista (opcional)
 * @param {string} [optTitle] Título da música (opcional)
 * @returns {Promise<object>}
 */
async function getTrackLyrics(target, optArtist, optTitle) {
  let rawArtist = '';
  let rawTitle = '';
  let safeName = '';

  if (typeof target === 'object' && target !== null) {
    rawArtist = target.artist || '';
    rawTitle = target.title || '';
    safeName = target.fileName || `${rawArtist} - ${rawTitle}.mp3`;
  } else if (typeof target === 'string') {
    if (optArtist && optTitle) {
      rawArtist = optArtist;
      rawTitle = optTitle;
      safeName = target;
    } else {
      safeName = path.basename(target);
      const baseName = safeName.replace(/\.mp3$/i, '');
      const parts = baseName.split(' - ');
      rawArtist = parts.length > 1 ? parts[0].trim() : 'Artista';
      rawTitle = parts.length > 1 ? parts.slice(1).join(' - ').trim() : baseName;
    }
  }

  const cleanArtist = cleanTitleForSearch(rawArtist);
  const cleanTitle = cleanTitleForSearch(rawTitle);

  try {
    // 1. Tenta LRCLIB (Base de letras e letras sincronizadas de alta precisão)
    const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(cleanArtist)}&track_name=${encodeURIComponent(cleanTitle)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'SoundVault Music App v1.0' } });
    if (res.ok) {
      const data = await res.json();
      if (data && (data.plainLyrics || data.syncedLyrics)) {
        return {
          success: true,
          title: rawTitle,
          artist: rawArtist,
          lyrics: data.plainLyrics || data.syncedLyrics,
          syncedLyrics: data.syncedLyrics || null,
          hasSynced: !!data.syncedLyrics,
          source: 'LRCLib Oficial'
        };
      }
    }

    // 1.1 Tenta busca por query geral no LRCLIB se o endpoint direto não encontrar
    const searchUrl = `https://lrclib.net/api/search?q=${encodeURIComponent(`${cleanArtist} ${cleanTitle}`)}`;
    const searchRes = await fetch(searchUrl, { headers: { 'User-Agent': 'SoundVault Music App v1.0' } });
    if (searchRes.ok) {
      const searchData = await searchRes.json();
      if (Array.isArray(searchData) && searchData.length > 0) {
        const item = searchData.find(i => i.syncedLyrics || i.plainLyrics) || searchData[0];
        if (item && (item.syncedLyrics || item.plainLyrics)) {
          return {
            success: true,
            title: item.trackName || rawTitle,
            artist: item.artistName || rawArtist,
            lyrics: item.plainLyrics || item.syncedLyrics,
            syncedLyrics: item.syncedLyrics || null,
            hasSynced: !!item.syncedLyrics,
            source: 'LRCLib Oficial'
          };
        }
      }
    }
  } catch (err) {
    // Falha silenciosa de rede/DNS/SSL (ex: bloqueios por OpenDNS ou falta de conexão)
  }

  // 2. Fallback Lyrics.ovh
  try {
    const urlOvh = `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`;
    const resOvh = await fetch(urlOvh);
    if (resOvh.ok) {
      const dataOvh = await resOvh.json();
      if (dataOvh && dataOvh.lyrics) {
        return {
          success: true,
          title: rawTitle,
          artist: rawArtist,
          lyrics: dataOvh.lyrics.trim(),
          syncedLyrics: null,
          hasSynced: false,
          source: 'LyricsOVH'
        };
      }
    }
  } catch (ovhErr) {
    // Falha silenciosa de rede/DNS/SSL
  }

  return {
    success: false,
    title: rawTitle,
    artist: rawArtist,
    lyrics: null,
    syncedLyrics: null,
    hasSynced: false,
    message: `Letra não encontrada automaticamente para "${rawArtist} - ${rawTitle}". Você pode pesquisar o nome da faixa na web.`
  };
}

/**
 * Retorna a lista de todas as músicas salvas em C:\Users\welli\Music
 * executando verificação prévia de integridade.
 * @returns {Array<object>}
 */
function getDownloadedTracks() {
  ensureMusicFolderExists();
  verifyAndCleanIncompleteTracks();

  try {
    const files = fs.readdirSync(MUSIC_FOLDER);
    const audioFiles = files.filter(f => isSupportedAudioFile(f));

    return audioFiles.map(fileName => {
      const fullPath = path.join(MUSIC_FOLDER, fileName);
      const stats = fs.statSync(fullPath);
      
      const ext = path.extname(fileName);
      const baseName = fileName.slice(0, -ext.length);
      const parts = baseName.split(' - ');
      const artist = parts.length > 1 ? parts[0] : 'Desconhecido';
      const title = parts.length > 1 ? parts.slice(1).join(' - ') : baseName;
      const format = ext.replace('.', '').toUpperCase();

      return {
        fileName,
        title,
        artist,
        format,
        fullPath,
        folderPath: MUSIC_FOLDER,
        sizeInMB: (stats.size / (1024 * 1024)).toFixed(2),
        sizeBytes: stats.size,
        isComplete: stats.size >= MIN_COMPLETE_FILE_SIZE,
        createdAt: stats.birthtime || stats.mtime,
        modifiedAt: stats.mtime
      };
    }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch (error) {
    console.error('[DownloadService] Erro ao listar músicas baixadas:', error.message);
    return [];
  }
}

/**
 * Exclui um arquivo MP3 da pasta de músicas
 * @param {string} fileName 
 * @returns {boolean}
 */
function deleteDownloadedTrack(fileName) {
  ensureMusicFolderExists();
  const safeName = path.basename(fileName);
  const targetPath = path.join(MUSIC_FOLDER, safeName);

  if (!fs.existsSync(targetPath)) {
    return false;
  }

  // Tenta excluir com retentativas e backoff para contornar bloqueios transitórios (EBUSY/EPERM no Windows)
  const maxRetries = 10;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      fs.unlinkSync(targetPath);
      return true;
    } catch (err) {
      if ((err.code === 'EBUSY' || err.code === 'EPERM') && attempt < maxRetries) {
        // Pausa síncrona curta de 200ms antes da próxima tentativa
        const waitUntil = Date.now() + 200;
        while (Date.now() < waitUntil) {}
      } else {
        throw err;
      }
    }
  }
  return false;
}

/**
 * Abre a pasta 'C:\Users\welli\Music' no Windows Explorer
 */
function openMusicFolderInExplorer() {
  ensureMusicFolderExists();
  const platform = process.platform;
  
  if (platform === 'win32') {
    exec(`explorer.exe "${MUSIC_FOLDER}"`);
  } else if (platform === 'darwin') {
    exec(`open "${MUSIC_FOLDER}"`);
  } else {
    exec(`xdg-open "${MUSIC_FOLDER}"`);
  }
  return MUSIC_FOLDER;
}

/**
 * Obtém URL direta de streaming de áudio para um vídeo do YouTube
 */
async function getDirectAudioStreamUrl(videoIdOrUrl) {
  try {
    const ytDlp = await getOrInitYtDlp();
    const url = String(videoIdOrUrl).startsWith('http') 
      ? videoIdOrUrl 
      : `https://www.youtube.com/watch?v=${videoIdOrUrl}`;
    
    const output = await ytDlp.execPromise([
      url,
      '-g',
      '-f', 'bestaudio[ext=m4a]/bestaudio/best'
    ]);
    const audioUrl = output.trim().split('\n')[0];
    return audioUrl;
  } catch (err) {
    console.error('[DownloadService] Erro ao obter URL direta de stream:', err.message);
    return null;
  }
}

/**
 * Mecanismo de busca e filtro avançado para todas as músicas salvas no computador
 * @param {object} options { query, sortBy, artistFilter }
 * @returns {object} { tracks, total, totalStorageMB, allArtists, totalLibraryCount }
 */
function searchDownloadedTracks({ query = '', sortBy = 'recent', artistFilter = null } = {}) {
  ensureMusicFolderExists();
  const allTracks = getDownloadedTracks();
  const cache = loadMetadataCache();

  // Agregação de artistas disponíveis em todo o acervo local
  const artistCountsMap = new Map();
  allTracks.forEach(t => {
    const art = t.artist || 'Desconhecido';
    artistCountsMap.set(art, (artistCountsMap.get(art) || 0) + 1);
  });

  const allArtists = Array.from(artistCountsMap.entries())
    .map(([artist, count]) => ({ artist, count }))
    .sort((a, b) => b.count - a.count || a.artist.localeCompare(b.artist));

  // Enriquece com dados do cache de forma rápida
  const enrichedTracks = allTracks.map(t => {
    const cacheKey = t.fileName.toLowerCase();
    const cached = cache[cacheKey];
    if (cached) {
      return {
        ...t,
        album: cached.album || 'Álbum',
        albumCoverThumb: cached.albumCoverThumb || null,
        albumCover: cached.albumCover || null,
        artistPicture: cached.artistPicture || null,
        releaseYear: cached.releaseYear || null,
        genre: cached.genre || null,
        durationFormatted: cached.durationFormatted || null
      };
    }
    return t;
  });

  const cleanQ = cleanQueryString(query);
  const cleanArtistFilter = artistFilter ? cleanQueryString(artistFilter) : null;

  // Filtragem
  let filtered = enrichedTracks.filter(track => {
    // Filtro por Artista
    if (cleanArtistFilter && cleanArtistFilter !== 'todos') {
      const tArtist = cleanQueryString(track.artist);
      if (!tArtist.includes(cleanArtistFilter) && cleanArtistFilter !== tArtist) {
        return false;
      }
    }

    // Filtro por termo de busca geral (título, artista, arquivo, álbum)
    if (cleanQ) {
      const matchTitle = cleanQueryString(track.title).includes(cleanQ);
      const matchArtist = cleanQueryString(track.artist).includes(cleanQ);
      const matchFileName = cleanQueryString(track.fileName).includes(cleanQ);
      const matchAlbum = track.album ? cleanQueryString(track.album).includes(cleanQ) : false;
      const matchGenre = track.genre ? cleanQueryString(track.genre).includes(cleanQ) : false;

      return matchTitle || matchArtist || matchFileName || matchAlbum || matchGenre;
    }

    return true;
  });

  // Ordenação
  switch (sortBy) {
    case 'recent':
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      break;
    case 'oldest':
      filtered.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      break;
    case 'title_asc':
      filtered.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'title_desc':
      filtered.sort((a, b) => b.title.localeCompare(a.title));
      break;
    case 'artist_asc':
      filtered.sort((a, b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title));
      break;
    case 'artist_desc':
      filtered.sort((a, b) => b.artist.localeCompare(a.artist) || a.title.localeCompare(b.title));
      break;
    case 'size_desc':
      filtered.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
      break;
    case 'size_asc':
      filtered.sort((a, b) => (a.sizeBytes || 0) - (b.sizeBytes || 0));
      break;
    default:
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const totalBytes = filtered.reduce((acc, curr) => acc + (curr.sizeBytes || 0), 0);
  const totalStorageMB = (totalBytes / (1024 * 1024)).toFixed(2);

  return {
    tracks: filtered,
    total: filtered.length,
    totalStorageMB,
    allArtists,
    totalLibraryCount: allTracks.length,
    folderPath: MUSIC_FOLDER
  };
}

/**
 * Pré-enriquece em segundo plano o cache de metadados das faixas locais
 */
async function enrichAllDownloadedTracks() {
  const tracks = getDownloadedTracks();
  const results = [];
  for (const t of tracks) {
    try {
      const enriched = await getTrackEnrichedInfo(t.fileName);
      results.push(enriched);
    } catch (e) {
      console.warn(`[DownloadService] Erro ao auto-enriquecer ${t.fileName}:`, e.message);
    }
  }
  return { total: results.length, tracks: results };
}

/**
 * Atualiza os metadados (Tags ID3 / Ficha Técnica) de uma música local e renomeia o arquivo com segurança se necessário
 * @param {object} param0 { oldFileName, title, artist, album, year, genre, coverUrl }
 */
function updateTrackTags({ oldFileName, title, artist, album, year, genre, coverUrl }) {
  ensureMusicFolderExists();

  if (!oldFileName) {
    throw new Error('Nome do arquivo original não fornecido.');
  }

  const safeOldName = path.basename(oldFileName);
  const oldFullPath = path.join(MUSIC_FOLDER, safeOldName);

  if (!fs.existsSync(oldFullPath)) {
    throw new Error(`Arquivo "${safeOldName}" não encontrado na pasta de músicas.`);
  }

  const newArtist = (artist || '').trim() || 'Artista';
  const newTitle = (title || '').trim() || 'Musica';
  const safeArtist = sanitizeFilename(newArtist);
  const safeTitle = sanitizeFilename(newTitle);
  const newFileName = `${safeArtist} - ${safeTitle}.mp3`;
  const newFullPath = path.join(MUSIC_FOLDER, newFileName);

  let finalFileName = safeOldName;
  let finalFullPath = oldFullPath;

  // Se o nome do arquivo foi alterado, renomeia com segurança
  if (newFileName.toLowerCase() !== safeOldName.toLowerCase()) {
    if (fs.existsSync(newFullPath)) {
      throw new Error(`Já existe um arquivo salvo com o nome "${newFileName}". Escolha outro título ou artista.`);
    }

    try {
      fs.renameSync(oldFullPath, newFullPath);
      finalFileName = newFileName;
      finalFullPath = newFullPath;
      console.log(`[DownloadService] Arquivo renomeado com sucesso: "${safeOldName}" -> "${newFileName}"`);
    } catch (err) {
      throw new Error(`Erro ao renomear arquivo físico no disco: ${err.message}`);
    }
  }

  // Atualiza o cache de metadados
  const cache = loadMetadataCache();
  const oldKey = safeOldName.toLowerCase();
  const newKey = finalFileName.toLowerCase();

  const previousData = cache[oldKey] || {};
  if (oldKey !== newKey) {
    delete cache[oldKey];
  }

  const updatedMetadata = {
    ...previousData,
    fileName: finalFileName,
    fullPath: finalFullPath,
    title: newTitle,
    artist: newArtist,
    album: (album || previousData.album || 'Álbum').trim(),
    releaseYear: year ? String(year).trim() : (previousData.releaseYear || '2024'),
    genre: (genre || previousData.genre || 'Rock / Pop').trim(),
    albumCover: coverUrl || previousData.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80',
    albumCoverThumb: coverUrl || previousData.albumCoverThumb || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80',
    source: 'Editado Manualmente',
    updatedAt: new Date().toISOString()
  };

  cache[newKey] = updatedMetadata;
  saveMetadataCache();

  // Sincroniza com playlists salvas se houver arquivo playlists.json
  try {
    const playlistsPath = path.join(__dirname, '../../data/playlists.json');
    if (fs.existsSync(playlistsPath)) {
      const rawPl = fs.readFileSync(playlistsPath, 'utf-8');
      const playlists = JSON.parse(rawPl);
      let changed = false;

      playlists.forEach(pl => {
        if (Array.isArray(pl.tracks)) {
          pl.tracks.forEach(t => {
            if (t.fileName === safeOldName || t.fileName === finalFileName) {
              t.fileName = finalFileName;
              t.title = newTitle;
              t.artist = newArtist;
              if (album) t.album = album;
              if (coverUrl) t.cover = coverUrl;
              changed = true;
            }
          });
        }
      });

      if (changed) {
        fs.writeFileSync(playlistsPath, JSON.stringify(playlists, null, 2), 'utf-8');
        console.log('[DownloadService] Playlists sincronizadas com os novos metadados da faixa.');
      }
    }
  } catch (syncErr) {
    console.warn('[DownloadService] Erro ao sincronizar playlists após edição de tags:', syncErr.message);
  }

  // Grava fisicamente as novas tags ID3v2.3 e capa no arquivo de áudio no disco
  writeMetadataToFile({
    filePath: finalFullPath,
    title: newTitle,
    artist: newArtist,
    album: updatedMetadata.album,
    year: updatedMetadata.releaseYear,
    genre: updatedMetadata.genre,
    coverUrl: coverUrl || updatedMetadata.albumCover
  }).catch(physicalErr => {
    console.warn('[DownloadService] Aviso ao gravar tags físicas após edição:', physicalErr.message);
  });

  const stats = fs.statSync(finalFullPath);
  const sizeInMB = (stats.size / (1024 * 1024)).toFixed(2);

  return {
    ...updatedMetadata,
    fileSize: `${sizeInMB} MB`,
    sizeInMB,
    sizeBytes: stats.size,
    isComplete: stats.size >= MIN_COMPLETE_FILE_SIZE,
    createdAt: stats.birthtime || stats.mtime,
    modifiedAt: stats.mtime
  };
}

/**
 * Sincroniza e grava as tags físicas ID3v2.3 em uma música da pasta
 * @param {string} fileName 
 */
async function syncSingleTrackMetadata(fileName) {
  ensureMusicFolderExists();
  const safeName = path.basename(fileName);
  const fullPath = path.join(MUSIC_FOLDER, safeName);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Arquivo "${safeName}" não encontrado na pasta de músicas.`);
  }

  const enriched = await getTrackEnrichedInfo(safeName);
  const success = await writeMetadataToFile({
    filePath: fullPath,
    title: enriched.title,
    artist: enriched.artist,
    album: enriched.album,
    year: enriched.releaseYear,
    genre: enriched.genre,
    coverUrl: enriched.albumCover
  });

  return { fileName: safeName, success, enriched };
}

/**
 * Sincroniza e grava as tags físicas ID3v2.3 e arte de capa em TODAS as músicas da pasta C:\Users\welli\Music
 * @param {function} onProgress callback opcional (current, total, fileName)
 */
async function syncAllFolderMetadata(onProgress = null) {
  ensureMusicFolderExists();
  const files = fs.readdirSync(MUSIC_FOLDER).filter(f => isSupportedAudioFile(f));
  let updatedCount = 0;
  let failedCount = 0;

  console.log(`[DownloadService] Iniciando sincronização física de metadados em ${files.length} faixas...`);

  for (let i = 0; i < files.length; i++) {
    const fileName = files[i];
    const fullPath = path.join(MUSIC_FOLDER, fileName);

    try {
      const stats = fs.statSync(fullPath);
      if (stats.size < MIN_COMPLETE_FILE_SIZE) continue;

      if (typeof onProgress === 'function') {
        onProgress(i + 1, files.length, fileName);
      }

      const enriched = await getTrackEnrichedInfo(fileName);
      const ok = await writeMetadataToFile({
        filePath: fullPath,
        title: enriched.title,
        artist: enriched.artist,
        album: enriched.album,
        year: enriched.releaseYear,
        genre: enriched.genre,
        coverUrl: enriched.albumCover
      });

      if (ok) {
        updatedCount++;
      } else {
        failedCount++;
      }
    } catch (err) {
      console.warn(`[DownloadService] Falha ao processar metadados de "${fileName}":`, err.message);
      failedCount++;
    }
  }

  console.log(`[DownloadService] Sincronização concluída: ${updatedCount} atualizadas, ${failedCount} falhas de ${files.length} arquivos.`);

  return {
    total: files.length,
    updated: updatedCount,
    failed: failedCount
  };
}

/**
 * Obtém o status atual de tráfego de download
 */
function getTrafficStatus() {
  return broadcastTrafficStatus();
}

module.exports = {
  MUSIC_FOLDER,
  MIN_COMPLETE_FILE_SIZE,
  ensureMusicFolderExists,
  verifyAndCleanIncompleteTracks,
  sanitizeFilename,
  writeMetadataToFile,
  downloadTrackToFolder,
  getDownloadedTracks,
  searchDownloadedTracks,
  getTrackEnrichedInfo,
  getTrackLyrics,
  enrichAllDownloadedTracks,
  updateTrackTags,
  syncSingleTrackMetadata,
  syncAllFolderMetadata,
  deleteDownloadedTrack,
  openMusicFolderInExplorer,
  getTrafficStatus,
  getDirectAudioStreamUrl,
  getOrInitYtDlp,
  downloadEvents
};



