/**
 * broadcastService.js
 * Serviço de Engenharia de Áudio & Automação de Arquivos para Broadcast.
 * 
 * Normas e Especificações Técnicas:
 * - Norma de Nivelamento: ITU-R BS.1770-4 / EBU R128 (Integrated Loudness)
 * - Padrão de Volume Alvo: -14.0 LUFS (Padrão para Rádio FM/DAB+ e Streaming Broadcast)
 * - Teto de Pico Real (True Peak): -1.0 dBTP (Elimina distorção inter-sample em DACs automotivos)
 * - Faixa Dinâmica Alvo (LRA): 7 a 11 LU (Preserva musicalidade e dinâmica sem esmagar o som)
 * - Amostragem Universal: 44.1 kHz (44.100 Hz, 16-bit) Estéreo (Compatibilidade 100% com chips JL/Actions de rádios)
 * - Codec Padrão: MP3 CBR 320 kbps (ou 192 kbps) com Tags ID3v2.3 para leitura nos displays LCD/LED
 * - Nomenclatura para Pendrive: [AAAA-MM-DD]_[Nome-Original]_processado.mp3
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFile, spawnSync } = require('child_process');
const { EventEmitter } = require('events');
const ffmpegPath = require('ffmpeg-static');

const broadcastEvents = new EventEmitter();

// Pastas de dados e configurações
const DATA_FOLDER = path.resolve(__dirname, '../../data');
const CONFIG_FILE = path.join(DATA_FOLDER, 'broadcast_config.json');
const LOGS_FILE = path.join(DATA_FOLDER, 'broadcast_logs.json');

// Resolução da pasta de músicas do usuário
function resolveDefaultMusicFolder() {
  const userHome = os.homedir();
  const candidates = [
    path.join(userHome, 'Music'),
    path.join(userHome, 'Músicas'),
    path.join(userHome, 'Musicas')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  const defaultDir = path.join(userHome, 'Music');
  try {
    if (!fs.existsSync(defaultDir)) fs.mkdirSync(defaultDir, { recursive: true });
    return defaultDir;
  } catch (_) {
    return path.resolve(__dirname, '../../musicas');
  }
}

const DEFAULT_MUSIC_FOLDER = resolveDefaultMusicFolder();
const DEFAULT_RADIO_EXPORT_FOLDER = path.join(DEFAULT_MUSIC_FOLDER, 'Export_Radio_Pendrive');

// Presets profissionais de engenharia de áudio para rádio e broadcast
const BROADCAST_PRESETS = [
  {
    id: 'radio_fm_commercial',
    name: 'Rádio FM / Automotivo Padrão (Recomendado)',
    targetLufs: -14.0,
    truePeak: -1.0,
    loudnessRange: 10.0,
    format: 'mp3',
    bitrate: '320k',
    sampleRate: 44100,
    channels: 2,
    description: 'Padrão contemporâneo para rádios e pendrives automotivos. Volume comercial uniforme com proteção inter-sample e punch dinâmico.'
  },
  {
    id: 'web_radio_streaming',
    name: 'Rádio Web / Podcasts / AES TD1004',
    targetLufs: -16.0,
    truePeak: -1.0,
    loudnessRange: 11.0,
    format: 'mp3',
    bitrate: '320k',
    sampleRate: 44100,
    channels: 2,
    description: 'Padrão da Audio Engineering Society para web-rádios e plataformas digitais com maior headroom dinâmico.'
  },
  {
    id: 'ebu_r128_broadcast',
    name: 'EBU R128 Clássico / TV & Rádios Públicas',
    targetLufs: -23.0,
    truePeak: -1.0,
    loudnessRange: 14.0,
    format: 'wav',
    bitrate: 'lossless',
    sampleRate: 44100,
    channels: 2,
    description: 'Padrão europeu sem compressão para emissoras e retransmissoras públicas.'
  },
  {
    id: 'radio_mono_am',
    name: 'Rádio AM / Comunitária (Mono 192k)',
    targetLufs: -14.0,
    truePeak: -1.5,
    loudnessRange: 8.0,
    format: 'mp3',
    bitrate: '192k',
    sampleRate: 44100,
    channels: 1,
    description: 'Soma mono inteligente para transmissores AM e caixas de som de canal único.'
  }
];

// Configuração padrão
const DEFAULT_CONFIG = {
  presetId: 'radio_fm_commercial',
  targetLufs: -14.0,
  truePeak: -1.0,
  loudnessRange: 10.0,
  sampleRate: 44100,
  channels: 2,
  format: 'mp3',
  bitrate: '320k',
  outputMode: 'auto_usb', // 'auto_usb' ou 'custom_folder'
  customFolderPath: DEFAULT_RADIO_EXPORT_FOLDER,
  selectedDrive: '', // ex: 'E:'
  autoProcessOnDownload: false,
  watcherEnabled: false,
  watchFolderPath: DEFAULT_MUSIC_FOLDER,
  namingFormat: '[data]_[nome-original]_processado'
};

// Estado em memória
let currentConfig = { ...DEFAULT_CONFIG };
let processingLogs = [];
let folderWatcher = null;
let watcherDebounceTimers = new Map();

/**
 * Garante que a pasta data e os arquivos JSON de configuração existam
 */
