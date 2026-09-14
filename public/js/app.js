/**
 * app.js
 * Lógica principal da interface web SoundVault MP3.
 * Gerencia reprodução, catálogo completo de artistas, gêneros musicais, 
 * discografia completa ordenada por popularidade, downloads em tempo real para C:\Users\welli\Music,
 * gerenciamento de tráfego/fila e verificação de integridade de arquivos.
 */

// Estado Global da Aplicação
// Estado Global da Aplicação
const AppState = {
  currentTrack: null,
  trackList: [],
  currentTrackIndex: -1,
  isPlaying: false,
  searchMode: 'unified', // 'unified' | 'artist' | 'genre'
  activeGenreId: 152,
  activeGenreName: 'Rock',
  currentArtist: null,
  downloadedTracks: [],
  downloadQuery: '',
  downloadSortBy: 'recent',
  downloadArtistFilter: 'todos',
  allDownloadedArtists: [],
  currentModalTrack: null,
  activeDownloads: new Map(), // trackId -> true
  musicFolderPath: 'Pasta de Músicas',

  // Fase 16: Playlists, Equalizador e Tags
  userPlaylists: [],
  activePlaylist: null,
  selectedTrackForPlaylist: null,
  equalizer: {
    enabled: true,
    preset: 'flat',
    preamp: 0,
    bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
  },

  // Fase 17: Discografia Completa por Álbuns
  artistDiscographyAlbums: [],
  artistDiscographyStats: null,
  activeDiscographyTypeFilter: 'all',
  activeDiscographySort: 'year_desc',
  activeResultsViewMode: 'tracks', // 'tracks' | 'albums'

  // Fase 18: Karaokê LRC, Fila de Reprodução e Sleep Timer
  playQueue: [],
  karaoke: {
    isOpen: false,
    mode: 'synced', // 'synced' | 'plain'
    track: null,
    lyrics: null,
    syncedLines: [], // [{ time: number, text: string }]
    currentLineIndex: -1
  },
  sleepTimer: {
    active: false,
    minutes: 0,
    endsAt: null,
    intervalId: null,
    mode: 'minutes', // 'minutes' | 'end_of_track'
    originalVolume: 0.85
  },

  // Fase 19: Hub de Tendências Globais & Charts Mundiais
  activeChartsCategory: 'billboard_hot100',

  // Fase 18: Crossfade, Histórico de Busca e Formato de Download
  crossfade: {
    duration: parseInt(localStorage.getItem('soundvault_crossfade_duration') || '3', 10),
    triggered: false
  },
  downloadPreferences: {
    format: localStorage.getItem('soundvault_download_format') || 'mp3',
    bitrate: localStorage.getItem('soundvault_download_bitrate') || '320k'
  },
  searchHistory: (() => {
    try {
      return JSON.parse(localStorage.getItem('soundvault_search_history') || '[]');
    } catch (_) {
      return [];
    }
  })(),

  // Fase 23: Estúdio Broadcast & Rádio Pendrive
  broadcastConfig: null,
  broadcastPresets: [],
  broadcastDrives: [],
  broadcastLogs: [],
  isProcessingBroadcastBatch: false
};

// Elementos do DOM
const DOM = {
  // Navegação
  discoverSection: document.getElementById('discoverSection'),
  downloadsSection: document.getElementById('downloadsSection'),
  playlistsSection: document.getElementById('playlistsSection'),
  metricsSection: document.getElementById('metricsSection'),
  navDiscoverBtn: document.getElementById('navDiscoverBtn'),
  navDownloadsBtn: document.getElementById('navDownloadsBtn'),
  navPlaylistsBtn: document.getElementById('navPlaylistsBtn'),
  navMetricsBtn: document.getElementById('navMetricsBtn'),
  downloadCountBadge: document.getElementById('downloadCountBadge'),
  playlistsCountBadge: document.getElementById('playlistsCountBadge'),
  openFolderQuickBtn: document.getElementById('openFolderQuickBtn'),
  goToDiscoverBtn: document.getElementById('goToDiscoverBtn'),
  logoBtn: document.getElementById('logoBtn'),
  heroFolderCode: document.getElementById('heroFolderCode'),

  // PWA & Instalação Mobile / Desktop
  mobileInstallBanner: document.getElementById('mobileInstallBanner'),
  btnInstallHeader: document.getElementById('btnInstallHeader'),
  btnBannerInstallAction: document.getElementById('btnBannerInstallAction'),
  btnBannerClose: document.getElementById('btnBannerClose'),

  // Perfil & Métricas
  btnRefreshMetrics: document.getElementById('btnRefreshMetrics'),
  profileAvatar: document.getElementById('profileAvatar'),
  profileLevelChip: document.getElementById('profileLevelChip'),
  profileNameDisplay: document.getElementById('profileNameDisplay'),
  profileFolderPathDisplay: document.getElementById('profileFolderPathDisplay'),
  kpiTotalTracks: document.getElementById('kpiTotalTracks'),
  kpiTotalStorage: document.getElementById('kpiTotalStorage'),
  kpiAvgStorage: document.getElementById('kpiAvgStorage'),
  kpiAudioQuality: document.getElementById('kpiAudioQuality'),
  kpiListeningTime: document.getElementById('kpiListeningTime'),
  kpiTotalPlays: document.getElementById('kpiTotalPlays'),
  topDownloadedArtistsList: document.getElementById('topDownloadedArtistsList'),
  profileBadgesGrid: document.getElementById('profileBadgesGrid'),

  // Alerta de Tráfego
  trafficAlertBanner: document.getElementById('trafficAlertBanner'),
  trafficAlertText: document.getElementById('trafficAlertText'),
  activeDlCount: document.getElementById('activeDlCount'),
  queuedDlCount: document.getElementById('queuedDlCount'),

  // Busca Geral
  searchTabs: document.querySelectorAll('.search-tab-btn'),
  searchForm: document.getElementById('searchForm'),
  searchInput: document.getElementById('searchInput'),
  clearInputBtn: document.getElementById('clearInputBtn'),
  searchSubmitBtn: document.getElementById('searchSubmitBtn'),
  searchHistoryDropdown: document.getElementById('searchHistoryDropdown'),
  searchHistoryList: document.getElementById('searchHistoryList'),
  btnClearSearchHistory: document.getElementById('btnClearSearchHistory'),
  artistSuggestions: document.getElementById('artistSuggestions'),
  suggestionChips: document.querySelectorAll('.suggestion-chip'),

  // Gêneros
  genresSection: document.getElementById('genresSection'),
  genresGrid: document.getElementById('genresGrid'),

  // Seção de Artistas do Gênero
  artistsSection: document.getElementById('artistsSection'),
  artistsSectionTitle: document.getElementById('artistsSectionTitle'),
  artistsSectionSubtitle: document.getElementById('artistsSectionSubtitle'),
  artistsGrid: document.getElementById('artistsGrid'),
  btnBackToGenres: document.getElementById('btnBackToGenres'),

  // Breadcrumb / Navegação Artista
  navigationBreadcrumbBar: document.getElementById('navigationBreadcrumbBar'),
  btnBackToArtistsList: document.getElementById('btnBackToArtistsList'),
  btnBackToArtistsText: document.getElementById('btnBackToArtistsText'),
  breadcrumbTrailText: document.getElementById('breadcrumbTrailText'),

  // Banner Artista
  artistBanner: document.getElementById('artistBanner'),
  artistAvatar: document.getElementById('artistAvatar'),
  artistNameDisplay: document.getElementById('artistNameDisplay'),
  artistFansDisplay: document.getElementById('artistFansDisplay'),
  artistDownloadSummary: document.getElementById('artistDownloadSummary'),
  artistDownloadCountText: document.getElementById('artistDownloadCountText'),
  artistDownloadAllBtn: document.getElementById('artistDownloadAllBtn'),

  // Resultados, Faixas e Discografia por Álbuns
  resultsSection: document.getElementById('resultsSection'),
  resultsViewModeBar: document.getElementById('resultsViewModeBar'),
  btnViewTracksMode: document.getElementById('btnViewTracksMode'),
  btnViewAlbumsMode: document.getElementById('btnViewAlbumsMode'),
  tracksCountTabBadge: document.getElementById('tracksCountTabBadge'),
  albumsCountTabBadge: document.getElementById('albumsCountTabBadge'),
  discographyFilterBar: document.getElementById('discographyFilterBar'),
  discographyTypeChips: document.getElementById('discographyTypeChips'),
  discoCountAll: document.getElementById('discoCountAll'),
  discoCountStudio: document.getElementById('discoCountStudio'),
  discoCountSingles: document.getElementById('discoCountSingles'),
  discoCountLive: document.getElementById('discoCountLive'),
  discoSortSelect: document.getElementById('discoSortSelect'),
  tracksSectionHeader: document.getElementById('tracksSectionHeader'),
  chartsFilterBar: document.getElementById('chartsFilterBar'),
  chartsTypeChips: document.getElementById('chartsTypeChips'),
  chartChips: document.querySelectorAll('.chart-chip'),
  modalLegalPlatformsGrid: document.getElementById('modalLegalPlatformsGrid'),
  resultsTitle: document.getElementById('resultsTitle'),
  resultsSubtitle: document.getElementById('resultsSubtitle'),
  resultsCountBadge: document.getElementById('resultsCountBadge'),
  downloadAllBtn: document.getElementById('downloadAllBtn'),
  downloadAllCount: document.getElementById('downloadAllCount'),
  tracksGrid: document.getElementById('tracksGrid'),
  albumsGrid: document.getElementById('albumsGrid'),
  emptyState: document.getElementById('emptyState'),
  loadingState: document.getElementById('loadingState'),
  loadingText: document.getElementById('loadingText'),

  // Músicas Baixadas & Busca Local
  downloadsList: document.getElementById('downloadsList'),
  emptyDownloadsState: document.getElementById('emptyDownloadsState'),
  emptyDownloadsTitle: document.getElementById('emptyDownloadsTitle'),
  emptyDownloadsDesc: document.getElementById('emptyDownloadsDesc'),
  folderPathDisplay: document.getElementById('folderPathDisplay'),
  refreshDownloadsBtn: document.getElementById('refreshDownloadsBtn'),
  verifyIntegrityBtn: document.getElementById('verifyIntegrityBtn'),
  syncMetadataFolderBtn: document.getElementById('syncMetadataFolderBtn'),
  openFolderActionBtn: document.getElementById('openFolderActionBtn'),
  downloadsSearchInput: document.getElementById('downloadsSearchInput'),
  clearDownloadsSearchBtn: document.getElementById('clearDownloadsSearchBtn'),
  downloadsSortSelect: document.getElementById('downloadsSortSelect'),
  downloadsArtistChips: document.getElementById('downloadsArtistChips'),
  downloadsCountSummary: document.getElementById('downloadsCountSummary'),
  downloadsStorageSummary: document.getElementById('downloadsStorageSummary'),
  btnEnrichAllDownloads: document.getElementById('btnEnrichAllDownloads'),

  // Playlists
  playlistsGrid: document.getElementById('playlistsGrid'),
  emptyPlaylistsState: document.getElementById('emptyPlaylistsState'),
  btnEmptyCreatePlaylist: document.getElementById('btnEmptyCreatePlaylist'),
  btnCreatePlaylistModal: document.getElementById('btnCreatePlaylistModal'),
  btnImportPlaylistAction: document.getElementById('btnImportPlaylistAction'),
  playlistFileInput: document.getElementById('playlistFileInput'),
  playlistDetailView: document.getElementById('playlistDetailView'),
  playlistsListView: document.getElementById('playlistsListView'),
  btnBackToPlaylists: document.getElementById('btnBackToPlaylists'),
  playlistHeroCard: document.getElementById('playlistHeroCard'),
  playlistHeroCover: document.getElementById('playlistHeroCover'),
  playlistHeroIcon: document.getElementById('playlistHeroIcon'),
  playlistHeroTitle: document.getElementById('playlistHeroTitle'),
  playlistHeroDesc: document.getElementById('playlistHeroDesc'),
  playlistHeroTracksCount: document.getElementById('playlistHeroTracksCount'),
  playlistHeroDuration: document.getElementById('playlistHeroDuration'),
  btnPlayPlaylistAll: document.getElementById('btnPlayPlaylistAll'),
  btnShufflePlaylist: document.getElementById('btnShufflePlaylist'),
  btnExportPlaylistM3u: document.getElementById('btnExportPlaylistM3u'),
  btnExportPlaylistJson: document.getElementById('btnExportPlaylistJson'),
  btnEditPlaylistDetails: document.getElementById('btnEditPlaylistDetails'),
  btnDeletePlaylist: document.getElementById('btnDeletePlaylist'),
  playlistTracksList: document.getElementById('playlistTracksList'),
  playlistTracksSubtitle: document.getElementById('playlistTracksSubtitle'),

  // Modal Playlist Form
  playlistModal: document.getElementById('playlistModal'),
  playlistModalTitle: document.getElementById('playlistModalTitle'),
  btnClosePlaylistModal: document.getElementById('btnClosePlaylistModal'),
  playlistForm: document.getElementById('playlistForm'),
  playlistFormId: document.getElementById('playlistFormId'),
  playlistFormName: document.getElementById('playlistFormName'),
  playlistFormDesc: document.getElementById('playlistFormDesc'),
  gradientPickerOptions: document.getElementById('gradientPickerOptions'),
  btnCancelPlaylistForm: document.getElementById('btnCancelPlaylistForm'),
  btnSavePlaylistSubmit: document.getElementById('btnSavePlaylistSubmit'),
  btnSavePlaylistText: document.getElementById('btnSavePlaylistText'),

  // Modal Add To Playlist
  addToPlaylistModal: document.getElementById('addToPlaylistModal'),
  btnCloseAddToPlaylistModal: document.getElementById('btnCloseAddToPlaylistModal'),
  addToTrackCover: document.getElementById('addToTrackCover'),
  addToTrackTitle: document.getElementById('addToTrackTitle'),
  addToTrackArtist: document.getElementById('addToTrackArtist'),
  addToPlaylistsList: document.getElementById('addToPlaylistsList'),
  btnQuickCreatePlFromAdd: document.getElementById('btnQuickCreatePlFromAdd'),

  // Modal de Detalhes da Faixa Baixada
  trackInfoModal: document.getElementById('trackInfoModal'),
  btnCloseTrackModal: document.getElementById('btnCloseTrackModal'),
  modalCoverImg: document.getElementById('modalCoverImg'),
  modalCoverGlow: document.getElementById('modalCoverGlow'),
  modalBitrateBadge: document.getElementById('modalBitrateBadge'),
  modalIntegrityBadge: document.getElementById('modalIntegrityBadge'),
  modalSourceBadge: document.getElementById('modalSourceBadge'),
  modalTrackTitle: document.getElementById('modalTrackTitle'),
  modalTrackArtist: document.getElementById('modalTrackArtist'),
  modalTrackAlbum: document.getElementById('modalTrackAlbum'),
  modalPlayBtn: document.getElementById('modalPlayBtn'),
  modalOpenExplorerBtn: document.getElementById('modalOpenExplorerBtn'),
  modalEditTagsBtn: document.getElementById('modalEditTagsBtn'),
  modalAddToPlaylistBtn: document.getElementById('modalAddToPlaylistBtn'),
  modalCopyPathBtn: document.getElementById('modalCopyPathBtn'),
  modalTabDetailsBtn: document.getElementById('modalTabDetailsBtn'),
  modalTabLyricsBtn: document.getElementById('modalTabLyricsBtn'),
  modalTabDetails: document.getElementById('modalTabDetails'),
  modalTabLyrics: document.getElementById('modalTabLyrics'),
  specAlbum: document.getElementById('specAlbum'),
  specYear: document.getElementById('specYear'),
  specGenre: document.getElementById('specGenre'),
  specDuration: document.getElementById('specDuration'),
  specFileSize: document.getElementById('specFileSize'),
  specBitrate: document.getElementById('specBitrate'),
  specFormat: document.getElementById('specFormat'),
  specDownloadDate: document.getElementById('specDownloadDate'),
  specFullPath: document.getElementById('specFullPath'),
  btnCopyLyrics: document.getElementById('btnCopyLyrics'),
  lyricsLoading: document.getElementById('lyricsLoading'),
  lyricsText: document.getElementById('lyricsText'),
  lyricsEmpty: document.getElementById('lyricsEmpty'),
  lyricsSourceTag: document.getElementById('lyricsSourceTag'),

  // Modal Edit Tags ID3
  editTagsModal: document.getElementById('editTagsModal'),
  btnCloseEditTagsModal: document.getElementById('btnCloseEditTagsModal'),
  editTagsForm: document.getElementById('editTagsForm'),
  editTagsOriginalFileName: document.getElementById('editTagsOriginalFileName'),
  editTagsCoverPreview: document.getElementById('editTagsCoverPreview'),
  editTagsCoverUrl: document.getElementById('editTagsCoverUrl'),
  editTagsTitle: document.getElementById('editTagsTitle'),
  editTagsArtist: document.getElementById('editTagsArtist'),
  editTagsAlbum: document.getElementById('editTagsAlbum'),
  editTagsYear: document.getElementById('editTagsYear'),
  editTagsGenre: document.getElementById('editTagsGenre'),
  btnCancelEditTags: document.getElementById('btnCancelEditTags'),

  // Player de Áudio & Equalizador
  playerBar: document.getElementById('playerBar'),
  audioElement: document.getElementById('audioElement'),
  playerCoverImg: document.getElementById('playerCoverImg'),
  playerTitle: document.getElementById('playerTitle'),
  playerArtist: document.getElementById('playerArtist'),
  playerPlayPauseBtn: document.getElementById('playerPlayPauseBtn'),
  playerPrevBtn: document.getElementById('playerPrevBtn'),
  playerNextBtn: document.getElementById('playerNextBtn'),
  playerCurrentTime: document.getElementById('playerCurrentTime'),
  playerTotalTime: document.getElementById('playerTotalTime'),
  playerProgressBarContainer: document.getElementById('playerProgressBarContainer'),
  playerProgressBarFill: document.getElementById('playerProgressBarFill'),
  playerVolumeBtn: document.getElementById('playerVolumeBtn'),
  playerVolumeSlider: document.getElementById('playerVolumeSlider'),
  playerDownloadBtn: document.getElementById('playerDownloadBtn'),
  btnOpenEqualizer: document.getElementById('btnOpenEqualizer'),

  // Modal Equalizador
  equalizerModal: document.getElementById('equalizerModal'),
  btnCloseEqModal: document.getElementById('btnCloseEqModal'),
  eqBypassToggle: document.getElementById('eqBypassToggle'),
  eqToggleStatus: document.getElementById('eqToggleStatus'),
  eqVisualizerCanvas: document.getElementById('eqVisualizerCanvas'),
  eqVisModeText: document.getElementById('eqVisModeText'),
  eqPresetChips: document.getElementById('eqPresetChips'),
  eqPreampSlider: document.getElementById('eqPreampSlider'),
  preampDbValue: document.getElementById('preampDbValue'),
  btnResetEqFlat: document.getElementById('btnResetEqFlat'),
  btnApplyEqClose: document.getElementById('btnApplyEqClose'),
  eqCrossfadeSlider: document.getElementById('eqCrossfadeSlider'),
  eqCrossfadeValueBadge: document.getElementById('eqCrossfadeValueBadge'),
  eqDefaultFormatSelect: document.getElementById('eqDefaultFormatSelect'),

  // Fase 18: Botões do Player
  btnPlayerLyrics: document.getElementById('btnPlayerLyrics'),
  btnPlayQueue: document.getElementById('btnPlayQueue'),
  playerQueueCountBadge: document.getElementById('playerQueueCountBadge'),
  btnSleepTimer: document.getElementById('btnSleepTimer'),
  playerSleepTimerBadge: document.getElementById('playerSleepTimerBadge'),

  // Fase 18: Modal Modo Karaokê & Letras Sincronizadas
  karaokeModal: document.getElementById('karaokeModal'),
  karaokeBgBlur: document.getElementById('karaokeBgBlur'),
  karaokeCoverThumb: document.getElementById('karaokeCoverThumb'),
  karaokeTrackTitle: document.getElementById('karaokeTrackTitle'),
  karaokeTrackArtist: document.getElementById('karaokeTrackArtist'),
  btnKaraokeModeSynced: document.getElementById('btnKaraokeModeSynced'),
  btnKaraokeModePlain: document.getElementById('btnKaraokeModePlain'),
  btnCopyKaraokeLyrics: document.getElementById('btnCopyKaraokeLyrics'),
  btnCloseKaraokeModal: document.getElementById('btnCloseKaraokeModal'),
  karaokeLoading: document.getElementById('karaokeLoading'),
  karaokeEmpty: document.getElementById('karaokeEmpty'),
  karaokeEmptyMessage: document.getElementById('karaokeEmptyMessage'),
  karaokeSyncedContainer: document.getElementById('karaokeSyncedContainer'),
  karaokeLyricsList: document.getElementById('karaokeLyricsList'),
  karaokePlainContainer: document.getElementById('karaokePlainContainer'),
  karaokePlainText: document.getElementById('karaokePlainText'),
  karaokeStatusTag: document.getElementById('karaokeStatusTag'),

  // Fase 18: Modal da Fila de Reprodução ("Up Next")
  playQueueModal: document.getElementById('playQueueModal'),
  btnClosePlayQueueModal: document.getElementById('btnClosePlayQueueModal'),
  queueCurrentCard: document.getElementById('queueCurrentCard'),
  queueCurrentCover: document.getElementById('queueCurrentCover'),
  queueCurrentTitle: document.getElementById('queueCurrentTitle'),
  queueCurrentArtist: document.getElementById('queueCurrentArtist'),
  queueUpcomingCount: document.getElementById('queueUpcomingCount'),
  btnClearQueueBtn: document.getElementById('btnClearQueueBtn'),
  queueUpcomingList: document.getElementById('queueUpcomingList'),
  queueEmptyState: document.getElementById('queueEmptyState'),

  // Fase 18: Modal do Sleep Timer
  sleepTimerModal: document.getElementById('sleepTimerModal'),
  btnCloseSleepTimerModal: document.getElementById('btnCloseSleepTimerModal'),
  sleepActiveStatus: document.getElementById('sleepActiveStatus'),
  sleepCountdownText: document.getElementById('sleepCountdownText'),
  btnCancelSleepTimer: document.getElementById('btnCancelSleepTimer'),
  sleepCustomMinutes: document.getElementById('sleepCustomMinutes'),
  btnApplyCustomSleepTimer: document.getElementById('btnApplyCustomSleepTimer'),

  // Fase 18: Atalhos de Teclado & Playlist Batch Download
  btnOpenShortcutsModal: document.getElementById('btnOpenShortcutsModal'),
  keyboardShortcutsModal: document.getElementById('keyboardShortcutsModal'),
  btnCloseShortcutsModal: document.getElementById('btnCloseShortcutsModal'),
  btnDownloadPlaylistAll: document.getElementById('btnDownloadPlaylistAll'),

  // Fase 23: Estúdio Broadcast & Rádio Pendrive (-14 LUFS)
  navBroadcastBtn: document.getElementById('navBroadcastBtn'),
  btnOpenBroadcastModal: document.getElementById('btnOpenBroadcastModal'),
  broadcastModal: document.getElementById('broadcastModal'),
  btnCloseBroadcastModal: document.getElementById('btnCloseBroadcastModal'),
  broadcastDriveSelect: document.getElementById('broadcastDriveSelect'),
  btnRefreshUsbDrives: document.getElementById('btnRefreshUsbDrives'),
  btnOpenRadioFolder: document.getElementById('btnOpenRadioFolder'),
  broadcastPresetsGrid: document.getElementById('broadcastPresetsGrid'),
  btnProcessBatchRadio: document.getElementById('btnProcessBatchRadio'),
  btnProcessBatchText: document.getElementById('btnProcessBatchText'),
  broadcastProgressWrapper: document.getElementById('broadcastProgressWrapper'),
  broadcastProgressFill: document.getElementById('broadcastProgressFill'),
  broadcastProgressPercent: document.getElementById('broadcastProgressPercent'),
  broadcastProgressStatusText: document.getElementById('broadcastProgressStatusText'),
  toggleAutoProcessDownload: document.getElementById('toggleAutoProcessDownload'),
  toggleFolderWatcher: document.getElementById('toggleFolderWatcher'),
  broadcastLogsContainer: document.getElementById('broadcastLogsContainer'),
  btnClearBroadcastLogs: document.getElementById('btnClearBroadcastLogs'),
  usbConnectionStatus: document.getElementById('usbConnectionStatus'),
  usbStatusText: document.getElementById('usbStatusText'),
  broadcastDrivePathDisplay: document.getElementById('broadcastDrivePathDisplay'),
  btnRecordAllToUsb: document.getElementById('btnRecordAllToUsb'),
  btnRecordPlaylistToUsb: document.getElementById('btnRecordPlaylistToUsb'),
  modalRecordToUsbBtn: document.getElementById('modalRecordToUsbBtn'),

  // Toasts
  toastContainer: document.getElementById('toastContainer')
};

// ==========================================================================
// Helper de Ícones Lucide Seguro
// ==========================================================================
function refreshIcons(container = document) {
  if (window.lucide) {
    window.lucide.createIcons({ root: container });
  }
}

function setElementIcon(container, iconName) {
  if (!container) return;
  container.innerHTML = `<i data-lucide="${iconName}"></i>`;
  refreshIcons(container);
}

/**
 * Verifica se uma faixa já está salva e completa no computador
 */
function isTrackDownloaded(track) {
  if (!track) return false;
  const cleanTitle = (track.title || '').toLowerCase().trim();
  const cleanArtist = (track.artist || '').toLowerCase().trim();

  return AppState.downloadedTracks.some(d => {
    const fileTitle = (d.title || '').toLowerCase().trim();
    const fileArtist = (d.artist || '').toLowerCase().trim();
    const fileName = (d.fileName || '').toLowerCase().trim();

    return (
      (fileTitle === cleanTitle && fileArtist === cleanArtist) ||
      fileName.includes(`${cleanArtist} - ${cleanTitle}`) ||
      (fileTitle === cleanTitle && cleanTitle.length > 3)
    );
  });
}

// ==========================================================================
// Inicialização
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  refreshIcons();
  setupEventListeners();
  setupAudioPlayer();
  setupPWAandMobile();
  initEqualizerUI();
  initPhase18UI();
  initBroadcastUI();
  setupGlobalKeyboardShortcuts();
  loadGenres();
  loadDownloadedTracksList();
  loadUserPlaylists();

  // Inicia mostrando os artistas de Rock
  loadArtistsByGenre(152, 'Rock');
});

