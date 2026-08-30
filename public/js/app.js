/**
 * app.js
 * Lógica principal da interface web SoundVault MP3.
 * Gerencia reprodução, catálogo completo de artistas, gêneros musicais, 
 * discografia completa ordenada por popularidade, downloads em tempo real para C:\Users\welli\Music,
 * gerenciamento de tráfego/fila e verificação de integridade de arquivos.
 */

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
  musicFolderPath: 'C:\\Users\\welli\\Music'
};

// Elementos do DOM
const DOM = {
  // Navegação
  discoverSection: document.getElementById('discoverSection'),
  downloadsSection: document.getElementById('downloadsSection'),
  navDiscoverBtn: document.getElementById('navDiscoverBtn'),
  navDownloadsBtn: document.getElementById('navDownloadsBtn'),
  downloadCountBadge: document.getElementById('downloadCountBadge'),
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
  metricsSection: document.getElementById('metricsSection'),
  navMetricsBtn: document.getElementById('navMetricsBtn'),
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

  // Resultados & Faixas
  resultsSection: document.getElementById('resultsSection'),
  resultsTitle: document.getElementById('resultsTitle'),
  resultsSubtitle: document.getElementById('resultsSubtitle'),
  resultsCountBadge: document.getElementById('resultsCountBadge'),
  downloadAllBtn: document.getElementById('downloadAllBtn'),
  downloadAllCount: document.getElementById('downloadAllCount'),
  tracksGrid: document.getElementById('tracksGrid'),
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
  openFolderActionBtn: document.getElementById('openFolderActionBtn'),
  downloadsSearchInput: document.getElementById('downloadsSearchInput'),
  clearDownloadsSearchBtn: document.getElementById('clearDownloadsSearchBtn'),
  downloadsSortSelect: document.getElementById('downloadsSortSelect'),
  downloadsArtistChips: document.getElementById('downloadsArtistChips'),
  downloadsCountSummary: document.getElementById('downloadsCountSummary'),
  downloadsStorageSummary: document.getElementById('downloadsStorageSummary'),
  btnEnrichAllDownloads: document.getElementById('btnEnrichAllDownloads'),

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

  // Player de Áudio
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
  loadGenres();
  loadDownloadedTracksList();

  // Inicia mostrando os artistas de Rock
  loadArtistsByGenre(152, 'Rock');
});