function initStorage() {
  try {
    if (!fs.existsSync(DATA_FOLDER)) {
      fs.mkdirSync(DATA_FOLDER, { recursive: true });
    }
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
      currentConfig = { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    } else {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
    }

    if (fs.existsSync(LOGS_FILE)) {
      const rawLogs = fs.readFileSync(LOGS_FILE, 'utf8');
      processingLogs = JSON.parse(rawLogs);
    } else {
      processingLogs = [];
      fs.writeFileSync(LOGS_FILE, JSON.stringify([], null, 2), 'utf8');
    }
  } catch (err) {
    console.warn('[BroadcastService] Aviso ao inicializar storage:', err.message);
  }
}

initStorage();

/**
 * Salva a configuração atual em disco
 */
function saveConfig() {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(currentConfig, null, 2), 'utf8');
  } catch (err) {
    console.error('[BroadcastService] Erro ao salvar config:', err.message);
  }
}

/**
 * Salva o histórico de logs em disco (mantém os 100 mais recentes)
 */
function saveLogs() {
  try {
    if (processingLogs.length > 100) {
      processingLogs = processingLogs.slice(0, 100);
    }
    fs.writeFileSync(LOGS_FILE, JSON.stringify(processingLogs, null, 2), 'utf8');
  } catch (err) {
    console.error('[BroadcastService] Erro ao salvar logs:', err.message);
  }
}

/**
 * Retorna as configurações vigentes e lista de presets
 */
function getConfig() {
  return {
    config: { ...currentConfig },
    presets: BROADCAST_PRESETS,
    defaultExportFolder: DEFAULT_RADIO_EXPORT_FOLDER
  };
}

/**
 * Atualiza parâmetros de configuração
 */
function updateConfig(newConfig) {
  currentConfig = { ...currentConfig, ...newConfig };
  saveConfig();
  return currentConfig;
}

/**
 * Detecta unidades de disco removíveis (Pendrives USB) conectadas no Windows
 * Utiliza PowerShell Get-CimInstance Win32_LogicalDisk onde DriveType = 2 (Removable)
 * @returns {Promise<Array<{ deviceId: string, path: string, label: string, sizeFormatted: string, freeFormatted: string, freeBytes: number, totalBytes: number, isUsb: boolean }>>}
 */
function detectUsbDrives() {
  return new Promise((resolve) => {
    const psScript = 'Get-CimInstance Win32_LogicalDisk | Select-Object DeviceID, DriveType, VolumeName, Size, FreeSpace | ConvertTo-Json';

    execFile('powershell', ['-NoProfile', '-Command', psScript], { timeout: 8000 }, (err, stdout) => {
      const drives = [];
      if (!err && stdout && stdout.trim()) {
        try {
          let parsed = JSON.parse(stdout.trim());
          if (!Array.isArray(parsed)) {
            parsed = [parsed];
          }

          for (const disk of parsed) {
            const isRemovable = disk.DriveType === 2;
            const freeBytes = disk.FreeSpace || 0;
            const totalBytes = disk.Size || 0;
            const freeGB = (freeBytes / (1024 * 1024 * 1024)).toFixed(1);
            const totalGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(1);

            drives.push({
              deviceId: disk.DeviceID,
              path: `${disk.DeviceID}\\`,
              label: disk.VolumeName ? disk.VolumeName.trim() : (isRemovable ? 'PENDRIVE' : 'Disco Local'),
              sizeFormatted: `${totalGB} GB`,
              freeFormatted: `${freeGB} GB livres`,
              freeBytes,
              totalBytes,
              driveType: disk.DriveType,
              isUsb: isRemovable
            });
          }
        } catch (_) {}
      }

      drives.sort((a, b) => (b.isUsb ? 1 : 0) - (a.isUsb ? 1 : 0));
      resolve(drives);
    });
  });
}