// ==========================================================================
// Configuração de Eventos Globais
// ==========================================================================
function setupEventListeners() {
  // Navegação entre Abas
  if (DOM.navDiscoverBtn) {
    DOM.navDiscoverBtn.addEventListener('click', () => switchView('discover'));
  }
  if (DOM.navDownloadsBtn) {
    DOM.navDownloadsBtn.addEventListener('click', () => switchView('downloads'));
  }
  if (DOM.navPlaylistsBtn) {
    DOM.navPlaylistsBtn.addEventListener('click', () => switchView('playlists'));
  }
  if (DOM.navMetricsBtn) {
    DOM.navMetricsBtn.addEventListener('click', () => switchView('metrics'));
  }
  if (DOM.btnRefreshMetrics) {
    DOM.btnRefreshMetrics.addEventListener('click', loadUserProfileMetrics);
  }
  if (DOM.goToDiscoverBtn) {
    DOM.goToDiscoverBtn.addEventListener('click', () => switchView('discover'));
  }
  if (DOM.logoBtn) {
    DOM.logoBtn.addEventListener('click', () => {
      switchView('discover');
      setSearchMode('unified');
      showGenresView();
      loadArtistsByGenre(152, 'Rock');
    });
  }

  // Ações de Biblioteca & Pasta
  if (DOM.openFolderQuickBtn) {
    DOM.openFolderQuickBtn.addEventListener('click', openFolderOnPC);
  }
  if (DOM.openFolderActionBtn) {
    DOM.openFolderActionBtn.addEventListener('click', openFolderOnPC);
  }
  if (DOM.refreshDownloadsBtn) {
    DOM.refreshDownloadsBtn.addEventListener('click', loadDownloadedTracksList);
  }
  setupDownloadsSearchAndFilters();
  
  if (DOM.verifyIntegrityBtn) {
    DOM.verifyIntegrityBtn.addEventListener('click', handleVerifyIntegrity);
  }

  // Playlists Eventos
  if (DOM.btnCreatePlaylistModal) {
    DOM.btnCreatePlaylistModal.addEventListener('click', () => openCreatePlaylistModal());
  }
  if (DOM.btnEmptyCreatePlaylist) {
    DOM.btnEmptyCreatePlaylist.addEventListener('click', () => openCreatePlaylistModal());
  }
  if (DOM.btnImportPlaylistAction) {
    DOM.btnImportPlaylistAction.addEventListener('click', () => DOM.playlistFileInput?.click());
  }
  if (DOM.playlistFileInput) {
    DOM.playlistFileInput.addEventListener('change', handlePlaylistFileSelected);
  }
  if (DOM.btnBackToPlaylists) {
    DOM.btnBackToPlaylists.addEventListener('click', showPlaylistsListView);
  }
  if (DOM.btnPlayPlaylistAll) {
    DOM.btnPlayPlaylistAll.addEventListener('click', () => playCurrentActivePlaylist(false));
  }
  if (DOM.btnShufflePlaylist) {
    DOM.btnShufflePlaylist.addEventListener('click', () => playCurrentActivePlaylist(true));
  }
  if (DOM.btnExportPlaylistM3u) {
    DOM.btnExportPlaylistM3u.addEventListener('click', () => exportCurrentPlaylist('m3u'));
  }
  if (DOM.btnExportPlaylistJson) {
    DOM.btnExportPlaylistJson.addEventListener('click', () => exportCurrentPlaylist('json'));
  }
  if (DOM.btnEditPlaylistDetails) {
    DOM.btnEditPlaylistDetails.addEventListener('click', () => openCreatePlaylistModal(AppState.activePlaylist));
  }
  if (DOM.btnDeletePlaylist) {
    DOM.btnDeletePlaylist.addEventListener('click', handleDeleteCurrentPlaylist);
  }
  if (DOM.playlistForm) {
    DOM.playlistForm.addEventListener('submit', handlePlaylistFormSubmit);
  }
  if (DOM.btnClosePlaylistModal) {
    DOM.btnClosePlaylistModal.addEventListener('click', closePlaylistModal);
  }
  if (DOM.btnCancelPlaylistForm) {
    DOM.btnCancelPlaylistForm.addEventListener('click', closePlaylistModal);
  }

  // Add To Playlist Modal
  if (DOM.btnCloseAddToPlaylistModal) {
    DOM.btnCloseAddToPlaylistModal.addEventListener('click', closeAddToPlaylistModal);
  }
  if (DOM.addToPlaylistModal) {
    DOM.addToPlaylistModal.addEventListener('click', (e) => {
      if (e.target === DOM.addToPlaylistModal) closeAddToPlaylistModal();
    });
  }
  if (DOM.btnQuickCreatePlFromAdd) {
    DOM.btnQuickCreatePlFromAdd.addEventListener('click', () => {
      closeAddToPlaylistModal();
      openCreatePlaylistModal();
    });
  }

  // Equalizador Eventos
  if (DOM.btnOpenEqualizer) {
    DOM.btnOpenEqualizer.addEventListener('click', openEqualizerModal);
  }
  if (DOM.btnCloseEqModal) {
    DOM.btnCloseEqModal.addEventListener('click', closeEqualizerModal);
  }
  if (DOM.btnApplyEqClose) {
    DOM.btnApplyEqClose.addEventListener('click', closeEqualizerModal);
  }
  if (DOM.btnResetEqFlat) {
    DOM.btnResetEqFlat.addEventListener('click', () => applyEqualizerPreset('flat'));
  }
  if (DOM.eqBypassToggle) {
    DOM.eqBypassToggle.addEventListener('change', (e) => toggleEqualizerBypass(e.target.checked));
  }

  // Editor de Tags ID3 Eventos
  if (DOM.btnCloseEditTagsModal) {
    DOM.btnCloseEditTagsModal.addEventListener('click', closeEditTagsModal);
  }
  if (DOM.btnCancelEditTags) {
    DOM.btnCancelEditTags.addEventListener('click', closeEditTagsModal);
  }
  if (DOM.editTagsModal) {
    DOM.editTagsModal.addEventListener('click', (e) => {
      if (e.target === DOM.editTagsModal) closeEditTagsModal();
    });
  }
  if (DOM.editTagsForm) {
    DOM.editTagsForm.addEventListener('submit', handleSaveTagsFormSubmit);
  }
  if (DOM.modalEditTagsBtn) {
    DOM.modalEditTagsBtn.addEventListener('click', () => {
      if (AppState.currentModalTrack) openEditTagsModal(AppState.currentModalTrack);
    });
  }
  if (DOM.modalAddToPlaylistBtn) {
    DOM.modalAddToPlaylistBtn.addEventListener('click', () => {
      if (AppState.currentModalTrack) openAddToPlaylistModal(AppState.currentModalTrack);
    });
  }

  // Alternador de Visualização: Músicas Mais Tocadas vs Discografia por Álbuns
  if (DOM.btnViewTracksMode) {
    DOM.btnViewTracksMode.addEventListener('click', () => setResultsViewMode('tracks'));
  }
  if (DOM.btnViewAlbumsMode) {
    DOM.btnViewAlbumsMode.addEventListener('click', () => setResultsViewMode('albums'));
  }

  // Filtros de Tipo de Discografia
  const discoChips = document.querySelectorAll('#discographyTypeChips .disco-chip');
  discoChips.forEach(chip => {
    chip.addEventListener('click', () => {
      discoChips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      AppState.activeDiscographyTypeFilter = chip.getAttribute('data-type') || 'all';
      renderDiscographyAlbums();
    });
  });

  // Ordenação de Discografia
  if (DOM.discoSortSelect) {
    DOM.discoSortSelect.addEventListener('change', (e) => {
      AppState.activeDiscographySort = e.target.value;
      renderDiscographyAlbums();
    });
  }

  // Vincula cards de gênero pré-renderizados
  document.querySelectorAll('.genre-card').forEach(card => {
    card.addEventListener('click', () => {
      document.querySelectorAll('.genre-card').forEach(c => c.classList.remove('active-genre'));
      card.classList.add('active-genre');
      const gId = parseInt(card.getAttribute('data-id'), 10) || 152;
      const gName = card.getAttribute('data-name') || 'Rock & Heavy Metal';
      AppState.activeGenreId = gId;
      AppState.activeGenreName = gName;
      loadArtistsByGenre(gId, gName);
    });
  });

  // Voltar para Gêneros
  if (DOM.btnBackToGenres) {
    DOM.btnBackToGenres.addEventListener('click', () => {
      showGenresView();
      DOM.genresSection.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Voltar para Artistas do Gênero
  if (DOM.btnBackToArtistsList) {
    DOM.btnBackToArtistsList.addEventListener('click', () => {
      showArtistsView();
    });
  }

  // Abas de Modo de Busca
  DOM.searchTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const mode = tab.getAttribute('data-mode');
      setSearchMode(mode);
    });
  });

  // Chips de Categorias dos Charts Globais
  const chartChips = document.querySelectorAll('.chart-chip');
  chartChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const cat = chip.getAttribute('data-category');
      if (cat) {
        chartChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        loadGlobalCharts(cat);
      }
    });
  });

  // Formulário de Busca
  if (DOM.searchForm) {
    DOM.searchForm.addEventListener('submit', handleSearchSubmit);
  }

  // Input de Busca
  if (DOM.searchInput) {
    DOM.searchInput.addEventListener('input', (e) => {
      if (DOM.clearInputBtn) {
        DOM.clearInputBtn.style.display = e.target.value.trim() ? 'flex' : 'none';
      }
    });
    DOM.searchInput.addEventListener('focus', () => {
      showSearchHistoryDropdown();
    });
  }

  if (DOM.btnClearSearchHistory) {
    DOM.btnClearSearchHistory.addEventListener('click', (e) => {
      e.stopPropagation();
      clearSearchHistory();
    });
  }

  // Fechar dropdown de histórico ou modal ao clicar fora
  document.addEventListener('click', (e) => {
    if (DOM.searchHistoryDropdown && DOM.searchHistoryDropdown.style.display !== 'none') {
      if (!DOM.searchHistoryDropdown.contains(e.target) && e.target !== DOM.searchInput) {
        closeSearchHistoryDropdown();
      }
    }
    if (DOM.keyboardShortcutsModal && DOM.keyboardShortcutsModal.style.display === 'flex') {
      if (e.target === DOM.keyboardShortcutsModal) {
        closeShortcutsModal();
      }
    }
  });

  // Botões de Atalhos de Teclado
  if (DOM.btnOpenShortcutsModal) {
    DOM.btnOpenShortcutsModal.addEventListener('click', openShortcutsModal);
  }
  if (DOM.btnCloseShortcutsModal) {
    DOM.btnCloseShortcutsModal.addEventListener('click', closeShortcutsModal);
  }

  // Botão de Download da Playlist Completa
  if (DOM.btnDownloadPlaylistAll) {
    DOM.btnDownloadPlaylistAll.addEventListener('click', downloadCurrentPlaylistAll);
  }

  if (DOM.clearInputBtn) {
    DOM.clearInputBtn.addEventListener('click', () => {
      if (DOM.searchInput) {
        DOM.searchInput.value = '';
        DOM.searchInput.focus();
      }
      DOM.clearInputBtn.style.display = 'none';
    });
  }

  // Chips de Sugestão de Artistas e Músicas
  DOM.suggestionChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const term = chip.getAttribute('data-search');
      DOM.searchInput.value = term;
      DOM.clearInputBtn.style.display = 'flex';
      setSearchMode('unified');
      fetchUnifiedSearch(term);
    });
  });

  // Botão de Download em Lote (Baixar Todas)
  if (DOM.downloadAllBtn) {
    DOM.downloadAllBtn.addEventListener('click', downloadAllVisibleTracks);
  }

  // Botão de Baixar Todas do Artista
  if (DOM.artistDownloadAllBtn) {
    DOM.artistDownloadAllBtn.addEventListener('click', downloadAllVisibleTracks);
  }
}

// ==========================================================================
// Gerenciamento de Telas e Navegação Visual
// ==========================================================================
function switchView(viewName) {
  // Esconde todas as seções
  DOM.discoverSection.classList.remove('active-section');
  DOM.discoverSection.classList.add('hidden-section');
  DOM.downloadsSection.classList.remove('active-section');
  DOM.downloadsSection.classList.add('hidden-section');
  if (DOM.playlistsSection) {
    DOM.playlistsSection.classList.remove('active-section');
    DOM.playlistsSection.classList.add('hidden-section');
  }
  if (DOM.metricsSection) {
    DOM.metricsSection.classList.remove('active-section');
    DOM.metricsSection.classList.add('hidden-section');
  }

  // Remove classe active de todos os botões de navegação
  DOM.navDiscoverBtn.classList.remove('active');
  DOM.navDownloadsBtn.classList.remove('active');
  if (DOM.navPlaylistsBtn) DOM.navPlaylistsBtn.classList.remove('active');
  if (DOM.navMetricsBtn) DOM.navMetricsBtn.classList.remove('active');

  if (viewName === 'discover') {
    DOM.discoverSection.classList.remove('hidden-section');
    DOM.discoverSection.classList.add('active-section');
    DOM.navDiscoverBtn.classList.add('active');
  } else if (viewName === 'downloads') {
    DOM.downloadsSection.classList.remove('hidden-section');
    DOM.downloadsSection.classList.add('active-section');
    DOM.navDownloadsBtn.classList.add('active');
    loadDownloadedTracksList();
  } else if (viewName === 'playlists') {
    if (DOM.playlistsSection) {
      DOM.playlistsSection.classList.remove('hidden-section');
      DOM.playlistsSection.classList.add('active-section');
    }
    if (DOM.navPlaylistsBtn) DOM.navPlaylistsBtn.classList.add('active');
    showPlaylistsListView();
    loadUserPlaylists();
  } else if (viewName === 'metrics') {
    if (DOM.metricsSection) {
      DOM.metricsSection.classList.remove('hidden-section');
      DOM.metricsSection.classList.add('active-section');
    }
    if (DOM.navMetricsBtn) DOM.navMetricsBtn.classList.add('active');
    loadUserProfileMetrics();
  }
}

function showGenresView() {
  DOM.genresSection.style.display = 'block';
  DOM.artistsSection.style.display = 'none';
  DOM.navigationBreadcrumbBar.style.display = 'none';
  DOM.artistBanner.style.display = 'none';
  DOM.resultsSection.style.display = 'none';
}

function showArtistsView() {
  DOM.genresSection.style.display = 'block';
  DOM.artistsSection.style.display = 'block';
  DOM.navigationBreadcrumbBar.style.display = 'none';
  DOM.artistBanner.style.display = 'none';
  DOM.resultsSection.style.display = 'none';
  DOM.artistsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function showTracksView(artistName) {
  DOM.genresSection.style.display = 'none';
  DOM.artistsSection.style.display = 'none';
  DOM.navigationBreadcrumbBar.style.display = 'flex';
  DOM.btnBackToArtistsText.textContent = `Voltar para Artistas de ${AppState.activeGenreName}`;
  DOM.breadcrumbTrailText.textContent = `${AppState.activeGenreName} ➔ ${artistName}`;
  DOM.resultsSection.style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setSearchMode(mode) {
  AppState.searchMode = mode;

  DOM.searchTabs.forEach(t => {
    if (t.getAttribute('data-mode') === mode) {
      t.classList.add('active');
    } else {
      t.classList.remove('active');
    }
  });

  if (mode === 'charts') {
    DOM.searchInput.placeholder = 'Pesquise músicas nos charts globais ou digite artista/música...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Charts';
    DOM.genresSection.style.display = 'none';
    DOM.artistsSection.style.display = 'none';
    if (DOM.resultsViewModeBar) DOM.resultsViewModeBar.style.display = 'none';
    if (DOM.discographyFilterBar) DOM.discographyFilterBar.style.display = 'none';
    if (DOM.albumsGrid) DOM.albumsGrid.style.display = 'none';
    if (DOM.chartsFilterBar) DOM.chartsFilterBar.style.display = 'flex';
    DOM.resultsSection.style.display = 'block';
    DOM.tracksGrid.style.display = 'grid';
    loadGlobalCharts(AppState.activeChartsCategory || 'billboard_hot100');
  } else {
    if (DOM.chartsFilterBar) DOM.chartsFilterBar.style.display = 'none';

    if (mode === 'unified') {
      DOM.searchInput.placeholder = 'Buscar música, artista, álbum ou gênero musical...';
      DOM.artistSuggestions.style.display = 'flex';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar';
      DOM.genresSection.style.display = 'block';
    } else if (mode === 'discography') {
      DOM.searchInput.placeholder = 'Digite o nome do artista para listar todos os álbuns da discografia oficial...';
      DOM.artistSuggestions.style.display = 'flex';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Ver Discografia';
      DOM.genresSection.style.display = 'block';
    } else if (mode === 'spotify') {
      DOM.searchInput.placeholder = 'Cole o link de uma música, álbum ou playlist para download...';
      DOM.artistSuggestions.style.display = 'flex';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Link';
      DOM.genresSection.style.display = 'none';
    } else if (mode === 'artist') {
      DOM.searchInput.placeholder = 'Digite o nome do artista para listar discografia completa...';
      DOM.artistSuggestions.style.display = 'flex';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Artista';
      DOM.genresSection.style.display = 'block';
    } else if (mode === 'genre') {
      DOM.searchInput.placeholder = 'Digite um estilo musical ou escolha um card abaixo para ver os artistas...';
      DOM.artistSuggestions.style.display = 'none';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Filtrar Estilo';
      DOM.genresSection.style.display = 'block';
      DOM.genresSection.scrollIntoView({ behavior: 'smooth' });
    } else {
      DOM.searchInput.placeholder = 'Digite música, artista ou álbum...';
      DOM.artistSuggestions.style.display = 'flex';
      DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar';
      DOM.genresSection.style.display = 'block';
    }
  }

  DOM.searchInput.focus();
}

async function handleSearchSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  const query = DOM.searchInput.value.trim();
  if (!query) return;

  saveSearchHistory(query);
  closeSearchHistoryDropdown();

  if (AppState.searchMode === 'discography') {
    await fetchFullArtistDiscography(query, 'albums');
  } else if (AppState.searchMode === 'artist') {
    await searchAndShowArtists(query);
  } else if (AppState.searchMode === 'genre') {
    await fetchTracksByGenreSearch(query);
  } else {
    await fetchUnifiedSearch(query);
  }
}

/**
 * Pesquisa artistas em múltiplas fontes e exibe opções ou discografia direta
 */
async function searchAndShowArtists(query) {
  showLoading(`Pesquisando artistas correspondentes a "${query}"...`);
  
  try {
    const res = await fetch(`/api/artists/search?q=${encodeURIComponent(query)}&limit=100`);
    const json = await res.json();
    const artists = json.data || [];

    if (artists.length === 0) {
      await fetchFullArtistDiscography(query);
      return;
    }

    const cleanQuery = query.toLowerCase().replace(/[^a-z0-9]/g, '');
    const exact = artists.find(a => a.name.toLowerCase().replace(/[^a-z0-9]/g, '') === cleanQuery);

    if (exact || artists.length === 1) {
      const selected = exact || artists[0];
      await fetchFullArtistDiscography(selected.name || selected.id);
    } else {
      hideLoading();
      DOM.genresSection.style.display = 'none';
      DOM.artistsSection.style.display = 'block';
      DOM.navigationBreadcrumbBar.style.display = 'none';
      DOM.artistBanner.style.display = 'none';
      DOM.resultsSection.style.display = 'none';

      DOM.artistsSectionTitle.innerHTML = `<i data-lucide="users" class="section-icon"></i> Artistas Encontrados para "${query}"`;
      DOM.artistsSectionSubtitle.textContent = `Encontrados ${artists.length} artistas. Clique no artista para ver a discografia completa.`;
      
      renderArtistsGrid(artists);
      DOM.artistsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (err) {
    console.error('Erro na busca de artistas:', err);
    await fetchFullArtistDiscography(query);
  }
}

/**
 * Carrega tendências globais e charts mundiais por categoria (sem limitação de 20 faixas)
 * @param {'billboard_hot100'|'top_100_global'|'spotify_billions'|'legends_rock_pop'|'free_legal_music'} category 
 */
async function loadGlobalCharts(category = 'billboard_hot100') {
  AppState.activeChartsCategory = category;
  showLoading('Carregando ranking global completo e sem limites de faixas...');

  const chips = document.querySelectorAll('.chart-chip');
  chips.forEach(c => {
    c.classList.toggle('active', c.getAttribute('data-category') === category);
  });

  try {
    const res = await fetch(`/api/charts/global?category=${encodeURIComponent(category)}&limit=100`);
    const json = await res.json();
    if (json.success && Array.isArray(json.tracks)) {
      AppState.trackList = json.tracks;
      if (DOM.resultsTitle) {
        const iconName = json.icon || 'trophy';
        DOM.resultsTitle.innerHTML = `<i data-lucide="${iconName}" class="section-icon"></i> ${json.title}`;
      }
      if (DOM.resultsSubtitle) {
        DOM.resultsSubtitle.textContent = json.description || `${json.tracks.length} faixas completas disponíveis sem limitação`;
      }
      if (DOM.resultsViewModeBar) DOM.resultsViewModeBar.style.display = 'none';
      if (DOM.discographyFilterBar) DOM.discographyFilterBar.style.display = 'none';
      if (DOM.albumsGrid) DOM.albumsGrid.style.display = 'none';
      if (DOM.chartsFilterBar) DOM.chartsFilterBar.style.display = 'flex';
      DOM.resultsSection.style.display = 'block';
      DOM.tracksGrid.style.display = 'grid';
      renderTracks(AppState.trackList);
    } else {
      showEmpty();
    }
  } catch (err) {
    console.error('Erro ao carregar charts globais:', err);
    showToast('Erro ao Carregar Charts', 'Não foi possível carregar as tendências globais.', 'error');
  } finally {
    hideLoading();
    refreshIcons();
  }
}

// ==========================================================================
// Requisições e Lógica de Gêneros e Artistas
// ==========================================================================

/**
 * Carrega a lista de estilos/gêneros musicais
 */
async function loadGenres() {
  if (!DOM.genresGrid) return;
  try {
    const res = await fetch('/api/genres');
    const json = await res.json();

    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      renderGenresGrid(json.data);
    } else {
      DOM.genresGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Estilos musicais carregados.</p>`;
    }
  } catch (error) {
    console.error('Erro ao carregar gêneros:', error);
    if (DOM.genresGrid) {
      DOM.genresGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);"><button class="btn-refresh-downloads" onclick="loadGenres()">Tentar novamente</button></p>`;
    }
  }
}

function renderGenresGrid(genres) {
  if (!DOM.genresGrid) return;
  DOM.genresGrid.innerHTML = '';

  genres.forEach(genre => {
    const card = document.createElement('div');
    card.className = `genre-card ${genre.id === AppState.activeGenreId ? 'active-genre' : ''}`;
    if (genre.picture) card.style.backgroundImage = `url('${genre.picture}')`;
    card.setAttribute('data-id', genre.id);
    card.setAttribute('data-name', genre.name);

    card.innerHTML = `
      <div class="genre-info">
        <h3 class="genre-name">${genre.name}</h3>
      </div>
    `;

    card.addEventListener('click', () => {
      document.querySelectorAll('.genre-card').forEach(c => c.classList.remove('active-genre'));
      card.classList.add('active-genre');
      AppState.activeGenreId = genre.id;
      AppState.activeGenreName = genre.name;
      
      loadArtistsByGenre(genre.id, genre.name);
    });

    DOM.genresGrid.appendChild(card);
  });
}

/**
 * Carrega e exibe todos os artistas existentes do gênero musical selecionado
 */
async function loadArtistsByGenre(genreId, genreName) {
  AppState.activeGenreId = genreId;
  AppState.activeGenreName = genreName;

  DOM.genresSection.style.display = 'block';
  DOM.artistsSection.style.display = 'block';
  DOM.navigationBreadcrumbBar.style.display = 'none';
  DOM.artistBanner.style.display = 'none';
  DOM.resultsSection.style.display = 'none';

  DOM.artistsSectionTitle.innerHTML = `<i data-lucide="users" class="section-icon"></i> Artistas de ${genreName}`;
  DOM.artistsSectionSubtitle.textContent = `Selecione um artista para ver e baixar todas as faixas completas da discografia`;
  DOM.artistsGrid.innerHTML = `
    <div class="loading-genres">
      <div class="spinner"></div>
      <span>Buscando catálogo de artistas de ${genreName}...</span>
    </div>
  `;

  try {
    const res = await fetch(`/api/genre/${genreId}/artists`);
    const json = await res.json();

    if (!json.success || !json.data || !json.data.artists || json.data.artists.length === 0) {
      DOM.artistsGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">Nenhum artista encontrado para este gênero.</p>`;
      return;
    }

    renderArtistsGrid(json.data.artists);
    DOM.artistsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    console.error(`Erro ao carregar artistas do gênero ${genreId}:`, error);
    DOM.artistsGrid.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--danger);">Erro ao carregar artistas.</p>`;
  } finally {
    refreshIcons(DOM.artistsSection);
  }
}

/**
 * Renderiza a grade com todos os artistas do gênero
 */
function renderArtistsGrid(artists) {
  DOM.artistsGrid.innerHTML = '';

  artists.forEach(artist => {
    const card = document.createElement('div');
    const isActive = AppState.currentArtist && (AppState.currentArtist.id === artist.id || AppState.currentArtist.name === artist.name);
    card.className = `artist-card ${isActive ? 'active-artist' : ''}`;
    card.id = `artistCard-${artist.id}`;

    const avatarUrl = artist.picture || artist.pictureMedium || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&q=80';
    const fansText = artist.nbFan ? `${Number(artist.nbFan).toLocaleString('pt-BR')} fãs` : 'Artista Consagrado';

    card.innerHTML = `
      <div class="artist-card-avatar-wrapper">
        <img src="${avatarUrl}" alt="${artist.name}" class="artist-card-avatar" loading="lazy">
      </div>
      <h3 class="artist-card-name" title="${artist.name}">${artist.name}</h3>
      <p class="artist-card-fans">${fansText}</p>
      <span class="artist-card-action">
        <span>Ver Todas as Músicas</span>
        <i data-lucide="chevron-right"></i>
      </span>
    `;

    card.addEventListener('click', async () => {
      document.querySelectorAll('.artist-card').forEach(c => c.classList.remove('active-artist'));
      card.classList.add('active-artist');

      const actionSpan = card.querySelector('.artist-card-action');
      const originalHtml = actionSpan ? actionSpan.innerHTML : '';
      if (actionSpan) {
        actionSpan.innerHTML = `<span>Carregando discografia...</span>`;
      }

      try {
        await fetchFullArtistDiscography(artist.name || artist.id);
      } finally {
        if (actionSpan) {
          actionSpan.innerHTML = originalHtml;
          refreshIcons(actionSpan);
        }
      }
    });

    DOM.artistsGrid.appendChild(card);
  });

  refreshIcons(DOM.artistsGrid);
}

/**
 * Busca e renderiza TODAS as músicas existentes e a discografia oficial por álbuns de um artista
 */
async function fetchFullArtistDiscography(artistNameOrId, preferredViewMode = 'tracks') {
  showTracksView(artistNameOrId);
  showLoading(`Buscando discografia completa de "${artistNameOrId}"...`);

  try {
    let res = await fetch(`/api/artist/tracks?name=${encodeURIComponent(artistNameOrId)}`);
    if (!res.ok) {
      res = await fetch(`/api/artist/${encodeURIComponent(artistNameOrId)}/tracks`);
    }

    const json = await res.json();

    if (!json.success || !json.data) {
      throw new Error(json.error || 'Não foi possível carregar a discografia do artista.');
    }

    const data = json.data;

    if (data.artist) {
      AppState.currentArtist = data.artist;
      showArtistBanner(data.artist);
      DOM.resultsTitle.innerHTML = `<i data-lucide="disc" class="section-icon"></i> Discografia de ${data.artist.name}`;
      DOM.resultsSubtitle.textContent = `${data.total} músicas autênticas encontradas, ordenadas das mais tocadas para as menos tocadas`;
      DOM.breadcrumbTrailText.textContent = `${AppState.activeGenreName} ➔ ${data.artist.name} (${data.total} faixas)`;
    } else {
      AppState.currentArtist = null;
      hideArtistBanner();
      DOM.resultsTitle.innerHTML = `<i data-lucide="music" class="section-icon"></i> Músicas de "${artistNameOrId}"`;
      DOM.resultsSubtitle.textContent = `Músicas encontradas`;
    }

    AppState.trackList = data.tracks || [];
    if (DOM.tracksCountTabBadge) DOM.tracksCountTabBadge.textContent = AppState.trackList.length;

    renderTracks(AppState.trackList);
    updateArtistDownloadSummary(AppState.trackList);

    DOM.resultsSection.style.display = 'block';
    DOM.emptyState.style.display = 'none';

    // Carrega em segundo plano a Discografia Completa por Álbuns
    if (data.artist) {
      fetchArtistDiscographyAlbums(data.artist.name || data.artist.id, preferredViewMode);
    } else {
      if (DOM.resultsViewModeBar) DOM.resultsViewModeBar.style.display = 'none';
    }
  } catch (error) {
    console.error('Erro ao carregar discografia do artista:', error);
    showToast('Erro na Discografia', error.message, 'error');
    showEmpty();
  } finally {
    hideLoading();
    refreshIcons();
  }
}

/**
 * Busca unificada inteligente (Música OU Artista)
 */
async function fetchUnifiedSearch(query) {
  showLoading(`Buscando por "${query}"...`);
  hideArtistBanner();
  DOM.navigationBreadcrumbBar.style.display = 'none';

  try {
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=150`);
    const json = await res.json();

    if (!json.success) {
      throw new Error(json.error || 'Erro na busca de músicas.');
    }

    const data = json.data;

    if (data.artist) {
      AppState.currentArtist = data.artist;
      showArtistBanner(data.artist);
      DOM.resultsTitle.innerHTML = `<i data-lucide="sparkles" class="section-icon"></i> Discografia de ${data.artist.name}`;
      DOM.resultsSubtitle.textContent = `${data.total} faixas autênticas listadas das mais tocadas para as menos tocadas`;
    } else {
      AppState.currentArtist = null;
      DOM.resultsTitle.innerHTML = `<i data-lucide="music" class="section-icon"></i> Resultados para "${query}"`;
      DOM.resultsSubtitle.textContent = `Músicas encontradas ordenadas por popularidade`;
    }

    DOM.resultsSection.style.display = 'block';
    AppState.trackList = data.tracks || [];
    if (DOM.tracksCountTabBadge) DOM.tracksCountTabBadge.textContent = AppState.trackList.length;

    renderTracks(AppState.trackList);
    updateArtistDownloadSummary(AppState.trackList);

    // Carrega discografia por álbuns se detectou artista
    if (data.artist) {
      fetchArtistDiscographyAlbums(data.artist.name || data.artist.id, 'tracks');
    } else {
      if (DOM.resultsViewModeBar) DOM.resultsViewModeBar.style.display = 'none';
      setResultsViewMode('tracks');
    }

    if (AppState.searchMode === 'charts' && DOM.chartsFilterBar) {
      DOM.chartsFilterBar.style.display = 'flex';
    }
  } catch (error) {
    console.error('Erro na busca unificada:', error);
    showToast('Erro na Busca', error.message, 'error');
    showEmpty();
  } finally {
    hideLoading();
    refreshIcons();
  }
}

/**
 * Busca por gênero digitado no campo de texto
 */
async function fetchTracksByGenreSearch(query) {
  showLoading(`Buscando artistas e sucessos do estilo "${query}"...`);
  hideArtistBanner();
  AppState.currentArtist = null;
  DOM.navigationBreadcrumbBar.style.display = 'none';

  try {
    const res = await fetch(`/api/search?q=genre:"${encodeURIComponent(query)}"&limit=150`);
    const json = await res.json();

    if (!json.success) throw new Error(json.error);

    DOM.resultsTitle.innerHTML = `<i data-lucide="disc-3" class="section-icon"></i> Estilo: ${query}`;
    DOM.resultsSubtitle.textContent = `Músicas mais tocadas do gênero`;

    DOM.resultsSection.style.display = 'block';
    AppState.trackList = json.data.tracks || [];
    renderTracks(AppState.trackList);
  } catch (error) {
    showToast('Erro', error.message, 'error');
    showEmpty();
  } finally {
    hideLoading();
    refreshIcons();
  }
}

// ==========================================================================
// Renderização de Músicas (Grid com Ranking e Destaque de Baixadas)
// ==========================================================================
function renderTracks(tracks) {
  DOM.tracksGrid.innerHTML = '';
  const total = tracks ? tracks.length : 0;
  DOM.resultsCountBadge.textContent = `${total} faixas`;

  if (DOM.downloadAllCount) {
    DOM.downloadAllCount.textContent = total;
  }
  if (DOM.downloadAllBtn) {
    DOM.downloadAllBtn.style.display = total > 0 ? 'inline-flex' : 'none';
  }

  if (!tracks || tracks.length === 0) {
    showEmpty();
    return;
  }

  DOM.emptyState.style.display = 'none';
  DOM.tracksGrid.style.display = 'grid';

  tracks.forEach((track, index) => {
    const card = document.createElement('div');
    const isDownloaded = isTrackDownloaded(track);
    const isDownloading = AppState.activeDownloads.has(track.id);

    // Classes do Card
    card.className = `track-card ${isDownloaded ? 'is-downloaded-card' : ''} ${AppState.currentTrack?.id === track.id ? 'playing' : ''}`;
    card.id = `trackCard-${track.id}`;

    const coverUrl = track.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80';
    const rankPos = track.rankingPosition || (index + 1);

    // Badges de ranking de charts ou pesquisa
    let rankBadgeHtml = '';
    if (track.chartRank) {
      const r = track.chartRank;
      const cls = r === 1 ? 'rank-top1' : r === 2 ? 'rank-top2' : r === 3 ? 'rank-top3' : 'rank-default';
      const icon = r === 1 ? 'crown' : r === 2 ? 'award' : r === 3 ? 'medal' : 'hash';
      rankBadgeHtml = `<span class="chart-rank-badge ${cls}"><i data-lucide="${icon}"></i> #${r}</span>`;
    } else if (rankPos === 1) {
      rankBadgeHtml = `<span class="track-rank-badge rank-top-1"><i data-lucide="crown"></i> #1 Mais Tocada</span>`;
    } else if (rankPos === 2) {
      rankBadgeHtml = `<span class="track-rank-badge rank-top-2"><i data-lucide="award"></i> #2 Mais Tocada</span>`;
    } else if (rankPos === 3) {
      rankBadgeHtml = `<span class="track-rank-badge rank-top-3"><i data-lucide="award"></i> #3 Mais Tocada</span>`;
    } else {
      rankBadgeHtml = `<span class="track-rank-badge">#${rankPos}</span>`;
    }

    const downloadedTagHtml = isDownloaded 
      ? `<span class="downloaded-indicator-tag" title="Faixa completa salva no seu computador"><i data-lucide="check-circle-2"></i> Baixada</span>` 
      : '';

    const milestoneHtml = track.chartMilestone 
      ? `<span class="source-badge-pill" style="background: rgba(139, 92, 246, 0.2); color: #c4b5fd; border: 1px solid rgba(139, 92, 246, 0.4);"><i data-lucide="sparkles"></i> ${track.chartMilestone}</span>`
      : '';

    const sources = Array.isArray(track.sources) && track.sources.length > 0 ? track.sources : [track.source || 'Deezer'];
    const sourceBadgesHtml = `
      <div class="track-sources-bar">
        ${sources.map(s => {
          const lower = s.toLowerCase();
          if (lower.includes('spotify')) {
            return `<span class="source-badge-pill source-badge-spotify"><i data-lucide="music-4"></i> Spotify</span>`;
          } else if (lower.includes('apple')) {
            return `<span class="source-badge-pill source-badge-apple"><i data-lucide="music"></i> Apple Music</span>`;
          } else if (lower.includes('youtube')) {
            return `<span class="source-badge-pill source-badge-youtube"><i data-lucide="youtube"></i> YouTube</span>`;
          } else {
            return `<span class="source-badge-pill source-badge-deezer"><i data-lucide="disc"></i> Deezer</span>`;
          }
        }).join('')}
        ${milestoneHtml}
      </div>
    `;

    card.innerHTML = `
      <div class="track-cover-wrapper">
        <img src="${coverUrl}" alt="${track.title}" class="track-cover-img" loading="lazy">
        ${rankBadgeHtml}
        ${downloadedTagHtml}
        <div class="track-play-overlay" data-action="play" data-index="${index}">
          <button class="btn-track-play" title="Tocar prévia">
            <span class="play-icon-holder"><i data-lucide="${AppState.currentTrack?.id === track.id && AppState.isPlaying ? 'pause' : 'play'}"></i></span>
          </button>
        </div>
        <span class="track-duration-pill">${track.durationFormatted}</span>
      </div>

      <div class="track-meta">
        <h4 class="track-title" title="${track.title}">${track.title}</h4>
        <p class="track-artist" title="${track.artist}">${track.artist}</p>
        <p class="track-album" title="${track.album}">${track.album}</p>
        ${sourceBadgesHtml}
      </div>

      <div class="track-actions">
        <button 
          type="button"
          class="btn-download-auto ${isDownloaded ? 'completed' : ''} ${isDownloading ? 'downloading' : ''}" 
          id="btnAutoDl-${track.id}"
          title="${isDownloaded ? 'Música completa já gravada em ' + AppState.musicFolderPath : 'Baixar áudio integral para ' + AppState.musicFolderPath}"
        >
          <span class="btn-dl-icon"><i data-lucide="${isDownloaded ? 'check-circle' : isDownloading ? 'loader' : 'download'}"></i></span>
          <span class="btn-dl-text">${isDownloaded ? '✓ Salvo em Músicas' : isDownloading ? 'Baixando...' : 'Download Completo'}</span>
        </button>

        <div class="track-card-toolbar">
          <a 
            href="/api/download/direct?url=${encodeURIComponent(track.previewUrl)}&title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}" 
            class="btn-card-tool" 
            download="${track.artist} - ${track.title}.mp3"
            title="Download Direto pelo navegador"
          >
            <i data-lucide="arrow-down-to-line"></i>
            <span>Direto</span>
          </a>

          <button 
            type="button" 
            class="btn-card-tool" 
            id="btnAddQueue-${track.id}" 
            title="Adicionar à fila de reprodução (+ Fila)"
          >
            <i data-lucide="list-plus"></i>
            <span>+ Fila</span>
          </button>

          <button 
            type="button" 
            class="btn-card-tool" 
            id="btnAddPl-${track.id}" 
            title="Adicionar à playlist personalizada"
          >
            <i data-lucide="plus-circle"></i>
            <span>Playlist</span>
          </button>

          <button 
            type="button" 
            class="btn-card-tool btn-tool-info" 
            id="btnTrackInfo-${track.id}" 
            title="Ver plataformas oficiais, streaming e compra legítima"
          >
            <i data-lucide="shield-check"></i>
            <span>Oficial</span>
          </button>

          <button 
            type="button" 
            class="btn-card-tool btn-tool-usb" 
            id="btnRecordUsb-${track.id}" 
            title="Gravar diretamente no Pen Drive (Áudio nivelado a -14 LUFS)"
          >
            <i data-lucide="usb"></i>
            <span>Pen Drive</span>
          </button>
        </div>
      </div>
    `;

    // Evento de Play
    const playOverlay = card.querySelector('[data-action="play"]');
    playOverlay.addEventListener('click', (e) => {
      e.stopPropagation();
      playTrackByIndex(index);
    });

    // Evento de Download Automático
    const autoDlBtn = card.querySelector(`#btnAutoDl-${track.id}`);
    autoDlBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      startAutoDownload(track);
    });

    // Evento de Adicionar à Playlist
    const addPlBtn = card.querySelector(`#btnAddPl-${track.id}`);
    if (addPlBtn) {
      addPlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        openAddToPlaylistModal(track);
      });
    }

    // Evento de Adicionar à Fila
    const addQueueBtn = card.querySelector(`#btnAddQueue-${track.id}`);
    if (addQueueBtn) {
      addQueueBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        addToPlayQueueEnd(track);
      });
    }

    // Evento de Abrir Plataformas Oficiais e Metadados
    const trackInfoBtn = card.querySelector(`#btnTrackInfo-${track.id}`);
    if (trackInfoBtn) {
      trackInfoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        openTrackInfoModal(track, 'details');
      });
    }

    // Evento de Gravar no Pen Drive Direto
    const recordUsbBtn = card.querySelector(`#btnRecordUsb-${track.id}`);
    if (recordUsbBtn) {
      recordUsbBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        recordTrackToUsbDirect(track);
      });
    }

    DOM.tracksGrid.appendChild(card);
  });

  refreshIcons(DOM.tracksGrid);
}

