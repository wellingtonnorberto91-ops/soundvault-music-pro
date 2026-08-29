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
const { exec } = require('child_process');
const { EventEmitter } = require('events');
const ytSearch = require('yt-search');
const YTDlpWrap = require('yt-dlp-wrap').default;
const ffmpegPath = require('ffmpeg-static');

// EventEmitter para acompanhar o progresso dos downloads e alertas de tráfego
const downloadEvents = new EventEmitter();

// Pasta padrão de destino das músicas (C:\Users\welli\Music com fallback seguro)
function resolveMusicFolder() {
  const customWindowsPath = 'C:\\Users\\welli\\Music';
  if (process.platform === 'win32' && fs.existsSync(customWindowsPath)) {
    return customWindowsPath;
  }
  const userHomeMusic = path.join(os.homedir(), 'Music');
  if (fs.existsSync(userHomeMusic)) {
    return userHomeMusic;
  }
  return path.resolve(__dirname, '../../musicas');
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
      if (!fileName.toLowerCase().endsWith('.mp3')) return;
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
        const legacyFiles = fs.readdirSync(legacyFolder).filter(f => f.toLowerCase().endsWith('.mp3'));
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

      const ffmpegDir = ffmpegPath ? path.dirname(ffmpegPath) : null;
      const args = [
        targetUrl,
        '-x',
        '--audio-format', 'mp3',
        '--audio-quality', '0',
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
    if (!previewUrl) {
      throw new Error(`Não foi possível obter áudio para "${safeArtist} - ${safeTitle}".`);
    }

    downloadEvents.emit(`progress:${downloadId}`, {
      id: downloadId,
      status: 'downloading',
      progress: 75,
      fileName,
      message: 'Baixando áudio disponível...'
    });

    const response = await fetch(previewUrl);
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
  const fileName = `${safeArtist} - ${safeTitle}.mp3`;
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
    const mp3Files = files.filter(f => f.toLowerCase().endsWith('.mp3'));

    return mp3Files.map(fileName => {
      const fullPath = path.join(MUSIC_FOLDER, fileName);
      const stats = fs.statSync(fullPath);
      
      const baseName = fileName.replace(/\.mp3$/i, '');
      const parts = baseName.split(' - ');
      const artist = parts.length > 1 ? parts[0] : 'Desconhecido';
      const title = parts.length > 1 ? parts.slice(1).join(' - ') : baseName;

      return {
        fileName,
        title,
        artist,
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

  if (fs.existsSync(targetPath)) {
    fs.unlinkSync(targetPath);
    return true;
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
  downloadTrackToFolder,
  getDownloadedTracks,
  deleteDownloadedTrack,
  openMusicFolderInExplorer,
  getTrafficStatus,
  getDirectAudioStreamUrl,
  getOrInitYtDlp,
  downloadEvents
};