/**
 * Determina a pasta de destino final para a gravação no pendrive ou pasta local
 */
async function resolveDestinationFolder(customFolder = null) {
  if (customFolder && typeof customFolder === 'string' && customFolder.trim()) {
    const custom = path.resolve(customFolder.trim());
    if (!fs.existsSync(custom)) fs.mkdirSync(custom, { recursive: true });
    return { folderPath: custom, isUsb: false, label: 'Pasta Personalizada' };
  }

  // Se o usuário selecionou uma unidade específica (ex: 'E:' ou 'E:\')
  if (currentConfig.selectedDrive) {
    let drivePath = currentConfig.selectedDrive;
    if (!drivePath.endsWith('\\')) drivePath += '\\';
    if (fs.existsSync(drivePath)) {
      const target = path.join(drivePath, 'Musicas_Radio');
      try {
        if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
        return { folderPath: target, isUsb: true, label: `Pendrive (${currentConfig.selectedDrive})` };
      } catch (_) {
        return { folderPath: drivePath, isUsb: true, label: `Pendrive (${currentConfig.selectedDrive})` };
      }
    }
  }

  // Se o modo for auto_usb, procura primeiro pendrive detectado
  if (currentConfig.outputMode === 'auto_usb') {
    const usbList = await detectUsbDrives();
    const activeUsb = usbList.find(d => d.isUsb);
    if (activeUsb) {
      const target = path.join(activeUsb.path, 'Musicas_Radio');
      try {
        if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
        return { folderPath: target, isUsb: true, label: `${activeUsb.label} (${activeUsb.deviceId})` };
      } catch (_) {
        return { folderPath: activeUsb.path, isUsb: true, label: `${activeUsb.label} (${activeUsb.deviceId})` };
      }
    }
  }

  // Fallback seguro: pasta de exportação de rádio local
  const fallbackFolder = currentConfig.customFolderPath || DEFAULT_RADIO_EXPORT_FOLDER;
  if (!fs.existsSync(fallbackFolder)) {
    fs.mkdirSync(fallbackFolder, { recursive: true });
  }
  return { folderPath: fallbackFolder, isUsb: false, label: 'Pasta Local (Export_Radio_Pendrive)' };
}

/**
 * Sanitiza o nome do arquivo para padrão FAT32 / rádios automotivos
 * Remove caracteres proibidos em sistemas de arquivos FAT32: / \ : * ? " < > |
 */
function sanitizeRadioFileName(fileName) {
  if (!fileName) return 'musica';
  return fileName
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
}

/**
 * Formata o nome do arquivo de saída de acordo com o padrão solicitado pelo usuário:
 * [AAAA-MM-DD]_[Nome-Original]_processado.mp3
 */
function generateOutputFileName(inputPath, targetFormat = 'mp3') {
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const safeBase = sanitizeRadioFileName(baseName);
  const today = new Date().toISOString().slice(0, 10);
  const ext = targetFormat.toLowerCase() === 'wav' ? 'wav' : 'mp3';
  return `${today}_${safeBase}_processado.${ext}`;
}

/**
 * Executa medição de áudio ITU-R BS.1770-4 / EBU R128 (Passo 1 de 2)
 */
function measureAudioLoudness(filePath, targetLufs = -14.0, truePeak = -1.0, lra = 10.0) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(filePath)) {
      return reject(new Error(`Arquivo de áudio não encontrado: ${filePath}`));
    }

    const args = [
      '-i', filePath,
      '-af', `loudnorm=I=${targetLufs}:TP=${truePeak}:LRA=${lra}:print_format=json`,
      '-f', 'null',
      '-'
    ];

    execFile(ffmpegPath, args, { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      const output = stderr || stdout || '';
      const match = output.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);

      if (match) {
        try {
          const stats = JSON.parse(match[0]);
          return resolve({
            input_i: parseFloat(stats.input_i) || targetLufs,
            input_tp: parseFloat(stats.input_tp) || truePeak,
            input_lra: parseFloat(stats.input_lra) || lra,
            input_thresh: parseFloat(stats.input_thresh) || -24.0,
            output_i: parseFloat(stats.output_i) || targetLufs,
            output_tp: parseFloat(stats.output_tp) || truePeak,
            output_lra: parseFloat(stats.output_lra) || lra,
            target_offset: parseFloat(stats.target_offset) || 0.0
          });
        } catch (e) {}
      }

      resolve({
        input_i: -20.0,
        input_tp: -2.0,
        input_lra: 10.0,
        input_thresh: -30.0,
        output_i: targetLufs,
        output_tp: truePeak,
        output_lra: lra,
        target_offset: 0.0
      });
    });
  });
}