function showArtistBanner(artist) {
  DOM.artistAvatar.style.backgroundImage = `url('${artist.picture}')`;
  DOM.artistNameDisplay.textContent = artist.name;
  DOM.artistFansDisplay.textContent = artist.nbFan 
    ? `${Number(artist.nbFan).toLocaleString('pt-BR')} ouvintes oficiais` 
    : 'Artista Consagrado';
  DOM.artistBanner.style.display = 'flex';
}

function updateArtistDownloadSummary(tracks) {
  if (!DOM.artistDownloadSummary) return;
  const downloadedCount = (tracks || []).filter(isTrackDownloaded).length;
  const total = tracks ? tracks.length : 0;
  if (total > 0) {
    DOM.artistDownloadSummary.style.display = 'inline-flex';
    DOM.artistDownloadCountText.textContent = `${downloadedCount} de ${total} baixadas`;
  } else {
    DOM.artistDownloadSummary.style.display = 'none';
  }
}

function hideArtistBanner() {
  DOM.artistBanner.style.display = 'none';
  AppState.currentArtist = null;
}

function showLoading(msg = 'Carregando faixas...') {
  DOM.loadingText.textContent = msg;
  DOM.loadingState.style.display = 'block';
  DOM.emptyState.style.display = 'none';
  DOM.tracksGrid.style.display = 'none';
}

function hideLoading() {
  DOM.loadingState.style.display = 'none';
}

function showEmpty() {
  DOM.tracksGrid.style.display = 'none';
  DOM.emptyState.style.display = 'block';
  DOM.resultsCountBadge.textContent = '0 faixas';
  if (DOM.downloadAllBtn) DOM.downloadAllBtn.style.display = 'none';
}

// ==========================================================================
// Player de Áudio
// ==========================================================================
function setupAudioPlayer() {
  const audio = DOM.audioElement;
  if (!audio) return;

  if (DOM.playerPlayPauseBtn) DOM.playerPlayPauseBtn.addEventListener('click', togglePlayPause);
  if (DOM.playerNextBtn) DOM.playerNextBtn.addEventListener('click', playNextTrack);
  if (DOM.playerPrevBtn) DOM.playerPrevBtn.addEventListener('click', playPrevTrack);

  audio.addEventListener('timeupdate', () => {
    if (!isNaN(audio.duration) && audio.duration > 0) {
      const progressPercent = (audio.currentTime / audio.duration) * 100;
      if (DOM.playerProgressBarFill) DOM.playerProgressBarFill.style.width = `${progressPercent}%`;
      if (DOM.playerCurrentTime) DOM.playerCurrentTime.textContent = formatTime(audio.currentTime);
      if (DOM.playerTotalTime) DOM.playerTotalTime.textContent = formatTime(audio.duration);

      // Sincroniza linha do Karaokê em tempo real
      if (AppState.karaoke.isOpen) {
        updateKaraokeSyncedLine(audio.currentTime);
      }

      // Crossfade antecipado no final da faixa (se houver próxima música)
      const crossfadeDur = AppState.crossfade?.duration || 0;
      if (crossfadeDur > 0 && !AppState.crossfade.triggered && audio.duration > crossfadeDur * 2) {
        if (audio.duration - audio.currentTime <= (crossfadeDur / 2)) {
          if (AppState.playQueue.length > 0 || (AppState.trackList.length > 1 && AppState.currentTrackIndex < AppState.trackList.length - 1)) {
            AppState.crossfade.triggered = true;
            if (AppState.playQueue.length > 0) {
              const nextTrack = AppState.playQueue.shift();
              updatePlayQueueUI();
              playTrack(nextTrack);
            } else {
              playNextTrack();
            }
          }
        }
      }
    }
  });

  audio.addEventListener('ended', () => {
    // 1. Verifica se Sleep Timer está ativo no modo "fim da faixa"
    if (AppState.sleepTimer.active && AppState.sleepTimer.mode === 'end_of_track') {
      cancelSleepTimer();
      audio.pause();
      showToast('Sleep Timer 🌙', 'A música terminou e a reprodução foi pausada para o seu descanso.', 'info');
      return;
    }

    // 2. Se houver faixas na fila "Up Next", toca a próxima da fila
    if (AppState.playQueue.length > 0) {
      const nextTrack = AppState.playQueue.shift();
      updatePlayQueueUI();
      playTrack(nextTrack);
      return;
    }

    // 3. Caso contrário, segue o fluxo normal da lista
    playNextTrack();
  });

  if (DOM.playerProgressBarContainer) {
    DOM.playerProgressBarContainer.addEventListener('click', (e) => {
      if (!audio.duration) return;
      const rect = DOM.playerProgressBarContainer.getBoundingClientRect();
      const clickPos = (e.clientX - rect.left) / rect.width;
      audio.currentTime = clickPos * audio.duration;
    });
  }

  if (DOM.playerVolumeSlider) {
    DOM.playerVolumeSlider.addEventListener('input', (e) => {
      audio.volume = parseFloat(e.target.value);
      updateVolumeIcon(audio.volume);
    });
  }

  if (DOM.playerVolumeBtn) {
    DOM.playerVolumeBtn.addEventListener('click', () => {
      if (audio.volume > 0) {
        audio.dataset.prevVolume = audio.volume;
        audio.volume = 0;
        if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = 0;
      } else {
        const prev = parseFloat(audio.dataset.prevVolume) || 0.8;
        audio.volume = prev;
        if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = prev;
      }
      updateVolumeIcon(audio.volume);
    });
  }

  if (DOM.playerDownloadBtn) {
    DOM.playerDownloadBtn.addEventListener('click', () => {
      if (AppState.currentTrack) {
        startAutoDownload(AppState.currentTrack);
      } else {
        showToast('Aviso', 'Selecione uma música para baixar.', 'error');
      }
    });
  }

  audio.addEventListener('play', () => {
    AppState.isPlaying = true;
    if (DOM.playerBar) DOM.playerBar.classList.add('is-playing');
    if (DOM.playerCoverImg) DOM.playerCoverImg.classList.add('is-playing');
    if (DOM.playerPlayPauseBtn) setElementIcon(DOM.playerPlayPauseBtn, 'pause');
    updatePlayingCardsUI();
  });

  audio.addEventListener('pause', () => {
    AppState.isPlaying = false;
    if (DOM.playerBar) DOM.playerBar.classList.remove('is-playing');
    if (DOM.playerCoverImg) DOM.playerCoverImg.classList.remove('is-playing');
    if (DOM.playerPlayPauseBtn) setElementIcon(DOM.playerPlayPauseBtn, 'play');
    updatePlayingCardsUI();
  });

  audio.addEventListener('error', (e) => {
    console.error('Erro de reprodução de áudio:', e);
    showToast('Erro de Áudio', 'Não foi possível reproduzir esta faixa.', 'error');
    AppState.isPlaying = false;
    if (DOM.playerBar) DOM.playerBar.classList.remove('is-playing');
    if (DOM.playerCoverImg) DOM.playerCoverImg.classList.remove('is-playing');
  });
}

function playTrackByIndex(index) {
  if (index < 0 || index >= AppState.trackList.length) return;
  AppState.currentTrackIndex = index;
  const track = AppState.trackList[index];
  playTrack(track);
}

function actuallySwitchTrack(track) {
  AppState.currentTrack = track;
  AppState.crossfade.triggered = false;

  DOM.playerTitle.textContent = track.title;
  DOM.playerArtist.textContent = track.artist;
  const coverSrc = track.albumCoverThumb || track.albumCover || track.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&q=80';
  DOM.playerCoverImg.src = coverSrc;
  DOM.playerCoverImg.classList.add('is-playing');
  
  DOM.audioElement.src = track.previewUrl;
  DOM.audioElement.play().catch(err => {
    console.warn('Autoplay bloqueado ou erro ao tocar:', err);
  });

  // Atualiza MediaSession nativo
  updateMediaSession(track);

  // Se o modal de Karaokê estiver aberto, atualiza para a nova faixa
  if (AppState.karaoke.isOpen) {
    if (DOM.karaokeTrackTitle) DOM.karaokeTrackTitle.textContent = track.title;
    if (DOM.karaokeTrackArtist) DOM.karaokeTrackArtist.textContent = track.artist;
    if (DOM.karaokeCoverThumb) DOM.karaokeCoverThumb.src = coverSrc;
    if (DOM.karaokeBgBlur) DOM.karaokeBgBlur.style.backgroundImage = `url('${coverSrc}')`;
    loadKaraokeForTrack(track);
  }

  // Atualiza card da faixa na fila se estiver aberta
  if (DOM.playQueueModal && DOM.playQueueModal.style.display === 'flex') {
    renderPlayQueueModal();
  }

  // Registra evento para as métricas analíticas
  fetch('/api/metrics/play', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      track: {
        title: track.title,
        artist: track.artist,
        genre: AppState.activeGenreName,
        duration: track.duration
      }
    })
  }).catch(() => {});

  updatePlayingCardsUI();
}

function playTrack(track) {
  if (!track || !track.previewUrl) {
    showToast('Áudio Indisponível', 'Esta faixa não possui áudio disponível para reprodução.', 'error');
    return;
  }

  if (AppState.currentTrack?.id === track.id) {
    togglePlayPause();
    return;
  }

  initWebAudio();

  if (AppState.isPlaying && AppState.currentTrack && AppState.crossfade?.duration > 0) {
    executeCrossfadeTransition(() => {
      actuallySwitchTrack(track);
    });
  } else {
    actuallySwitchTrack(track);
  }
}

/**
 * Atualiza o controlador MediaSession do sistema operacional (Windows 10/11, Android, iOS)
 */
function updateMediaSession(track) {
  if (!('mediaSession' in navigator) || !track) return;

  try {
    const coverHigh = track.albumCover || track.albumCoverThumb || track.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80';
    const coverThumb = track.albumCoverThumb || coverHigh;

    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || 'SoundVault Music PRO',
      artwork: [
        { src: coverThumb, sizes: '96x96', type: 'image/jpeg' },
        { src: coverThumb, sizes: '128x128', type: 'image/jpeg' },
        { src: coverHigh, sizes: '256x256', type: 'image/jpeg' },
        { src: coverHigh, sizes: '512x512', type: 'image/jpeg' }
      ]
    });

    navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
    navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
    navigator.mediaSession.setActionHandler('previoustrack', () => playPrevTrack());
    navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
    navigator.mediaSession.setActionHandler('seekbackward', () => {
      if (DOM.audioElement) DOM.audioElement.currentTime = Math.max(0, DOM.audioElement.currentTime - 5);
    });
    navigator.mediaSession.setActionHandler('seekforward', () => {
      if (DOM.audioElement && DOM.audioElement.duration) {
        DOM.audioElement.currentTime = Math.min(DOM.audioElement.duration, DOM.audioElement.currentTime + 5);
      }
    });
    navigator.mediaSession.setActionHandler('seekto', (details) => {
      if (details.seekTime !== null && details.seekTime !== undefined && DOM.audioElement) {
        DOM.audioElement.currentTime = details.seekTime;
      }
    });
    navigator.mediaSession.setActionHandler('stop', () => {
      if (DOM.audioElement) DOM.audioElement.pause();
    });
  } catch (err) {
    console.warn('[MediaSession] Erro ao registrar MediaSession:', err);
  }
}

function togglePlayPause() {
  if (!AppState.currentTrack) {
    if (AppState.trackList.length > 0) {
      playTrackByIndex(0);
    }
    return;
  }

  if (DOM.audioElement.paused) {
    DOM.audioElement.play();
  } else {
    DOM.audioElement.pause();
  }
}

function playNextTrack() {
  if (AppState.trackList.length === 0) return;
  let nextIndex = AppState.currentTrackIndex + 1;
  if (nextIndex >= AppState.trackList.length) nextIndex = 0;
  playTrackByIndex(nextIndex);
}

function playPrevTrack() {
  if (AppState.trackList.length === 0) return;
  let prevIndex = AppState.currentTrackIndex - 1;
  if (prevIndex < 0) prevIndex = AppState.trackList.length - 1;
  playTrackByIndex(prevIndex);
}

function updatePlayingCardsUI() {
  document.querySelectorAll('.track-card').forEach(card => {
    card.classList.remove('playing');
    const playHolder = card.querySelector('.play-icon-holder');
    if (playHolder) setElementIcon(playHolder, 'play');
  });

  if (AppState.currentTrack) {
    const activeCard = document.getElementById(`trackCard-${AppState.currentTrack.id}`);
    if (activeCard) {
      activeCard.classList.add('playing');
      const playHolder = activeCard.querySelector('.play-icon-holder');
      if (playHolder) {
        setElementIcon(playHolder, AppState.isPlaying ? 'pause' : 'play');
      }
    }
  }
}