// ==========================================================================
// Configuração de Eventos Globais
// ==========================================================================
function setupEventListeners() {
  // Navegação entre Abas
  DOM.navDiscoverBtn.addEventListener('click', () => switchView('discover'));
  DOM.navDownloadsBtn.addEventListener('click', () => switchView('downloads'));
  if (DOM.navMetricsBtn) {
    DOM.navMetricsBtn.addEventListener('click', () => switchView('metrics'));
  }
  if (DOM.btnRefreshMetrics) {
    DOM.btnRefreshMetrics.addEventListener('click', loadUserProfileMetrics);
  }
  DOM.goToDiscoverBtn.addEventListener('click', () => switchView('discover'));
  DOM.logoBtn.addEventListener('click', () => {
    switchView('discover');
    setSearchMode('unified');
    showGenresView();
    loadArtistsByGenre(152, 'Rock');
  });

  // Ações de Biblioteca & Pasta
  DOM.openFolderQuickBtn.addEventListener('click', openFolderOnPC);
  DOM.openFolderActionBtn.addEventListener('click', openFolderOnPC);
  DOM.refreshDownloadsBtn.addEventListener('click', loadDownloadedTracksList);
  setupDownloadsSearchAndFilters();
  
  if (DOM.verifyIntegrityBtn) {
    DOM.verifyIntegrityBtn.addEventListener('click', handleVerifyIntegrity);
  }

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

  // Formulário de Busca
  DOM.searchForm.addEventListener('submit', handleSearchSubmit);

  // Input de Busca
  DOM.searchInput.addEventListener('input', (e) => {
    DOM.clearInputBtn.style.display = e.target.value.trim() ? 'flex' : 'none';
  });

  DOM.clearInputBtn.addEventListener('click', () => {
    DOM.searchInput.value = '';
    DOM.clearInputBtn.style.display = 'none';
    DOM.searchInput.focus();
  });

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
  if (viewName === 'discover') {
    DOM.discoverSection.classList.remove('hidden-section');
    DOM.discoverSection.classList.add('active-section');
    DOM.downloadsSection.classList.remove('active-section');
    DOM.downloadsSection.classList.add('hidden-section');
    if (DOM.metricsSection) {
      DOM.metricsSection.classList.remove('active-section');
      DOM.metricsSection.classList.add('hidden-section');
    }

    DOM.navDiscoverBtn.classList.add('active');
    DOM.navDownloadsBtn.classList.remove('active');
    if (DOM.navMetricsBtn) DOM.navMetricsBtn.classList.remove('active');
  } else if (viewName === 'downloads') {
    DOM.discoverSection.classList.remove('active-section');
    DOM.discoverSection.classList.add('hidden-section');
    DOM.downloadsSection.classList.remove('hidden-section');
    DOM.downloadsSection.classList.add('active-section');
    if (DOM.metricsSection) {
      DOM.metricsSection.classList.remove('active-section');
      DOM.metricsSection.classList.add('hidden-section');
    }

    DOM.navDiscoverBtn.classList.remove('active');
    DOM.navDownloadsBtn.classList.add('active');
    if (DOM.navMetricsBtn) DOM.navMetricsBtn.classList.remove('active');

    loadDownloadedTracksList();
  } else if (viewName === 'metrics') {
    DOM.discoverSection.classList.remove('active-section');
    DOM.discoverSection.classList.add('hidden-section');
    DOM.downloadsSection.classList.remove('active-section');
    DOM.downloadsSection.classList.add('hidden-section');
    if (DOM.metricsSection) {
      DOM.metricsSection.classList.remove('hidden-section');
      DOM.metricsSection.classList.add('active-section');
    }

    DOM.navDiscoverBtn.classList.remove('active');
    DOM.navDownloadsBtn.classList.remove('active');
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
  DOM.tracksGrid.style.display = 'grid';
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

  if (mode === 'unified') {
    DOM.searchInput.placeholder = 'Buscar simultaneamente nos 4 motores (Deezer, Apple Music, Spotify e YouTube)...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar (4 Motores)';
    DOM.genresSection.style.display = 'block';
  } else if (mode === 'spotify') {
    DOM.searchInput.placeholder = 'Cole o link de uma música, álbum ou playlist do Spotify (ex: https://open.spotify.com/playlist/...)...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Spotify';
    DOM.genresSection.style.display = 'none';
  } else if (mode === 'deezer') {
    DOM.searchInput.placeholder = 'Digite para pesquisar no catálogo oficial do Deezer...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Deezer';
    DOM.genresSection.style.display = 'none';
  } else if (mode === 'apple') {
    DOM.searchInput.placeholder = 'Digite para pesquisar no catálogo Apple Music (iTunes HD)...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar Apple Music';
    DOM.genresSection.style.display = 'none';
  } else if (mode === 'youtube') {
    DOM.searchInput.placeholder = 'Digite para buscar raridades, remixes, versões ao vivo e animes no YouTube...';
    DOM.artistSuggestions.style.display = 'flex';
    DOM.searchSubmitBtn.querySelector('.btn-text').textContent = 'Buscar YouTube';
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
  }

  DOM.searchInput.focus();
}

async function handleSearchSubmit(e) {
  e.preventDefault();
  const query = DOM.searchInput.value.trim();
  if (!query) return;

  if (AppState.searchMode === 'artist') {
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
    const res = await fetch(`/api/artists/search?q=${encodeURIComponent(query)}&limit=20`);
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

// ==========================================================================
// Requisições e Lógica de Gêneros e Artistas
// ==========================================================================

/**
 * Carrega a lista de estilos/gêneros musicais
 */
async function loadGenres() {
  try {
    const res = await fetch('/api/genres');
    const json = await res.json();

    if (json.success && Array.isArray(json.data)) {
      renderGenresGrid(json.data);
    }
  } catch (error) {
    console.error('Erro ao carregar gêneros:', error);
  }
}

function renderGenresGrid(genres) {
  DOM.genresGrid.innerHTML = '';

  genres.forEach(genre => {
    const card = document.createElement('div');
    card.className = `genre-card ${genre.id === AppState.activeGenreId ? 'active-genre' : ''}`;
    card.style.backgroundImage = `url('${genre.picture}')`;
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
      
      // Ao selecionar o gênero: lista todos os artistas autênticos daquele gênero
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
 * Busca e renderiza TODAS as músicas existentes de um artista
 */
async function fetchFullArtistDiscography(artistNameOrId) {
  showTracksView(artistNameOrId);
  showLoading(`Buscando todas as músicas de "${artistNameOrId}"...`);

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
    renderTracks(AppState.trackList);
    updateArtistDownloadSummary(AppState.trackList);

    DOM.resultsSection.style.display = 'block';
    DOM.tracksGrid.style.display = 'grid';
    DOM.emptyState.style.display = 'none';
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
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=100`);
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
    renderTracks(AppState.trackList);
    updateArtistDownloadSummary(AppState.trackList);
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
    const res = await fetch(`/api/search?q=genre:"${encodeURIComponent(query)}"&limit=100`);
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

    // Badges de ranking
    let rankBadgeHtml = '';
    if (rankPos === 1) {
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

        <a 
          href="/api/download/direct?url=${encodeURIComponent(track.previewUrl)}&title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}" 
          class="btn-download-direct" 
          download="${track.artist} - ${track.title}.mp3"
          title="Baixar diretamente pelo navegador"
        >
          <i data-lucide="arrow-down-to-line"></i>
          <span>Download Direto</span>
        </a>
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

  DOM.playerPlayPauseBtn.addEventListener('click', togglePlayPause);
  DOM.playerNextBtn.addEventListener('click', playNextTrack);
  DOM.playerPrevBtn.addEventListener('click', playPrevTrack);

  audio.addEventListener('timeupdate', () => {
    if (!isNaN(audio.duration) && audio.duration > 0) {
      const progressPercent = (audio.currentTime / audio.duration) * 100;
      DOM.playerProgressBarFill.style.width = `${progressPercent}%`;
      DOM.playerCurrentTime.textContent = formatTime(audio.currentTime);
      DOM.playerTotalTime.textContent = formatTime(audio.duration);
    }
  });

  audio.addEventListener('ended', () => {
    playNextTrack();
  });

  DOM.playerProgressBarContainer.addEventListener('click', (e) => {
    if (!audio.duration) return;
    const rect = DOM.playerProgressBarContainer.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    const seekTime = (clickX / width) * audio.duration;
    audio.currentTime = seekTime;
  });

  DOM.playerVolumeSlider.addEventListener('input', (e) => {
    audio.volume = parseFloat(e.target.value);
    updateVolumeIcon(audio.volume);
  });

  DOM.playerVolumeBtn.addEventListener('click', () => {
    if (audio.volume > 0) {
      audio.dataset.prevVolume = audio.volume;
      audio.volume = 0;
      DOM.playerVolumeSlider.value = 0;
    } else {
      const prev = parseFloat(audio.dataset.prevVolume) || 0.8;
      audio.volume = prev;
      DOM.playerVolumeSlider.value = prev;
    }
    updateVolumeIcon(audio.volume);
  });

  DOM.playerDownloadBtn.addEventListener('click', () => {
    if (AppState.currentTrack) {
      startAutoDownload(AppState.currentTrack);
    } else {
      showToast('Aviso', 'Selecione uma música para baixar.', 'error');
    }
  });

  audio.addEventListener('play', () => {
    AppState.isPlaying = true;
    DOM.playerBar.classList.add('is-playing');
    setElementIcon(DOM.playerPlayPauseBtn, 'pause');
    updatePlayingCardsUI();
  });

  audio.addEventListener('pause', () => {
    AppState.isPlaying = false;
    DOM.playerBar.classList.remove('is-playing');
    setElementIcon(DOM.playerPlayPauseBtn, 'play');
    updatePlayingCardsUI();
  });

  audio.addEventListener('error', (e) => {
    console.error('Erro de reprodução de áudio:', e);
    showToast('Erro de Áudio', 'Não foi possível reproduzir esta faixa.', 'error');
    AppState.isPlaying = false;
    DOM.playerBar.classList.remove('is-playing');
  });
}

function playTrackByIndex(index) {
  if (index < 0 || index >= AppState.trackList.length) return;
  AppState.currentTrackIndex = index;
  const track = AppState.trackList[index];
  playTrack(track);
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

  AppState.currentTrack = track;

  DOM.playerTitle.textContent = track.title;
  DOM.playerArtist.textContent = track.artist;
  DOM.playerCoverImg.src = track.albumCoverThumb || track.albumCover || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=200&q=80';
  
  DOM.audioElement.src = track.previewUrl;
  DOM.audioElement.play().catch(err => {
    console.warn('Autoplay bloqueado ou erro ao tocar:', err);
  });

  // Integração com MediaSession para celulares (Tela de Bloqueio & Central de Controle)
  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album || 'SoundVault Music',
        artwork: [
          { src: track.albumCoverThumb || track.albumCover, sizes: '96x96', type: 'image/png' },
          { src: track.albumCover || track.albumCoverThumb, sizes: '512x512', type: 'image/png' }
        ]
      });

      navigator.mediaSession.setActionHandler('play', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('pause', () => togglePlayPause());
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNextTrack());
    } catch (_) {}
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
      body: JSON.stringify(track)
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

// ==========================================================================
// Mecanismo de Busca, Filtros e Informações de Músicas Baixadas
// ==========================================================================

let searchDownloadsTimeout = null;

function setupDownloadsSearchAndFilters() {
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
      AppState.musicFolderPath = folderPath || 'C:\\Users\\welli\\Music';

      DOM.folderPathDisplay.textContent = AppState.musicFolderPath;
      if (DOM.heroFolderCode) {
        DOM.heroFolderCode.textContent = AppState.musicFolderPath;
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
        albumCoverThumb: file.albumCoverThumb || null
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

  // Busca metadados enriquecidos atualizados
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
      if (DOM.profileFolderPathDisplay) DOM.profileFolderPathDisplay.textContent = user.storagePath || 'C:\\Users\\welli\\Music';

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