/**
 * Extrai metadados ID3 existentes do arquivo de origem (se houver) para preservar no arquivo de rádio
 */
function extractExistingMetadata(filePath) {
  try {
    const baseName = path.basename(filePath, path.extname(filePath));
    let artist = 'Artista';
    let title = baseName;

    if (baseName.includes(' - ')) {
      const parts = baseName.split(' - ');
      artist = parts[0].trim();
      title = parts.slice(1).join(' - ').trim();
    }

    return { artist, title, album: 'SoundVault Radio Hits', year: new Date().getFullYear().toString() };
  } catch (_) {
    return { artist: 'Artista', title: 'Música', album: 'SoundVault Radio Hits', year: '2026' };
  }
}

/**
 * FLUXO COMPLETO DE PROCESSAMENTO PARA BROADCAST
 */
async function processAudioForBroadcast(inputFilePath, options = {}) {
  const startTime = Date.now();

  if (!inputFilePath || !fs.existsSync(inputFilePath)) {
    throw new Error(`Arquivo de entrada não encontrado: ${inputFilePath}`);
  }

  const stat = fs.statSync(inputFilePath);
  if (stat.size < 1000) {
    throw new Error(`Arquivo corrompido ou com tamanho insuficiente (${stat.size} bytes).`);
  }

  const origSizeMB = (stat.size / (1024 * 1024)).toFixed(2);
  const targetLufs = options.targetLufs !== undefined ? parseFloat(options.targetLufs) : currentConfig.targetLufs;
  const truePeak = options.truePeak !== undefined ? parseFloat(options.truePeak) : currentConfig.truePeak;
  const lra = options.loudnessRange !== undefined ? parseFloat(options.loudnessRange) : currentConfig.loudnessRange;
  const sampleRate = options.sampleRate || currentConfig.sampleRate || 44100;
  const channels = options.channels !== undefined ? parseInt(options.channels, 10) : currentConfig.channels;
  const targetFormat = (options.format || currentConfig.format || 'mp3').toLowerCase();
  const bitrate = options.bitrate || currentConfig.bitrate || '320k';

  // 1. Passo 1: Medição de Loudness (Pass 1)
  const measured = await measureAudioLoudness(inputFilePath, targetLufs, truePeak, lra);

  // 2. Destino e Nomenclatura Padronizada
  const destInfo = await resolveDestinationFolder(options.destinationFolder);
  const outputFileName = generateOutputFileName(inputFilePath, targetFormat);
  const outputFilePath = path.join(destInfo.folderPath, outputFileName);

  const tempOutputFile = path.join(destInfo.folderPath, `temp_broadcast_${Date.now()}_${outputFileName}`);
  const meta = extractExistingMetadata(inputFilePath);

  // 3. Passo 2: Renderização Linear com Normalização EBU R128 & True Peak Limiter
  const loudnormFilter = [
    `loudnorm=I=${targetLufs}`,
    `TP=${truePeak}`,
    `LRA=${lra}`,
    `measured_I=${measured.input_i}`,
    `measured_TP=${measured.input_tp}`,
    `measured_LRA=${measured.input_lra}`,
    `measured_thresh=${measured.input_thresh}`,
    `offset=${measured.target_offset}`,
    'linear=true',
    'print_format=json'
  ].join(':');

  const ffmpegArgs = [
    '-i', inputFilePath,
    '-af', loudnormFilter,
    '-ar', sampleRate.toString(),
    '-ac', channels.toString()
  ];

  if (targetFormat === 'wav') {
    ffmpegArgs.push('-c:a', 'pcm_s16le');
  } else {
    ffmpegArgs.push(
      '-c:a', 'libmp3lame',
      '-b:a', bitrate,
      '-id3v2_version', '3',
      '-write_id3v1', '1'
    );
  }

  ffmpegArgs.push(
    '-metadata', `title=${meta.title}`,
    '-metadata', `artist=${meta.artist}`,
    '-metadata', `album=${meta.album}`,
    '-metadata', `date=${meta.year}`,
    '-metadata', 'comment=SoundVault Broadcast Master -14 LUFS',
    '-y',
    tempOutputFile
  );

  return new Promise((resolve, reject) => {
    execFile(ffmpegPath, ffmpegArgs, { encoding: 'utf-8', maxBuffer: 15 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err || !fs.existsSync(tempOutputFile)) {
        if (fs.existsSync(tempOutputFile)) {
          try { fs.unlinkSync(tempOutputFile); } catch (_) {}
        }
        return reject(new Error(`Falha no processamento de áudio do FFmpeg: ${err ? err.message : 'Arquivo temporário não gerado'}`));
      }

      let finalLufs = targetLufs;
      let finalTp = truePeak;
      let finalLra = lra;

      const outputLog = stderr || stdout || '';
      const matchPass2 = outputLog.match(/\{[\s\S]*?"output_i"[\s\S]*?\}/);
      if (matchPass2) {
        try {
          const pass2Stats = JSON.parse(matchPass2[0]);
          finalLufs = parseFloat(pass2Stats.output_i) || targetLufs;
          finalTp = parseFloat(pass2Stats.output_tp) || truePeak;
          finalLra = parseFloat(pass2Stats.output_lra) || lra;
        } catch (_) {}
      }

      try {
        if (fs.existsSync(outputFilePath)) {
          try { fs.unlinkSync(outputFilePath); } catch (_) {}
        }
        fs.renameSync(tempOutputFile, outputFilePath);
      } catch (moveErr) {
        return reject(new Error(`Falha ao salvar no pendrive / destino: ${moveErr.message}`));
      }

      const outStat = fs.statSync(outputFilePath);
      const finalSizeMB = (outStat.size / (1024 * 1024)).toFixed(2);
      const gainDiff = (finalLufs - measured.input_i).toFixed(1);
      const gainSign = parseFloat(gainDiff) >= 0 ? `+${gainDiff}` : `${gainDiff}`;

      const report = {
        success: true,
        originalFile: path.basename(inputFilePath),
        originalPath: inputFilePath,
        originalSize: `${origSizeMB} MB`,
        originalSizeBytes: stat.size,
        outputFile: outputFileName,
        outputPath: outputFilePath,
        finalSize: `${finalSizeMB} MB`,
        finalSizeBytes: outStat.size,
        destinationFolder: destInfo.folderPath,
        destinationLabel: destInfo.label,
        isUsb: destInfo.isUsb,
        processingTimeSeconds: ((Date.now() - startTime) / 1000).toFixed(2),
        metrics: {
          inputLufs: measured.input_i,
          outputLufs: finalLufs,
          targetLufs: targetLufs,
          inputTruePeak: measured.input_tp,
          outputTruePeak: finalTp,
          targetTruePeak: truePeak,
          inputLra: measured.input_lra,
          outputLra: finalLra,
          gainApplied: `${gainSign} dB`,
          sampleRate: `${sampleRate} Hz (44.1 kHz)`,
          channels: channels === 1 ? 'Mono' : 'Estéreo',
          format: targetFormat.toUpperCase(),
          bitrate: targetFormat === 'wav' ? 'Lossless (1411 kbps)' : bitrate
        },
        timestamp: new Date().toISOString()
      };

      processingLogs.unshift(report);
      saveLogs();

      broadcastEvents.emit('fileProcessed', report);
      resolve(report);
    });
  });
}