function updateVolumeIcon(vol) {
  const iconName = vol === 0 ? 'volume-x' : vol < 0.5 ? 'volume-1' : 'volume-2';
  setElementIcon(DOM.playerVolumeBtn, iconName);
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// ==========================================================================
// Atualização de Banner de Tráfego
// ==========================================================================
function updateTrafficUI(activeCount, queueCount) {
  if (!DOM.trafficAlertBanner) return;

  if (DOM.activeDlCount) DOM.activeDlCount.textContent = activeCount;
  if (DOM.queuedDlCount) DOM.queuedDlCount.textContent = queueCount;

  if (queueCount > 0 || activeCount >= 2) {
    DOM.trafficAlertBanner.style.display = 'flex';
    DOM.trafficAlertText.textContent = `Alto tráfego de downloads (${activeCount} processando, ${queueCount} na fila). As músicas estão sendo salvas em MP3 integral de alta definição.`;
  } else if (activeCount > 0) {
    DOM.trafficAlertBanner.style.display = 'flex';
    DOM.trafficAlertText.textContent = `Processando download em alta fidelidade para ${AppState.musicFolderPath}...`;
  } else {
    DOM.trafficAlertBanner.style.display = 'none';
  }
}

// ==========================================================================
// Download Automático e Gerenciamento de Fila
// ==========================================================================

/**
 * Baixa uma faixa individualmente com fila e acompanhamento SSE
 */
async function startAutoDownload(track) {
  if (!track) {
    showToast('Falha no Download', 'Faixa inválida.', 'error');
    return;
  }

  const trackId = track.id;
  const btn = document.getElementById(`btnAutoDl-${trackId}`);

  if (AppState.activeDownloads.has(trackId)) {
    showToast('Download em Andamento', `"${track.title}" já está na fila de processamento.`, 'warning');
    return;
  }

  AppState.activeDownloads.set(trackId, true);

  if (btn) {
    btn.classList.add('downloading');
    btn.classList.remove('queued');
    const textSpan = btn.querySelector('.btn-dl-text');
    const iconSpan = btn.querySelector('.btn-dl-icon');
    if (textSpan) textSpan.textContent = 'Na Fila...';
    if (iconSpan) setElementIcon(iconSpan, 'clock');
  }

  // Monitoramento SSE
  let eventSource = null;
  try {
    eventSource = new EventSource(`/api/download/progress/${trackId}`);
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (btn) {
          const textSpan = btn.querySelector('.btn-dl-text');
          const iconSpan = btn.querySelector('.btn-dl-icon');
          if (data.status === 'queued') {
            btn.classList.add('queued');
            if (textSpan) textSpan.textContent = `Na Fila (#${data.queuePosition || 1})...`;
            if (iconSpan) setElementIcon(iconSpan, 'clock');
          } else if (data.status === 'searching') {
            btn.classList.remove('queued');
            if (textSpan) textSpan.textContent = 'Localizando áudio...';
            if (iconSpan) setElementIcon(iconSpan, 'loader');
          } else if (data.status === 'downloading') {
            btn.classList.remove('queued');
            if (textSpan) textSpan.textContent = 'Baixando MP3...';
            if (iconSpan) setElementIcon(iconSpan, 'loader');
          }
        }
      } catch (_) {}
    };
    eventSource.onerror = () => {
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }
    };
  } catch (e) {
    console.warn('SSE indisponível:', e);
  }

  try {
    const res = await fetch('/api/download/auto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...track,
        format: track.format || AppState.downloadPreferences.format,
        bitrate: track.bitrate || AppState.downloadPreferences.bitrate
      })
    });

    if (eventSource) {
      eventSource.close();
    }

    const json = await res.json();

    if (!json.success) {
      throw new Error(json.error || 'Erro durante o download do arquivo.');
    }

    AppState.activeDownloads.delete(trackId);
    
    // Atualiza card com destaque verde esmeralda
    const card = document.getElementById(`trackCard-${trackId}`);
    if (card) {
      card.classList.add('is-downloaded-card');
      const coverWrapper = card.querySelector('.track-cover-wrapper');
      if (coverWrapper && !coverWrapper.querySelector('.downloaded-indicator-tag')) {
        const tag = document.createElement('span');
        tag.className = 'downloaded-indicator-tag';
        tag.innerHTML = '<i data-lucide="check-circle-2"></i> Baixada';
        coverWrapper.appendChild(tag);
        refreshIcons(coverWrapper);
      }
    }

    if (btn) {
      btn.classList.remove('downloading', 'queued');
      btn.classList.add('completed');
      const textSpan = btn.querySelector('.btn-dl-text');
      const iconSpan = btn.querySelector('.btn-dl-icon');
      if (textSpan) textSpan.textContent = '✓ Salvo em Músicas';
      if (iconSpan) setElementIcon(iconSpan, 'check-circle');
    }

    showToast('Música Salva! 🎉', `"${track.title}" gravada em Músicas (${json.data.fileSize}).`, 'success');
    
    await loadDownloadedTracksList();
    updateArtistDownloadSummary(AppState.trackList);
    
    return json.data;
  } catch (error) {
    if (eventSource) {
      eventSource.close();
    }
    AppState.activeDownloads.delete(trackId);
    if (btn) {
      btn.classList.remove('downloading', 'queued');
      const textSpan = btn.querySelector('.btn-dl-text');
      const iconSpan = btn.querySelector('.btn-dl-icon');
      if (textSpan) textSpan.textContent = 'Tentar Novamente';
      if (iconSpan) setElementIcon(iconSpan, 'download');
    }
    showToast('Erro no Download', error.message, 'error');
    throw error;
  }
}

/**
 * Baixa todas as faixas visíveis em fila controlada
 */
async function downloadAllVisibleTracks() {
  const tracks = AppState.trackList;
  if (!tracks || tracks.length === 0) {
    showToast('Aviso', 'Nenhuma música na lista para baixar.', 'warning');
    return;
  }

  const pendingTracks = tracks.filter(t => !isTrackDownloaded(t) && !AppState.activeDownloads.has(t.id));

  if (pendingTracks.length === 0) {
    showToast('Tudo Baixado', 'Todas as músicas desta lista já foram baixadas em alta qualidade.', 'info');
    return;
  }

  if (DOM.downloadAllBtn) {
    DOM.downloadAllBtn.classList.add('downloading');
    DOM.downloadAllBtn.querySelector('.btn-dl-all-text').textContent = `Enfileirando ${pendingTracks.length} faixas...`;
  }
  if (DOM.artistDownloadAllBtn) {
    DOM.artistDownloadAllBtn.disabled = true;
    DOM.artistDownloadAllBtn.textContent = `Enfileirando ${pendingTracks.length} faixas...`;
  }

  updateTrafficUI(2, pendingTracks.length);
  showToast('Fila de Downloads Iniciada 🚀', `${pendingTracks.length} músicas adicionadas à fila de download para ${AppState.musicFolderPath}.`, 'info');

  const downloadPromises = pendingTracks.map(track => startAutoDownload(track).catch(() => null));

  await Promise.allSettled(downloadPromises);

  updateTrafficUI(0, 0);

  if (DOM.downloadAllBtn) {
    DOM.downloadAllBtn.classList.remove('downloading');
    DOM.downloadAllBtn.querySelector('.btn-dl-all-text').textContent = `Baixar Todas (${tracks.length})`;
  }
  if (DOM.artistDownloadAllBtn) {
    DOM.artistDownloadAllBtn.disabled = false;
    DOM.artistDownloadAllBtn.innerHTML = '<i data-lucide="download-cloud"></i> <span>Baixar Todas do Artista</span>';
    refreshIcons(DOM.artistDownloadAllBtn);
  }

  showToast('Lote Concluído! 🎉', `Todas as músicas da lista foram processadas!`, 'success');
}

// ==========================================================================
// Verificação de Integridade e Biblioteca Local
// ==========================================================================

/**
 * Dispara verificação de integridade manual e limpeza de incompletos
 */
async function handleVerifyIntegrity() {
  if (!DOM.verifyIntegrityBtn) return;
  const originalHtml = DOM.verifyIntegrityBtn.innerHTML;
  DOM.verifyIntegrityBtn.innerHTML = `<i data-lucide="loader"></i> <span>Verificando...</span>`;
  refreshIcons(DOM.verifyIntegrityBtn);

  try {
    const res = await fetch('/api/downloads/verify', { method: 'POST' });
    const json = await res.json();

    if (json.success && json.data) {
      const { report, total, files } = json.data;
      AppState.downloadedTracks = files || [];
      DOM.downloadCountBadge.textContent = total;
      renderDownloadedTracks(AppState.downloadedTracks);
      renderTracks(AppState.trackList);
      updateArtistDownloadSummary(AppState.trackList);

      if (report.deleted > 0) {
        showToast('Integridade Verificada', `${report.valid} faixas completas validadas. ${report.deleted} arquivos incompletos (<1MB) foram excluídos.`, 'warning');
      } else {
        showToast('Integridade 100% OK! 🛡️', `Todas as ${report.valid} músicas estão completas e íntegras!`, 'success');
      }
    }
  } catch (error) {
    showToast('Erro na Verificação', error.message, 'error');
  } finally {
    DOM.verifyIntegrityBtn.innerHTML = originalHtml;
    refreshIcons(DOM.verifyIntegrityBtn);
  }
}

/**
 * Dispara a gravação física de metadados ID3v2.3 (Título, Artistas, Álbum, Ano, Gênero e Capa)
 * em todas as músicas baixadas na pasta para exibição nativa no Windows Explorer
 */
async function handleSyncFolderMetadata() {
  if (!DOM.syncMetadataFolderBtn) return;
  const originalHtml = DOM.syncMetadataFolderBtn.innerHTML;
  DOM.syncMetadataFolderBtn.disabled = true;
  DOM.syncMetadataFolderBtn.classList.add('syncing');
  DOM.syncMetadataFolderBtn.innerHTML = `<i data-lucide="loader-2" class="spin"></i> <span>Gravando Tags ID3...</span>`;
  refreshIcons(DOM.syncMetadataFolderBtn);

  showToast('Gravando Metadados 🏷️', 'Gravando tags ID3v2.3 (Título, Artista, Álbum, Ano e Capa) em todas as músicas da pasta do Windows...', 'info');

  try {
    const res = await fetch('/api/downloads/metadata/sync-all', { method: 'POST' });
    const json = await res.json();

    if (json.success && json.data) {
      const { updated, failed, total } = json.data;
      showToast('Tags Gravadas com Sucesso! 🎉', `Tags ID3v2.3 e capas foram gravadas em ${updated} músicas! Agora elas aparecem com todas as colunas no Windows Explorer.`, 'success');
      await loadDownloadedTracksList();
    } else {
      showToast('Aviso de Sincronização', json.error || 'Não foi possível gravar todas as tags.', 'warning');
    }
  } catch (error) {
    showToast('Erro ao Gravar Tags', error.message, 'error');
  } finally {
    DOM.syncMetadataFolderBtn.disabled = false;
    DOM.syncMetadataFolderBtn.classList.remove('syncing');
    DOM.syncMetadataFolderBtn.innerHTML = originalHtml;
    refreshIcons(DOM.syncMetadataFolderBtn);
  }
}

// ==========================================================================
// Mecanismo de Busca, Filtros e Informações de Músicas Baixadas
// ==========================================================================

let searchDownloadsTimeout = null;

function setupDownloadsSearchAndFilters() {
  if (DOM.verifyIntegrityBtn) {
    DOM.verifyIntegrityBtn.addEventListener('click', handleVerifyIntegrity);
  }

  if (DOM.syncMetadataFolderBtn) {
    DOM.syncMetadataFolderBtn.addEventListener('click', handleSyncFolderMetadata);
  }

  if (DOM.refreshDownloadsBtn) {
    DOM.refreshDownloadsBtn.addEventListener('click', () => {
      loadDownloadedTracksList();
      showToast('Lista Atualizada', 'Biblioteca de músicas em disco recarregada.', 'info');
    });
  }

  if (DOM.openFolderActionBtn) {
    DOM.openFolderActionBtn.addEventListener('click', () => {
      fetch('/api/downloads/open-folder', { method: 'POST' }).catch(() => {});
      showToast('Abrindo Pasta', 'Abrindo a pasta de Músicas no Windows Explorer...', 'info');
    });
  }

  if (DOM.downloadsSearchInput) {
    DOM.downloadsSearchInput.addEventListener('input', (e) => {
      const val = e.target.value;
      AppState.downloadQuery = val;
      if (DOM.clearDownloadsSearchBtn) {
        DOM.clearDownloadsSearchBtn.style.display = val.trim() ? 'flex' : 'none';
      }

      // Live search com debounce leve para resposta rápida
      clearTimeout(searchDownloadsTimeout);
      searchDownloadsTimeout = setTimeout(() => {
        loadDownloadedTracksList();
      }, 150);
    });
  }

  if (DOM.clearDownloadsSearchBtn) {
    DOM.clearDownloadsSearchBtn.addEventListener('click', () => {
      if (DOM.downloadsSearchInput) DOM.downloadsSearchInput.value = '';
      AppState.downloadQuery = '';
      DOM.clearDownloadsSearchBtn.style.display = 'none';
      loadDownloadedTracksList();
      DOM.downloadsSearchInput?.focus();
    });
  }

  if (DOM.downloadsSortSelect) {
    DOM.downloadsSortSelect.addEventListener('change', (e) => {
      AppState.downloadSortBy = e.target.value;
      loadDownloadedTracksList();
    });
  }

  if (DOM.btnEnrichAllDownloads) {
    DOM.btnEnrichAllDownloads.addEventListener('click', handleEnrichAllDownloads);
  }

  // Fechamento do Modal
  if (DOM.btnCloseTrackModal) {
    DOM.btnCloseTrackModal.addEventListener('click', closeTrackInfoModal);
  }
  if (DOM.trackInfoModal) {
    DOM.trackInfoModal.addEventListener('click', (e) => {
      if (e.target === DOM.trackInfoModal) closeTrackInfoModal();
    });
  }

  // Abas do Modal (Metadados vs Letras)
  if (DOM.modalTabDetailsBtn) {
    DOM.modalTabDetailsBtn.addEventListener('click', () => switchModalTab('details'));
  }
  if (DOM.modalTabLyricsBtn) {
    DOM.modalTabLyricsBtn.addEventListener('click', () => switchModalTab('lyrics'));
  }

  // Copiar Letra
  if (DOM.btnCopyLyrics) {
    DOM.btnCopyLyrics.addEventListener('click', () => {
      if (DOM.lyricsText && DOM.lyricsText.textContent) {
        navigator.clipboard.writeText(DOM.lyricsText.textContent).then(() => {
          showToast('Letra Copiada! 📋', 'A letra da música foi copiada para a área de transferência.', 'success');
        });
      }
    });
  }
}

async function handleEnrichAllDownloads() {
  if (!DOM.btnEnrichAllDownloads) return;
  const originalHtml = DOM.btnEnrichAllDownloads.innerHTML;
  DOM.btnEnrichAllDownloads.disabled = true;
  DOM.btnEnrichAllDownloads.innerHTML = `<i data-lucide="loader"></i> <span>Enriquecendo dados oficiais...</span>`;
  refreshIcons(DOM.btnEnrichAllDownloads);
  showToast('Enriquecendo Acervo ✨', 'Buscando capas em alta resolução, álbuns e dados oficiais...', 'info');

  try {
    const res = await fetch('/api/downloads/enrich-all', { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      showToast('Acervo Enriquecido! 🚀', `${json.data?.total || 0} músicas foram atualizadas com dados oficiais.`, 'success');
      await loadDownloadedTracksList();
    }
  } catch (err) {
    showToast('Erro', err.message, 'error');
  } finally {
    DOM.btnEnrichAllDownloads.disabled = false;
    DOM.btnEnrichAllDownloads.innerHTML = originalHtml;
    refreshIcons(DOM.btnEnrichAllDownloads);
  }
}

/**
 * Carrega a lista de músicas locais salvas com suporte a busca e filtros
 */
async function loadDownloadedTracksList() {
  try {
    const queryParams = new URLSearchParams({
      q: AppState.downloadQuery || '',
      sortBy: AppState.downloadSortBy || 'recent',
      artist: AppState.downloadArtistFilter || 'todos'
    });

    const res = await fetch(`/api/downloads/search?${queryParams.toString()}`);
    const json = await res.json();

    if (json.success && json.data) {
      const { tracks, total, totalStorageMB, allArtists, totalLibraryCount, folderPath } = json.data;

      AppState.downloadedTracks = tracks || [];
      AppState.allDownloadedArtists = allArtists || [];
      AppState.musicFolderPath = folderPath || AppState.musicFolderPath;

      DOM.folderPathDisplay.textContent = AppState.musicFolderPath;
      if (DOM.heroFolderCode) {
        DOM.heroFolderCode.textContent = AppState.musicFolderPath;
      }
      if (DOM.profileFolderPathDisplay) {
        DOM.profileFolderPathDisplay.textContent = AppState.musicFolderPath;
      }

      // Atualiza Badges e Contadores
      DOM.downloadCountBadge.textContent = totalLibraryCount;
      if (DOM.downloadsCountSummary) {
        DOM.downloadsCountSummary.innerHTML = `<i data-lucide="music"></i> ${total} ${total === 1 ? 'música encontrada' : 'músicas encontradas'} ${AppState.downloadQuery || AppState.downloadArtistFilter !== 'todos' ? `(de ${totalLibraryCount})` : ''}`;
      }
      if (DOM.downloadsStorageSummary) {
        DOM.downloadsStorageSummary.innerHTML = `<i data-lucide="hard-drive"></i> ${totalStorageMB} MB`;
      }

      // Renderiza Chips de Artistas
      renderArtistFilterChips(allArtists);

      // Renderiza Lista de Músicas
      renderDownloadedTracks(AppState.downloadedTracks);
    }
  } catch (error) {
    console.error('Erro ao carregar lista de downloads:', error);
  }
}

function renderArtistFilterChips(artists) {
  if (!DOM.downloadsArtistChips) return;
  DOM.downloadsArtistChips.innerHTML = '';

  // Chip "Todos"
  const allChip = document.createElement('button');
  allChip.type = 'button';
  allChip.className = `artist-filter-chip ${AppState.downloadArtistFilter === 'todos' ? 'active' : ''}`;
  allChip.innerHTML = `<span>Todos</span> <span class="chip-count">${DOM.downloadCountBadge.textContent || 0}</span>`;
  allChip.addEventListener('click', () => {
    AppState.downloadArtistFilter = 'todos';
    loadDownloadedTracksList();
  });
  DOM.downloadsArtistChips.appendChild(allChip);

  if (!artists || artists.length === 0) return;

  // Renderiza os top artistas
  artists.slice(0, 15).forEach(item => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `artist-filter-chip ${AppState.downloadArtistFilter === item.artist ? 'active' : ''}`;
    chip.innerHTML = `<span>${item.artist}</span> <span class="chip-count">${item.count}</span>`;
    chip.addEventListener('click', () => {
      AppState.downloadArtistFilter = AppState.downloadArtistFilter === item.artist ? 'todos' : item.artist;
      loadDownloadedTracksList();
    });
    DOM.downloadsArtistChips.appendChild(chip);
  });
}

function renderDownloadedTracks(files) {
  DOM.downloadsList.innerHTML = '';

  if (!files || files.length === 0) {
    DOM.emptyDownloadsState.style.display = 'block';
    DOM.downloadsList.style.display = 'none';

    if (AppState.downloadQuery || AppState.downloadArtistFilter !== 'todos') {
      if (DOM.emptyDownloadsTitle) DOM.emptyDownloadsTitle.textContent = 'Nenhuma música encontrada';
      if (DOM.emptyDownloadsDesc) DOM.emptyDownloadsDesc.textContent = `Nenhum resultado para os filtros atuais. Tente buscar por outros termos ou limpar a busca.`;
    } else {
      if (DOM.emptyDownloadsTitle) DOM.emptyDownloadsTitle.textContent = 'Nenhuma música completa salva ainda';
      if (DOM.emptyDownloadsDesc) DOM.emptyDownloadsDesc.textContent = 'Busque por artistas ou músicas na aba "Explorar" e clique em "Download Completo" para salvar em MP3.';
    }
    return;
  }

  DOM.emptyDownloadsState.style.display = 'none';
  DOM.downloadsList.style.display = 'flex';

  files.forEach(file => {
    const row = document.createElement('div');
    row.className = 'download-row';

    const isPlayingThis = AppState.currentTrack && AppState.currentTrack.id === `local-${file.fileName}`;
    if (isPlayingThis) {
      row.classList.add('active-playing');
    }

    const dateFormatted = new Date(file.createdAt).toLocaleDateString('pt-BR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const coverSrc = file.albumCoverThumb || file.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80';

    row.innerHTML = `
      <div class="download-row-left" title="Clique para ver informações completas">
        <div class="download-cover-thumb-wrapper">
          <img src="${coverSrc}" alt="${file.title}" class="download-cover-thumb" loading="lazy">
          <div class="download-cover-play-overlay">
            <i data-lucide="${isPlayingThis && AppState.isPlaying ? 'pause' : 'play'}"></i>
          </div>
        </div>
        <div class="download-row-info">
          <h4 class="download-row-title">
            <span>${file.title}</span>
          </h4>
          <div class="download-row-sub">
            <span><strong>Artista:</strong> ${file.artist}</span>
            ${file.album && file.album !== 'Álbum' ? `<span class="download-tag-pill">💿 ${file.album}</span>` : ''}
            <span class="download-tag-pill quality">320 kbps</span>
            <span class="download-tag-pill size">${file.sizeInMB} MB</span>
            <span>${dateFormatted}</span>
          </div>
        </div>
      </div>

      <div class="download-row-actions">
        <button class="btn-action-play" title="Tocar arquivo salvo">
          <i data-lucide="${isPlayingThis && AppState.isPlaying ? 'pause' : 'play'}"></i>
          <span>${isPlayingThis && AppState.isPlaying ? 'Pausar' : 'Ouvir'}</span>
        </button>
        <button class="btn-action-info" title="Ver informações oficiais e técnicas">
          <i data-lucide="info"></i>
          <span>Detalhes</span>
        </button>
        <button class="btn-action-lyrics" title="Ver letra da música">
          <i data-lucide="file-text"></i>
          <span>Letra</span>
        </button>
        <button class="btn-action-edit-tags" title="Editar Título, Artista, Álbum e Capa">
          <i data-lucide="edit-3"></i>
          <span>Tags</span>
        </button>
        <button class="btn-action-add-pl" title="Adicionar à playlist">
          <i data-lucide="plus-circle"></i>
          <span>Playlist</span>
        </button>
        <button class="btn-action-broadcast" title="Gravar diretamente no Pen Drive (Nivelado a -14 LUFS)">
          <i data-lucide="usb"></i>
          <span>Gravar Pen Drive</span>
        </button>
        <button class="btn-action-delete" title="Excluir arquivo da pasta">
          <i data-lucide="trash-2"></i>
        </button>
      </div>
    `;

    // Ação ao clicar no bloco esquerdo: Abrir Modal de Informações
    const leftBlock = row.querySelector('.download-row-left');
    leftBlock.addEventListener('click', () => openTrackInfoModal(file, 'details'));

    // Tocar arquivo local
    const playBtn = row.querySelector('.btn-action-play');
    playBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const localTrack = {
        id: `local-${file.fileName}`,
        title: file.title,
        artist: file.artist,
        album: file.album || ('Salvo em ' + AppState.musicFolderPath),
        previewUrl: `/api/downloads/stream/${encodeURIComponent(file.fileName)}`,
        albumCover: file.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
        albumCoverThumb: file.albumCoverThumb || null,
        fileName: file.fileName
      };
      playTrack(localTrack);
      renderDownloadedTracks(AppState.downloadedTracks);
    });

    // Botão Informações / Detalhes
    const infoBtn = row.querySelector('.btn-action-info');
    infoBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTrackInfoModal(file, 'details');
    });

    // Botão Letra
    const lyricsBtn = row.querySelector('.btn-action-lyrics');
    lyricsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openTrackInfoModal(file, 'lyrics');
    });

    // Botão Editar Tags
    const editTagsBtn = row.querySelector('.btn-action-edit-tags');
    if (editTagsBtn) {
      editTagsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openEditTagsModal(file);
      });
    }

    // Botão Adicionar à Playlist
    const addPlBtn = row.querySelector('.btn-action-add-pl');
    if (addPlBtn) {
      addPlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAddToPlaylistModal({
          id: `local-${file.fileName}`,
          title: file.title,
          artist: file.artist,
          album: file.album,
          fileName: file.fileName,
          cover: file.albumCoverThumb || file.albumCover,
          previewUrl: `/api/downloads/stream/${encodeURIComponent(file.fileName)}`,
          duration: 0,
          source: 'Local'
        });
      });
    }

    // Botão Nivelar para Rádio / Pendrive
    const broadcastBtn = row.querySelector('.btn-action-broadcast');
    if (broadcastBtn) {
      broadcastBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        processTrackForBroadcast(file.fileName);
      });
    }

    // Excluir arquivo local
    const deleteBtn = row.querySelector('.btn-action-delete');
    deleteBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (confirm(`Deseja excluir "${file.fileName}" da sua pasta de músicas?`)) {
        await deleteLocalTrack(file.fileName);
      }
    });

    DOM.downloadsList.appendChild(row);
  });

  refreshIcons(DOM.downloadsList);
}

/**
 * Abre o Modal de Detalhes e Metadados Enriquecidos da Música Baixada
 */
async function openTrackInfoModal(file, initialTab = 'details') {
  if (!DOM.trackInfoModal || !file) return;

  AppState.currentModalTrack = file;

  // Configurações iniciais com dados disponíveis
  if (DOM.modalTrackTitle) DOM.modalTrackTitle.textContent = file.title;
  if (DOM.modalTrackArtist) DOM.modalTrackArtist.textContent = file.artist;
  if (DOM.modalTrackAlbum) DOM.modalTrackAlbum.textContent = file.album ? `${file.album}` : 'Álbum Oficial';
  if (DOM.modalCoverImg) DOM.modalCoverImg.src = file.albumCover || file.albumCoverThumb || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80';
  
  if (DOM.specAlbum) DOM.specAlbum.textContent = file.album || 'Carregando...';
  if (DOM.specYear) DOM.specYear.textContent = file.releaseYear || '--';
  if (DOM.specGenre) DOM.specGenre.textContent = file.genre || 'Rock / Pop';
  if (DOM.specDuration) DOM.specDuration.textContent = file.durationFormatted || '--';
  if (DOM.specFileSize) DOM.specFileSize.textContent = `${file.sizeInMB} MB (${file.sizeBytes?.toLocaleString('pt-BR')} bytes)`;
  if (DOM.specBitrate) DOM.specBitrate.textContent = '320 kbps (Alta Fidelidade CBR)';
  if (DOM.specFormat) DOM.specFormat.textContent = 'MP3 (MPEG-1 Audio Layer III)';
  
  const dateFormatted = new Date(file.createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
  if (DOM.specDownloadDate) DOM.specDownloadDate.textContent = dateFormatted;
  if (DOM.specFullPath) DOM.specFullPath.textContent = file.fullPath || `${AppState.musicFolderPath}\\${file.fileName}`;

  // Botões de Ação do Modal
  if (DOM.modalPlayBtn) {
    DOM.modalPlayBtn.onclick = () => {
      const localTrack = {
        id: `local-${file.fileName}`,
        title: file.title,
        artist: file.artist,
        album: file.album || ('Salvo em ' + AppState.musicFolderPath),
        previewUrl: `/api/downloads/stream/${encodeURIComponent(file.fileName)}`,
        albumCover: file.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
        albumCoverThumb: file.albumCoverThumb || null
      };
      playTrack(localTrack);
    };
  }

  if (DOM.modalOpenExplorerBtn) {
    DOM.modalOpenExplorerBtn.onclick = () => openFolderOnPC();
  }

  if (DOM.modalCopyPathBtn) {
    DOM.modalCopyPathBtn.onclick = () => {
      const pathText = file.fullPath || `${AppState.musicFolderPath}\\${file.fileName}`;
      navigator.clipboard.writeText(pathText).then(() => {
        showToast('Caminho Copiado! 📁', pathText, 'success');
      });
    };
  }

  // Exibe o modal
  DOM.trackInfoModal.style.display = 'flex';
  switchModalTab(initialTab);
  refreshIcons(DOM.trackInfoModal);

  // Dispara o carregamento de plataformas oficiais de streaming e lojas digitais
  loadTrackLegalPlatforms(file.artist, file.title);

  // Adaptação caso a faixa seja da busca ou charts (não baixada ainda)
  if (!file.fileName) {
    if (DOM.specFullPath) DOM.specFullPath.textContent = 'Áudio Oficial em Nuvem (Pronto para Download em 1 Clique)';
    if (DOM.specDownloadDate) DOM.specDownloadDate.textContent = 'Pronto para baixar na sua pasta';
    if (DOM.modalOpenExplorerBtn) DOM.modalOpenExplorerBtn.style.display = 'none';
    if (DOM.modalEditTagsBtn) DOM.modalEditTagsBtn.style.display = 'none';
    if (DOM.modalPlayBtn) {
      DOM.modalPlayBtn.onclick = () => {
        playTrack(file);
      };
    }
  } else {
    if (DOM.modalOpenExplorerBtn) DOM.modalOpenExplorerBtn.style.display = 'inline-flex';
    if (DOM.modalEditTagsBtn) DOM.modalEditTagsBtn.style.display = 'inline-flex';
  }

  // Busca metadados enriquecidos atualizados para faixas locais
  if (file.fileName) {
    try {
      const res = await fetch(`/api/downloads/info/${encodeURIComponent(file.fileName)}`);
      const json = await res.json();
      if (json.success && json.data) {
        const info = json.data;
        if (DOM.modalTrackTitle) DOM.modalTrackTitle.textContent = info.title;
        if (DOM.modalTrackArtist) DOM.modalTrackArtist.textContent = info.artist;
        if (DOM.modalTrackAlbum) DOM.modalTrackAlbum.textContent = `${info.album}${info.releaseYear ? ` • ${info.releaseYear}` : ''}`;
        if (DOM.modalCoverImg && info.albumCover) DOM.modalCoverImg.src = info.albumCover;
        if (DOM.modalSourceBadge) DOM.modalSourceBadge.textContent = info.source || 'Deezer / Oficial';
        
        if (DOM.specAlbum) DOM.specAlbum.textContent = info.album || 'Single / Álbum';
        if (DOM.specYear) DOM.specYear.textContent = info.releaseYear || '--';
        if (DOM.specGenre) DOM.specGenre.textContent = info.genre || 'Rock / Pop';
        if (DOM.specDuration) DOM.specDuration.textContent = info.durationFormatted || '--';
        if (DOM.specBitrate) DOM.specBitrate.textContent = info.bitrate || '320 kbps (CBR)';
        if (DOM.specFormat) DOM.specFormat.textContent = info.fileFormat || 'MP3';
      }
    } catch (err) {
      console.warn('Erro ao carregar metadados no modal:', err);
    }
  }
}

/**
 * Carrega e renderiza cartões das plataformas oficiais e download legal
 * @param {string} artist 
 * @param {string} title 
 */
async function loadTrackLegalPlatforms(artist, title) {
  const grid = DOM.modalLegalPlatformsGrid || document.getElementById('modalLegalPlatformsGrid');
  if (!grid) return;

  if (!artist || !title) {
    grid.innerHTML = '<span style="color: var(--text-muted); font-size: 0.8rem;">Metadados insuficientes para carregar links oficiais.</span>';
    return;
  }

  grid.innerHTML = `
    <div style="display: flex; align-items: center; gap: 8px; color: var(--text-muted); font-size: 0.82rem; padding: 10px 0;">
      <div class="spinner" style="width: 16px; height: 16px; border-width: 2px;"></div>
      <span>Carregando plataformas oficiais e opções legítimas...</span>
    </div>
  `;

  try {
    const res = await fetch(`/api/track/legal-links?artist=${encodeURIComponent(artist)}&title=${encodeURIComponent(title)}`);
    const json = await res.json();
    if (json.success && Array.isArray(json.platforms)) {
      grid.innerHTML = json.platforms.map(p => {
        let platformClass = 'platform-deezer';
        let iconName = 'music';
        const low = p.name.toLowerCase();
        if (low.includes('spotify')) { platformClass = 'platform-spotify'; iconName = 'music-4'; }
        else if (low.includes('apple') || low.includes('itunes')) { platformClass = 'platform-apple'; iconName = 'music'; }
        else if (low.includes('amazon')) { platformClass = 'platform-amazon'; iconName = 'shopping-bag'; }
        else if (low.includes('youtube')) { platformClass = 'platform-youtube'; iconName = 'youtube'; }
        else if (low.includes('bandcamp')) { platformClass = 'platform-bandcamp'; iconName = 'radio'; }

        return `
          <a href="${p.url}" target="_blank" rel="noopener noreferrer" class="platform-link-card ${platformClass}" title="${p.description}">
            <div class="platform-card-left">
              <div class="platform-card-icon">
                <i data-lucide="${iconName}"></i>
              </div>
              <div class="platform-card-info">
                <span class="platform-card-name">${p.name}</span>
                <span class="platform-card-type">${p.badge} • ${p.type}</span>
              </div>
            </div>
            <i data-lucide="external-link" class="platform-card-arrow"></i>
          </a>
        `;
      }).join('');
      refreshIcons(grid);
    } else {
      grid.innerHTML = '<span style="color: var(--text-muted); font-size: 0.8rem;">Links oficiais temporariamente indisponíveis.</span>';
    }
  } catch (err) {
    console.warn('Erro ao carregar links de plataformas legais:', err);
    grid.innerHTML = '<span style="color: var(--text-muted); font-size: 0.8rem;">Não foi possível carregar as plataformas.</span>';
  }
}

function closeTrackInfoModal() {
  if (DOM.trackInfoModal) {
    DOM.trackInfoModal.style.display = 'none';
  }
  AppState.currentModalTrack = null;
}

function switchModalTab(tab) {
  if (tab === 'details') {
    DOM.modalTabDetailsBtn.classList.add('active');
    DOM.modalTabLyricsBtn.classList.remove('active');
    DOM.modalTabDetails.style.display = 'block';
    DOM.modalTabLyrics.style.display = 'none';
  } else if (tab === 'lyrics') {
    DOM.modalTabDetailsBtn.classList.remove('active');
    DOM.modalTabLyricsBtn.classList.add('active');
    DOM.modalTabDetails.style.display = 'none';
    DOM.modalTabLyrics.style.display = 'block';

    if (AppState.currentModalTrack) {
      loadTrackLyrics(AppState.currentModalTrack.fileName);
    }
  }
}

async function loadTrackLyrics(fileName) {
  if (!DOM.lyricsLoading || !DOM.lyricsText || !DOM.lyricsEmpty) return;

  DOM.lyricsLoading.style.display = 'flex';
  DOM.lyricsText.style.display = 'none';
  DOM.lyricsEmpty.style.display = 'none';

  try {
    const res = await fetch(`/api/downloads/lyrics/${encodeURIComponent(fileName)}`);
    const json = await res.json();

    DOM.lyricsLoading.style.display = 'none';

    if (json.success && json.data && json.data.lyrics) {
      DOM.lyricsText.textContent = json.data.lyrics;
      DOM.lyricsText.style.display = 'block';
      if (DOM.lyricsSourceTag) {
        DOM.lyricsSourceTag.innerHTML = `<i data-lucide="sparkles"></i> Letra Verificada (${json.data.source || 'Oficial'})`;
        refreshIcons(DOM.lyricsSourceTag);
      }
    } else {
      DOM.lyricsEmpty.style.display = 'flex';
      DOM.lyricsEmpty.querySelector('p').textContent = json.data?.message || 'Letra não encontrada para esta faixa.';
    }
  } catch (err) {
    DOM.lyricsLoading.style.display = 'none';
    DOM.lyricsEmpty.style.display = 'flex';
    DOM.lyricsEmpty.querySelector('p').textContent = 'Não foi possível carregar a letra no momento.';
  }
}

async function deleteLocalTrack(fileName) {
  try {
    const res = await fetch(`/api/downloads/${encodeURIComponent(fileName)}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (json.success) {
      showToast('Arquivo Removido', 'Música excluída com sucesso.');
      await loadDownloadedTracksList();
      renderTracks(AppState.trackList);
      updateArtistDownloadSummary(AppState.trackList);
    } else {
      showToast('Erro ao Excluir', json.error, 'error');
    }
  } catch (error) {
    showToast('Erro', error.message, 'error');
  }
}

async function openFolderOnPC() {
  try {
    const res = await fetch('/api/downloads/open-folder', { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      showToast('Pasta Aberta', `A pasta ${json.folderPath} foi aberta no seu computador.`, 'success');
    }
  } catch (error) {
    showToast('Erro ao Abrir', error.message, 'error');
  }
}

// ==========================================================================
// Sistema de Toasts Notificações
// ==========================================================================
function showToast(title, message, type = 'info') {
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const iconName = type === 'success' ? 'check-circle' : type === 'error' ? 'alert-circle' : 'info';

  toast.innerHTML = `
    <div class="toast-icon">
      <i data-lucide="${iconName}"></i>
    </div>
    <div class="toast-content">
      <h5 class="toast-title">${title}</h5>
      <p class="toast-message">${message}</p>
    </div>
  `;

  DOM.toastContainer.appendChild(toast);
  refreshIcons(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ==========================================================================
// Configuração de PWA e Recursos Mobile / Desktop
// ==========================================================================
function setupPWAandMobile() {
  // 1. Registra o Service Worker para suporte PWA e modo offline
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => {
          console.log('[PWA] Service Worker ativo com escopo:', reg.scope);
        })
        .catch((err) => {
          console.warn('[PWA] Service Worker não registrado:', err);
        });
    });
  }

  // 2. Captura o evento de instalação do PWA no Android/iOS/Desktop
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;

    if (DOM.btnInstallHeader) DOM.btnInstallHeader.style.display = 'inline-flex';
    if (DOM.mobileInstallBanner) DOM.mobileInstallBanner.style.display = 'flex';
  });

  // Ação de instalação
  async function triggerInstallPrompt() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const choiceResult = await deferredPrompt.userChoice;
      if (choiceResult.outcome === 'accepted') {
        showToast('Aplicativo Instalado! 📲', 'O SoundVault foi adicionado à sua tela de início!', 'success');
      }
      deferredPrompt = null;
      if (DOM.mobileInstallBanner) DOM.mobileInstallBanner.style.display = 'none';
      if (DOM.btnInstallHeader) DOM.btnInstallHeader.style.display = 'none';
    } else {
      showToast('Instalação no Celular / Computador', 'Para instalar no celular ou PC, toque no menu do seu navegador (três pontinhos) e selecione "Adicionar à tela de início" ou "Instalar Aplicativo".', 'info');
    }
  }

  if (DOM.btnInstallHeader) {
    DOM.btnInstallHeader.addEventListener('click', triggerInstallPrompt);
  }

  if (DOM.btnBannerInstallAction) {
    DOM.btnBannerInstallAction.addEventListener('click', triggerInstallPrompt);
  }

  if (DOM.btnBannerClose) {
    DOM.btnBannerClose.addEventListener('click', () => {
      if (DOM.mobileInstallBanner) DOM.mobileInstallBanner.style.display = 'none';
    });
  }

  window.addEventListener('appinstalled', () => {
    showToast('Aplicativo Instalado! 🎉', 'SoundVault está pronto para uso como aplicativo autônomo!', 'success');
    if (DOM.mobileInstallBanner) DOM.mobileInstallBanner.style.display = 'none';
    if (DOM.btnInstallHeader) DOM.btnInstallHeader.style.display = 'none';
  });
}

// ==========================================================================
// Carregamento e Renderização do Dashboard de Perfil & Métricas
// ==========================================================================
async function loadUserProfileMetrics() {
  try {
    const res = await fetch('/api/metrics/profile');
    const json = await res.json();

    if (json.success && json.data) {
      const { user, metrics, topDownloadedArtists, badges } = json.data;

      // 1. Header do Perfil
      if (DOM.profileNameDisplay) DOM.profileNameDisplay.textContent = user.name || 'Wellington';
      if (DOM.profileLevelChip) DOM.profileLevelChip.textContent = user.level || 'Audiófilo PRO';
      if (DOM.profileFolderPathDisplay) DOM.profileFolderPathDisplay.textContent = user.storagePath || AppState.musicFolderPath;

      // 2. KPIs
      if (DOM.kpiTotalTracks) DOM.kpiTotalTracks.textContent = metrics.totalTracksDownloaded || 0;
      if (DOM.kpiTotalStorage) {
        DOM.kpiTotalStorage.textContent = metrics.totalStorageGB > 1 
          ? `${metrics.totalStorageGB} GB` 
          : `${metrics.totalStorageMB} MB`;
      }
      if (DOM.kpiAvgStorage) DOM.kpiAvgStorage.textContent = `Média: ${metrics.avgMBPerSong} MB/música`;
      if (DOM.kpiAudioQuality) DOM.kpiAudioQuality.textContent = '320 kbps';
      if (DOM.kpiListeningTime) DOM.kpiListeningTime.textContent = `${metrics.totalListeningMinutes} min`;
      if (DOM.kpiTotalPlays) DOM.kpiTotalPlays.textContent = `${metrics.totalPlays} reproduções`;

      // 3. Top Artistas Baixados com Barras de Progresso
      if (DOM.topDownloadedArtistsList) {
        if (!topDownloadedArtists || topDownloadedArtists.length === 0) {
          DOM.topDownloadedArtistsList.innerHTML = `<div class="empty-mini-state">Nenhum artista baixado ainda. Baixe faixas para ver suas estatísticas!</div>`;
        } else {
          const maxCount = topDownloadedArtists[0].count || 1;
          DOM.topDownloadedArtistsList.innerHTML = topDownloadedArtists.map(item => {
            const pct = Math.round((item.count / maxCount) * 100);
            return `
              <div class="artist-stat-item">
                <div class="artist-stat-header">
                  <span class="artist-stat-name">${item.artist}</span>
                  <span class="artist-stat-count">${item.count} ${item.count === 1 ? 'música' : 'músicas'} (${pct}%)</span>
                </div>
                <div class="artist-stat-bar-bg">
                  <div class="artist-stat-bar-fill" style="width: ${pct}%;"></div>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      // 4. Badges & Conquistas de Audiófilo
      if (DOM.profileBadgesGrid && badges) {
        DOM.profileBadgesGrid.innerHTML = badges.map(b => {
          return `
            <div class="badge-card ${b.unlocked ? 'unlocked' : ''}">
              <div class="badge-icon-holder">
                <i data-lucide="${b.icon || 'award'}"></i>
              </div>
              <div class="badge-info">
                <span class="badge-name">${b.name}</span>
                <span class="badge-desc">${b.description}</span>
                <span class="badge-status-tag">${b.unlocked ? '✓ Desbloqueado' : `${b.progress}% Concluído`}</span>
              </div>
            </div>
          `;
        }).join('');
      }

      refreshIcons(DOM.metricsSection);
    }
  } catch (err) {
    console.error('Erro ao carregar métricas de perfil:', err);
    showToast('Erro', 'Não foi possível carregar as métricas.', 'error');
  }
}

// ==========================================================================
// Fase 16: MÓDULO DO EQUALIZADOR GRÁFICO DE 10 BANDAS (Web Audio API)
// ==========================================================================

const EQ_FREQUENCIES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

const EQ_PRESETS = {
  flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  bass_boost: [6, 5.5, 4, 2, 0, 0, 0, 0, 0, 0],
  rock: [4.5, 3.5, 2, 0.5, -1, 0, 2, 3.5, 4.5, 5],
  metal: [5, 4, 1.5, 0, -2, 0, 2.5, 4, 5, 5.5],
  pop: [-1.5, -1, 0, 2, 4, 4, 2, 0.5, -1, -1.5],
  jazz: [3, 2, 1, 2, -1.5, -1.5, 0, 1.5, 2.5, 3],
  electronic: [5, 4.5, 2, 0, -2, 2, 1, 2.5, 4, 4.5],
  classical: [4, 3, 2, 1.5, -1, -1, 0, 2, 3, 3.5],
  vocal: [-2, -2, -1, 1.5, 4, 4.5, 3, 1, -1, -2]
};

let audioCtx = null;
let sourceNode = null;
let preampNode = null;
let eqFilterNodes = [];
let analyserNode = null;
let faderNode = null;
let visualizerAnimationId = null;

/**
 * Inicializa a cadeia de áudio Web Audio API
 */
function initWebAudio() {
  if (audioCtx) return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();

    // Source da tag HTML5 audio
    sourceNode = audioCtx.createMediaElementSource(DOM.audioElement);

    // Preamp Gain Node
    preampNode = audioCtx.createGain();
    preampNode.gain.value = 1.0; // 0 dB

    // Analyser Node para o visualizador
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 128;

    // Fader Gain Node para Crossfade Suave
    faderNode = audioCtx.createGain();
    faderNode.gain.value = 1.0;

    // Criação dos 10 filtros Biquad
    eqFilterNodes = EQ_FREQUENCIES.map((freq, idx) => {
      const filter = audioCtx.createBiquadFilter();
      if (idx === 0) {
        filter.type = 'lowshelf';
      } else if (idx === EQ_FREQUENCIES.length - 1) {
        filter.type = 'highshelf';
      } else {
        filter.type = 'peaking';
        filter.Q.value = 1.4;
      }
      filter.frequency.value = freq;
      filter.gain.value = AppState.equalizer.bands[idx] || 0;
      return filter;
    });

    // Encadeamento: source -> preamp -> filter0 -> ... -> filter9 -> analyser -> fader -> destination
    let currentNode = sourceNode;
    currentNode.connect(preampNode);
    currentNode = preampNode;

    eqFilterNodes.forEach(filter => {
      currentNode.connect(filter);
      currentNode = filter;
    });

    currentNode.connect(analyserNode);
    analyserNode.connect(faderNode);
    faderNode.connect(audioCtx.destination);

    console.log('[Equalizer] Web Audio API conectado com 10 bandas, analisador e fader de crossfade.');
  } catch (err) {
    console.warn('[Equalizer] Erro ao conectar Web Audio API:', err.message);
  }
}

/**
 * Executa transição suave com crossfade ao trocar de faixas
 * @param {Function} switchAction Função que define o novo src e dispara o play
 */
function executeCrossfadeTransition(switchAction) {
  const duration = AppState.crossfade?.duration || 0;
  if (!faderNode || !audioCtx || duration <= 0 || !AppState.isPlaying) {
    switchAction();
    return;
  }

  try {
    const halfDuration = duration / 2;
    const now = audioCtx.currentTime;
    faderNode.gain.cancelScheduledValues(now);
    faderNode.gain.setValueAtTime(faderNode.gain.value, now);
    faderNode.gain.linearRampToValueAtTime(0.001, now + halfDuration);

    setTimeout(() => {
      switchAction();
      if (faderNode && audioCtx) {
        const resumeNow = audioCtx.currentTime;
        faderNode.gain.cancelScheduledValues(resumeNow);
        faderNode.gain.setValueAtTime(0.001, resumeNow);
        faderNode.gain.linearRampToValueAtTime(1.0, resumeNow + halfDuration);
      }
    }, halfDuration * 1000);
  } catch (err) {
    console.warn('[Crossfade] Erro ao aplicar rampa de volume:', err.message);
    switchAction();
  }
}

/**
 * Configura os listeners de interface do Equalizador
 */
function initEqualizerUI() {
  // Slider de Crossfade
  if (DOM.eqCrossfadeSlider) {
    DOM.eqCrossfadeSlider.value = AppState.crossfade.duration;
    if (DOM.eqCrossfadeValueBadge) {
      DOM.eqCrossfadeValueBadge.textContent = `${AppState.crossfade.duration}s`;
    }
    DOM.eqCrossfadeSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      AppState.crossfade.duration = val;
      if (DOM.eqCrossfadeValueBadge) {
        DOM.eqCrossfadeValueBadge.textContent = `${val}s`;
      }
      localStorage.setItem('soundvault_crossfade_duration', String(val));
    });
  }

  // Seletor de Formato Padrão de Download
  if (DOM.eqDefaultFormatSelect) {
    const currentPref = `${AppState.downloadPreferences.format}:${AppState.downloadPreferences.bitrate}`;
    DOM.eqDefaultFormatSelect.value = currentPref;
    DOM.eqDefaultFormatSelect.addEventListener('change', (e) => {
      const [fmt, bit] = e.target.value.split(':');
      AppState.downloadPreferences.format = fmt;
      AppState.downloadPreferences.bitrate = bit;
      localStorage.setItem('soundvault_download_format', fmt);
      localStorage.setItem('soundvault_download_bitrate', bit);
      showToast('Formato Atualizado', `Padrão de download definido para ${fmt.toUpperCase()} (${bit}).`, 'success');
    });
  }

  // Pre-amp slider
  if (DOM.eqPreampSlider) {
    DOM.eqPreampSlider.addEventListener('input', (e) => {
      const db = parseFloat(e.target.value);
      setEqualizerPreamp(db);
    });
  }

  // Sliders de bandas
  const bandSliders = document.querySelectorAll('#eqBandsGroup .eq-vertical-slider');
  bandSliders.forEach(slider => {
    slider.addEventListener('input', (e) => {
      const bandIdx = parseInt(e.target.getAttribute('data-band'), 10);
      const db = parseFloat(e.target.value);
      setEqualizerBand(bandIdx, db);

      // Marca preset como custom
      document.querySelectorAll('.eq-preset-chip').forEach(c => c.classList.remove('active'));
      AppState.equalizer.preset = 'custom';
    });
  });

  // Presets
  const presetChips = document.querySelectorAll('.eq-preset-chip');
  presetChips.forEach(chip => {
    chip.addEventListener('click', () => {
      const preset = chip.getAttribute('data-preset');
      applyEqualizerPreset(preset);
    });
  });
}

function setEqualizerPreamp(db) {
  initWebAudio();
  AppState.equalizer.preamp = db;
  if (DOM.preampDbValue) {
    DOM.preampDbValue.textContent = `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
  }
  if (preampNode && audioCtx) {
    const gainValue = Math.pow(10, db / 20);
    preampNode.gain.setValueAtTime(gainValue, audioCtx.currentTime);
  }
}

function setEqualizerBand(index, db) {
  initWebAudio();
  if (index < 0 || index >= eqFilterNodes.length) return;

  AppState.equalizer.bands[index] = db;
  const valDisplay = document.getElementById(`bandVal${index}`);
  if (valDisplay) {
    valDisplay.textContent = `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
  }

  if (eqFilterNodes[index] && audioCtx && AppState.equalizer.enabled) {
    eqFilterNodes[index].gain.setValueAtTime(db, audioCtx.currentTime);
  }
}

function applyEqualizerPreset(presetName) {
  const gains = EQ_PRESETS[presetName] || EQ_PRESETS.flat;
  AppState.equalizer.preset = presetName;

  document.querySelectorAll('.eq-preset-chip').forEach(c => {
    if (c.getAttribute('data-preset') === presetName) {
      c.classList.add('active');
    } else {
      c.classList.remove('active');
    }
  });

  gains.forEach((db, idx) => {
    const slider = document.querySelector(`#eqBandsGroup .eq-vertical-slider[data-band="${idx}"]`);
    if (slider) slider.value = db;
    setEqualizerBand(idx, db);
  });

  if (presetName === 'flat') {
    if (DOM.eqPreampSlider) DOM.eqPreampSlider.value = 0;
    setEqualizerPreamp(0);
  }

  showToast('Preset Aplicado', `Equalizador configurado para "${presetName.replace('_', ' ').toUpperCase()}".`, 'info');
}

function toggleEqualizerBypass(enabled) {
  initWebAudio();
  AppState.equalizer.enabled = enabled;

  if (DOM.eqToggleStatus) {
    DOM.eqToggleStatus.textContent = enabled ? 'EQ ATIVO' : 'BYPASS (DESLIGADO)';
    DOM.eqToggleStatus.style.color = enabled ? 'var(--primary-light)' : 'var(--text-muted)';
  }

  if (DOM.btnOpenEqualizer) {
    DOM.btnOpenEqualizer.classList.toggle('active', enabled);
  }

  eqFilterNodes.forEach((node, idx) => {
    if (node && audioCtx) {
      const targetGain = enabled ? (AppState.equalizer.bands[idx] || 0) : 0;
      node.gain.setValueAtTime(targetGain, audioCtx.currentTime);
    }
  });

  if (preampNode && audioCtx) {
    const targetPreamp = enabled ? Math.pow(10, AppState.equalizer.preamp / 20) : 1.0;
    preampNode.gain.setValueAtTime(targetPreamp, audioCtx.currentTime);
  }
}

function openEqualizerModal() {
  initWebAudio();
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  if (DOM.equalizerModal) {
    DOM.equalizerModal.style.display = 'flex';
    startEqualizerVisualizer();
  }
}

function closeEqualizerModal() {
  if (DOM.equalizerModal) {
    DOM.equalizerModal.style.display = 'none';
  }
  if (visualizerAnimationId) {
    cancelAnimationFrame(visualizerAnimationId);
    visualizerAnimationId = null;
  }
}

function startEqualizerVisualizer() {
  if (!DOM.eqVisualizerCanvas || !analyserNode) return;
  const canvas = DOM.eqVisualizerCanvas;
  const ctx = canvas.getContext('2d');
  const bufferLength = analyserNode.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  function draw() {
    visualizerAnimationId = requestAnimationFrame(draw);

    analyserNode.getByteFrequencyData(dataArray);

    ctx.fillStyle = '#0d0f1a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 2.2;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = (dataArray[i] / 255) * canvas.height * 0.9;

      // Gradiente neon roxo/rosa
      const grad = ctx.createLinearGradient(0, canvas.height, 0, canvas.height - barHeight);
      grad.addColorStop(0, '#8b5cf6');
      grad.addColorStop(0.5, '#ec4899');
      grad.addColorStop(1, '#60a5fa');

      ctx.fillStyle = grad;
      ctx.fillRect(x, canvas.height - barHeight, barWidth - 2, barHeight);

      x += barWidth;
    }
  }

  if (visualizerAnimationId) {
    cancelAnimationFrame(visualizerAnimationId);
  }
  draw();
}

// ==========================================================================
// Fase 16: MÓDULO DE GERENCIAMENTO DE PLAYLISTS LOCAIS
// ==========================================================================

const PLAYLIST_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #3b82f6 0%, #06b6d4 100%)',
  'linear-gradient(135deg, #10b981 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
  'linear-gradient(135deg, #14b8a6 0%, #10b981 100%)',
  'linear-gradient(135deg, #f43f5e 0%, #fb923c 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)'
];

let selectedPlaylistGradient = PLAYLIST_GRADIENTS[0];

/**
 * Carrega a lista de playlists do backend
 */
async function loadUserPlaylists() {
  try {
    const res = await fetch('/api/playlists');
    const json = await res.json();

    if (json.success && Array.isArray(json.data)) {
      AppState.userPlaylists = json.data;
      if (DOM.playlistsCountBadge) {
        DOM.playlistsCountBadge.textContent = AppState.userPlaylists.length;
      }
      renderPlaylistsGrid(AppState.userPlaylists);
    }
  } catch (err) {
    console.error('Erro ao carregar playlists:', err);
  }
}

/**
 * Renderiza a grade de cards de playlists
 */