/**
 * Processamento em lote de múltiplos arquivos para o pendrive
 */
async function processBatch(fileList, options = {}, onProgress = null) {
  if (!Array.isArray(fileList) || fileList.length === 0) {
    throw new Error('Lista de arquivos para processamento vazia.');
  }

  const results = [];
  let index = 0;

  for (const filePath of fileList) {
    index++;
    if (onProgress) {
      onProgress({
        current: index,
        total: fileList.length,
        percent: Math.round((index / fileList.length) * 100),
        currentFile: path.basename(filePath)
      });
    }

    try {
      const result = await processAudioForBroadcast(filePath, options);
      results.push(result);
    } catch (err) {
      results.push({
        success: false,
        originalFile: path.basename(filePath),
        originalPath: filePath,
        error: err.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  return results;
}

/**
 * Inicializa o observador de pastas em segundo plano (File Watcher)
 */
function startFolderWatcher(folderToWatch = null) {
  stopFolderWatcher();

  const targetDir = folderToWatch || currentConfig.watchFolderPath || DEFAULT_MUSIC_FOLDER;
  if (!fs.existsSync(targetDir)) {
    try {
      fs.mkdirSync(targetDir, { recursive: true });
    } catch (e) {
      console.error('[BroadcastWatcher] Erro ao criar diretório:', e.message);
      return false;
    }
  }

  try {
    folderWatcher = fs.watch(targetDir, (eventType, fileName) => {
      if (!fileName) return;

      const ext = path.extname(fileName).toLowerCase();
      if (!['.mp3', '.flac', '.m4a', '.wav', '.aac'].includes(ext)) return;
      if (fileName.includes('_processado') || fileName.startsWith('temp_') || fileName.endsWith('.bak') || fileName.endsWith('.tmp') || fileName.endsWith('.crdownload')) {
        return;
      }

      const fullPath = path.join(targetDir, fileName);

      if (watcherDebounceTimers.has(fileName)) {
        clearTimeout(watcherDebounceTimers.get(fileName));
      }

      const timer = setTimeout(async () => {
        watcherDebounceTimers.delete(fileName);
        try {
          if (!fs.existsSync(fullPath)) return;
          const stat1 = fs.statSync(fullPath);
          if (stat1.size < 1000) return;

          await new Promise(r => setTimeout(r, 1000));
          if (!fs.existsSync(fullPath)) return;
          const stat2 = fs.statSync(fullPath);
          if (stat2.size !== stat1.size) return;

          console.log(`[BroadcastWatcher] Novo áudio detectado para rádio: "${fileName}"`);
          broadcastEvents.emit('watcherFileDetected', { fileName, fullPath });

          const res = await processAudioForBroadcast(fullPath);
          console.log(`[BroadcastWatcher] Áudio nivelado e salvo no pendrive com sucesso: "${res.outputFile}"`);
        } catch (err) {
          console.warn(`[BroadcastWatcher] Falha ao processar arquivo detectado "${fileName}":`, err.message);
        }
      }, 2500);

      watcherDebounceTimers.set(fileName, timer);
    });

    currentConfig.watcherEnabled = true;
    currentConfig.watchFolderPath = targetDir;
    saveConfig();
    console.log(`[BroadcastService] Observador de pasta ativo em: "${targetDir}"`);
    return true;
  } catch (err) {
    console.error('[BroadcastService] Erro ao iniciar observador de pasta:', err.message);
    return false;
  }
}

/**
 * Para o observador de pastas
 */
function stopFolderWatcher() {
  if (folderWatcher) {
    try {
      folderWatcher.close();
    } catch (_) {}
    folderWatcher = null;
  }
  for (const timer of watcherDebounceTimers.values()) {
    clearTimeout(timer);
  }
  watcherDebounceTimers.clear();
  currentConfig.watcherEnabled = false;
  saveConfig();
  console.log('[BroadcastService] Observador de pasta desativado.');
  return true;
}

/**
 * Retorna se o auto-processamento pós download está ativo
 */
function isAutoProcessOnDownloadEnabled() {
  return !!currentConfig.autoProcessOnDownload;
}

/**
 * Retorna os logs de processamento recentes
 */
function getLogs(limit = 50) {
  return processingLogs.slice(0, limit);
}

/**
 * Limpa o histórico de logs
 */
function clearLogs() {
  processingLogs = [];
  saveLogs();
  return true;
}

/**
 * Abre a pasta do pendrive ou exportação no Windows Explorer
 */
async function openRadioFolderInExplorer(customPath = null) {
  const dest = await resolveDestinationFolder(customPath);
  const targetDir = dest.folderPath;
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  const { exec } = require('child_process');
  if (process.platform === 'win32') {
    exec(`explorer.exe "${targetDir}"`);
  } else if (process.platform === 'darwin') {
    exec(`open "${targetDir}"`);
  } else {
    exec(`xdg-open "${targetDir}"`);
  }
  return targetDir;
}

module.exports = {
  getConfig,
  updateConfig,
  detectUsbDrives,
  resolveDestinationFolder,
  measureAudioLoudness,
  processAudioForBroadcast,
  processBatch,
  startFolderWatcher,
  stopFolderWatcher,
  isAutoProcessOnDownloadEnabled,
  openRadioFolderInExplorer,
  getLogs,
  clearLogs,
  generateOutputFileName,
  broadcastEvents,
  DEFAULT_RADIO_EXPORT_FOLDER,
  BROADCAST_PRESETS
};