function renderPlaylistsGrid(playlists) {
  if (!DOM.playlistsGrid) return;
  DOM.playlistsGrid.innerHTML = '';

  if (!playlists || playlists.length === 0) {
    if (DOM.emptyPlaylistsState) DOM.emptyPlaylistsState.style.display = 'block';
    DOM.playlistsGrid.style.display = 'none';
    return;
  }

  if (DOM.emptyPlaylistsState) DOM.emptyPlaylistsState.style.display = 'none';
  DOM.playlistsGrid.style.display = 'grid';

  playlists.forEach(pl => {
    const card = document.createElement('div');
    card.className = 'playlist-card';
    card.id = `plCard-${pl.id}`;

    // Monta mosaico de até 4 capas ou ícone
    let coverHtml = '';
    if (pl.sampleCovers && pl.sampleCovers.length >= 4) {
      coverHtml = `
        <div class="playlist-card-mosaic">
          ${pl.sampleCovers.map(src => `<img src="${src}" class="playlist-mosaic-img" alt="Capa">`).join('')}
        </div>
      `;
    } else if (pl.sampleCovers && pl.sampleCovers.length > 0) {
      coverHtml = `<img src="${pl.sampleCovers[0]}" class="playlist-mosaic-img" style="width:100%;height:100%;object-fit:cover;" alt="Capa">`;
    } else {
      coverHtml = `<i data-lucide="${pl.icon || 'disc-3'}" class="playlist-card-icon"></i>`;
    }

    card.innerHTML = `
      <div class="playlist-card-cover" style="background: ${pl.gradient || PLAYLIST_GRADIENTS[0]};">
        ${coverHtml}
        <button class="playlist-card-play-overlay" title="Tocar Playlist" data-action="play-pl" data-id="${pl.id}">
          <i data-lucide="play"></i>
        </button>
      </div>
      <h3 class="playlist-card-title" title="${pl.name}">${pl.name}</h3>
      <p class="playlist-card-desc">${pl.description || 'Playlist de músicas selecionadas'}</p>
      <div class="playlist-card-meta">
        <span><i data-lucide="music-2"></i> ${pl.totalTracks} ${pl.totalTracks === 1 ? 'música' : 'músicas'}</span>
        <span>${pl.totalDurationFormatted || '0 min'}</span>
      </div>
    `;

    // Clique no card abre os detalhes
    card.addEventListener('click', (e) => {
      if (e.target.closest('[data-action="play-pl"]')) {
        e.stopPropagation();
        playPlaylist(pl.id, false);
      } else {
        openPlaylistDetail(pl.id);
      }
    });

    DOM.playlistsGrid.appendChild(card);
  });

  refreshIcons(DOM.playlistsGrid);
}

/**
 * Abre a visualização detalhada de uma playlist
 */
async function openPlaylistDetail(playlistId) {
  try {
    const res = await fetch(`/api/playlists/${playlistId}`);
    const json = await res.json();

    if (!json.success || !json.data) {
      throw new Error(json.error || 'Não foi possível abrir a playlist.');
    }

    const pl = json.data;
    AppState.activePlaylist = pl;

    if (DOM.playlistsListView) DOM.playlistsListView.style.display = 'none';
    if (DOM.playlistDetailView) DOM.playlistDetailView.style.display = 'block';

    if (DOM.playlistHeroTitle) DOM.playlistHeroTitle.textContent = pl.name;
    if (DOM.playlistHeroDesc) DOM.playlistHeroDesc.textContent = pl.description || 'Sem descrição informada.';
    if (DOM.playlistHeroTracksCount) DOM.playlistHeroTracksCount.textContent = pl.totalTracks || 0;
    if (DOM.playlistHeroDuration) DOM.playlistHeroDuration.textContent = pl.totalDurationFormatted || '0 min';

    if (DOM.playlistHeroCover) {
      DOM.playlistHeroCover.style.background = pl.gradient || PLAYLIST_GRADIENTS[0];
      if (pl.tracks && pl.tracks.length > 0 && (pl.tracks[0].cover || pl.tracks[0].albumCover)) {
        const coverSrc = pl.tracks[0].cover || pl.tracks[0].albumCover;
        DOM.playlistHeroCover.innerHTML = `<img src="${coverSrc}" style="width:100%;height:100%;object-fit:cover;" alt="Capa">`;
      } else {
        DOM.playlistHeroCover.innerHTML = `<i data-lucide="${pl.icon || 'disc-3'}" style="font-size: 3.5rem;"></i>`;
      }
    }

    if (DOM.btnDeletePlaylist) {
      DOM.btnDeletePlaylist.style.display = pl.isSystem ? 'none' : 'inline-flex';
    }

    renderPlaylistTracksList(pl.tracks || []);
    refreshIcons(DOM.playlistDetailView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error('Erro ao abrir playlist:', err);
    showToast('Erro', err.message, 'error');
  }
}

function showPlaylistsListView() {
  if (DOM.playlistDetailView) DOM.playlistDetailView.style.display = 'none';
  if (DOM.playlistsListView) DOM.playlistsListView.style.display = 'block';
  AppState.activePlaylist = null;
  loadUserPlaylists();
}

/**
 * Renderiza a lista de faixas da playlist ativa
 */
function renderPlaylistTracksList(tracks) {
  if (!DOM.playlistTracksList) return;
  DOM.playlistTracksList.innerHTML = '';

  if (!tracks || tracks.length === 0) {
    DOM.playlistTracksList.innerHTML = `
      <div class="empty-mini-state" style="padding: 30px;">
        <i data-lucide="music" style="margin-bottom: 8px; font-size: 2rem;"></i>
        <p>Nenhuma música adicionada nesta playlist ainda.</p>
        <p style="font-size: 0.78rem; color: var(--text-muted); margin-top: 4px;">Navegue pela aba "Explorar" ou "Músicas Salvas" e clique em "Playlist" para adicionar músicas.</p>
      </div>
    `;
    refreshIcons(DOM.playlistTracksList);
    return;
  }

  tracks.forEach((track, index) => {
    const row = document.createElement('div');
    row.className = 'playlist-track-row';

    const isPlayingThis = AppState.currentTrack && (AppState.currentTrack.id === track.id || AppState.currentTrack.previewUrl === track.previewUrl);
    if (isPlayingThis) row.classList.add('active-playing');

    const coverSrc = track.cover || track.coverMedium || track.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100&q=80';

    row.innerHTML = `
      <div class="playlist-track-left">
        <span class="playlist-track-index">${index + 1}</span>
        <img src="${coverSrc}" class="playlist-track-thumb" alt="${track.title}">
        <div class="playlist-track-info">
          <span class="playlist-track-title">${track.title}</span>
          <span class="playlist-track-artist">${track.artist}</span>
        </div>
      </div>
      <div class="playlist-track-actions">
        <button class="btn-pl-track-play" title="Tocar música">
          <i data-lucide="${isPlayingThis && AppState.isPlaying ? 'pause' : 'play'}"></i>
        </button>
        <button class="btn-pl-track-remove" title="Remover da playlist">
          <i data-lucide="x"></i>
        </button>
      </div>
    `;

    // Tocar faixa individual
    const playBtn = row.querySelector('.btn-pl-track-play');
    playBtn.addEventListener('click', () => {
      AppState.trackList = AppState.activePlaylist.tracks;
      AppState.currentTrackIndex = index;
      playTrack(track);
      renderPlaylistTracksList(AppState.activePlaylist.tracks);
    });

    // Remover da playlist
    const removeBtn = row.querySelector('.btn-pl-track-remove');
    removeBtn.addEventListener('click', async () => {
      await removeTrackFromCurrentPlaylist(index);
    });

    DOM.playlistTracksList.appendChild(row);
  });

  refreshIcons(DOM.playlistTracksList);
}

/**
 * Toca a playlist inteira em sequência ou modo aleatório
 */
function playCurrentActivePlaylist(isShuffle = false) {
  if (!AppState.activePlaylist || !AppState.activePlaylist.tracks || AppState.activePlaylist.tracks.length === 0) {
    showToast('Aviso', 'Esta playlist está vazia.', 'warning');
    return;
  }
  playPlaylist(AppState.activePlaylist.id, isShuffle);
}

async function playPlaylist(playlistId, isShuffle = false) {
  try {
    const res = await fetch(`/api/playlists/${playlistId}`);
    const json = await res.json();
    if (!json.success || !json.data) return;

    let tracks = [...(json.data.tracks || [])];
    if (tracks.length === 0) {
      showToast('Aviso', 'A playlist está vazia.', 'warning');
      return;
    }

    if (isShuffle) {
      // Fisher-Yates shuffle
      for (let i = tracks.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [tracks[i], tracks[j]] = [tracks[j], tracks[i]];
      }
    }

    AppState.trackList = tracks;
    AppState.currentTrackIndex = 0;
    playTrack(tracks[0]);

    showToast('Tocando Playlist 🎶', `${json.data.name} (${tracks.length} músicas)${isShuffle ? ' [Modo Aleatório]' : ''}`, 'success');
  } catch (err) {
    console.error('Erro ao tocar playlist:', err);
  }
}

/**
 * Remove música da playlist ativa
 */
async function removeTrackFromCurrentPlaylist(trackIndex) {
  if (!AppState.activePlaylist) return;
  try {
    const res = await fetch(`/api/playlists/${AppState.activePlaylist.id}/tracks/${trackIndex}`, {
      method: 'DELETE'
    });
    const json = await res.json();
    if (json.success && json.data) {
      AppState.activePlaylist = json.data;
      if (DOM.playlistHeroTracksCount) DOM.playlistHeroTracksCount.textContent = json.data.totalTracks || json.data.tracks?.length || 0;
      renderPlaylistTracksList(json.data.tracks || []);
      showToast('Música Removida', 'A faixa foi removida da playlist.', 'info');
      loadUserPlaylists();
    }
  } catch (err) {
    showToast('Erro', 'Não foi possível remover a música.', 'error');
  }
}

/**
 * Modal de Criação / Edição de Playlist
 */
function openCreatePlaylistModal(existingPlaylist = null) {
  if (!DOM.playlistModal) return;

  if (DOM.playlistForm) DOM.playlistForm.reset();

  if (existingPlaylist) {
    if (DOM.playlistModalTitle) DOM.playlistModalTitle.textContent = 'Editar Playlist';
    if (DOM.playlistFormId) DOM.playlistFormId.value = existingPlaylist.id;
    if (DOM.playlistFormName) DOM.playlistFormName.value = existingPlaylist.name;
    if (DOM.playlistFormDesc) DOM.playlistFormDesc.value = existingPlaylist.description || '';
    selectedPlaylistGradient = existingPlaylist.gradient || PLAYLIST_GRADIENTS[0];
    if (DOM.btnSavePlaylistText) DOM.btnSavePlaylistText.textContent = 'Salvar Alterações';
  } else {
    if (DOM.playlistModalTitle) DOM.playlistModalTitle.textContent = 'Nova Playlist';
    if (DOM.playlistFormId) DOM.playlistFormId.value = '';
    selectedPlaylistGradient = PLAYLIST_GRADIENTS[Math.floor(Math.random() * PLAYLIST_GRADIENTS.length)];
    if (DOM.btnSavePlaylistText) DOM.btnSavePlaylistText.textContent = 'Criar Playlist';
  }

  // Renderiza picker de gradientes
  if (DOM.gradientPickerOptions) {
    DOM.gradientPickerOptions.innerHTML = PLAYLIST_GRADIENTS.map((grad, i) => `
      <div 
        class="gradient-choice-pill ${grad === selectedPlaylistGradient ? 'active' : ''}" 
        style="background: ${grad};" 
        data-gradient="${grad}"
      ></div>
    `).join('');

    DOM.gradientPickerOptions.querySelectorAll('.gradient-choice-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        DOM.gradientPickerOptions.querySelectorAll('.gradient-choice-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedPlaylistGradient = pill.getAttribute('data-gradient');
      });
    });
  }

  DOM.playlistModal.style.display = 'flex';
  if (DOM.playlistFormName) DOM.playlistFormName.focus();
}

function closePlaylistModal() {
  if (DOM.playlistModal) DOM.playlistModal.style.display = 'none';
}

async function handlePlaylistFormSubmit(e) {
  e.preventDefault();
  const id = DOM.playlistFormId?.value;
  const name = DOM.playlistFormName?.value?.trim();
  const description = DOM.playlistFormDesc?.value?.trim();

  if (!name) {
    showToast('Aviso', 'O nome da playlist é obrigatório.', 'warning');
    return;
  }

  try {
    let res;
    if (id) {
      // Atualização
      res = await fetch(`/api/playlists/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, gradient: selectedPlaylistGradient })
      });
    } else {
      // Criação
      res = await fetch('/api/playlists', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, gradient: selectedPlaylistGradient })
      });
    }

    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    closePlaylistModal();
    showToast('Sucesso! 🎉', `Playlist "${name}" salva com sucesso!`, 'success');
    await loadUserPlaylists();

    if (id && AppState.activePlaylist && AppState.activePlaylist.id === id) {
      openPlaylistDetail(id);
    }
  } catch (err) {
    showToast('Erro', err.message, 'error');
  }
}

async function handleDeleteCurrentPlaylist() {
  if (!AppState.activePlaylist) return;
  const pl = AppState.activePlaylist;
  if (confirm(`Tem certeza que deseja excluir a playlist "${pl.name}"?`)) {
    try {
      const res = await fetch(`/api/playlists/${pl.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        showToast('Playlist Excluída', `"${pl.name}" foi removida.`, 'info');
        showPlaylistsListView();
      } else {
        throw new Error(json.error);
      }
    } catch (err) {
      showToast('Erro', err.message, 'error');
    }
  }
}

/**
 * Modal Adicionar Faixa à Playlist
 */
function openAddToPlaylistModal(track) {
  if (!DOM.addToPlaylistModal || !track) return;
  AppState.selectedTrackForPlaylist = track;

  if (DOM.addToTrackTitle) DOM.addToTrackTitle.textContent = track.title;
  if (DOM.addToTrackArtist) DOM.addToTrackArtist.textContent = track.artist;
  if (DOM.addToTrackCover) DOM.addToTrackCover.src = track.cover || track.coverMedium || track.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100&q=80';

  if (DOM.addToPlaylistsList) {
    if (!AppState.userPlaylists || AppState.userPlaylists.length === 0) {
      DOM.addToPlaylistsList.innerHTML = `<div class="empty-mini-state">Nenhuma playlist criada ainda.</div>`;
    } else {
      DOM.addToPlaylistsList.innerHTML = AppState.userPlaylists.map(pl => `
        <div class="add-to-pl-item" data-id="${pl.id}">
          <div class="add-to-pl-left">
            <div class="add-to-pl-icon" style="background: ${pl.gradient || PLAYLIST_GRADIENTS[0]};">
              <i data-lucide="${pl.icon || 'music'}"></i>
            </div>
            <div>
              <div class="add-to-pl-name">${pl.name}</div>
              <div class="add-to-pl-count">${pl.totalTracks} ${pl.totalTracks === 1 ? 'música' : 'músicas'}</div>
            </div>
          </div>
          <i data-lucide="plus" style="color: var(--primary-light);"></i>
        </div>
      `).join('');

      DOM.addToPlaylistsList.querySelectorAll('.add-to-pl-item').forEach(item => {
        item.addEventListener('click', () => {
          const plId = item.getAttribute('data-id');
          addTrackToSelectedPlaylist(plId);
        });
      });
      refreshIcons(DOM.addToPlaylistsList);
    }
  }

  DOM.addToPlaylistModal.style.display = 'flex';
}

function closeAddToPlaylistModal() {
  if (DOM.addToPlaylistModal) DOM.addToPlaylistModal.style.display = 'none';
  AppState.selectedTrackForPlaylist = null;
}

async function addTrackToSelectedPlaylist(playlistId) {
  if (!AppState.selectedTrackForPlaylist) return;
  const track = AppState.selectedTrackForPlaylist;

  try {
    const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(track)
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    closeAddToPlaylistModal();
    showToast('Música Adicionada! 🎵', `"${track.title}" adicionada à playlist com sucesso.`, 'success');
    await loadUserPlaylists();
  } catch (err) {
    showToast('Aviso', err.message, 'warning');
  }
}

/**
 * Exporta playlist nos formatos .m3u ou .json
 */
function exportCurrentPlaylist(format = 'm3u') {
  if (!AppState.activePlaylist) return;
  const url = `/api/playlists/${AppState.activePlaylist.id}/export?format=${format}`;
  window.open(url, '_blank');
  showToast('Download Iniciado 📥', `Exportando "${AppState.activePlaylist.name}" como .${format}...`, 'info');
}

/**
 * Importa playlist a partir de arquivo selecionado (.m3u / .json)
 */
async function handlePlaylistFileSelected(e) {
  const file = e.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (event) => {
    const content = event.target.result;
    const format = file.name.toLowerCase().endsWith('.json') ? 'json' : 'm3u';
    const name = file.name.replace(/\.[^/.]+$/, '');

    try {
      const res = await fetch('/api/playlists/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, content, format })
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);

      showToast('Playlist Importada! 🎉', `"${json.data.name}" importada com sucesso!`, 'success');
      await loadUserPlaylists();
      openPlaylistDetail(json.data.id);
    } catch (err) {
      showToast('Erro na Importação', err.message, 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}

// ==========================================================================
// Fase 16: MÓDULO DO EDITOR DE TAGS ID3 & METADADOS
// ==========================================================================

function openEditTagsModal(track) {
  if (!DOM.editTagsModal || !track) return;

  const fileName = track.fileName || `${track.artist} - ${track.title}.mp3`;
  if (DOM.editTagsOriginalFileName) DOM.editTagsOriginalFileName.value = fileName;
  if (DOM.editTagsTitle) DOM.editTagsTitle.value = track.title || '';
  if (DOM.editTagsArtist) DOM.editTagsArtist.value = track.artist || '';
  if (DOM.editTagsAlbum) DOM.editTagsAlbum.value = track.album || '';
  if (DOM.editTagsYear) DOM.editTagsYear.value = track.releaseYear || '';
  if (DOM.editTagsGenre) DOM.editTagsGenre.value = track.genre || '';
  
  const cover = track.albumCover || track.albumCoverThumb || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80';
  if (DOM.editTagsCoverUrl) DOM.editTagsCoverUrl.value = cover.includes('unsplash') ? '' : cover;
  if (DOM.editTagsCoverPreview) DOM.editTagsCoverPreview.src = cover;

  if (DOM.editTagsCoverUrl) {
    DOM.editTagsCoverUrl.oninput = (e) => {
      if (DOM.editTagsCoverPreview && e.target.value.trim()) {
        DOM.editTagsCoverPreview.src = e.target.value.trim();
      }
    };
  }

  DOM.editTagsModal.style.display = 'flex';
  if (DOM.editTagsTitle) DOM.editTagsTitle.focus();
}

function closeEditTagsModal() {
  if (DOM.editTagsModal) DOM.editTagsModal.style.display = 'none';
}

async function handleSaveTagsFormSubmit(e) {
  e.preventDefault();
  const oldFileName = DOM.editTagsOriginalFileName?.value;
  const title = DOM.editTagsTitle?.value?.trim();
  const artist = DOM.editTagsArtist?.value?.trim();
  const album = DOM.editTagsAlbum?.value?.trim();
  const year = DOM.editTagsYear?.value?.trim();
  const genre = DOM.editTagsGenre?.value?.trim();
  const coverUrl = DOM.editTagsCoverUrl?.value?.trim();

  if (!title || !artist) {
    showToast('Aviso', 'Título e Artista são obrigatórios.', 'warning');
    return;
  }

  showToast('Salvando Metadados 💾', 'Atualizando tags e sincronizando arquivo em disco...', 'info');

  try {
    const res = await fetch('/api/downloads/tags/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        oldFileName,
        title,
        artist,
        album,
        year,
        genre,
        coverUrl
      })
    });

    const json = await res.json();
    if (!json.success) throw new Error(json.error);

    closeEditTagsModal();
    showToast('Tags Atualizadas! ✨', `"${artist} - ${title}" atualizada com sucesso no computador.`, 'success');

    await loadDownloadedTracksList();
    await loadUserPlaylists();

    // Atualiza modal de informações se estiver aberto
    if (DOM.trackInfoModal && DOM.trackInfoModal.style.display === 'flex' && json.data) {
      openTrackInfoModal(json.data, 'details');
    }
  } catch (err) {
    console.error('Erro ao salvar tags:', err);
    showToast('Erro ao Salvar Tags', err.message, 'error');
  }
}

// ==========================================================================
// Fase 17: MÓDULO DE LISTAGEM DE PESQUISAS POR DISCOGRAFIA E ÁLBUNS
// ==========================================================================

const albumTracksCache = new Map();

/**
 * Busca a discografia oficial completa por álbuns de um artista
 * @param {string|number} artistIdent 
 * @param {string} defaultViewMode 'tracks' ou 'albums'
 */
async function fetchArtistDiscographyAlbums(artistIdent, defaultViewMode = 'tracks') {
  if (!artistIdent) return;

  try {
    const res = await fetch(`/api/artist/discography?name=${encodeURIComponent(artistIdent)}`);
    const json = await res.json();

    if (json.success && json.data) {
      const { albums, stats } = json.data;
      AppState.artistDiscographyAlbums = albums || [];
      AppState.artistDiscographyStats = stats || null;

      // Atualiza badges
      if (DOM.albumsCountTabBadge) {
        DOM.albumsCountTabBadge.textContent = AppState.artistDiscographyAlbums.length;
      }
      if (DOM.discoCountAll) DOM.discoCountAll.textContent = stats?.totalAlbums || AppState.artistDiscographyAlbums.length;
      if (DOM.discoCountStudio) DOM.discoCountStudio.textContent = stats?.studioAlbumsCount || 0;
      if (DOM.discoCountSingles) DOM.discoCountSingles.textContent = stats?.singlesCount || 0;
      if (DOM.discoCountLive) DOM.discoCountLive.textContent = stats?.liveAndCompCount || 0;

      // Exibe barra de alternância de modos se houver álbuns
      if (DOM.resultsViewModeBar && AppState.artistDiscographyAlbums.length > 0) {
        DOM.resultsViewModeBar.style.display = 'flex';
      }

      // Renderiza álbuns no container
      renderDiscographyAlbums();

      // Aplica modo de visão preferido
      setResultsViewMode(defaultViewMode);
      refreshIcons(DOM.resultsSection);
    }
  } catch (err) {
    console.warn('[Discography] Erro ao carregar discografia por álbuns:', err.message);
  }
}

/**
 * Alterna a visualização entre Músicas Mais Tocadas e Discografia por Álbuns
 * @param {'tracks'|'albums'} mode 
 */
function setResultsViewMode(mode = 'tracks') {
  AppState.activeResultsViewMode = mode;

  if (mode === 'albums') {
    if (DOM.btnViewAlbumsMode) DOM.btnViewAlbumsMode.classList.add('active');
    if (DOM.btnViewTracksMode) DOM.btnViewTracksMode.classList.remove('active');

    if (DOM.tracksGrid) DOM.tracksGrid.style.display = 'none';
    if (DOM.tracksSectionHeader) DOM.tracksSectionHeader.style.display = 'none';
    if (DOM.discographyFilterBar) DOM.discographyFilterBar.style.display = 'flex';
    if (DOM.albumsGrid) DOM.albumsGrid.style.display = 'grid';

    renderDiscographyAlbums();
  } else {
    if (DOM.btnViewTracksMode) DOM.btnViewTracksMode.classList.add('active');
    if (DOM.btnViewAlbumsMode) DOM.btnViewAlbumsMode.classList.remove('active');

    if (DOM.albumsGrid) DOM.albumsGrid.style.display = 'none';
    if (DOM.discographyFilterBar) DOM.discographyFilterBar.style.display = 'none';
    if (DOM.tracksGrid) DOM.tracksGrid.style.display = 'grid';
    if (DOM.tracksSectionHeader) DOM.tracksSectionHeader.style.display = 'flex';
  }

  refreshIcons(DOM.resultsSection);
}

/**
 * Renderiza a grade de álbuns da discografia com filtros e ordenação
 */
function renderDiscographyAlbums() {
  if (!DOM.albumsGrid) return;
  DOM.albumsGrid.innerHTML = '';

  let albums = [...AppState.artistDiscographyAlbums];

  // 1. Filtro por Tipo de Lançamento
  const typeFilter = AppState.activeDiscographyTypeFilter || 'all';
  if (typeFilter === 'album') {
    albums = albums.filter(a => a.recordType === 'album');
  } else if (typeFilter === 'single') {
    albums = albums.filter(a => a.recordType === 'single' || a.recordType === 'ep');
  } else if (typeFilter === 'live_comp') {
    albums = albums.filter(a => a.recordType === 'live' || a.recordType === 'compilation');
  }

  // 2. Ordenação
  const sort = AppState.activeDiscographySort || 'year_desc';
  if (sort === 'year_desc') {
    albums.sort((a, b) => (parseInt(b.releaseYear, 10) || 0) - (parseInt(a.releaseYear, 10) || 0));
  } else if (sort === 'year_asc') {
    albums.sort((a, b) => (parseInt(a.releaseYear, 10) || 0) - (parseInt(b.releaseYear, 10) || 0));
  } else if (sort === 'title_asc') {
    albums.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
  } else if (sort === 'tracks_desc') {
    albums.sort((a, b) => (b.trackCount || 0) - (a.trackCount || 0));
  }

  if (albums.length === 0) {
    DOM.albumsGrid.innerHTML = `
      <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-muted);">
        <i data-lucide="disc" style="font-size: 2.5rem; margin-bottom: 10px; opacity: 0.5;"></i>
        <p>Nenhum lançamento encontrado para este filtro de discografia.</p>
      </div>
    `;
    refreshIcons(DOM.albumsGrid);
    return;
  }

  albums.forEach(album => {
    const card = document.createElement('div');
    card.className = 'album-card';
    card.id = `albumCard-${album.id}`;

    const coverSrc = album.cover || album.coverThumb || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80';
    
    // Classes de badge de tipo
    let typeClass = '';
    if (album.recordType === 'single' || album.recordType === 'ep') typeClass = 'type-single';
    else if (album.recordType === 'live') typeClass = 'type-live';
    else if (album.recordType === 'compilation') typeClass = 'type-comp';

    card.innerHTML = `
      <div class="album-card-cover-wrapper">
        <img src="${coverSrc}" class="album-card-cover" alt="${album.title}" loading="lazy">
        <span class="album-year-badge">${album.releaseYear || 'Álbum'}</span>
        <span class="album-type-badge ${typeClass}">${album.recordTypeLabel || 'Álbum'}</span>
        <div class="album-cover-overlay">
          <button class="btn-album-play-overlay" title="Ouvir Álbum Completo">
            <i data-lucide="play"></i>
          </button>
        </div>
      </div>
      
      <div class="album-card-body">
        <h3 class="album-card-title" title="${album.title}">${album.title}</h3>
        <p class="album-card-artist">${album.artist}</p>
        
        <div class="album-card-meta-row">
          <span><i data-lucide="music-2"></i> ${album.trackCount > 0 ? `${album.trackCount} faixas` : 'Álbum Oficial'}</span>
          <span><i data-lucide="disc"></i> ${album.source || 'Deezer / Apple'}</span>
        </div>

        <div class="album-card-actions">
          <button class="btn-album-toggle-tracks" title="Ver lista de faixas do álbum">
            <i data-lucide="list-music"></i>
            <span class="btn-tracks-text">Ver Faixas</span>
          </button>
          <button class="btn-album-download-all" title="Baixar todas as músicas deste álbum">
            <i data-lucide="download"></i>
            <span>Baixar Álbum</span>
          </button>
        </div>
      </div>

      <div class="album-tracks-drawer" id="albumDrawer-${album.id}">
        <!-- Faixas carregadas sob demanda -->
      </div>
    `;

    // Ações
    const playOverlayBtn = card.querySelector('.btn-album-play-overlay');
    playOverlayBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      playFullAlbum(album.id);
    });

    const toggleTracksBtn = card.querySelector('.btn-album-toggle-tracks');
    const drawer = card.querySelector(`#albumDrawer-${album.id}`);
    toggleTracksBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleAlbumTracksDrawer(album.id, drawer, toggleTracksBtn);
    });

    const dlAlbumBtn = card.querySelector('.btn-album-download-all');
    dlAlbumBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      downloadFullAlbum(album.id, album.title);
    });

    DOM.albumsGrid.appendChild(card);
  });

  refreshIcons(DOM.albumsGrid);
}

/**
 * Expande ou recolhe a gaveta de faixas do álbum carregando sob demanda
 */
async function toggleAlbumTracksDrawer(albumId, drawerElem, btnElem) {
  if (!drawerElem) return;

  const isOpen = drawerElem.classList.contains('open');

  if (isOpen) {
    drawerElem.classList.remove('open');
    if (btnElem) {
      btnElem.classList.remove('expanded');
      btnElem.querySelector('.btn-tracks-text').textContent = 'Ver Faixas';
    }
    return;
  }

  // Abre a gaveta
  drawerElem.classList.add('open');
  if (btnElem) {
    btnElem.classList.add('expanded');
    btnElem.querySelector('.btn-tracks-text').textContent = 'Ocultar Faixas';
  }

  // Se já tiver as faixas em cache, não refaz a requisição
  if (albumTracksCache.has(albumId)) {
    renderAlbumTracksInDrawer(albumTracksCache.get(albumId), drawerElem);
    return;
  }

  drawerElem.innerHTML = `
    <div style="text-align:center; padding: 15px; color: var(--text-muted); font-size: 0.78rem;">
      <div class="spinner" style="margin: 0 auto 6px; width: 18px; height: 18px;"></div>
      <span>Carregando faixas do álbum...</span>
    </div>
  `;

  try {
    const res = await fetch(`/api/album/${albumId}/tracks`);
    const json = await res.json();

    if (!json.success || !json.data || !json.data.tracks) {
      throw new Error(json.error || 'Faixas indisponíveis');
    }

    const albumData = json.data;
    albumTracksCache.set(albumId, albumData);
    renderAlbumTracksInDrawer(albumData, drawerElem);
  } catch (err) {
    drawerElem.innerHTML = `<p style="color: var(--danger); text-align: center; font-size: 0.78rem; padding: 10px;">Não foi possível carregar as faixas.</p>`;
  }
}

/**
 * Renderiza as faixas na gaveta do álbum
 */
function renderAlbumTracksInDrawer(albumData, drawerElem) {
  if (!drawerElem || !albumData || !albumData.tracks) return;

  drawerElem.innerHTML = albumData.tracks.map((track, idx) => {
    const isPlayingThis = AppState.currentTrack && (AppState.currentTrack.id === track.id || AppState.currentTrack.previewUrl === track.previewUrl);
    const isDownloaded = isTrackDownloaded(track);

    return `
      <div class="album-track-item" data-track-index="${idx}">
        <div class="album-track-item-left">
          <span class="album-track-pos">${track.trackPosition || (idx + 1)}</span>
          <span class="album-track-title" title="${track.title}">${track.title}</span>
        </div>
        <div class="album-track-item-right">
          <span class="album-track-duration">${track.durationFormatted}</span>
          <button class="btn-mini-play-track" title="Tocar faixa" data-action="play-track">
            <i data-lucide="${isPlayingThis && AppState.isPlaying ? 'pause' : 'play'}"></i>
          </button>
          <button class="btn-mini-dl-track" title="Baixar faixa" data-action="dl-track">
            <i data-lucide="${isDownloaded ? 'check-circle' : 'download'}"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // Listeners das faixas na gaveta
  drawerElem.querySelectorAll('.album-track-item').forEach((itemElem, idx) => {
    const track = albumData.tracks[idx];

    // Clique no play
    const playBtn = itemElem.querySelector('[data-action="play-track"]');
    if (playBtn) {
      playBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        AppState.trackList = albumData.tracks;
        AppState.currentTrackIndex = idx;
        playTrack(track);
        renderAlbumTracksInDrawer(albumData, drawerElem);
      });
    }

    // Clique no download
    const dlBtn = itemElem.querySelector('[data-action="dl-track"]');
    if (dlBtn) {
      dlBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        startAutoDownload(track);
      });
    }

    // Clique no item da faixa
    itemElem.addEventListener('click', () => {
      AppState.trackList = albumData.tracks;
      AppState.currentTrackIndex = idx;
      playTrack(track);
      renderAlbumTracksInDrawer(albumData, drawerElem);
    });
  });

  refreshIcons(drawerElem);
}

/**
 * Toca o álbum completo sequencialmente a partir da 1ª faixa
 */
async function playFullAlbum(albumId) {
  try {
    let albumData = albumTracksCache.get(albumId);
    if (!albumData) {
      showToast('Carregando Álbum', 'Buscando faixas para reprodução...', 'info');
      const res = await fetch(`/api/album/${albumId}/tracks`);
      const json = await res.json();
      if (!json.success || !json.data) throw new Error(json.error);
      albumData = json.data;
      albumTracksCache.set(albumId, albumData);
    }

    if (!albumData.tracks || albumData.tracks.length === 0) {
      showToast('Aviso', 'Este álbum não possui faixas disponíveis.', 'warning');
      return;
    }

    AppState.trackList = albumData.tracks;
    AppState.currentTrackIndex = 0;
    playTrack(albumData.tracks[0]);

    showToast('Reproduzindo Álbum 💿', `"${albumData.title}" (${albumData.tracks.length} músicas)`, 'success');
  } catch (err) {
    showToast('Erro ao Tocar Álbum', err.message, 'error');
  }
}

/**
 * Baixa todas as músicas do álbum completo em lote
 */
async function downloadFullAlbum(albumId, albumTitle = 'Álbum') {
  try {
    let albumData = albumTracksCache.get(albumId);
    if (!albumData) {
      showToast('Enfileirando Álbum 🚀', `Obtendo faixas de "${albumTitle}" para download...`, 'info');
      const res = await fetch(`/api/album/${albumId}/tracks`);
      const json = await res.json();
      if (!json.success || !json.data) throw new Error(json.error);
      albumData = json.data;
      albumTracksCache.set(albumId, albumData);
    }

    const tracks = albumData.tracks || [];
    if (tracks.length === 0) {
      showToast('Aviso', 'Nenhuma faixa encontrada no álbum.', 'warning');
      return;
    }

    const pendingTracks = tracks.filter(t => !isTrackDownloaded(t) && !AppState.activeDownloads.has(t.id));

    if (pendingTracks.length === 0) {
      showToast('Tudo Baixado! 🎉', `Todas as músicas de "${albumData.title}" já estão salvas no seu computador.`, 'info');
      return;
    }

    showToast('Baixando Álbum Completo 📥', `Enfileirando ${pendingTracks.length} faixas de "${albumData.title}" para ${AppState.musicFolderPath}...`, 'success');
    updateTrafficUI(2, pendingTracks.length);

    const promises = pendingTracks.map(t => startAutoDownload(t).catch(() => null));
    await Promise.allSettled(promises);

    updateTrafficUI(0, 0);
    showToast('Álbum Completo Salvo! 🎉', `Todas as músicas de "${albumData.title}" foram processadas com sucesso!`, 'success');
  } catch (err) {
    showToast('Erro no Download do Álbum', err.message, 'error');
  }
}

// ==========================================================================
// Fase 18: PARSER DE LETRAS SINCRONIZADAS (.LRC) & MODO KARAOKÊ
// ==========================================================================

/**
 * Converte texto no formato LRC com timestamps [mm:ss.xx] em array ordenado
 * @param {string} lrcText 
 * @returns {Array<{ time: number, text: string }>}
 */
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

/**
 * Abre o modal de Karaokê e sincroniza as letras em tempo real
 */
async function openKaraokeModal(targetTrack = null) {
  const track = targetTrack || AppState.currentTrack;
  if (!track) {
    showToast('Aviso', 'Selecione ou toque uma música para abrir o Modo Karaokê.', 'warning');
    return;
  }

  AppState.karaoke.isOpen = true;
  AppState.karaoke.track = track;

  if (DOM.karaokeModal) DOM.karaokeModal.style.display = 'flex';

  const coverSrc = track.albumCover || track.albumCoverThumb || track.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80';
  if (DOM.karaokeCoverThumb) DOM.karaokeCoverThumb.src = coverSrc;
  if (DOM.karaokeTrackTitle) DOM.karaokeTrackTitle.textContent = track.title;
  if (DOM.karaokeTrackArtist) DOM.karaokeTrackArtist.textContent = track.artist;
  if (DOM.karaokeBgBlur) DOM.karaokeBgBlur.style.backgroundImage = `url('${coverSrc}')`;

  await loadKaraokeForTrack(track);
}

function closeKaraokeModal() {
  AppState.karaoke.isOpen = false;
  if (DOM.karaokeModal) DOM.karaokeModal.style.display = 'none';
}

function setKaraokeMode(mode) {
  AppState.karaoke.mode = mode;

  if (DOM.btnKaraokeModeSynced) DOM.btnKaraokeModeSynced.classList.toggle('active', mode === 'synced');
  if (DOM.btnKaraokeModePlain) DOM.btnKaraokeModePlain.classList.toggle('active', mode === 'plain');

  if (mode === 'synced') {
    if (DOM.karaokeSyncedContainer) DOM.karaokeSyncedContainer.style.display = 'block';
    if (DOM.karaokePlainContainer) DOM.karaokePlainContainer.style.display = 'none';
  } else {
    if (DOM.karaokeSyncedContainer) DOM.karaokeSyncedContainer.style.display = 'none';
    if (DOM.karaokePlainContainer) DOM.karaokePlainContainer.style.display = 'block';
  }
}

async function loadKaraokeForTrack(track) {
  if (!DOM.karaokeLoading || !DOM.karaokeEmpty || !DOM.karaokeLyricsList || !DOM.karaokePlainText) return;

  DOM.karaokeLoading.style.display = 'flex';
  DOM.karaokeEmpty.style.display = 'none';
  DOM.karaokeLyricsList.innerHTML = '';
  DOM.karaokePlainText.textContent = '';
  AppState.karaoke.currentLineIndex = -1;

  try {
    const queryUrl = track.fileName 
      ? `/api/downloads/lyrics/${encodeURIComponent(track.fileName)}`
      : `/api/music/lyrics?artist=${encodeURIComponent(track.artist)}&title=${encodeURIComponent(track.title)}`;

    const res = await fetch(queryUrl);
    const json = await res.json();

    DOM.karaokeLoading.style.display = 'none';

    if (json.success && json.data && (json.data.syncedLyrics || json.data.lyrics)) {
      AppState.karaoke.lyrics = json.data;
      DOM.karaokePlainText.textContent = json.data.lyrics || json.data.syncedLyrics;

      if (json.data.syncedLyrics) {
        const parsed = parseLrc(json.data.syncedLyrics);
        AppState.karaoke.syncedLines = parsed;

        if (parsed.length > 0) {
          renderKaraokeSyncedLyrics(parsed);
          setKaraokeMode('synced');
          if (DOM.karaokeStatusTag) {
            DOM.karaokeStatusTag.innerHTML = `<i data-lucide="sparkles"></i> ${json.data.source || 'LRCLib Oficial'} • Sincronizado`;
            refreshIcons(DOM.karaokeStatusTag);
          }
          return;
        }
      }

      // Fallback para texto plano
      AppState.karaoke.syncedLines = [];
      setKaraokeMode('plain');
      if (DOM.karaokeStatusTag) {
        DOM.karaokeStatusTag.innerHTML = `<i data-lucide="file-text"></i> ${json.data.source || 'Letra Oficial'} • Texto Estático`;
        refreshIcons(DOM.karaokeStatusTag);
      }
    } else {
      DOM.karaokeEmpty.style.display = 'flex';
      if (DOM.karaokeEmptyMessage) {
        DOM.karaokeEmptyMessage.textContent = json.data?.message || `Letra não encontrada para "${track.artist} - ${track.title}".`;
      }
    }
  } catch (err) {
    DOM.karaokeLoading.style.display = 'none';
    DOM.karaokeEmpty.style.display = 'flex';
    if (DOM.karaokeEmptyMessage) {
      DOM.karaokeEmptyMessage.textContent = 'Não foi possível carregar a letra no momento.';
    }
  }
}

function renderKaraokeSyncedLyrics(lines) {
  if (!DOM.karaokeLyricsList) return;
  DOM.karaokeLyricsList.innerHTML = '';

  lines.forEach((line, idx) => {
    const lineElem = document.createElement('div');
    lineElem.className = 'karaoke-line future';
    lineElem.id = `kLine-${idx}`;
    lineElem.setAttribute('data-time', line.time);

    lineElem.innerHTML = `
      <span class="karaoke-line-chip">${formatTime(line.time)}</span>
      <span class="karaoke-line-text">${line.text}</span>
    `;

    lineElem.addEventListener('click', () => {
      seekKaraokeTo(line.time);
    });

    DOM.karaokeLyricsList.appendChild(lineElem);
  });
}

function updateKaraokeSyncedLine(currentTime) {
  if (!AppState.karaoke.isOpen || AppState.karaoke.mode !== 'synced' || AppState.karaoke.syncedLines.length === 0) {
    return;
  }

  const lines = AppState.karaoke.syncedLines;
  let activeIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    if (currentTime >= lines[i].time) {
      activeIdx = i;
    } else {
      break;
    }
  }

  if (activeIdx !== AppState.karaoke.currentLineIndex) {
    AppState.karaoke.currentLineIndex = activeIdx;

    lines.forEach((_, idx) => {
      const elem = document.getElementById(`kLine-${idx}`);
      if (!elem) return;

      if (idx === activeIdx) {
        elem.className = 'karaoke-line active';
        elem.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (idx < activeIdx) {
        elem.className = 'karaoke-line past';
      } else {
        elem.className = 'karaoke-line future';
      }
    });
  }
}

function seekKaraokeTo(seconds) {
  if (DOM.audioElement) {
    DOM.audioElement.currentTime = seconds;
    if (DOM.audioElement.paused) DOM.audioElement.play();
  }
}

function copyKaraokeLyrics() {
  const text = DOM.karaokePlainText?.textContent || AppState.karaoke.lyrics?.lyrics;
  if (text) {
    navigator.clipboard.writeText(text).then(() => {
      showToast('Letra Copiada! 📋', 'Letra da música copiada para a área de transferência.', 'success');
    });
  }
}

// ==========================================================================
// Fase 18: FILA DINÂMICA DE REPRODUÇÃO ("UP NEXT")
// ==========================================================================

function openPlayQueueModal() {
  if (DOM.playQueueModal) DOM.playQueueModal.style.display = 'flex';
  renderPlayQueueModal();
}

function closePlayQueueModal() {
  if (DOM.playQueueModal) DOM.playQueueModal.style.display = 'none';
}

function addToPlayQueueNext(track) {
  if (!track) return;
  AppState.playQueue.unshift(track);
  updatePlayQueueUI();
  showToast('Tocar a Seguir 🎵', `"${track.title}" será a próxima música reproduzida.`, 'info');
}

function addToPlayQueueEnd(track) {
  if (!track) return;
  AppState.playQueue.push(track);
  updatePlayQueueUI();
  showToast('Adicionada à Fila 📑', `"${track.title}" adicionada ao fim da fila.`, 'info');
}

function removeFromPlayQueue(index) {
  if (index >= 0 && index < AppState.playQueue.length) {
    const removed = AppState.playQueue.splice(index, 1)[0];
    updatePlayQueueUI();
    renderPlayQueueModal();
    showToast('Removida da Fila', `"${removed.title}" foi removida da fila.`, 'info');
  }
}

function clearPlayQueue() {
  AppState.playQueue = [];
  updatePlayQueueUI();
  renderPlayQueueModal();
  showToast('Fila Limpa', 'Todas as faixas da fila foram removidas.', 'info');
}

function updatePlayQueueUI() {
  const count = AppState.playQueue.length;
  if (DOM.playerQueueCountBadge) {
    DOM.playerQueueCountBadge.textContent = count;
    DOM.playerQueueCountBadge.style.display = count > 0 ? 'inline-block' : 'none';
  }
}

function renderPlayQueueModal() {
  // 1. Faixa atual
  const current = AppState.currentTrack;
  if (current) {
    if (DOM.queueCurrentTitle) DOM.queueCurrentTitle.textContent = current.title;
    if (DOM.queueCurrentArtist) DOM.queueCurrentArtist.textContent = current.artist;
    if (DOM.queueCurrentCover) {
      DOM.queueCurrentCover.src = current.albumCoverThumb || current.albumCover || current.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=100&q=80';
    }
  } else {
    if (DOM.queueCurrentTitle) DOM.queueCurrentTitle.textContent = 'Nenhuma música tocando';
    if (DOM.queueCurrentArtist) DOM.queueCurrentArtist.textContent = 'Selecione uma faixa para iniciar';
  }

  // 2. Fila a seguir
  if (DOM.queueUpcomingCount) DOM.queueUpcomingCount.textContent = AppState.playQueue.length;

  if (!DOM.queueUpcomingList) return;
  DOM.queueUpcomingList.innerHTML = '';

  if (AppState.playQueue.length === 0) {
    if (DOM.queueEmptyState) DOM.queueEmptyState.style.display = 'flex';
    return;
  }

  if (DOM.queueEmptyState) DOM.queueEmptyState.style.display = 'none';

  AppState.playQueue.forEach((track, idx) => {
    const item = document.createElement('div');
    item.className = 'queue-item-row';
    const coverSrc = track.albumCoverThumb || track.albumCover || track.cover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=80&q=80';

    item.innerHTML = `
      <span class="queue-item-pos">#${idx + 1}</span>
      <img src="${coverSrc}" class="queue-item-cover" alt="Capa">
      <div class="queue-item-info">
        <h4 class="queue-item-title" title="${track.title}">${track.title}</h4>
        <p class="queue-item-artist">${track.artist}</p>
      </div>
      <div class="queue-item-actions">
        <button class="btn-queue-action-play" title="Tocar Agora">
          <i data-lucide="play"></i>
        </button>
        <button class="btn-queue-action-remove" title="Remover da Fila">
          <i data-lucide="x"></i>
        </button>
      </div>
    `;

    // Ação Tocar Agora
    item.querySelector('.btn-queue-action-play').addEventListener('click', () => {
      AppState.playQueue.splice(idx, 1);
      updatePlayQueueUI();
      playTrack(track);
      closePlayQueueModal();
    });

    // Ação Remover
    item.querySelector('.btn-queue-action-remove').addEventListener('click', () => {
      removeFromPlayQueue(idx);
    });

    DOM.queueUpcomingList.appendChild(item);
  });

  refreshIcons(DOM.queueUpcomingList);
}

// ==========================================================================
// Fase 18: TEMPORIZADOR INTELIGENTE (SLEEP TIMER)
// ==========================================================================

function openSleepTimerModal() {
  if (DOM.sleepTimerModal) DOM.sleepTimerModal.style.display = 'flex';
  updateSleepTimerModalUI();
}

function closeSleepTimerModal() {
  if (DOM.sleepTimerModal) DOM.sleepTimerModal.style.display = 'none';
}

function startSleepTimer(minutes, mode = 'minutes') {
  cancelSleepTimer();

  AppState.sleepTimer.active = true;
  AppState.sleepTimer.mode = mode;
  AppState.sleepTimer.originalVolume = DOM.audioElement.volume || 0.85;

  if (mode === 'end_of_track') {
    AppState.sleepTimer.minutes = 0;
    AppState.sleepTimer.endsAt = null;
    showToast('Sleep Timer Ativado 🌙', 'A música será pausada ao final da faixa atual.', 'info');
  } else {
    AppState.sleepTimer.minutes = minutes;
    AppState.sleepTimer.endsAt = Date.now() + minutes * 60 * 1000;
    showToast('Sleep Timer Ativado 🌙', `Áudio será pausado em ${minutes} minutos com fade-out suave.`, 'info');
    
    // Inicia intervalo de contagem regressiva
    AppState.sleepTimer.intervalId = setInterval(tickSleepTimer, 1000);
  }

  updateSleepTimerBadge();
  updateSleepTimerModalUI();
  closeSleepTimerModal();
}

function cancelSleepTimer() {
  if (AppState.sleepTimer.intervalId) {
    clearInterval(AppState.sleepTimer.intervalId);
    AppState.sleepTimer.intervalId = null;
  }
  AppState.sleepTimer.active = false;
  AppState.sleepTimer.endsAt = null;

  // Restaura volume se estava em fadeout
  if (DOM.audioElement && AppState.sleepTimer.originalVolume) {
    DOM.audioElement.volume = AppState.sleepTimer.originalVolume;
    if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = AppState.sleepTimer.originalVolume;
  }

  updateSleepTimerBadge();
  updateSleepTimerModalUI();
}

function tickSleepTimer() {
  if (!AppState.sleepTimer.active || !AppState.sleepTimer.endsAt) return;

  const remainingMs = AppState.sleepTimer.endsAt - Date.now();

  if (remainingMs <= 0) {
    // Timer esgotado: pausa áudio
    cancelSleepTimer();
    if (DOM.audioElement) {
      DOM.audioElement.pause();
    }
    showToast('Bons Sonhos! 🌙', 'O temporizador encerrou e a música foi pausada suavemente.', 'info');
    return;
  }

  // Fade-out suave nos últimos 30 segundos
  if (remainingMs <= 30000 && DOM.audioElement && !DOM.audioElement.paused) {
    const fadeRatio = remainingMs / 30000;
    DOM.audioElement.volume = Math.max(0, AppState.sleepTimer.originalVolume * fadeRatio);
    if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = DOM.audioElement.volume;
  }

  updateSleepTimerBadge(remainingMs);
  updateSleepCountdownText(remainingMs);
}

function updateSleepTimerBadge(remainingMs = null) {
  if (!DOM.playerSleepTimerBadge) return;

  if (!AppState.sleepTimer.active) {
    DOM.playerSleepTimerBadge.style.display = 'none';
    DOM.playerSleepTimerBadge.textContent = '';
    return;
  }

  DOM.playerSleepTimerBadge.style.display = 'inline-block';
  if (AppState.sleepTimer.mode === 'end_of_track') {
    DOM.playerSleepTimerBadge.textContent = '1 Faixa';
  } else if (remainingMs !== null) {
    const totalSecs = Math.max(0, Math.floor(remainingMs / 1000));
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    DOM.playerSleepTimerBadge.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  } else {
    DOM.playerSleepTimerBadge.textContent = `${AppState.sleepTimer.minutes}m`;
  }
}

function updateSleepCountdownText(remainingMs) {
  if (!DOM.sleepCountdownText) return;
  const totalSecs = Math.max(0, Math.floor(remainingMs / 1000));
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  DOM.sleepCountdownText.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs} restantes`;
}

function updateSleepTimerModalUI() {
  if (!DOM.sleepActiveStatus) return;

  if (AppState.sleepTimer.active) {
    DOM.sleepActiveStatus.style.display = 'flex';
    if (AppState.sleepTimer.mode === 'end_of_track') {
      if (DOM.sleepCountdownText) DOM.sleepCountdownText.textContent = 'Desligar ao término da música atual';
    }
  } else {
    DOM.sleepActiveStatus.style.display = 'none';
  }
}

// ==========================================================================
// Fase 18: ATALHOS DE TECLADO GLOBAIS
// ==========================================================================

function setupGlobalKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement?.tagName?.toLowerCase();
    if (activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable) {
      return;
    }

    const audio = DOM.audioElement;

    // Espaço: Play/Pause
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlayPause();
    }
    // Seta Direita: Avançar 5s / Shift + Seta: Próxima
    else if (e.code === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) {
        playNextTrack();
      } else if (audio && audio.duration) {
        audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
      }
    }
    // Seta Esquerda: Voltar 5s / Shift + Seta: Anterior
    else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) {
        playPrevTrack();
      } else if (audio) {
        audio.currentTime = Math.max(0, audio.currentTime - 5);
      }
    }
    // Seta Cima: Aumentar volume
    else if (e.code === 'ArrowUp') {
      e.preventDefault();
      if (audio) {
        const newVol = Math.min(1, (audio.volume || 0.85) + 0.05);
        audio.volume = newVol;
        if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = newVol;
        updateVolumeIcon(newVol);
      }
    }
    // Seta Baixo: Diminuir volume
    else if (e.code === 'ArrowDown') {
      e.preventDefault();
      if (audio) {
        const newVol = Math.max(0, (audio.volume || 0.85) - 0.05);
        audio.volume = newVol;
        if (DOM.playerVolumeSlider) DOM.playerVolumeSlider.value = newVol;
        updateVolumeIcon(newVol);
      }
    }
    // Tecla M: Mudo / Desmudo
    else if (e.key === 'm' || e.key === 'M') {
      if (DOM.playerVolumeBtn) DOM.playerVolumeBtn.click();
    }
    // Tecla L: Abrir/Fechar Karaokê
    else if (e.key === 'l' || e.key === 'L') {
      if (AppState.karaoke.isOpen) {
        closeKaraokeModal();
      } else {
        openKaraokeModal();
      }
    }
    // Tecla Q: Abrir/Fechar Fila Up Next
    else if (e.key === 'q' || e.key === 'Q') {
      if (DOM.playQueueModal && DOM.playQueueModal.style.display === 'flex') {
        closePlayQueueModal();
      } else {
        openPlayQueueModal();
      }
    }
    // Tecla T: Abrir/Fechar Sleep Timer
    else if (e.key === 't' || e.key === 'T') {
      if (DOM.sleepTimerModal && DOM.sleepTimerModal.style.display === 'flex') {
        closeSleepTimerModal();
      } else {
        openSleepTimerModal();
      }
    }
    // Tecla E: Abrir/Fechar Equalizador
    else if (e.key === 'e' || e.key === 'E') {
      if (DOM.equalizerModal && DOM.equalizerModal.style.display === 'flex') {
        closeEqualizerModal();
      } else {
        openEqualizerModal();
      }
    }
    // Tecla F ou /: Focar no campo de busca
    else if (e.key === '/' || e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      if (DOM.searchInput) {
        DOM.searchInput.focus();
        DOM.searchInput.select();
      }
    }
    // Tecla ?: Abrir Guia de Atalhos
    else if (e.key === '?' || (e.shiftKey && e.key === '/')) {
      e.preventDefault();
      if (DOM.keyboardShortcutsModal && DOM.keyboardShortcutsModal.style.display === 'flex') {
        closeShortcutsModal();
      } else {
        openShortcutsModal();
      }
    }
    // Tecla Escape: Fechar modais abertos
    else if (e.key === 'Escape') {
      closeKaraokeModal();
      closePlayQueueModal();
      closeSleepTimerModal();
      closeEqualizerModal();
      closePlaylistModal();
      closeAddToPlaylistModal();
      closeEditTagsModal();
      closeTrackInfoModal();
      closeShortcutsModal();
      closeSearchHistoryDropdown();
    }
  });
}

// ==========================================================================
// Fase 18: GUIA DE ATALHOS DE TECLADO E HISTÓRICO DE BUSCAS
// ==========================================================================

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function openShortcutsModal() {
  if (!DOM.keyboardShortcutsModal) return;
  DOM.keyboardShortcutsModal.style.display = 'flex';
  refreshIcons(DOM.keyboardShortcutsModal);
}

function closeShortcutsModal() {
  if (!DOM.keyboardShortcutsModal) return;
  DOM.keyboardShortcutsModal.style.display = 'none';
}

function showSearchHistoryDropdown() {
  if (!AppState.searchHistory || AppState.searchHistory.length === 0) {
    if (DOM.searchHistoryDropdown) DOM.searchHistoryDropdown.style.display = 'none';
    return;
  }
  renderSearchHistoryDropdown();
  if (DOM.searchHistoryDropdown) DOM.searchHistoryDropdown.style.display = 'block';
}

function closeSearchHistoryDropdown() {
  if (DOM.searchHistoryDropdown) DOM.searchHistoryDropdown.style.display = 'none';
}

function saveSearchHistory(query) {
  if (!query || typeof query !== 'string') return;
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) return;

  let history = AppState.searchHistory || [];
  history = history.filter(item => item.toLowerCase() !== trimmed.toLowerCase());
  history.unshift(trimmed);
  if (history.length > 8) history = history.slice(0, 8);
  AppState.searchHistory = history;
  try {
    localStorage.setItem('soundvault_search_history', JSON.stringify(history));
  } catch (_) {}
}

function removeSearchHistoryItem(term) {
  let history = AppState.searchHistory || [];
  history = history.filter(item => item !== term);
  AppState.searchHistory = history;
  try {
    localStorage.setItem('soundvault_search_history', JSON.stringify(history));
  } catch (_) {}
  renderSearchHistoryDropdown();
  if (history.length === 0) {
    closeSearchHistoryDropdown();
  }
}

function clearSearchHistory() {
  AppState.searchHistory = [];
  try {
    localStorage.removeItem('soundvault_search_history');
  } catch (_) {}
  closeSearchHistoryDropdown();
  showToast('Histórico Limpo', 'O histórico de buscas foi removido.', 'info');
}

function renderSearchHistoryDropdown() {
  if (!DOM.searchHistoryList) return;
  DOM.searchHistoryList.innerHTML = '';

  const history = AppState.searchHistory || [];
  if (history.length === 0) {
    closeSearchHistoryDropdown();
    return;
  }

  history.forEach(term => {
    const item = document.createElement('div');
    item.className = 'search-history-item';
    item.innerHTML = `
      <div class="search-history-main">
        <i data-lucide="clock"></i>
        <span>${escapeHtml(term)}</span>
      </div>
      <button type="button" class="btn-delete-history-item" title="Remover este termo">
        <i data-lucide="x"></i>
      </button>
    `;

    item.querySelector('.search-history-main').addEventListener('click', () => {
      if (DOM.searchInput) {
        DOM.searchInput.value = term;
      }
      closeSearchHistoryDropdown();
      if (DOM.searchForm) {
        DOM.searchForm.dispatchEvent(new Event('submit'));
      }
    });

    item.querySelector('.btn-delete-history-item').addEventListener('click', (e) => {
      e.stopPropagation();
      removeSearchHistoryItem(term);
    });

    DOM.searchHistoryList.appendChild(item);
  });

  refreshIcons(DOM.searchHistoryList);
}

/**
 * Baixa todas as músicas da playlist ativa para o computador
 */
async function downloadCurrentPlaylistAll() {
  const pl = AppState.activePlaylist;
  if (!pl || !pl.tracks || pl.tracks.length === 0) {
    showToast('Playlist Vazia', 'Esta playlist não possui músicas para baixar.', 'warning');
    return;
  }

  showToast('Download de Playlist', `Iniciando download de ${pl.tracks.length} faixas em segundo plano...`, 'info');

  try {
    const res = await fetch('/api/download/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tracks: pl.tracks,
        format: AppState.downloadPreferences.format,
        bitrate: AppState.downloadPreferences.bitrate
      })
    });
    const json = await res.json();
    if (json.success) {
      showToast('Sucesso na Fila', `${json.data?.total || pl.tracks.length} músicas enfileiradas para download na sua pasta de Músicas.`, 'success');
      loadDownloadedTracksList();
    } else {
      showToast('Erro no Download', json.error || 'Falha ao baixar faixas da playlist.', 'error');
    }
  } catch (err) {
    console.error('Erro ao baixar playlist em lote:', err);
    showToast('Erro', err.message, 'error');
  }
}

// ==========================================================================
// Fase 18: INICIALIZAÇÃO DE EVENTOS DE INTERFACE
// ==========================================================================

function initPhase18UI() {
  // Karaokê Eventos
  if (DOM.btnPlayerLyrics) {
    DOM.btnPlayerLyrics.addEventListener('click', () => openKaraokeModal());
  }
  if (DOM.btnCloseKaraokeModal) {
    DOM.btnCloseKaraokeModal.addEventListener('click', closeKaraokeModal);
  }
  if (DOM.btnKaraokeModeSynced) {
    DOM.btnKaraokeModeSynced.addEventListener('click', () => setKaraokeMode('synced'));
  }
  if (DOM.btnKaraokeModePlain) {
    DOM.btnKaraokeModePlain.addEventListener('click', () => setKaraokeMode('plain'));
  }
  if (DOM.btnCopyKaraokeLyrics) {
    DOM.btnCopyKaraokeLyrics.addEventListener('click', copyKaraokeLyrics);
  }
  if (DOM.karaokeModal) {
    DOM.karaokeModal.addEventListener('click', (e) => {
      if (e.target === DOM.karaokeModal) closeKaraokeModal();
    });
  }

  // Fila de Reprodução Eventos
  if (DOM.btnPlayQueue) {
    DOM.btnPlayQueue.addEventListener('click', openPlayQueueModal);
  }
  if (DOM.btnClosePlayQueueModal) {
    DOM.btnClosePlayQueueModal.addEventListener('click', closePlayQueueModal);
  }
  if (DOM.btnClearQueueBtn) {
    DOM.btnClearQueueBtn.addEventListener('click', clearPlayQueue);
  }
  if (DOM.playQueueModal) {
    DOM.playQueueModal.addEventListener('click', (e) => {
      if (e.target === DOM.playQueueModal) closePlayQueueModal();
    });
  }

  // Sleep Timer Eventos
  if (DOM.btnSleepTimer) {
    DOM.btnSleepTimer.addEventListener('click', openSleepTimerModal);
  }
  if (DOM.btnCloseSleepTimerModal) {
    DOM.btnCloseSleepTimerModal.addEventListener('click', closeSleepTimerModal);
  }
  if (DOM.btnCancelSleepTimer) {
    DOM.btnCancelSleepTimer.addEventListener('click', cancelSleepTimer);
  }
  if (DOM.sleepTimerModal) {
    DOM.sleepTimerModal.addEventListener('click', (e) => {
      if (e.target === DOM.sleepTimerModal) closeSleepTimerModal();
    });
  }

  // Presets do Sleep Timer
  document.querySelectorAll('.sleep-preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const minAttr = btn.getAttribute('data-minutes');
      if (minAttr === 'end_of_track') {
        startSleepTimer(0, 'end_of_track');
      } else {
        const mins = parseInt(minAttr, 10);
        if (!isNaN(mins)) startSleepTimer(mins, 'minutes');
      }
    });
  });

  // Minutos Personalizados do Sleep Timer
  if (DOM.btnApplyCustomSleepTimer && DOM.sleepCustomMinutes) {
    DOM.btnApplyCustomSleepTimer.addEventListener('click', () => {
      const val = parseInt(DOM.sleepCustomMinutes.value, 10);
      if (val && val > 0) {
        startSleepTimer(val, 'minutes');
      } else {
        showToast('Aviso', 'Digite um valor válido em minutos.', 'warning');
      }
    });
  }
}

// ==========================================================================
// FASE 23: ESTÚDIO BROADCAST & RÁDIO PENDRIVE (-14 LUFS, ITU-R BS.1770-4)
// ==========================================================================

function initBroadcastUI() {
  if (DOM.navBroadcastBtn) {
    DOM.navBroadcastBtn.addEventListener('click', openBroadcastModal);
  }
  if (DOM.btnOpenBroadcastModal) {
    DOM.btnOpenBroadcastModal.addEventListener('click', openBroadcastModal);
  }
  if (DOM.btnCloseBroadcastModal) {
    DOM.btnCloseBroadcastModal.addEventListener('click', closeBroadcastModal);
  }
  if (DOM.broadcastModal) {
    DOM.broadcastModal.addEventListener('click', (e) => {
      if (e.target === DOM.broadcastModal) closeBroadcastModal();
    });
  }

  // Atualizar Pendrives
  if (DOM.btnRefreshUsbDrives) {
    DOM.btnRefreshUsbDrives.addEventListener('click', () => {
      loadBroadcastDrives(true);
    });
  }

  // Abrir Pasta no Explorer
  if (DOM.btnOpenRadioFolder) {
    DOM.btnOpenRadioFolder.addEventListener('click', openRadioFolderInExplorer);
  }

  // Alteração de Unidade Selecionada
  if (DOM.broadcastDriveSelect) {
    DOM.broadcastDriveSelect.addEventListener('change', (e) => {
      const drive = e.target.value;
      saveBroadcastConfigChange({ selectedDrive: drive });
    });
  }

  // Lote de Exportação para Rádio
  if (DOM.btnProcessBatchRadio) {
    DOM.btnProcessBatchRadio.addEventListener('click', processBatchForBroadcast);
  }

  // Botão Gravar Tudo no Pen Drive (Sumário de Downloads)
  if (DOM.btnRecordAllToUsb) {
    DOM.btnRecordAllToUsb.addEventListener('click', processBatchForBroadcast);
  }

  // Botão Gravar Playlist no Pen Drive
  if (DOM.btnRecordPlaylistToUsb) {
    DOM.btnRecordPlaylistToUsb.addEventListener('click', recordCurrentPlaylistToUsb);
  }

  // Botão Gravar no Pen Drive no Modal de Detalhes
  if (DOM.modalRecordToUsbBtn) {
    DOM.modalRecordToUsbBtn.addEventListener('click', recordCurrentModalTrackToUsb);
  }

  // Toggles de Automação
  if (DOM.toggleAutoProcessDownload) {
    DOM.toggleAutoProcessDownload.addEventListener('change', (e) => {
      saveBroadcastConfigChange({ autoProcessOnDownload: e.target.checked });
      showToast('Automação de Rádio', e.target.checked ? 'Músicas baixadas serão automaticamente niveladas a -14 LUFS e salvas no pendrive.' : 'Auto-processamento para pendrive desativado.', 'info');
    });
  }

  if (DOM.toggleFolderWatcher) {
    DOM.toggleFolderWatcher.addEventListener('change', async (e) => {
      await toggleBroadcastWatcher(e.target.checked);
    });
  }

  // Limpar Logs
  if (DOM.btnClearBroadcastLogs) {
    DOM.btnClearBroadcastLogs.addEventListener('click', clearBroadcastLogs);
  }
}

async function openBroadcastModal() {
  if (!DOM.broadcastModal) return;
  DOM.broadcastModal.style.display = 'flex';
  refreshIcons(DOM.broadcastModal);
  await loadBroadcastConfig();
  await loadBroadcastDrives();
  await loadBroadcastLogs();
}

function closeBroadcastModal() {
  if (DOM.broadcastModal) {
    DOM.broadcastModal.style.display = 'none';
  }
}

async function loadBroadcastConfig() {
  try {
    const res = await fetch('/api/broadcast/config');
    const json = await res.json();
    if (json.success && json.data) {
      AppState.broadcastConfig = json.data.config;
      AppState.broadcastPresets = json.data.presets;

      // Atualiza toggles
      if (DOM.toggleAutoProcessDownload) {
        DOM.toggleAutoProcessDownload.checked = !!AppState.broadcastConfig.autoProcessOnDownload;
      }
      if (DOM.toggleFolderWatcher) {
        DOM.toggleFolderWatcher.checked = !!AppState.broadcastConfig.watcherEnabled;
      }
      if (DOM.broadcastDrivePathDisplay) {
        DOM.broadcastDrivePathDisplay.textContent = `Destino padrão: ${json.data.defaultExportFolder}`;
      }

      renderBroadcastPresets();
    }
  } catch (err) {
    console.warn('Erro ao carregar configurações de broadcast:', err);
  }
}

async function loadBroadcastDrives(notify = false) {
  if (!DOM.broadcastDriveSelect) return;
  DOM.broadcastDriveSelect.innerHTML = '<option value="">Detectando unidades conectadas...</option>';
  if (DOM.usbStatusText) DOM.usbStatusText.textContent = 'Buscando pendrives USB...';
  if (DOM.usbConnectionStatus) {
    const dot = DOM.usbConnectionStatus.querySelector('.status-indicator-dot');
    if (dot) dot.className = 'status-indicator-dot warning';
  }

  try {
    const res = await fetch('/api/broadcast/drives');
    const json = await res.json();
    if (json.success && Array.isArray(json.drives)) {
      AppState.broadcastDrives = json.drives;
      renderBroadcastDrivesSelect(json.drives);
      if (notify) {
        const usbCount = json.drives.filter(d => d.isUsb).length;
        if (usbCount > 0) {
          showToast('Pendrive Detectado', `${usbCount} unidade(s) USB pronta(s) para gravação.`, 'success');
        } else {
          showToast('Nenhum Pendrive Encontrado', 'Usando pasta local de exportação (Export_Radio_Pendrive). Conecte seu pendrive e clique em Atualizar.', 'info');
        }
      }
    }
  } catch (err) {
    console.error('Erro ao listar unidades USB:', err);
    DOM.broadcastDriveSelect.innerHTML = '<option value="">Pasta Padrão do Computador (Export_Radio_Pendrive)</option>';
  }
}

function renderBroadcastDrivesSelect(drives) {
  if (!DOM.broadcastDriveSelect) return;
  DOM.broadcastDriveSelect.innerHTML = '';

  const activeDrive = AppState.broadcastConfig?.selectedDrive || '';
  const usbDrives = drives.filter(d => d.isUsb);

  if (usbDrives.length > 0) {
    if (DOM.usbStatusText) DOM.usbStatusText.textContent = `${usbDrives.length} Pendrive(s) Conectado(s)`;
    if (DOM.usbConnectionStatus) {
      const dot = DOM.usbConnectionStatus.querySelector('.status-indicator-dot');
      if (dot) dot.className = 'status-indicator-dot active';
    }
  } else {
    if (DOM.usbStatusText) DOM.usbStatusText.textContent = 'Pasta Local Ativa (Sem pendrive)';
    if (DOM.usbConnectionStatus) {
      const dot = DOM.usbConnectionStatus.querySelector('.status-indicator-dot');
      if (dot) dot.className = 'status-indicator-dot warning';
    }
  }

  // Opção auto USB
  const autoOpt = document.createElement('option');
  autoOpt.value = '';
  autoOpt.textContent = '⭐ Auto-Detectar Primeiro Pendrive USB Conectado (Recomendado)';
  if (!activeDrive) autoOpt.selected = true;
  DOM.broadcastDriveSelect.appendChild(autoOpt);

  drives.forEach(drive => {
    const opt = document.createElement('option');
    opt.value = drive.deviceId;
    opt.textContent = `${drive.isUsb ? '💾 [PENDRIVE]' : '📁 [DISCO]'} ${drive.deviceId} (${drive.label}) - ${drive.freeFormatted} de ${drive.sizeFormatted}`;
    if (activeDrive && activeDrive.startsWith(drive.deviceId)) {
      opt.selected = true;
    }
    DOM.broadcastDriveSelect.appendChild(opt);
  });
}

function renderBroadcastPresets() {
  if (!DOM.broadcastPresetsGrid) return;
  DOM.broadcastPresetsGrid.innerHTML = '';

  const activePresetId = AppState.broadcastConfig?.presetId || 'radio_fm_commercial';

  AppState.broadcastPresets.forEach(preset => {
    const card = document.createElement('div');
    const isActive = preset.id === activePresetId;
    card.className = `broadcast-preset-card ${isActive ? 'active' : ''}`;
    card.innerHTML = `
      <div class="preset-card-header">
        <h5 class="preset-card-name">${preset.name}</h5>
        <span class="preset-card-badge">${preset.targetLufs} LUFS</span>
      </div>
      <div class="preset-card-specs">
        <span class="preset-spec-pill">TP: ${preset.truePeak} dBTP</span>
        <span class="preset-spec-pill">LRA: ${preset.loudnessRange} LU</span>
        <span class="preset-spec-pill">${preset.sampleRate / 1000} kHz</span>
        <span class="preset-spec-pill">${preset.format.toUpperCase()} ${preset.bitrate}</span>
      </div>
      <p class="preset-card-desc">${preset.description}</p>
    `;

    card.addEventListener('click', async () => {
      document.querySelectorAll('.broadcast-preset-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      await saveBroadcastConfigChange({
        presetId: preset.id,
        targetLufs: preset.targetLufs,
        truePeak: preset.truePeak,
        loudnessRange: preset.loudnessRange,
        format: preset.format,
        bitrate: preset.bitrate,
        sampleRate: preset.sampleRate,
        channels: preset.channels
      });
      showToast('Preset Aplicado', `Preset alterado para "${preset.name}".`, 'info');
    });

    DOM.broadcastPresetsGrid.appendChild(card);
  });
}

async function saveBroadcastConfigChange(partial) {
  try {
    const res = await fetch('/api/broadcast/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(partial)
    });
    const json = await res.json();
    if (json.success && json.data) {
      AppState.broadcastConfig = json.data;
    }
  } catch (err) {
    console.error('Erro ao atualizar broadcast config:', err);
  }
}

async function openRadioFolderInExplorer() {
  try {
    const res = await fetch('/api/broadcast/open-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    const json = await res.json();
    if (json.success) {
      showToast('Pasta Aberta', `Pasta de exportação aberta no Windows Explorer: ${json.folderPath}`, 'success');
    }
  } catch (err) {
    showToast('Erro', 'Não foi possível abrir a pasta no Explorer.', 'error');
  }
}

async function toggleBroadcastWatcher(enabled) {
  try {
    const res = await fetch('/api/broadcast/watcher/toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled })
    });
    const json = await res.json();
    if (json.success) {
      showToast('Observador de Pastas', enabled ? 'Monitoramento ativo em segundo plano.' : 'Monitoramento desativado.', 'info');
    }
  } catch (err) {
    showToast('Erro', 'Falha ao alterar observador de pasta.', 'error');
  }
}

async function loadBroadcastLogs() {
  if (!DOM.broadcastLogsContainer) return;
  try {
    const res = await fetch('/api/broadcast/logs?limit=30');
    const json = await res.json();
    if (json.success && Array.isArray(json.logs)) {
      AppState.broadcastLogs = json.logs;
      renderBroadcastLogs(json.logs);
    }
  } catch (err) {
    console.warn('Erro ao carregar logs de broadcast:', err);
  }
}

function renderBroadcastLogs(logs) {
  if (!DOM.broadcastLogsContainer) return;
  if (!logs || logs.length === 0) {
    DOM.broadcastLogsContainer.innerHTML = `
      <div style="text-align: center; padding: 24px; color: var(--text-muted); font-size: 0.85rem;">
        Nenhum áudio nivelado ainda. Exporte faixas ou ative o auto-processamento para visualizar os relatórios de engenharia de áudio.
      </div>
    `;
    return;
  }

  DOM.broadcastLogsContainer.innerHTML = '';
  logs.forEach(log => {
    const item = document.createElement('div');
    item.className = 'broadcast-log-item';
    const timeStr = log.timestamp ? new Date(log.timestamp).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    item.innerHTML = `
      <div class="log-item-left">
        <span class="log-item-name">${log.originalFile || 'Áudio'}</span>
        <span class="log-item-output">➜ ${log.outputFile || ''}</span>
      </div>
      <div class="log-item-metrics">
        <span class="log-metric-pill lufs" title="Integrated Loudness Final">${log.metrics?.outputLufs ? log.metrics.outputLufs.toFixed(1) : '-14.0'} LUFS</span>
        <span class="log-metric-pill gain" title="Ganho Linear Aplicado">${log.metrics?.gainApplied || '+0.0 dB'}</span>
        <span class="log-metric-pill" title="Formato e Bitrate">${log.metrics?.format || 'MP3'} ${log.metrics?.bitrate || '320k'}</span>
        <span class="log-metric-pill" style="color: var(--text-muted);">${timeStr}</span>
      </div>
    `;
    DOM.broadcastLogsContainer.appendChild(item);
  });
}

async function clearBroadcastLogs() {
  try {
    const res = await fetch('/api/broadcast/clear-logs', { method: 'POST' });
    const json = await res.json();
    if (json.success) {
      AppState.broadcastLogs = [];
      renderBroadcastLogs([]);
      showToast('Logs Limpos', 'Histórico de relatórios de processamento limpo com sucesso.', 'info');
    }
  } catch (err) {
    showToast('Erro', 'Falha ao limpar logs.', 'error');
  }
}

async function processTrackForBroadcast(fileName) {
  if (!fileName) return;
  showToast('Engenharia de Áudio', `Nivelando "${fileName}" a -14 LUFS e enviando para o pendrive...`, 'info');

  try {
    const res = await fetch('/api/broadcast/process-file', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName })
    });
    const json = await res.json();
    if (json.success && json.data) {
      const rep = json.data;
      showToast('Pronto para Rádio! 📻', `"${rep.outputFile}" nivelado com sucesso (${rep.metrics?.outputLufs} LUFS, ganho ${rep.metrics?.gainApplied}) e gravado no ${rep.destinationLabel}.`, 'success');
      loadBroadcastLogs();
    } else {
      showToast('Erro no Nivelamento', json.error || 'Falha ao processar áudio para rádio.', 'error');
    }
  } catch (err) {
    console.error('Erro ao nivelar faixa para rádio:', err);
    showToast('Erro', err.message, 'error');
  }
}

async function processBatchForBroadcast() {
  if (AppState.isProcessingBroadcastBatch) return;

  const tracks = AppState.downloadedTracks;
  if (!tracks || tracks.length === 0) {
    showToast('Sem Músicas', 'Você ainda não possui músicas salvas na pasta para exportar.', 'warning');
    return;
  }

  if (!confirm(`Deseja nivelar e exportar todas as ${tracks.length} músicas baixadas para o pendrive no padrão Broadcast (-14 LUFS)?`)) {
    return;
  }

  AppState.isProcessingBroadcastBatch = true;
  if (DOM.btnProcessBatchRadio) DOM.btnProcessBatchRadio.disabled = true;
  if (DOM.btnProcessBatchText) DOM.btnProcessBatchText.textContent = 'Processando em Lote...';
  if (DOM.broadcastProgressWrapper) DOM.broadcastProgressWrapper.style.display = 'block';
  if (DOM.broadcastProgressFill) DOM.broadcastProgressFill.style.width = '0%';
  if (DOM.broadcastProgressPercent) DOM.broadcastProgressPercent.textContent = '0%';
  if (DOM.broadcastProgressStatusText) DOM.broadcastProgressStatusText.textContent = `Iniciando lote de ${tracks.length} faixas...`;

  try {
    const res = await fetch('/api/broadcast/process-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ processAll: true })
    });
    const json = await res.json();
    if (json.success) {
      if (DOM.broadcastProgressFill) DOM.broadcastProgressFill.style.width = '100%';
      if (DOM.broadcastProgressPercent) DOM.broadcastProgressPercent.textContent = '100%';
      if (DOM.broadcastProgressStatusText) DOM.broadcastProgressStatusText.textContent = `Concluído: ${json.successCount} de ${json.total} músicas processadas!`;

      showToast('Exportação Concluída! 📻', `${json.successCount} faixas foram niveladas e salvas no pendrive prontas para rádio e som automotivo.`, 'success');
      loadBroadcastLogs();
    } else {
      showToast('Erro na Exportação', json.error || 'Falha no processamento em lote.', 'error');
    }
  } catch (err) {
    console.error('Erro no lote de broadcast:', err);
    showToast('Erro', err.message, 'error');
  } finally {
    AppState.isProcessingBroadcastBatch = false;
    if (DOM.btnProcessBatchRadio) DOM.btnProcessBatchRadio.disabled = false;
    if (DOM.btnProcessBatchText) DOM.btnProcessBatchText.textContent = 'Exportar Todas as Músicas Baixadas';
    setTimeout(() => {
      if (!AppState.isProcessingBroadcastBatch && DOM.broadcastProgressWrapper) {
        DOM.broadcastProgressWrapper.style.display = 'none';
      }
    }, 6000);
  }
}

/**
 * Grava uma faixa diretamente no Pen Drive a partir de qualquer card de busca ou charts
 */
async function recordTrackToUsbDirect(track) {
  if (!track) return;
  showToast('Gravação no Pen Drive', `Preparando "${track.title}" para gravação no pendrive com áudio nivelado (-14 LUFS)...`, 'info');

  try {
    const res = await fetch('/api/broadcast/process-track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track })
    });
    const json = await res.json();
    if (json.success && json.data) {
      const rep = json.data;
      showToast('Gravado no Pen Drive! 💾', `"${rep.outputFile}" nivelado com sucesso (${rep.metrics?.outputLufs} LUFS, ganho ${rep.metrics?.gainApplied}) e gravado em ${rep.destinationLabel}.`, 'success');
      loadBroadcastLogs();
      loadDownloadedTracksList();
    } else {
      showToast('Erro na Gravação', json.error || 'Falha ao gravar faixa no pendrive.', 'error');
    }
  } catch (err) {
    console.error('Erro ao gravar faixa no pendrive:', err);
    showToast('Erro', err.message, 'error');
  }
}

/**
 * Grava todas as músicas da playlist ativa no Pen Drive
 */
async function recordCurrentPlaylistToUsb() {
  const pl = AppState.activePlaylist;
  if (!pl || !pl.tracks || pl.tracks.length === 0) {
    showToast('Playlist Vazia', 'Esta playlist não possui músicas para gravar.', 'warning');
    return;
  }

  if (!confirm(`Deseja nivelar e gravar todas as ${pl.tracks.length} faixas da playlist "${pl.name}" no Pen Drive?`)) {
    return;
  }

  showToast('Gravação de Playlist', `Gravando ${pl.tracks.length} faixas da playlist no Pen Drive...`, 'info');

  try {
    const res = await fetch('/api/broadcast/process-batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playlistId: pl.id })
    });
    const json = await res.json();
    if (json.success) {
      showToast('Playlist Gravada! 💾', `${json.successCount} faixas da playlist foram gravadas no pendrive com volume comercial equilibrado (-14 LUFS).`, 'success');
      loadBroadcastLogs();
    } else {
      showToast('Erro na Gravação', json.error || 'Falha ao gravar playlist no pendrive.', 'error');
    }
  } catch (err) {
    console.error('Erro ao gravar playlist no pendrive:', err);
    showToast('Erro', err.message, 'error');
  }
}

/**
 * Grava a faixa atualmente aberta no modal de detalhes no Pen Drive
 */
async function recordCurrentModalTrackToUsb() {
  const track = AppState.currentModalTrack;
  if (!track) {
    showToast('Aviso', 'Nenhuma música selecionada.', 'warning');
    return;
  }

  if (track.fileName) {
    await processTrackForBroadcast(track.fileName);
  } else {
    await recordTrackToUsbDirect(track);
  }
}


