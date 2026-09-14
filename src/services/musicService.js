/**
 * musicService.js
 * Motor Universal de Busca Multi-Fontes (Deezer + Apple Music / iTunes + YouTube / Web Audio).
 * Catálogo expandido de artistas e busca especializada de perfis musicais.
 */

const ytSearch = require('yt-search');
const spotifyService = require('./spotifyService');

// Cache em memória para gêneros e perfis de artistas individuais
const genreArtistsCache = new Map();
const individualArtistCache = new Map();

/**
 * Formata a duração em segundos para o formato "MM:SS"
 */
function formatDuration(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/**
 * Normaliza strings para chave de correspondência e deduplicação
 */
function cleanStringForMatch(str) {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
    .replace(/\(.*?\)|\[.*?\]/g, '') // remove parênteses e colchetes
    .replace(/feat\..*|ft\..*|prod\..*/gi, '') // remove feats
    .replace(/[^a-z0-9]/g, '') // remove pontuação e espaços
    .trim();
}

function generateMatchKey(title, artist) {
  const cTitle = cleanStringForMatch(title);
  const cArtist = cleanStringForMatch(artist);
  return `${cArtist}___${cTitle}`;
}

/**
 * Mapeia e normaliza uma faixa vinda do Deezer
 */
function normalizeDeezerTrack(track) {
  return {
    id: `dz_${track.id}`,
    rawId: String(track.id),
    title: track.title || track.title_short || 'Sem título',
    titleShort: track.title_short || track.title,
    artist: track.artist ? track.artist.name : 'Artista Desconhecido',
    artistId: track.artist ? String(track.artist.id) : null,
    artistPicture: track.artist?.picture_medium || track.artist?.picture || null,
    album: track.album ? track.album.title : 'Álbum Desconhecido',
    albumCover: track.album?.cover_big || track.album?.cover_medium || track.album?.cover || null,
    albumCoverThumb: track.album?.cover_small || track.album?.cover_medium || null,
    duration: track.duration || 0,
    durationFormatted: formatDuration(track.duration),
    previewUrl: track.preview || '',
    explicitLyrics: !!track.explicit_lyrics,
    rank: track.rank || 500000,
    releaseDate: track.release_date || null,
    source: 'Deezer',
    sources: ['Deezer']
  };
}

/**
 * Mapeia e normaliza uma faixa vinda da Apple Music / iTunes
 */
function normalizeItunesTrack(track) {
  const durationSec = track.trackTimeMillis ? Math.floor(track.trackTimeMillis / 1000) : 0;
  const highResCover = track.artworkUrl100 
    ? track.artworkUrl100.replace('100x100bb', '600x600bb') 
    : (track.artworkUrl60 || null);

  return {
    id: `it_${track.trackId}`,
    rawId: String(track.trackId),
    title: track.trackName || track.trackCensoredName || 'Sem título',
    titleShort: track.trackName,
    artist: track.artistName || 'Artista',
    artistId: track.artistId ? String(track.artistId) : null,
    artistPicture: null,
    album: track.collectionName || 'Single / Álbum',
    albumCover: highResCover,
    albumCoverThumb: track.artworkUrl100 || track.artworkUrl60 || null,
    duration: durationSec,
    durationFormatted: formatDuration(durationSec),
    previewUrl: track.previewUrl || '',
    explicitLyrics: track.trackExplicitness === 'explicit',
    rank: 750000,
    releaseDate: track.releaseDate || null,
    source: 'Apple Music',
    sources: ['Apple Music']
  };
}

/**
 * Mapeia e normaliza um vídeo do YouTube / Web Audio
 */
function normalizeYouTubeTrack(video) {
  let artist = video.author?.name || 'Web Audio';
  let title = video.title;

  if (video.title && video.title.includes(' - ')) {
    const parts = video.title.split(' - ');
    artist = parts[0].trim();
    title = parts.slice(1).join(' - ').trim();
  }

  const cleanTitle = title
    .replace(/\(?(Official (Music )?Video|Vídeo Oficial|Clipe Oficial|Audio|Áudio Oficial|Lyric Video|Letra|Legendado|HD|4K|Remastered|HQ)\)?/gi, '')
    .trim();

  return {
    id: `yt_${video.videoId}`,
    rawId: video.videoId,
    videoId: video.videoId,
    youtubeUrl: video.url,
    title: cleanTitle || title,
    titleShort: cleanTitle || title,
    artist: artist || 'YouTube Audio',
    artistId: null,
    artistPicture: null,
    album: 'YouTube Web Audio',
    albumCover: video.image || video.thumbnail || 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
    albumCoverThumb: video.thumbnail || video.image,
    duration: video.seconds || 0,
    durationFormatted: video.timestamp || formatDuration(video.seconds),
    previewUrl: `/api/stream/yt/${video.videoId}`,
    views: video.views || 0,
    viewsFormatted: video.views ? Number(video.views).toLocaleString('pt-BR') + ' views' : '',
    rank: Math.min(650000, video.views ? Math.floor(video.views / 20) : 350000),
    source: 'YouTube',
    sources: ['YouTube']
  };
}

const DEFAULT_GENRES = [
  { id: 0, name: 'Todos os Estilos', picture: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&q=80', color: '#8b5cf6' },
  { id: 132, name: 'Pop', picture: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=500&q=80', color: '#ec4899' },
  { id: 152, name: 'Rock & Heavy Metal', picture: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=500&q=80', color: '#ef4444' },
  { id: 80, name: 'Sertanejo', picture: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=500&q=80', color: '#f59e0b' },
  { id: 78, name: 'MPB', picture: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=500&q=80', color: '#10b981' },
  { id: 472, name: 'Rap / Hip-Hop', picture: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=500&q=80', color: '#06b6d4' },
  { id: 113, name: 'Eletrônica / Dance', picture: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80', color: '#3b82f6' },
  { id: 129, name: 'Jazz & Blues', picture: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=500&q=80', color: '#d97706' },
  { id: 165, name: 'R&B / Soul', picture: 'https://images.unsplash.com/photo-1445985543470-41fba5c3144a?w=500&q=80', color: '#a855f7' },
  { id: 144, name: 'Reggae', picture: 'https://images.unsplash.com/photo-1520523839898-507125cd53c1?w=500&q=80', color: '#84cc16' },
  { id: 98, name: 'Música Clássica', picture: 'https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=500&q=80', color: '#64748b' }
];
let cachedGenres = DEFAULT_GENRES;

/**
 * Obtém a lista de gêneros musicais populares com imagens e IDs (Instantâneo)
 */
async function getGenres() {
  return cachedGenres;
}

// Catálogo curado, autêntico e expandido de grandes artistas por gênero musical
const GENRE_ARTISTS_CATALOG = {
  // Rock & Heavy Metal & Prog (152)
  152: [
    'Dream Theater', 'Van Halen', 'Dr. Sin', 'Golpe de Estado', 'Angra', 'Sepultura', 
    'Queen', 'The Beatles', 'Pink Floyd', 'AC/DC', 'Guns N\' Roses', 'Led Zeppelin', 
    'Nirvana', 'Metallica', 'Linkin Park', 'Red Hot Chili Peppers', 'Scorpions', 
    'Bon Jovi', 'Iron Maiden', 'Judas Priest', 'Megadeth', 'Rush', 'Dio', 'Ozzy Osbourne', 
    'Black Sabbath', 'Pantera', 'Skid Row', 'Mötley Crüe', 'Whitesnake', 'Def Leppard', 
    'Deep Purple', 'Yes', 'King Crimson', 'Shaman', 'Viper', 'Legião Urbana', 
    'Capital Inicial', 'Titãs', 'Raul Seixas', 'Pitty', 'Charlie Brown Jr.', 'Aerosmith', 
    'Pearl Jam', 'Foo Fighters', 'Os Paralamas do Sucesso', 'System of a Down', 'Kiss', 
    'Dire Straits', 'The Rolling Stones', 'Evanescence', 'Audioslave', 'Creed', 'Skank', 
    'Raimundos', 'CPM 22', 'Engenheiros do Hawaii', 'Oasis', 'Ira!', 'Plebe Rude', 
    'Camisa de Vênus', 'Barão Vermelho', 'Ultraje a Rigor', 'RPM', 'Made in Brazil', 
    'Matanza', 'Velhas Virgens'
  ],
  // Pop (132)
  132: [
    'Michael Jackson', 'Madonna', 'Taylor Swift', 'Lady Gaga', 'Bruno Mars', 
    'Dua Lipa', 'Coldplay', 'Ariana Grande', 'Beyoncé', 'The Weeknd', 'Katy Perry', 
    'Ed Sheeran', 'Rihanna', 'Justin Bieber', 'Harry Styles', 'Billie Eilish', 
    'Adele', 'Shakira', 'Britney Spears', 'Maroon 5', 'Shawn Mendes', 'Miley Cyrus', 
    'Olivia Rodrigo', 'Sia', 'Sam Smith', 'Pabllo Vittar', 'IZA', 'Gloria Groove', 
    'Luísa Sonza', 'Anitta', 'Lana Del Rey', 'Lorde', 'Kylie Minogue', 'Elton John', 
    'George Michael', 'Whitney Houston', 'Céline Dion'
  ],
  // Sertanejo (80)
  80: [
    'Jorge & Mateus', 'Henrique & Juliano', 'Marília Mendonça', 'Gusttavo Lima', 
    'Zé Neto & Cristiano', 'Luan Santana', 'Ana Castela', 'Maiara & Maraisa', 
    'Matheus & Kauan', 'Chitãozinho & Xororó', 'Zezé Di Camargo & Luciano', 
    'Leandro & Leonardo', 'Victor & Leo', 'Hugo & Guilherme', 'Israel & Rodolffo', 
    'Simone Mendes', 'Bruno & Marrone', 'Lauana Prado', 'Murilo Huff', 'Eduardo Costa', 
    'João Bosco & Vinícius', 'Fernando & Sorocaba', 'Cristiano Araújo', 'Clayton & Romário', 
    'Guilherme & Benuto', 'Diego & Victor Hugo', 'Tião Carreiro & Pardinho', 
    'Milionário & José Rico', 'Rick & Renner', 'Giann & Giovani', 'Edson & Hudson', 
    'César Menotti & Fabiano'
  ],
  // MPB (78)
  78: [
    'Caetano Veloso', 'Gilberto Gil', 'Elis Regina', 'Chico Buarque', 'Milton Nascimento', 
    'Djavan', 'Gal Costa', 'Tim Maia', 'Seu Jorge', 'Marisa Monte', 'Maria Bethânia', 
    'Alceu Valença', 'Zé Ramalho', 'Gonzaguinha', 'Jorge Ben Jor', 'Novos Baianos', 
    'Rita Lee', 'Cazuza', 'Maria Gadú', 'Nando Reis', 'Vanessa da Mata', 'Adriana Calcanhotto', 
    'Lenine', 'Roberta Sá', 'Belchior', 'Toquinho', 'Vinicius de Moraes', 'Tom Jobim', 
    'Lô Borges', 'Beto Guedes', 'Cartola', 'Clara Nunes', 'Beth Carvalho', 'Zeca Pagodinho', 
    'Paulinho da Viola'
  ],
  // Rap / Hip-Hop (472)
  472: [
    'Eminem', 'Tupac Shakur', 'Snoop Dogg', 'Racionais MC\'s', 'Matuê', 'Filipe Ret', 
    'L7NNON', 'Djonga', 'Kendrick Lamar', 'Drake', '50 Cent', 'Jay-Z', 'Travis Scott', 
    'Post Malone', 'Hungria Hip Hop', 'BK\'', 'Orochi', 'MC Cabelinho', 'Sabotage', 
    'Emicida', 'Xamã', 'Baco Exu do Blues', 'Gabriel O Pensador', 'Kanye West', 'Dr. Dre', 
    'The Notorious B.I.G.', 'Tribo da Periferia', 'Costa Gold', 'Haikaiss', 'Veigh', 
    'KayBlack', 'Teto', 'Facção Central', 'Realidade Cruel', 'MV Bill', 'Dexter', 
    'Black Alien', 'Criolo'
  ],
  // Eletrônica / Dance (113)
  113: [
    'Alok', 'David Guetta', 'Avicii', 'Calvin Harris', 'Tiësto', 'Daft Punk', 
    'Martin Garrix', 'Swedish House Mafia', 'Marshmello', 'Vintage Culture', 
    'Armin van Buuren', 'Kygo', 'Deadmau5', 'The Chainsmokers', 'Steve Aoki', 
    'Cat Dealers', 'Dubdogz', 'Chemical Surf', 'Fatboy Slim', 'Skrillex', 'Bob Sinclar', 
    'Robin Schulz', 'KVSH', 'Illusionize', 'Bhaskar', 'Liu', 'Alan Walker', 
    'Boris Brejcha', 'Fisher', 'Meduza', 'Peggy Gou'
  ],
  // Jazz & Blues (129)
  129: [
    'Miles Davis', 'Louis Armstrong', 'John Coltrane', 'Ella Fitzgerald', 'Billie Holiday', 
    'B.B. King', 'Ray Charles', 'Nina Simone', 'Frank Sinatra', 'Chet Baker', 'Muddy Waters', 
    'Norah Jones', 'Stevie Ray Vaughan', 'Etta James', 'Nat King Cole', 'Duke Ellington', 
    'Eric Clapton', 'Buddy Guy', 'Diana Krall', 'Charles Mingus', 'Thelonious Monk', 
    'Dave Brubeck', 'Herbie Hancock', 'Sarah Vaughan', 'Robert Johnson', 'Albert King', 
    'Gary Moore'
  ],
  // Reggae (144)
  144: [
    'Bob Marley & The Wailers', 'Natiruts', 'Maneva', 'Ponto de Equilíbrio', 'Tribo de Jah', 
    'UB40', 'Peter Tosh', 'Jimmy Cliff', 'Alpha Blondy', 'Inner Circle', 'Damian Marley', 
    'Ziggy Marley', 'Planta & Raiz', 'Cidade Negra', 'SOJA', 'Groundation', 'Steel Pulse', 
    'Matisyahu', 'Gregory Isaacs', 'Chimarruts', 'Armandinho', 'Mato Seco', 'Maskavo', 
    'Edson Gomes', 'Adão Negro'
  ],
  // R&B / Soul (165)
  165: [
    'Stevie Wonder', 'Aretha Franklin', 'Marvin Gaye', 'Whitney Houston', 'Alicia Keys', 
    'John Legend', 'Usher', 'Amy Winehouse', 'Sam Cooke', 'Otis Redding', 'Earth, Wind & Fire', 
    'Al Green', 'Chaka Khan', 'Ne-Yo', 'Lionel Richie', 'Sade', 'Mary J. Blige', 'Chris Brown', 
    'SZA', 'Frank Ocean', 'Tinashe', 'Daniel Caesar', 'Giveon', 'H.E.R.', 'The Temptations', 
    'Smokey Robinson'
  ],
  // Música Clássica (98)
  98: [
    'Ludwig van Beethoven', 'Wolfgang Amadeus Mozart', 'Johann Sebastian Bach', 
    'Frédéric Chopin', 'Antonio Vivaldi', 'Pyotr Ilyich Tchaikovsky', 'Johannes Brahms', 
    'Claude Debussy', 'Franz Schubert', 'Heitor Villa-Lobos', 'Ennio Morricone', 
    'Hans Zimmer', 'John Williams', 'Ludovico Einaudi', 'Max Richter', 'Yiruma', 
    'Andrea Bocelli', 'Luciano Pavarotti', 'Giacomo Puccini', 'Giuseppe Verdi'
  ]
};

/**
 * Busca perfil individual de um artista (Deezer + Apple Music)
 */
async function fetchIndividualArtistProfile(artistName) {
  const cacheKey = artistName.toLowerCase().trim();
  if (individualArtistCache.has(cacheKey)) {
    return individualArtistCache.get(cacheKey);
  }

  // Tenta Deezer
  try {
    const res = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(artistName)}&limit=25`);
    if (res.ok) {
      const data = await res.json();
      if (data.data && data.data.length > 0) {
        const rawTarget = artistName.toLowerCase().trim();
        const cleanTarget = cleanStringForMatch(artistName);

        // Prioridade 1: Match exato de nome (case-insensitive), ordenado por maior número de fãs (nb_fan)
        const exactMatches = data.data.filter(a => a.name && a.name.trim().toLowerCase() === rawTarget);
        let match = null;
        if (exactMatches.length > 0) {
          exactMatches.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
          match = exactMatches[0];
        } else {
          // Prioridade 2: Match normalizado por cleanStringForMatch, ordenado por maior número de fãs
          const normalizedMatches = data.data.filter(a => cleanStringForMatch(a.name) === cleanTarget);
          if (normalizedMatches.length > 0) {
            normalizedMatches.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
            match = normalizedMatches[0];
          } else {
            // Prioridade 3: Artista com maior audiência do resultado
            const sortedByFans = [...data.data].sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
            match = sortedByFans[0];
          }
        }
        
        if (match) {
          const profile = {
            id: String(match.id),
            name: match.name,
            picture: match.picture_big || match.picture_medium || match.picture,
            pictureMedium: match.picture_medium,
            nbFan: match.nb_fan || 0,
            link: match.link
          };
          individualArtistCache.set(cacheKey, profile);
          return profile;
        }
      }
    }
  } catch (_) {}

  // Fallback perfil
  const fallbackProfile = {
    id: `custom_${Date.now()}_${Math.floor(Math.random()*1000)}`,
    name: artistName,
    picture: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
    pictureMedium: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=250&q=80',
    nbFan: null,
    link: null
  };
  individualArtistCache.set(cacheKey, fallbackProfile);
  return fallbackProfile;
}

/**
 * Pesquisa artistas em múltiplas fontes (Deezer e Apple Music)
 * Retorna todos os artistas correspondentes com imagem, fãs e gênero (até 100 artistas)
 */
async function searchArtists(query, limit = 100) {
  if (!query || !query.trim()) return [];
  const cleanQuery = query.trim();
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 20), 100);

  const [deezerRes, itunesRes] = await Promise.allSettled([
    fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanQuery)}&limit=${safeLimit}`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQuery)}&entity=musicArtist&limit=${safeLimit}&country=BR`).then(r => r.json())
  ]);

  const artistMap = new Map();
  const queryClean = cleanStringForMatch(cleanQuery);

  // 1. Processa Deezer Artists
  if (deezerRes.status === 'fulfilled' && deezerRes.value?.data) {
    deezerRes.value.data.forEach(a => {
      const key = cleanStringForMatch(a.name);
      artistMap.set(key, {
        id: String(a.id),
        name: a.name,
        picture: a.picture_big || a.picture_medium || a.picture,
        pictureMedium: a.picture_medium || a.picture,
        nbFan: a.nb_fan || 0,
        link: a.link,
        source: 'Deezer'
      });
    });
  }

  // 2. Processa iTunes Artists
  if (itunesRes.status === 'fulfilled' && itunesRes.value?.results) {
    itunesRes.value.results.forEach(a => {
      const key = cleanStringForMatch(a.artistName);
      if (!artistMap.has(key)) {
        artistMap.set(key, {
          id: `itunes_${a.artistId}`,
          name: a.artistName,
          picture: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=400&q=80',
          pictureMedium: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=250&q=80',
          nbFan: null,
          genre: a.primaryGenreName,
          source: 'Apple Music'
        });
      }
    });
  }

  // Ordena dando prioridade máxima para correspondência exata de nome
  const artists = Array.from(artistMap.values()).sort((a, b) => {
    const aClean = cleanStringForMatch(a.name);
    const bClean = cleanStringForMatch(b.name);
    if (aClean === queryClean && bClean !== queryClean) return -1;
    if (bClean === queryClean && aClean !== queryClean) return 1;
    return (b.nbFan || 0) - (a.nbFan || 0);
  });

  return artists.slice(0, limit);
}

/**
 * Retorna todos os artistas autênticos do gênero musical selecionado
 */
async function getArtistsByGenre(genreId) {
  const gId = parseInt(genreId, 10);
  const cacheKey = `genre_${gId}`;

  if (genreArtistsCache.has(cacheKey)) {
    return genreArtistsCache.get(cacheKey);
  }

  let artistNames = GENRE_ARTISTS_CATALOG[gId];
  if (!artistNames || artistNames.length === 0) {
    artistNames = GENRE_ARTISTS_CATALOG[152];
  }

  const artists = [];
  const batchSize = 25;
  for (let i = 0; i < artistNames.length; i += batchSize) {
    const batch = artistNames.slice(i, i + batchSize);
    const batchResults = await Promise.all(batch.map(name => fetchIndividualArtistProfile(name)));
    artists.push(...batchResults);
  }

  const result = {
    genreId: gId,
    total: artists.length,
    artists
  };

  genreArtistsCache.set(cacheKey, result);
  return result;
}

/**
 * Retorna a discografia completa de um artista
 */
async function getArtistFullDiscography(artistIdent) {
  const isNumeric = /^\d+$/.test(String(artistIdent).trim());
  let artist = null;
  let artistName = String(artistIdent).trim();

  // 1. Resolve o perfil do artista
  if (isNumeric) {
    try {
      const aRes = await fetch(`https://api.deezer.com/artist/${artistIdent}`);
      if (aRes.ok) {
        const aData = await aRes.json();
        if (aData.name) {
          artist = {
            id: String(aData.id),
            name: aData.name,
            picture: aData.picture_big || aData.picture_medium || aData.picture,
            nbFan: aData.nb_fan || 0,
            link: aData.link
          };
          artistName = aData.name;
        }
      }
    } catch (_) {}
  }

  if (!artist) {
    artist = await fetchIndividualArtistProfile(artistName);
    artistName = artist.name;
  }

  const trackMap = new Map();
  const cleanTargetArtist = cleanStringForMatch(artistName);

  // 2. Consulta paralela em Deezer, iTunes e YouTube para reunir a discografia mais completa
  const [deezerTopRes, itunesRes, ytRes] = await Promise.allSettled([
    artist.id && !artist.id.startsWith('custom_') 
      ? fetch(`https://api.deezer.com/artist/${artist.id}/top?limit=100`).then(r => r.json())
      : fetch(`https://api.deezer.com/search?q=artist:"${encodeURIComponent(artistName)}"&limit=100`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=song&limit=150&country=BR`).then(r => r.json()),
    ytSearch(`${artistName} full album discography official`)
  ]);

  // Processa Deezer
  if (deezerTopRes.status === 'fulfilled' && deezerTopRes.value?.data) {
    deezerTopRes.value.data.forEach(t => {
      const trackArtistClean = cleanStringForMatch(t.artist?.name || '');
      const matchArtist = trackArtistClean.includes(cleanTargetArtist) || cleanTargetArtist.includes(trackArtistClean);
      if (matchArtist) {
        const key = generateMatchKey(t.title, t.artist?.name || artistName);
        trackMap.set(key, normalizeDeezerTrack(t));
      }
    });
  }

  // Processa iTunes
  if (itunesRes.status === 'fulfilled' && itunesRes.value?.results) {
    itunesRes.value.results.forEach(t => {
      const trackArtistClean = cleanStringForMatch(t.artistName || '');
      const matchArtist = trackArtistClean.includes(cleanTargetArtist) || cleanTargetArtist.includes(trackArtistClean);
      if (matchArtist) {
        const key = generateMatchKey(t.trackName, t.artistName);
        if (trackMap.has(key)) {
          const existing = trackMap.get(key);
          if (!existing.sources.includes('Apple Music')) existing.sources.push('Apple Music');
          if (!existing.previewUrl && t.previewUrl) existing.previewUrl = t.previewUrl;
        } else {
          trackMap.set(key, normalizeItunesTrack(t));
        }
      }
    });
  }

  // Processa YouTube
  if (ytRes.status === 'fulfilled' && ytRes.value?.videos) {
    ytRes.value.videos.slice(0, 25).forEach(v => {
      if (v.seconds > 1200) return;
      const key = generateMatchKey(v.title, artistName);
      if (trackMap.has(key)) {
        const existing = trackMap.get(key);
        if (!existing.sources.includes('YouTube')) existing.sources.push('YouTube');
        existing.youtubeId = v.videoId;
      } else {
        const ytTrack = normalizeYouTubeTrack(v);
        ytTrack.artist = artistName;
        trackMap.set(key, ytTrack);
      }
    });
  }

  // Ordena por popularidade / rank
  const allTracks = Array.from(trackMap.values())
    .sort((a, b) => (b.rank || 0) - (a.rank || 0))
    .map((track, idx) => {
      track.rankingPosition = idx + 1;
      return track;
    });

  return {
    artist,
    total: allTracks.length,
    tracks: allTracks
  };
}

/**
 * Busca os maiores sucessos por gênero
 */
async function getTopTracksByGenre(genreId = 0, limit = 100) {
  const gId = parseInt(genreId, 10) || 0;
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 30), 100);
  let chartUrl = `https://api.deezer.com/chart/${gId}/tracks?limit=${safeLimit}`;
  
  try {
    const res = await fetch(chartUrl);
    if (res.ok) {
      const data = await res.json();
      if (data.data && data.data.length > 0) {
        const tracks = data.data.map((t, idx) => {
          const normalized = normalizeDeezerTrack(t);
          normalized.rankingPosition = idx + 1;
          return normalized;
        });
        return { genreId: gId, total: tracks.length, tracks };
      }
    }
  } catch (_) {}

  const fallback = await searchUnified('Hits 2026', limit);
  return {
    genreId: gId,
    total: fallback.tracks.length,
    tracks: fallback.tracks
  };
}

/**
 * Motor de Busca Multi-Fontes Universal:
 * Pesquisa simultaneamente em Deezer + Apple Music + YouTube / Web.
 * Garante que buscas por artistas (ex: Dream Theater, Van Halen, Dr. Sin, Golpe de Estado)
 * priorizem as músicas autênticas da banda com máxima relevância.
 */
async function searchUnified(query, limit = 150) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 150, 30), 250);

  if (!query || !query.trim()) {
    const defaultChart = await getTopTracksByGenre(0, safeLimit);
    return {
      query: '',
      artist: null,
      total: defaultChart.tracks.length,
      tracks: defaultChart.tracks
    };
  }

  const cleanQuery = query.trim();

  // 0. Verifica se o usuário colou um link do Spotify (Faixa, Playlist ou Álbum)
  if (cleanQuery.includes('open.spotify.com')) {
    try {
      const resolved = await spotifyService.resolveSpotifyUrl(cleanQuery);
      if (resolved && resolved.tracks && resolved.tracks.length > 0) {
        return {
          query: cleanQuery,
          spotifyInfo: {
            type: resolved.type,
            title: resolved.title,
            description: resolved.description,
            cover: resolved.cover
          },
          artist: null,
          total: resolved.tracks.length,
          tracks: resolved.tracks.map((t, idx) => {
            t.rankingPosition = idx + 1;
            return t;
          })
        };
      }
    } catch (err) {
      console.warn('[MusicService] Erro ao resolver link Spotify direto:', err.message);
    }
  }

  const queryClean = cleanStringForMatch(cleanQuery);

  // Executa simultaneamente em 5 endpoints paralelos ampliados (Deezer, iTunes, YouTube e Spotify):
  const [deezerTracksRes, deezerArtistRes, itunesRes, ytRes, spotifyTracksRes] = await Promise.allSettled([
    fetch(`https://api.deezer.com/search?q=${encodeURIComponent(cleanQuery)}&limit=${Math.min(safeLimit, 100)}`).then(r => r.json()),
    fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanQuery)}&limit=50`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQuery)}&entity=song&limit=${Math.min(safeLimit, 200)}&country=BR`).then(r => r.json()),
    ytSearch(cleanQuery),
    spotifyService.searchTracks(cleanQuery, Math.min(safeLimit, 50))
  ]);

  let artistData = null;
  const trackMap = new Map();

  // 1. Processa Deezer Tracks
  if (deezerTracksRes.status === 'fulfilled' && deezerTracksRes.value?.data) {
    deezerTracksRes.value.data.forEach(t => {
      const key = generateMatchKey(t.title, t.artist?.name);
      if (!trackMap.has(key)) {
        trackMap.set(key, normalizeDeezerTrack(t));
      }
    });
  }

  // 2. Processa Apple Music / iTunes Tracks
  if (itunesRes.status === 'fulfilled' && itunesRes.value?.results) {
    itunesRes.value.results.forEach(t => {
      const key = generateMatchKey(t.trackName, t.artistName);
      if (trackMap.has(key)) {
        const existing = trackMap.get(key);
        if (!existing.sources.includes('Apple Music')) existing.sources.push('Apple Music');
        if (!existing.previewUrl && t.previewUrl) existing.previewUrl = t.previewUrl;
        if (!existing.albumCover && t.artworkUrl100) {
          existing.albumCover = t.artworkUrl100.replace('100x100bb', '600x600bb');
        }
      } else {
        trackMap.set(key, normalizeItunesTrack(t));
      }
    });
  }

  // 3. Processa Spotify API Tracks
  if (spotifyTracksRes.status === 'fulfilled' && Array.isArray(spotifyTracksRes.value)) {
    spotifyTracksRes.value.forEach(st => {
      const key = generateMatchKey(st.title, st.artist);
      if (trackMap.has(key)) {
        const existing = trackMap.get(key);
        if (!existing.sources.includes('Spotify')) existing.sources.push('Spotify');
        if (!existing.spotifyUrl && st.spotifyUrl) existing.spotifyUrl = st.spotifyUrl;
        if (!existing.previewUrl && st.previewUrl) existing.previewUrl = st.previewUrl;
      } else {
        trackMap.set(key, st);
      }
    });
  }

  // 4. Processa YouTube Universal Tracks (expandido até 50 vídeos)
  if (ytRes.status === 'fulfilled' && ytRes.value?.videos) {
    const ytVideos = ytRes.value.videos.slice(0, 50);
    ytVideos.forEach(v => {
      if (v.seconds > 1200) return;

      const key = generateMatchKey(v.title, v.author?.name);
      if (trackMap.has(key)) {
        const existing = trackMap.get(key);
        if (!existing.sources.includes('YouTube')) existing.sources.push('YouTube');
        existing.youtubeId = v.videoId;
        existing.youtubeUrl = v.url;
      } else {
        const ytTrack = normalizeYouTubeTrack(v);
        trackMap.set(`yt_${v.videoId}`, ytTrack);
      }
    });
  }

  // 5. Inteligência de Desambiguação: É Busca por MÚSICA ou Busca por ARTISTA?
  const tracksArray = Array.from(trackMap.values());
  const exactSongMatches = tracksArray.filter(t => cleanStringForMatch(t.title || '') === queryClean);
  const hasExactSongMatch = exactSongMatches.length > 0;

  artistData = null;

  if (deezerArtistRes.status === 'fulfilled' && deezerArtistRes.value?.data?.length > 0) {
    const candidates = deezerArtistRes.value.data.slice();
    const rawTarget = cleanQuery.toLowerCase().trim();

    // Prioridade 1: Match exato de nome (case-insensitive) ordenado por maior audiência
    const exactRaw = candidates.filter(c => c.name && c.name.trim().toLowerCase() === rawTarget);
    let exactArtist = null;
    if (exactRaw.length > 0) {
      exactRaw.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
      exactArtist = exactRaw[0];
    } else {
      const normalizedMatches = candidates.filter(c => cleanStringForMatch(c.name) === queryClean);
      if (normalizedMatches.length > 0) {
        normalizedMatches.sort((a, b) => (b.nb_fan || 0) - (a.nb_fan || 0));
        exactArtist = normalizedMatches[0];
      }
    }

    if (exactArtist) {
      const fanCount = exactArtist.nb_fan || 0;
      const isDominantArtist = hasExactSongMatch ? (fanCount >= 500000) : (fanCount >= 1000 || candidates.length === 1);

      if (isDominantArtist) {
        artistData = {
          id: String(exactArtist.id),
          name: exactArtist.name,
          picture: exactArtist.picture_big || exactArtist.picture_medium || exactArtist.picture,
          nbFan: fanCount,
          link: exactArtist.link
        };

        try {
          // Busca ampliada dos Top Hits do Artista (até 100 faixas)
          const topRes = await fetch(`https://api.deezer.com/artist/${exactArtist.id}/top?limit=100`);
          if (topRes.ok) {
            const topJson = await topRes.json();
            if (topJson.data) {
              topJson.data.forEach(t => {
                const key = generateMatchKey(t.title, exactArtist.name);
                if (!trackMap.has(key)) {
                  trackMap.set(key, normalizeDeezerTrack(t));
                }
              });
            }
          }

          // Busca faixas dos álbuns oficiais para enriquecer catálogo autêntico
          const albumsRes = await fetch(`https://api.deezer.com/artist/${exactArtist.id}/albums?limit=10`);
          if (albumsRes.ok) {
            const albumsJson = await albumsRes.json();
            if (albumsJson.data && albumsJson.data.length > 0) {
              const topAlbums = albumsJson.data.slice(0, 5);
              const albumTrackPromises = topAlbums.map(alb => 
                fetch(`https://api.deezer.com/album/${alb.id}/tracks?limit=30`).then(r => r.json()).catch(() => null)
              );
              const albumTracksResults = await Promise.all(albumTrackPromises);
              albumTracksResults.forEach((atr, aIdx) => {
                if (atr && atr.data) {
                  const albMeta = topAlbums[aIdx];
                  atr.data.forEach(t => {
                    const key = generateMatchKey(t.title, exactArtist.name);
                    if (!trackMap.has(key)) {
                      const norm = normalizeDeezerTrack(t);
                      if (albMeta && albMeta.cover_big && (!norm.albumCover || norm.albumCover.includes('unsplash'))) {
                        norm.albumCover = albMeta.cover_xl || albMeta.cover_big;
                        norm.albumCoverThumb = albMeta.cover_medium;
                        norm.album = albMeta.title;
                      }
                      trackMap.set(key, norm);
                    }
                  });
                }
              });
            }
          }
        } catch (_) {}
      }
    }
  }

  // Se ainda não identificou artista pelo endpoint de artistas, verifica se as faixas retornadas pertencem a um artista com este nome exato (apenas se não for correspondência exata de música)
  if (!artistData && !hasExactSongMatch && deezerTracksRes.status === 'fulfilled' && deezerTracksRes.value?.data?.length > 0) {
    const trackWithExactArtist = deezerTracksRes.value.data.find(t => t.artist && cleanStringForMatch(t.artist.name) === queryClean);
    if (trackWithExactArtist && trackWithExactArtist.artist) {
      const art = trackWithExactArtist.artist;
      artistData = {
        id: String(art.id),
        name: art.name,
        picture: art.picture_big || art.picture_medium || art.picture,
        nbFan: 0,
        link: art.link
      };
    }
  }

  // 6. Pontuação de Relevância Inteligente
  const queryWords = cleanQuery.toLowerCase().split(/\s+/).filter(w => w.length > 1);

  const mergedTracks = Array.from(trackMap.values())
    .map(track => {
      let score = track.rank || 0;
      const titleClean = cleanStringForMatch(track.title || '');
      const artistClean = cleanStringForMatch(track.artist || '');
      const titleLower = (track.title || '').toLowerCase();

      // PRIORIDADE #1: Título Exato da Música (ex: "Bohemian Rhapsody", "Die With A Smile", "Hotel California")
      if (titleClean === queryClean) {
        score += 5000000;
      } else if (titleClean.startsWith(queryClean)) {
        score += 3500000;
      } else if (titleClean.includes(queryClean)) {
        score += 2500000;
      }

      // PRIORIDADE #2: Nome do Artista (quando a busca é por artista)
      if (artistData && artistClean === cleanStringForMatch(artistData.name)) {
        score += 3000000;
      } else if (artistClean === queryClean) {
        score += 2000000;
      } else if (artistClean.includes(queryClean)) {
        score += 1000000;
      }

      // PRIORIDADE #3: Todas as palavras no título da música
      const matchAllWordsInTitle = queryWords.every(w => titleLower.includes(w));
      if (matchAllWordsInTitle) {
        score += 1800000;
      }

      // Bônus se contiver palavras da busca entre título e artista
      const matchAllWords = queryWords.every(w => titleLower.includes(w) || (track.artist || '').toLowerCase().includes(w));
      if (matchAllWords) {
        score += 500000;
      }

      // Bônus por presença em múltiplos motores (Deezer, Apple, Spotify, YouTube)
      score += (track.sources.length - 1) * 200000;

      // Penalizações para covers/karaokês se o usuário não pediu explicitamente
      if (!queryWords.includes('karaoke') && titleLower.includes('karaoke')) {
        score -= 3000000;
      }
      if (!queryWords.includes('tribute') && titleLower.includes('tribute')) {
        score -= 2000000;
      }

      track.calculatedScore = score;
      return track;
    })
    .sort((a, b) => b.calculatedScore - a.calculatedScore)
    .slice(0, safeLimit)
    .map((t, idx) => {
      t.rankingPosition = idx + 1;
      return t;
    });

  return {
    query: cleanQuery,
    artist: artistData,
    total: mergedTracks.length,
    tracks: mergedTracks
  };
}

/**
 * Busca a discografia oficial completa de um artista organizada por álbuns
 * @param {string|number} artistIdent Nome ou ID do artista
 */
async function getArtistDiscographyAlbums(artistIdent) {
  const isNumeric = /^\d+$/.test(String(artistIdent).trim());
  let artist = null;
  let artistName = String(artistIdent).trim();

  // 1. Resolve o perfil do artista
  if (isNumeric) {
    try {
      const aRes = await fetch(`https://api.deezer.com/artist/${artistIdent}`);
      if (aRes.ok) {
        const aData = await aRes.json();
        if (aData.name) {
          artist = {
            id: String(aData.id),
            name: aData.name,
            picture: aData.picture_big || aData.picture_medium || aData.picture,
            nbFan: aData.nb_fan || 0,
            link: aData.link
          };
          artistName = aData.name;
        }
      }
    } catch (_) {}
  }

  if (!artist) {
    artist = await fetchIndividualArtistProfile(artistName);
    artistName = artist.name;
  }

  const albumMap = new Map();
  const cleanTargetArtist = cleanStringForMatch(artistName);

  // 2. Consulta paralela em Deezer e iTunes para álbuns
  const [deezerAlbumsRes, itunesAlbumsRes] = await Promise.allSettled([
    artist.id && !artist.id.startsWith('custom_')
      ? fetch(`https://api.deezer.com/artist/${artist.id}/albums?limit=150`).then(r => r.json())
      : fetch(`https://api.deezer.com/search/album?q=artist:"${encodeURIComponent(artistName)}"&limit=150`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(artistName)}&entity=album&limit=100&country=BR`).then(r => r.json())
  ]);

  // Processa álbuns Deezer
  if (deezerAlbumsRes.status === 'fulfilled' && deezerAlbumsRes.value?.data) {
    deezerAlbumsRes.value.data.forEach(a => {
      const titleLower = (a.title || '').toLowerCase();
      let recordType = a.record_type || 'album';
      let recordTypeLabel = 'Álbum de Estúdio';

      if (recordType === 'single' || titleLower.includes(' - single')) {
        recordType = 'single';
        recordTypeLabel = 'Single';
      } else if (recordType === 'ep' || titleLower.includes(' - ep')) {
        recordType = 'ep';
        recordTypeLabel = 'EP';
      } else if (
        recordType === 'compile' || 
        titleLower.includes('greatest hits') || 
        titleLower.includes('best of') || 
        titleLower.includes('coletânea') || 
        titleLower.includes('anthology') ||
        titleLower.includes('essentials') ||
        titleLower.includes('gold')
      ) {
        recordType = 'compilation';
        recordTypeLabel = 'Coletânea';
      } else if (titleLower.includes('live') || titleLower.includes('ao vivo') || titleLower.includes('in concert') || titleLower.includes('at the ')) {
        recordType = 'live';
        recordTypeLabel = 'Álbum Ao Vivo';
      }

      const releaseYear = a.release_date ? String(a.release_date).split('-')[0] : (a.release_date || 'Desconhecido');
      const cleanTitle = cleanStringForMatch(a.title);

      const albumObj = {
        id: String(a.id),
        title: a.title,
        artist: artist.name,
        cover: a.cover_xl || a.cover_big || a.cover_medium || a.cover,
        coverThumb: a.cover_medium || a.cover_small || a.cover,
        releaseDate: a.release_date || '',
        releaseYear: releaseYear,
        recordType,
        recordTypeLabel,
        trackCount: a.nb_tracks || 0,
        explicitLyrics: !!a.explicit_lyrics,
        fans: a.fans || 0,
        genreId: a.genre_id || 0,
        link: a.link,
        source: 'Deezer'
      };

      albumMap.set(cleanTitle, albumObj);
    });
  }

  // Processa álbuns iTunes para enriquecer capas e incluir raridades
  if (itunesAlbumsRes.status === 'fulfilled' && itunesAlbumsRes.value?.results) {
    itunesAlbumsRes.value.results.forEach(a => {
      const itArtistClean = cleanStringForMatch(a.artistName || '');
      const matchArtist = itArtistClean.includes(cleanTargetArtist) || cleanTargetArtist.includes(itArtistClean);
      if (!matchArtist) return;

      const cleanTitle = cleanStringForMatch(a.collectionName || '');
      const highResCover = a.artworkUrl100 ? a.artworkUrl100.replace('100x100bb', '600x600bb') : null;
      const releaseYear = a.releaseDate ? a.releaseDate.substring(0, 4) : 'Desconhecido';

      let recordType = 'album';
      let recordTypeLabel = 'Álbum de Estúdio';
      const titleLower = (a.collectionName || '').toLowerCase();

      if (titleLower.includes(' - single') || a.trackCount === 1) {
        recordType = 'single';
        recordTypeLabel = 'Single';
      } else if (titleLower.includes(' - ep') || (a.trackCount >= 2 && a.trackCount <= 5)) {
        recordType = 'ep';
        recordTypeLabel = 'EP';
      } else if (titleLower.includes('greatest hits') || titleLower.includes('best of') || titleLower.includes('coletânea') || titleLower.includes('anthology')) {
        recordType = 'compilation';
        recordTypeLabel = 'Coletânea';
      } else if (titleLower.includes('live') || titleLower.includes('ao vivo')) {
        recordType = 'live';
        recordTypeLabel = 'Álbum Ao Vivo';
      }

      if (albumMap.has(cleanTitle)) {
        const existing = albumMap.get(cleanTitle);
        if (!existing.cover && highResCover) existing.cover = highResCover;
        if (!existing.releaseDate && a.releaseDate) existing.releaseDate = a.releaseDate;
        if (existing.trackCount === 0 && a.trackCount) existing.trackCount = a.trackCount;
      } else {
        albumMap.set(cleanTitle, {
          id: `itunes_${a.collectionId}`,
          title: a.collectionName,
          artist: a.artistName || artist.name,
          cover: highResCover || a.artworkUrl100,
          coverThumb: a.artworkUrl100 || a.artworkUrl60,
          releaseDate: a.releaseDate ? a.releaseDate.substring(0, 10) : '',
          releaseYear,
          recordType,
          recordTypeLabel,
          trackCount: a.trackCount || 0,
          explicitLyrics: a.collectionExplicitness === 'explicit',
          fans: 0,
          genreId: 0,
          link: a.collectionViewUrl,
          source: 'Apple Music'
        });
      }
    });
  }

  // Converte para array e ordena por ano mais recente por padrão
  const allAlbums = Array.from(albumMap.values()).sort((a, b) => {
    const yearA = parseInt(a.releaseYear, 10) || 0;
    const yearB = parseInt(b.releaseYear, 10) || 0;
    return yearB - yearA;
  });

  // Estatísticas da discografia
  const studioAlbumsCount = allAlbums.filter(a => a.recordType === 'album').length;
  const singlesCount = allAlbums.filter(a => a.recordType === 'single' || a.recordType === 'ep').length;
  const liveAndCompCount = allAlbums.filter(a => a.recordType === 'live' || a.recordType === 'compilation').length;

  return {
    artist,
    total: allAlbums.length,
    stats: {
      totalAlbums: allAlbums.length,
      studioAlbumsCount,
      singlesCount,
      liveAndCompCount
    },
    albums: allAlbums
  };
}

/**
 * Obtém detalhes completos e todas as faixas de um álbum
 * @param {string|number} albumId ID do álbum no Deezer ou iTunes
 */
async function getAlbumDetailsAndTracks(albumId) {
  const idStr = String(albumId).trim();

  // Caso seja ID do Deezer
  if (!idStr.startsWith('itunes_')) {
    try {
      const [albumRes, tracksRes] = await Promise.all([
        fetch(`https://api.deezer.com/album/${idStr}`),
        fetch(`https://api.deezer.com/album/${idStr}/tracks?limit=100`)
      ]);

      if (albumRes.ok) {
        const albumData = await albumRes.json();
        const tracksData = tracksRes.ok ? await tracksRes.json() : { data: [] };

        const tracks = (tracksData.data || albumData.tracks?.data || []).map((t, idx) => {
          return {
            id: String(t.id),
            trackPosition: t.track_position || (idx + 1),
            title: t.title,
            artist: t.artist?.name || albumData.artist?.name || 'Artista',
            album: albumData.title,
            albumId: String(albumData.id),
            duration: t.duration || 0,
            durationFormatted: formatDuration(t.duration || 0),
            previewUrl: t.preview || '',
            albumCover: albumData.cover_xl || albumData.cover_big || albumData.cover_medium || albumData.cover,
            albumCoverThumb: albumData.cover_medium || albumData.cover_small || albumData.cover,
            explicitLyrics: !!t.explicit_lyrics,
            rank: t.rank || 0,
            source: 'Deezer'
          };
        });

        return {
          id: String(albumData.id),
          title: albumData.title,
          artist: albumData.artist?.name || 'Artista',
          cover: albumData.cover_xl || albumData.cover_big || albumData.cover_medium,
          coverThumb: albumData.cover_medium || albumData.cover_small,
          releaseDate: albumData.release_date || '',
          releaseYear: albumData.release_date ? albumData.release_date.substring(0, 4) : '',
          label: albumData.label || '',
          genres: albumData.genres?.data?.map(g => g.name) || [],
          totalDuration: albumData.duration || 0,
          totalDurationFormatted: formatDuration(albumData.duration || 0),
          totalTracks: tracks.length,
          tracks
        };
      }
    } catch (err) {
      console.warn(`[MusicService] Erro ao buscar álbum Deezer ${albumId}:`, err.message);
    }
  }

  // Caso seja ID do iTunes ou fallback
  const itunesId = idStr.replace('itunes_', '');
  try {
    const itRes = await fetch(`https://itunes.apple.com/lookup?id=${itunesId}&entity=song&country=BR`);
    if (itRes.ok) {
      const itData = await itRes.json();
      if (itData.results && itData.results.length > 0) {
        const albumInfo = itData.results[0];
        const rawTracks = itData.results.slice(1);

        const tracks = rawTracks.map((t, idx) => {
          const durSec = Math.round((t.trackTimeMillis || 0) / 1000);
          return {
            id: String(t.trackId),
            trackPosition: t.trackNumber || (idx + 1),
            title: t.trackName,
            artist: t.artistName || albumInfo.artistName,
            album: albumInfo.collectionName,
            albumId: String(albumInfo.collectionId),
            duration: durSec,
            durationFormatted: formatDuration(durSec),
            previewUrl: t.previewUrl || '',
            albumCover: t.artworkUrl100 ? t.artworkUrl100.replace('100x100bb', '600x600bb') : null,
            albumCoverThumb: t.artworkUrl100 || t.artworkUrl60,
            explicitLyrics: t.trackExplicitness === 'explicit',
            rank: 0,
            source: 'Apple Music'
          };
        });

        const highResCover = albumInfo.artworkUrl100 ? albumInfo.artworkUrl100.replace('100x100bb', '600x600bb') : null;
        return {
          id: String(albumInfo.collectionId),
          title: albumInfo.collectionName,
          artist: albumInfo.artistName,
          cover: highResCover || albumInfo.artworkUrl100,
          coverThumb: albumInfo.artworkUrl100 || albumInfo.artworkUrl60,
          releaseDate: albumInfo.releaseDate ? albumInfo.releaseDate.substring(0, 10) : '',
          releaseYear: albumInfo.releaseDate ? albumInfo.releaseDate.substring(0, 4) : '',
          label: albumInfo.copyright || '',
          genres: [albumInfo.primaryGenreName].filter(Boolean),
          totalDuration: tracks.reduce((acc, t) => acc + t.duration, 0),
          totalDurationFormatted: formatDuration(tracks.reduce((acc, t) => acc + t.duration, 0)),
          totalTracks: tracks.length,
          tracks
        };
      }
    }
  } catch (err) {
    console.warn(`[MusicService] Erro ao buscar álbum iTunes ${albumId}:`, err.message);
  }

  throw new Error(`Não foi possível obter as faixas do álbum ${albumId}.`);
}

/**
 * Busca de músicas por palavra-chave (até 150 faixas por padrão)
 */
async function searchTracks(query, limit = 150) {
  const result = await searchUnified(query, limit);
  return {
    query: result.query,
    total: result.total,
    tracks: result.tracks
  };
}

// ==========================================================================
// Fase 19: Hub de Tendências Globais & Plataformas Legítimas
// ==========================================================================

const GLOBAL_CHARTS_DATA = {
  billboard: {
    id: 'billboard',
    title: 'Billboard Hot 100 All-Time',
    subtitle: 'Os maiores sucessos da história das paradas mundiais',
    icon: 'trophy',
    tracks: [
      {
        rank: 1,
        title: 'Blinding Lights',
        artist: 'The Weeknd',
        album: 'After Hours',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/250x250-000000-80-0-0.jpg',
        duration: 200,
        durationFormatted: '3:20',
        releaseYear: '2020',
        genre: 'Pop / Synthwave',
        badge: '🏆 #1 All-Time',
        streams: '+4.3 Bilhões'
      },
      {
        rank: 2,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
        album: '÷ (Divide)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/250x250-000000-80-0-0.jpg',
        duration: 233,
        durationFormatted: '3:53',
        releaseYear: '2017',
        genre: 'Pop',
        badge: '🥈 #2 All-Time',
        streams: '+4.0 Bilhões'
      },
      {
        rank: 3,
        title: 'Someone You Loved',
        artist: 'Lewis Capaldi',
        album: 'Divinely Uninspired to a Hellish Extent',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/7df47321e8e45ea73145455913e61c94/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/7df47321e8e45ea73145455913e61c94/250x250-000000-80-0-0.jpg',
        duration: 182,
        durationFormatted: '3:02',
        releaseYear: '2019',
        genre: 'Pop / Ballad',
        badge: '🥉 #3 All-Time',
        streams: '+3.6 Bilhões'
      },
      {
        rank: 4,
        title: 'Starboy',
        artist: 'The Weeknd ft. Daft Punk',
        album: 'Starboy',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/6c20842841cf98f01b17a523a2f3a677/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/6c20842841cf98f01b17a523a2f3a677/250x250-000000-80-0-0.jpg',
        duration: 230,
        durationFormatted: '3:50',
        releaseYear: '2016',
        genre: 'R&B / Electronic',
        badge: 'Top Hit',
        streams: '+3.5 Bilhões'
      },
      {
        rank: 5,
        title: 'Sunflower',
        artist: 'Post Malone & Swae Lee',
        album: "Spider-Man: Into the Spider-Verse",
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/42bf50b4ec1ba96dc0ae54e7d4d03603/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/42bf50b4ec1ba96dc0ae54e7d4d03603/250x250-000000-80-0-0.jpg',
        duration: 158,
        durationFormatted: '2:38',
        releaseYear: '2018',
        genre: 'Hip-Hop / Pop',
        badge: 'Top Hit',
        streams: '+3.4 Bilhões'
      },
      {
        rank: 6,
        title: 'As It Was',
        artist: 'Harry Styles',
        album: "Harry's House",
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/2290479c941d3d63c5826f4f202283cb/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/2290479c941d3d63c5826f4f202283cb/250x250-000000-80-0-0.jpg',
        duration: 167,
        durationFormatted: '2:47',
        releaseYear: '2022',
        genre: 'Indie Pop / Synthpop',
        badge: 'Top Hit',
        streams: '+3.4 Bilhões'
      },
      {
        rank: 7,
        title: 'Stay',
        artist: 'The Kid LAROI & Justin Bieber',
        album: 'F*CK LOVE 3: OVER YOU',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/1915f013d2f97a55ca4237ec9b1c73ec/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/1915f013d2f97a55ca4237ec9b1c73ec/250x250-000000-80-0-0.jpg',
        duration: 141,
        durationFormatted: '2:21',
        releaseYear: '2021',
        genre: 'Pop Rock',
        badge: 'Top Hit',
        streams: '+3.2 Bilhões'
      },
      {
        rank: 8,
        title: 'Believer',
        artist: 'Imagine Dragons',
        album: 'Evolve',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/406085a53e9a5996057a62ce53d5aee2/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/406085a53e9a5996057a62ce53d5aee2/250x250-000000-80-0-0.jpg',
        duration: 204,
        durationFormatted: '3:24',
        releaseYear: '2017',
        genre: 'Alternative Rock',
        badge: 'Top Hit',
        streams: '+3.1 Bilhões'
      },
      {
        rank: 9,
        title: 'Heat Waves',
        artist: 'Glass Animals',
        album: 'Dreamland',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/a145ee2b81062eb1bf37e7a78377d0ca/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/a145ee2b81062eb1bf37e7a78377d0ca/250x250-000000-80-0-0.jpg',
        duration: 238,
        durationFormatted: '3:58',
        releaseYear: '2020',
        genre: 'Indie Pop',
        badge: 'Top Hit',
        streams: '+3.0 Bilhões'
      },
      {
        rank: 10,
        title: 'Levitating',
        artist: 'Dua Lipa',
        album: 'Future Nostalgia',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/a0db2fc28d30e55648c66e746a5be431/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/a0db2fc28d30e55648c66e746a5be431/250x250-000000-80-0-0.jpg',
        duration: 203,
        durationFormatted: '3:23',
        releaseYear: '2020',
        genre: 'Disco Pop',
        badge: 'Top Hit',
        streams: '+2.9 Bilhões'
      },
      {
        rank: 11,
        title: 'Uptown Funk',
        artist: 'Mark Ronson ft. Bruno Mars',
        album: 'Uptown Special',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/97f58d281da169fe5a92cfb303e9ff6b/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/97f58d281da169fe5a92cfb303e9ff6b/250x250-000000-80-0-0.jpg',
        duration: 270,
        durationFormatted: '4:30',
        releaseYear: '2014',
        genre: 'Funk / Pop',
        badge: 'Top Hit',
        streams: '+2.8 Bilhões'
      },
      {
        rank: 12,
        title: 'Closer',
        artist: 'The Chainsmokers ft. Halsey',
        album: 'Collage EP',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/63a18a56286780c85b5d1e67e3cb7d45/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/63a18a56286780c85b5d1e67e3cb7d45/250x250-000000-80-0-0.jpg',
        duration: 244,
        durationFormatted: '4:04',
        releaseYear: '2016',
        genre: 'Dance / Pop',
        badge: 'Top Hit',
        streams: '+2.9 Bilhões'
      },
      {
        rank: 13,
        title: 'Rolling in the Deep',
        artist: 'Adele',
        album: '21',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/0b8e6aa5e54d80c36087b32252a13f70/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/0b8e6aa5e54d80c36087b32252a13f70/250x250-000000-80-0-0.jpg',
        duration: 228,
        durationFormatted: '3:48',
        releaseYear: '2011',
        genre: 'Soul / Pop',
        badge: 'Top Hit',
        streams: '+2.4 Bilhões'
      },
      {
        rank: 14,
        title: 'Counting Stars',
        artist: 'OneRepublic',
        album: 'Native',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/f03e6d8a39744cba8f075d5b7a58a741/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/f03e6d8a39744cba8f075d5b7a58a741/250x250-000000-80-0-0.jpg',
        duration: 257,
        durationFormatted: '4:17',
        releaseYear: '2013',
        genre: 'Pop Rock',
        badge: 'Top Hit',
        streams: '+2.7 Bilhões'
      },
      {
        rank: 15,
        title: 'Bad Guy',
        artist: 'Billie Eilish',
        album: 'WHEN WE ALL FALL ASLEEP, WHERE DO WE GO?',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/1b73e5bf0d6f2fe4da9fec0e5ec8f67e/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/1b73e5bf0d6f2fe4da9fec0e5ec8f67e/250x250-000000-80-0-0.jpg',
        duration: 194,
        durationFormatted: '3:14',
        releaseYear: '2019',
        genre: 'Alt-Pop',
        badge: 'Top Hit',
        streams: '+2.6 Bilhões'
      },
      {
        rank: 16,
        title: 'Circles',
        artist: 'Post Malone',
        album: "Hollywood's Bleeding",
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/b272ecaa0808a32d1844b3c79beffca9/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/b272ecaa0808a32d1844b3c79beffca9/250x250-000000-80-0-0.jpg',
        duration: 215,
        durationFormatted: '3:35',
        releaseYear: '2019',
        genre: 'Pop Rock',
        badge: 'Top Hit',
        streams: '+2.5 Bilhões'
      },
      {
        rank: 17,
        title: 'Shallow',
        artist: 'Lady Gaga & Bradley Cooper',
        album: 'A Star Is Born Soundtrack',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/2a3df29a73bbfae72be61f3a25b1ea51/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/2a3df29a73bbfae72be61f3a25b1ea51/250x250-000000-80-0-0.jpg',
        duration: 216,
        durationFormatted: '3:36',
        releaseYear: '2018',
        genre: 'Pop / Country Rock',
        badge: 'Top Hit',
        streams: '+2.5 Bilhões'
      },
      {
        rank: 18,
        title: 'Flowers',
        artist: 'Miley Cyrus',
        album: 'Endless Summer Vacation',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/15d4872c572b9a7ea2b5e28a52862d29/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/15d4872c572b9a7ea2b5e28a52862d29/250x250-000000-80-0-0.jpg',
        duration: 200,
        durationFormatted: '3:20',
        releaseYear: '2023',
        genre: 'Pop / Disco',
        badge: 'Record Breaker',
        streams: '+2.2 Bilhões'
      },
      {
        rank: 19,
        title: 'Cruel Summer',
        artist: 'Taylor Swift',
        album: 'Lover',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/d11756209ee9306b64f9f69f201b1319/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/d11756209ee9306b64f9f69f201b1319/250x250-000000-80-0-0.jpg',
        duration: 178,
        durationFormatted: '2:58',
        releaseYear: '2019',
        genre: 'Synthpop',
        badge: 'Top Hit',
        streams: '+2.3 Bilhões'
      },
      {
        rank: 20,
        title: 'Viva La Vida',
        artist: 'Coldplay',
        album: 'Viva La Vida or Death and All His Friends',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/03ea639a04a552bfefef3593b490f23a/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/03ea639a04a552bfefef3593b490f23a/250x250-000000-80-0-0.jpg',
        duration: 242,
        durationFormatted: '4:02',
        releaseYear: '2008',
        genre: 'Baroque Pop / Rock',
        badge: 'Top Hit',
        streams: '+2.4 Bilhões'
      }
    ]
  },
  billions: {
    id: 'billions',
    title: 'Spotify Billions Club',
    subtitle: 'As canções mais transmitidas de toda a era do streaming',
    icon: 'gem',
    tracks: [
      {
        rank: 1,
        title: 'Blinding Lights',
        artist: 'The Weeknd',
        album: 'After Hours',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/250x250-000000-80-0-0.jpg',
        duration: 200,
        durationFormatted: '3:20',
        releaseYear: '2020',
        genre: 'Synthpop',
        badge: '💎 4.3B Plays',
        streams: '4.35 Bilhões'
      },
      {
        rank: 2,
        title: 'Shape of You',
        artist: 'Ed Sheeran',
        album: '÷ (Divide)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/250x250-000000-80-0-0.jpg',
        duration: 233,
        durationFormatted: '3:53',
        releaseYear: '2017',
        genre: 'Pop',
        badge: '💎 4.0B Plays',
        streams: '4.02 Bilhões'
      },
      {
        rank: 3,
        title: 'Someone You Loved',
        artist: 'Lewis Capaldi',
        album: 'Divinely Uninspired',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/7df47321e8e45ea73145455913e61c94/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/7df47321e8e45ea73145455913e61c94/250x250-000000-80-0-0.jpg',
        duration: 182,
        durationFormatted: '3:02',
        releaseYear: '2019',
        genre: 'Pop',
        badge: '💎 3.6B Plays',
        streams: '3.62 Bilhões'
      },
      {
        rank: 4,
        title: 'Starboy',
        artist: 'The Weeknd ft. Daft Punk',
        album: 'Starboy',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/6c20842841cf98f01b17a523a2f3a677/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/6c20842841cf98f01b17a523a2f3a677/250x250-000000-80-0-0.jpg',
        duration: 230,
        durationFormatted: '3:50',
        releaseYear: '2016',
        genre: 'R&B / Electro',
        badge: '💎 3.5B Plays',
        streams: '3.51 Bilhões'
      },
      {
        rank: 5,
        title: 'One Dance',
        artist: 'Drake ft. Wizkid & Kyla',
        album: 'Views',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/2c56a81e3a985dcfcaee47444b0e5ee2/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/2c56a81e3a985dcfcaee47444b0e5ee2/250x250-000000-80-0-0.jpg',
        duration: 173,
        durationFormatted: '2:53',
        releaseYear: '2016',
        genre: 'Afrobeats / Dancehall',
        badge: '💎 3.1B Plays',
        streams: '3.18 Bilhões'
      },
      {
        rank: 6,
        title: 'Yellow',
        artist: 'Coldplay',
        album: 'Parachutes',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4bb73dbd64b1981a8b6f38efd43e5a31/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4bb73dbd64b1981a8b6f38efd43e5a31/250x250-000000-80-0-0.jpg',
        duration: 269,
        durationFormatted: '4:29',
        releaseYear: '2000',
        genre: 'Alternative Rock',
        badge: '💎 2.8B Plays',
        streams: '2.84 Bilhões'
      },
      {
        rank: 7,
        title: 'Watermelon Sugar',
        artist: 'Harry Styles',
        album: 'Fine Line',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/9be6d5b0bfcf1221b2185d9c79f97fc7/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/9be6d5b0bfcf1221b2185d9c79f97fc7/250x250-000000-80-0-0.jpg',
        duration: 174,
        durationFormatted: '2:54',
        releaseYear: '2019',
        genre: 'Pop / Funk',
        badge: '💎 2.8B Plays',
        streams: '2.81 Bilhões'
      },
      {
        rank: 8,
        title: "Don't Start Now",
        artist: 'Dua Lipa',
        album: 'Future Nostalgia',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/a0db2fc28d30e55648c66e746a5be431/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/a0db2fc28d30e55648c66e746a5be431/250x250-000000-80-0-0.jpg',
        duration: 183,
        durationFormatted: '3:03',
        releaseYear: '2019',
        genre: 'Nu-Disco',
        badge: '💎 2.7B Plays',
        streams: '2.74 Bilhões'
      },
      {
        rank: 9,
        title: 'Lucid Dreams',
        artist: 'Juice WRLD',
        album: 'Goodbye & Good Riddance',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/0177b9d799047970894be6bc3e26bb5c/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/0177b9d799047970894be6bc3e26bb5c/250x250-000000-80-0-0.jpg',
        duration: 239,
        durationFormatted: '3:59',
        releaseYear: '2018',
        genre: 'Emo Rap',
        badge: '💎 2.7B Plays',
        streams: '2.70 Bilhões'
      },
      {
        rank: 10,
        title: 'Photograph',
        artist: 'Ed Sheeran',
        album: 'x (Multiply)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4597b830e28e67a0ee0038da1cf4d8df/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4597b830e28e67a0ee0038da1cf4d8df/250x250-000000-80-0-0.jpg',
        duration: 258,
        durationFormatted: '4:18',
        releaseYear: '2014',
        genre: 'Pop / Acoustic',
        badge: '💎 2.6B Plays',
        streams: '2.63 Bilhões'
      },
      {
        rank: 11,
        title: 'Thinking Out Loud',
        artist: 'Ed Sheeran',
        album: 'x (Multiply)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4597b830e28e67a0ee0038da1cf4d8df/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4597b830e28e67a0ee0038da1cf4d8df/250x250-000000-80-0-0.jpg',
        duration: 281,
        durationFormatted: '4:41',
        releaseYear: '2014',
        genre: 'Soul / Pop',
        badge: '💎 2.5B Plays',
        streams: '2.57 Bilhões'
      },
      {
        rank: 12,
        title: 'Something Just Like This',
        artist: 'The Chainsmokers & Coldplay',
        album: 'Memories...Do Not Open',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/898d9ad7bc9103c62dc51bcfa39722ea/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/898d9ad7bc9103c62dc51bcfa39722ea/250x250-000000-80-0-0.jpg',
        duration: 247,
        durationFormatted: '4:07',
        releaseYear: '2017',
        genre: 'EDM / Pop',
        badge: '💎 2.5B Plays',
        streams: '2.55 Bilhões'
      },
      {
        rank: 13,
        title: 'Take Me to Church',
        artist: 'Hozier',
        album: 'Hozier (Special Edition)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/1ae9a04f447915ec18c5025a1b329434/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/1ae9a04f447915ec18c5025a1b329434/250x250-000000-80-0-0.jpg',
        duration: 242,
        durationFormatted: '4:02',
        releaseYear: '2013',
        genre: 'Blues Rock / Soul',
        badge: '💎 2.5B Plays',
        streams: '2.52 Bilhões'
      },
      {
        rank: 14,
        title: 'Bohemian Rhapsody',
        artist: 'Queen',
        album: 'A Night at the Opera',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/5bbfab8ae2def08b9d58932b5e6121a4/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/5bbfab8ae2def08b9d58932b5e6121a4/250x250-000000-80-0-0.jpg',
        duration: 354,
        durationFormatted: '5:54',
        releaseYear: '1975',
        genre: 'Rock Clássico',
        badge: '💎 2.6B Plays',
        streams: '2.64 Bilhões'
      },
      {
        rank: 15,
        title: 'Lovely',
        artist: 'Billie Eilish & Khalid',
        album: '13 Reasons Why (Season 2)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/372cbfa10c017bc389d460cefa0c2ba0/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/372cbfa10c017bc389d460cefa0c2ba0/250x250-000000-80-0-0.jpg',
        duration: 200,
        durationFormatted: '3:20',
        releaseYear: '2018',
        genre: 'Chamber Pop',
        badge: '💎 2.9B Plays',
        streams: '2.91 Bilhões'
      },
      {
        rank: 16,
        title: "Say You Won't Let Go",
        artist: 'James Arthur',
        album: 'Back from the Edge',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/639fa4f5fa4eeea7cf0d6aa0d5926ec3/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/639fa4f5fa4eeea7cf0d6aa0d5926ec3/250x250-000000-80-0-0.jpg',
        duration: 211,
        durationFormatted: '3:31',
        releaseYear: '2016',
        genre: 'Pop / Acoustic',
        badge: '💎 2.8B Plays',
        streams: '2.83 Bilhões'
      },
      {
        rank: 17,
        title: 'Perfect',
        artist: 'Ed Sheeran',
        album: '÷ (Divide)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/4bfca496f86dbfa873099903901bbf84/250x250-000000-80-0-0.jpg',
        duration: 263,
        durationFormatted: '4:23',
        releaseYear: '2017',
        genre: 'Romantic Pop',
        badge: '💎 3.0B Plays',
        streams: '3.04 Bilhões'
      },
      {
        rank: 18,
        title: 'Counting Stars',
        artist: 'OneRepublic',
        album: 'Native',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/f03e6d8a39744cba8f075d5b7a58a741/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/f03e6d8a39744cba8f075d5b7a58a741/250x250-000000-80-0-0.jpg',
        duration: 257,
        durationFormatted: '4:17',
        releaseYear: '2013',
        genre: 'Pop Rock',
        badge: '💎 2.7B Plays',
        streams: '2.72 Bilhões'
      },
      {
        rank: 19,
        title: 'Riptide',
        artist: 'Vance Joy',
        album: 'Dream Your Life Away',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/bcde94d5fa038ffbe46522c070c53835/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/bcde94d5fa038ffbe46522c070c53835/250x250-000000-80-0-0.jpg',
        duration: 204,
        durationFormatted: '3:24',
        releaseYear: '2013',
        genre: 'Indie Folk',
        badge: '💎 2.4B Plays',
        streams: '2.44 Bilhões'
      },
      {
        rank: 20,
        title: 'Wake Me Up',
        artist: 'Avicii',
        album: 'True',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/fe19da98894df012ad788734e5658e49/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/fe19da98894df012ad788734e5658e49/250x250-000000-80-0-0.jpg',
        duration: 247,
        durationFormatted: '4:07',
        releaseYear: '2013',
        genre: 'EDM / Folktronica',
        badge: '💎 2.4B Plays',
        streams: '2.45 Bilhões'
      }
    ]
  },
  legends: {
    id: 'legends',
    title: 'Lendas Mundiais do Rock & Pop',
    subtitle: 'Obras-primas atemporais reverenciadas por gerações',
    icon: 'crown',
    tracks: [
      {
        rank: 1,
        title: 'Bohemian Rhapsody',
        artist: 'Queen',
        album: 'A Night at the Opera',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/5bbfab8ae2def08b9d58932b5e6121a4/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/5bbfab8ae2def08b9d58932b5e6121a4/250x250-000000-80-0-0.jpg',
        duration: 354,
        durationFormatted: '5:54',
        releaseYear: '1975',
        genre: 'Classic Rock / Opera Rock',
        badge: '👑 Masterpiece',
        streams: '+2.5 Bilhões'
      },
      {
        rank: 2,
        title: 'Billie Jean',
        artist: 'Michael Jackson',
        album: 'Thriller',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/a894676100572e9a560bf9735d45089f/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/a894676100572e9a560bf9735d45089f/250x250-000000-80-0-0.jpg',
        duration: 294,
        durationFormatted: '4:54',
        releaseYear: '1982',
        genre: 'Pop / Funk',
        badge: '👑 Rei do Pop',
        streams: '+2.1 Bilhões'
      },
      {
        rank: 3,
        title: 'Back In Black',
        artist: 'AC/DC',
        album: 'Back In Black',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/ec1d1b327b0c36b4eb42ee86f68e9e1c/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/ec1d1b327b0c36b4eb42ee86f68e9e1c/250x250-000000-80-0-0.jpg',
        duration: 255,
        durationFormatted: '4:15',
        releaseYear: '1980',
        genre: 'Hard Rock',
        badge: '👑 Hard Rock Classic',
        streams: '+1.8 Bilhões'
      },
      {
        rank: 4,
        title: 'Hotel California',
        artist: 'Eagles',
        album: 'Hotel California (2013 Remaster)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/2ee6bf9ba3783a375a0df8dca2161bf2/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/2ee6bf9ba3783a375a0df8dca2161bf2/250x250-000000-80-0-0.jpg',
        duration: 391,
        durationFormatted: '6:31',
        releaseYear: '1976',
        genre: 'Classic Rock',
        badge: '👑 Lenda',
        streams: '+1.7 Bilhões'
      },
      {
        rank: 5,
        title: "Sweet Child O' Mine",
        artist: "Guns N' Roses",
        album: 'Appetite For Destruction',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/37aa90a0fc7c97f4fa1160a26e8ad95c/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/37aa90a0fc7c97f4fa1160a26e8ad95c/250x250-000000-80-0-0.jpg',
        duration: 356,
        durationFormatted: '5:56',
        releaseYear: '1987',
        genre: 'Hard Rock',
        badge: '👑 Lenda',
        streams: '+2.0 Bilhões'
      },
      {
        rank: 6,
        title: 'Smells Like Teen Spirit',
        artist: 'Nirvana',
        album: 'Nevermind (Remastered)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/84f938d63189912be2fef7645b23b378/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/84f938d63189912be2fef7645b23b378/250x250-000000-80-0-0.jpg',
        duration: 301,
        durationFormatted: '5:01',
        releaseYear: '1991',
        genre: 'Grunge / Rock',
        badge: '👑 Grunge Icon',
        streams: '+2.2 Bilhões'
      },
      {
        rank: 7,
        title: 'Stairway to Heaven',
        artist: 'Led Zeppelin',
        album: 'Led Zeppelin IV',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/9338f223846e492ca47eec0fa3d00236/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/9338f223846e492ca47eec0fa3d00236/250x250-000000-80-0-0.jpg',
        duration: 482,
        durationFormatted: '8:02',
        releaseYear: '1971',
        genre: 'Classic Rock / Hard Rock',
        badge: '👑 Masterpiece',
        streams: '+1.5 Bilhões'
      },
      {
        rank: 8,
        title: 'Comfortably Numb',
        artist: 'Pink Floyd',
        album: 'The Wall',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/fa681f215fc4b121e737c35520a02efc/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/fa681f215fc4b121e737c35520a02efc/250x250-000000-80-0-0.jpg',
        duration: 382,
        durationFormatted: '6:22',
        releaseYear: '1979',
        genre: 'Progressive Rock',
        badge: '👑 Solo Lendário',
        streams: '+1.4 Bilhões'
      },
      {
        rank: 9,
        title: 'Hey Jude',
        artist: 'The Beatles',
        album: '1 (2015 Version)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/36423cbf7553b49e0b190f8981f9b3c9/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/36423cbf7553b49e0b190f8981f9b3c9/250x250-000000-80-0-0.jpg',
        duration: 431,
        durationFormatted: '7:11',
        releaseYear: '1968',
        genre: 'Classic Rock / Pop',
        badge: '👑 Fab Four',
        streams: '+1.6 Bilhões'
      },
      {
        rank: 10,
        title: "Livin' On A Prayer",
        artist: 'Bon Jovi',
        album: 'Slippery When Wet',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/b41a293b66d8f8d55d215d2a23336d33/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/b41a293b66d8f8d55d215d2a23336d33/250x250-000000-80-0-0.jpg',
        duration: 250,
        durationFormatted: '4:10',
        releaseYear: '1986',
        genre: 'Glam Metal / Rock',
        badge: '👑 Hino do Rock',
        streams: '+1.7 Bilhões'
      },
      {
        rank: 11,
        title: 'Dream On',
        artist: 'Aerosmith',
        album: 'Aerosmith',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/ce890fc253bfe5d9ee72a297905f8846/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/ce890fc253bfe5d9ee72a297905f8846/250x250-000000-80-0-0.jpg',
        duration: 268,
        durationFormatted: '4:28',
        releaseYear: '1973',
        genre: 'Hard Rock',
        badge: '👑 Power Ballad',
        streams: '+1.3 Bilhões'
      },
      {
        rank: 12,
        title: 'Wonderwall',
        artist: 'Oasis',
        album: "(What's the Story) Morning Glory?",
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/d5a9d681283e3519c72e276495be0458/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/d5a9d681283e3519c72e276495be0458/250x250-000000-80-0-0.jpg',
        duration: 258,
        durationFormatted: '4:18',
        releaseYear: '1995',
        genre: 'Britpop / Rock',
        badge: '👑 Hino Britpop',
        streams: '+2.1 Bilhões'
      },
      {
        rank: 13,
        title: 'Every Breath You Take',
        artist: 'The Police',
        album: 'Synchronicity',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/fa6e927c978000c0f75747683ca54db4/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/fa6e927c978000c0f75747683ca54db4/250x250-000000-80-0-0.jpg',
        duration: 253,
        durationFormatted: '4:13',
        releaseYear: '1983',
        genre: 'New Wave / Rock',
        badge: '👑 Clássico',
        streams: '+2.2 Bilhões'
      },
      {
        rank: 14,
        title: 'Under the Bridge',
        artist: 'Red Hot Chili Peppers',
        album: 'Blood Sugar Sex Magik',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/84f3c75d4013143c7b275bfbfad1ec7e/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/84f3c75d4013143c7b275bfbfad1ec7e/250x250-000000-80-0-0.jpg',
        duration: 264,
        durationFormatted: '4:24',
        releaseYear: '1991',
        genre: 'Alternative Rock',
        badge: '👑 RHCP Clássico',
        streams: '+1.6 Bilhões'
      },
      {
        rank: 15,
        title: "Don't Stop Believin'",
        artist: 'Journey',
        album: 'Escape',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/786a9f4d1e2e132077e6065538e146eb/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/786a9f4d1e2e132077e6065538e146eb/250x250-000000-80-0-0.jpg',
        duration: 251,
        durationFormatted: '4:11',
        releaseYear: '1981',
        genre: 'Arena Rock',
        badge: '👑 Hino Eterno',
        streams: '+1.9 Bilhões'
      },
      {
        rank: 16,
        title: 'In the End',
        artist: 'Linkin Park',
        album: 'Hybrid Theory',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/88fa6e89f81ca9940ef90a18413b5ee0/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/88fa6e89f81ca9940ef90a18413b5ee0/250x250-000000-80-0-0.jpg',
        duration: 216,
        durationFormatted: '3:36',
        releaseYear: '2000',
        genre: 'Nu Metal / Alt Rock',
        badge: '👑 Ícone dos Anos 2000',
        streams: '+2.0 Bilhões'
      },
      {
        rank: 17,
        title: 'Highway to Hell',
        artist: 'AC/DC',
        album: 'Highway to Hell',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/15cebcfe21980839e9cefb1e5b1eb1fb/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/15cebcfe21980839e9cefb1e5b1eb1fb/250x250-000000-80-0-0.jpg',
        duration: 208,
        durationFormatted: '3:28',
        releaseYear: '1979',
        genre: 'Hard Rock',
        badge: '👑 AC/DC',
        streams: '+1.5 Bilhões'
      },
      {
        rank: 18,
        title: 'November Rain',
        artist: "Guns N' Roses",
        album: 'Use Your Illusion I',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/b489be9ba562c1ec4e1f7ec84bc1912a/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/b489be9ba562c1ec4e1f7ec84bc1912a/250x250-000000-80-0-0.jpg',
        duration: 537,
        durationFormatted: '8:57',
        releaseYear: '1991',
        genre: 'Hard Rock / Symphonic',
        badge: '👑 Épico',
        streams: '+1.3 Bilhões'
      },
      {
        rank: 19,
        title: 'Enter Sandman',
        artist: 'Metallica',
        album: 'Metallica (The Black Album)',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/6c65cece49377488baee3165b4c483c6/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/6c65cece49377488baee3165b4c483c6/250x250-000000-80-0-0.jpg',
        duration: 331,
        durationFormatted: '5:31',
        releaseYear: '1991',
        genre: 'Heavy Metal',
        badge: '👑 Metal Clássico',
        streams: '+1.4 Bilhões'
      },
      {
        rank: 20,
        title: 'Beat It',
        artist: 'Michael Jackson',
        album: 'Thriller',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/a894676100572e9a560bf9735d45089f/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/a894676100572e9a560bf9735d45089f/250x250-000000-80-0-0.jpg',
        duration: 258,
        durationFormatted: '4:18',
        releaseYear: '1982',
        genre: 'Pop / Hard Rock',
        badge: '👑 Solo Van Halen',
        streams: '+1.5 Bilhões'
      }
    ]
  },
  indie: {
    id: 'indie',
    title: 'Músicas Livres & Domínio Público',
    subtitle: 'Obras de licença aberta, domínio público e download 100% legal',
    icon: 'sparkles',
    tracks: [
      {
        rank: 1,
        title: 'Fade',
        artist: 'Alan Walker',
        album: 'NCS: Uplifting',
        albumCover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=150&q=80',
        duration: 264,
        durationFormatted: '4:24',
        releaseYear: '2014',
        genre: 'Electronic / Electro House',
        badge: '🍃 Creative Commons',
        license: 'Royalty-Free / NoCopyrightSounds',
        streams: '+500M Plays'
      },
      {
        rank: 2,
        title: 'Hope',
        artist: 'Tobu',
        album: 'Tobu Official Releases',
        albumCover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=150&q=80',
        duration: 286,
        durationFormatted: '4:46',
        releaseYear: '2014',
        genre: 'Progressive House',
        badge: '🍃 Creative Commons',
        license: 'Royalty-Free / NCS',
        streams: '+200M Plays'
      },
      {
        rank: 3,
        title: 'Carefree',
        artist: 'Kevin MacLeod',
        album: 'Incompetech Library',
        albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80',
        duration: 205,
        durationFormatted: '3:25',
        releaseYear: '2014',
        genre: 'Acoustic / Instrumental',
        badge: '🍃 CC BY 4.0',
        license: 'Creative Commons Attribution',
        streams: '+100M Usos'
      },
      {
        rank: 4,
        title: 'Dreams',
        artist: 'Joakim Karud',
        album: 'Chillhop Beats',
        albumCover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=150&q=80',
        duration: 180,
        durationFormatted: '3:00',
        releaseYear: '2016',
        genre: 'Chillhop / Lo-Fi',
        badge: '🍃 Free Stream / FMA',
        license: 'SoundCloud / Free Download',
        streams: '+80M Plays'
      },
      {
        rank: 5,
        title: 'The Spectre',
        artist: 'Alan Walker',
        album: 'NCS Collection',
        albumCover: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=150&q=80',
        duration: 206,
        durationFormatted: '3:26',
        releaseYear: '2015',
        genre: 'Electro House',
        badge: '🍃 Creative Commons',
        license: 'NCS Release',
        streams: '+350M Plays'
      },
      {
        rank: 6,
        title: 'Candyland',
        artist: 'Tobu',
        album: 'NCS Best Of',
        albumCover: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=150&q=80',
        duration: 198,
        durationFormatted: '3:18',
        releaseYear: '2014',
        genre: 'Dance / Electronic',
        badge: '🍃 Creative Commons',
        license: 'NCS Release',
        streams: '+180M Plays'
      },
      {
        rank: 7,
        title: 'Canon in D',
        artist: 'Johann Pachelbel',
        album: 'Baroque Classics (Public Domain)',
        albumCover: 'https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1507838153414-b4b713384a76?w=150&q=80',
        duration: 330,
        durationFormatted: '5:30',
        releaseYear: '1680',
        genre: 'Clássico / Barroco',
        badge: '🏛 Domínio Público',
        license: 'Open Access / Public Domain',
        streams: '+300M Plays'
      },
      {
        rank: 8,
        title: 'Moonlight Sonata (Sonata ao Luar)',
        artist: 'Ludwig van Beethoven',
        album: 'Piano Masterpieces',
        albumCover: 'https://images.unsplash.com/photo-1520523839898-507125cd53c1?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1520523839898-507125cd53c1?w=150&q=80',
        duration: 360,
        durationFormatted: '6:00',
        releaseYear: '1801',
        genre: 'Clássico / Piano',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+450M Plays'
      },
      {
        rank: 9,
        title: 'Spring (As Quatro Estações - Primavera)',
        artist: 'Antonio Vivaldi',
        album: 'The Four Seasons',
        albumCover: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?w=150&q=80',
        duration: 215,
        durationFormatted: '3:35',
        releaseYear: '1725',
        genre: 'Clássico / Orquestra',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+280M Plays'
      },
      {
        rank: 10,
        title: 'Clair de Lune',
        artist: 'Claude Debussy',
        album: 'Suite Bergamasque',
        albumCover: 'https://images.unsplash.com/photo-1518972559570-7cc1309f3229?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1518972559570-7cc1309f3229?w=150&q=80',
        duration: 310,
        durationFormatted: '5:10',
        releaseYear: '1905',
        genre: 'Impressionismo / Piano',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+320M Plays'
      },
      {
        rank: 11,
        title: 'Symphony No. 5 in C Minor',
        artist: 'Ludwig van Beethoven',
        album: 'Orchestral Monuments',
        albumCover: 'https://images.unsplash.com/photo-1513829596324-4bb2800c5efb?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1513829596324-4bb2800c5efb?w=150&q=80',
        duration: 430,
        durationFormatted: '7:10',
        releaseYear: '1808',
        genre: 'Clássico / Sinfônico',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+380M Plays'
      },
      {
        rank: 12,
        title: 'Air on the G String',
        artist: 'Johann Sebastian Bach',
        album: 'Orchestral Suite No. 3',
        albumCover: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=150&q=80',
        duration: 270,
        durationFormatted: '4:30',
        releaseYear: '1730',
        genre: 'Barroco / Cordas',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+260M Plays'
      },
      {
        rank: 13,
        title: 'Nocturne Op. 9 No. 2',
        artist: 'Frédéric Chopin',
        album: 'Chopin Nocturnes',
        albumCover: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=150&q=80',
        duration: 275,
        durationFormatted: '4:35',
        releaseYear: '1832',
        genre: 'Romântico / Piano',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+390M Plays'
      },
      {
        rank: 14,
        title: 'Gymnopédie No. 1',
        artist: 'Erik Satie',
        album: 'Three Gymnopédies',
        albumCover: 'https://images.unsplash.com/photo-1445985543468-79086c88ff87?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1445985543468-79086c88ff87?w=150&q=80',
        duration: 200,
        durationFormatted: '3:20',
        releaseYear: '1888',
        genre: 'Ambiente / Clássico',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+210M Plays'
      },
      {
        rank: 15,
        title: 'Monkeys Spinning Monkeys',
        artist: 'Kevin MacLeod',
        album: 'Comedy Classics',
        albumCover: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=150&q=80',
        duration: 125,
        durationFormatted: '2:05',
        releaseYear: '2014',
        genre: 'Fun / Instrumental',
        badge: '🍃 CC BY 3.0',
        license: 'Incompetech Creative Commons',
        streams: '+1.0 Bilhão de Usos'
      },
      {
        rank: 16,
        title: 'Unity',
        artist: 'TheFatRat',
        album: 'Unity - Single',
        albumCover: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=150&q=80',
        duration: 250,
        durationFormatted: '4:10',
        releaseYear: '2014',
        genre: 'Electronic / Glitch Hop',
        badge: '🍃 Creative Commons',
        license: 'Royalty-Free / TheFatRat Free Music',
        streams: '+350M Plays'
      },
      {
        rank: 17,
        title: 'Invincible',
        artist: 'DEAF KEV',
        album: 'NCS: Uplifting',
        albumCover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=150&q=80',
        duration: 273,
        durationFormatted: '4:33',
        releaseYear: '2015',
        genre: 'Glitch Hop',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+260M Plays'
      },
      {
        rank: 18,
        title: 'Sky High',
        artist: 'Elektronomia',
        album: 'NCS: Infinity',
        albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80',
        duration: 237,
        durationFormatted: '3:57',
        releaseYear: '2016',
        genre: 'House / Progressive',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+220M Plays'
      },
      {
        rank: 19,
        title: 'Heroes Tonight',
        artist: 'Janji ft. Johnning',
        album: 'NCS: The Best of 2015',
        albumCover: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=150&q=80',
        duration: 208,
        durationFormatted: '3:28',
        releaseYear: '2015',
        genre: 'Electropop / House',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+290M Plays'
      },
      {
        rank: 20,
        title: 'On & On',
        artist: 'Cartoon ft. Daniel Levi',
        album: 'NCS: The Best of 2015',
        albumCover: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=150&q=80',
        duration: 208,
        durationFormatted: '3:28',
        releaseYear: '2015',
        genre: 'Drum & Bass',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+480M Plays'
      },
      {
        rank: 21,
        title: 'Blank',
        artist: 'Disfigure',
        album: 'NCS: Uplifting',
        albumCover: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1498038432885-c6f3f1b912ee?w=150&q=80',
        duration: 209,
        durationFormatted: '3:29',
        releaseYear: '2013',
        genre: 'Melodic Dubstep',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+180M Plays'
      },
      {
        rank: 22,
        title: 'Firefly',
        artist: 'Jim Yosef',
        album: 'NCS: Uplifting',
        albumCover: 'https://images.unsplash.com/photo-1445985543470-41fba5c3144a?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1445985543470-41fba5c3144a?w=150&q=80',
        duration: 256,
        durationFormatted: '4:16',
        releaseYear: '2015',
        genre: 'House / Electro',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+160M Plays'
      },
      {
        rank: 23,
        title: 'Nekozilla',
        artist: 'Different Heaven',
        album: 'NCS: Infinity',
        albumCover: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?w=150&q=80',
        duration: 166,
        durationFormatted: '2:46',
        releaseYear: '2015',
        genre: 'Electro House',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+130M Plays'
      },
      {
        rank: 24,
        title: 'Symbolism',
        artist: 'Electro-Light',
        album: 'NCS: Uplifting',
        albumCover: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=150&q=80',
        duration: 291,
        durationFormatted: '4:51',
        releaseYear: '2014',
        genre: 'Progressive House',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+200M Plays'
      },
      {
        rank: 25,
        title: 'Mortals',
        artist: 'Warriyo ft. Laura Brehm',
        album: 'NCS: The Best of 2016',
        albumCover: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=150&q=80',
        duration: 228,
        durationFormatted: '3:48',
        releaseYear: '2016',
        genre: 'Trap / Electronic',
        badge: '🍃 Creative Commons',
        license: 'NoCopyrightSounds (NCS)',
        streams: '+170M Plays'
      },
      {
        rank: 26,
        title: 'Sneaky Snitch',
        artist: 'Kevin MacLeod',
        album: 'Incompetech Library',
        albumCover: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=150&q=80',
        duration: 135,
        durationFormatted: '2:15',
        releaseYear: '2014',
        genre: 'Comedy / Acoustic',
        badge: '🍃 CC BY 3.0',
        license: 'Incompetech Creative Commons',
        streams: '+800M de Usos'
      },
      {
        rank: 27,
        title: 'The Entertainer',
        artist: 'Scott Joplin',
        album: 'Ragtime Piano Masterpieces',
        albumCover: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1511379938547-c1f69419868d?w=150&q=80',
        duration: 234,
        durationFormatted: '3:54',
        releaseYear: '1902',
        genre: 'Ragtime / Piano',
        badge: '🏛 Domínio Público',
        license: 'Public Domain Mark',
        streams: '+250M Plays'
      },
      {
        rank: 28,
        title: 'Candyland',
        artist: 'Tobu',
        album: 'Tobu Essentials',
        albumCover: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=600&q=80',
        albumCoverThumb: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=150&q=80',
        duration: 198,
        durationFormatted: '3:18',
        releaseYear: '2015',
        genre: 'Progressive House',
        badge: '🍃 Creative Commons',
        license: 'NCS / Royalty-Free',
        streams: '+310M Plays'
      }
    ]
  },
  top_global: {
    id: 'top_global',
    title: 'Top 100 Mundial (Tempo Real)',
    subtitle: 'As músicas mais tocadas e em alta no planeta neste exato momento',
    icon: 'globe',
    tracks: [
      {
        rank: 1,
        title: 'The Emptiness Machine',
        artist: 'Linkin Park',
        album: 'From Zero',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/1277a06f236ebca15fbfe9df6b5c3ea5/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/1277a06f236ebca15fbfe9df6b5c3ea5/250x250-000000-80-0-0.jpg',
        duration: 190,
        durationFormatted: '3:10',
        releaseYear: '2024',
        genre: 'Alternative Rock',
        badge: '🔥 #1 Global',
        streams: '+250M Plays'
      },
      {
        rank: 2,
        title: 'Die With A Smile',
        artist: 'Lady Gaga & Bruno Mars',
        album: 'Die With A Smile',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/ed1b90d235cc0e1e97d8123da671fa3e/250x250-000000-80-0-0.jpg',
        duration: 251,
        durationFormatted: '4:11',
        releaseYear: '2024',
        genre: 'Pop / Soul',
        badge: '🥈 #2 Global',
        streams: '+600M Plays'
      },
      {
        rank: 3,
        title: 'Birds of a Feather',
        artist: 'Billie Eilish',
        album: 'HIT ME HARD AND SOFT',
        albumCover: 'https://cdn-images.dzcdn.net/images/cover/1915f013d2f97a55ca4237ec9b1c73ec/1000x1000-000000-80-0-0.jpg',
        albumCoverThumb: 'https://cdn-images.dzcdn.net/images/cover/1915f013d2f97a55ca4237ec9b1c73ec/250x250-000000-80-0-0.jpg',
        duration: 196,
        durationFormatted: '3:16',
        releaseYear: '2024',
        genre: 'Indie Pop',
        badge: '🥉 #3 Global',
        streams: '+800M Plays'
      }
    ]
  }
};

// Cache em memória para charts em tempo real (TTL de 15 minutos)
const liveChartsCache = new Map();
const CHARTS_CACHE_TTL_MS = 15 * 60 * 1000;

/**
 * Mapeia faixa da API Deezer para o formato oficial do SoundVault
 */
function mapDeezerChartTrack(t, index, categoryId, categoryTitle) {
  const position = t.position || (index + 1);
  const rankBadge = position === 1 ? '🏆 #1' : position === 2 ? '🥈 #2' : position === 3 ? '🥉 #3' : `#${position}`;
  const artistName = t.artist?.name || 'Artista';
  const trackTitle = t.title || 'Música';
  const cover = t.album?.cover_xl || t.album?.cover_big || t.album?.cover_medium || (t.md5_image ? `https://e-cdns-images.dzcdn.net/images/cover/${t.md5_image}/1000x1000-000000-80-0-0.jpg` : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&q=80');
  const coverThumb = t.album?.cover_medium || t.album?.cover_small || (t.md5_image ? `https://e-cdns-images.dzcdn.net/images/cover/${t.md5_image}/250x250-000000-80-0-0.jpg` : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=250&q=80');

  return {
    id: `chart_${categoryId}_${t.id || (index + 1)}`,
    deezerId: t.id,
    title: trackTitle,
    artist: artistName,
    album: t.album?.title || trackTitle,
    albumCover: cover,
    albumCoverThumb: coverThumb,
    duration: t.duration || 180,
    durationFormatted: formatDuration(t.duration || 180),
    rank: position,
    chartRank: position,
    rankingPosition: position,
    badge: `${rankBadge} ${categoryTitle.includes('Billboard') ? 'Hot 100' : 'Chart'}`,
    chartMilestone: t.rank ? `Popularidade: ${Number(t.rank).toLocaleString('pt-BR')}` : (position <= 10 ? 'Top 10 Global' : 'Top 100'),
    source: 'Deezer Charts',
    sources: ['Deezer Charts', 'Deezer', 'Spotify'],
    previewUrl: t.preview || `/api/stream/yt/search?q=${encodeURIComponent(`${artistName} - ${trackTitle}`)}`
  };
}

/**
 * Retorna as coleções de tendências globais (Modo Síncrono / Catálogo Estendido)
 * @param {string} category 'billboard_hot100' | 'spotify_billions' | 'legends_rock_pop' | 'free_legal_music' | 'top_100_global' | 'all'
 */
function getGlobalCharts(category = 'billboard_hot100') {
  let catKey = (category || 'billboard').toLowerCase();
  if (catKey === 'billboard_hot100') catKey = 'billboard';
  if (catKey === 'spotify_billions') catKey = 'billions';
  if (catKey === 'legends_rock_pop') catKey = 'legends';
  if (catKey === 'free_legal_music') catKey = 'indie';
  if (catKey === 'top_100_global' || catKey === 'top_global') catKey = 'top_global';

  if (catKey === 'all') {
    return {
      success: true,
      categories: Object.keys(GLOBAL_CHARTS_DATA).map(k => ({
        id: GLOBAL_CHARTS_DATA[k].id,
        title: GLOBAL_CHARTS_DATA[k].title,
        subtitle: GLOBAL_CHARTS_DATA[k].subtitle,
        totalTracks: GLOBAL_CHARTS_DATA[k].tracks.length
      })),
      current: GLOBAL_CHARTS_DATA.billboard
    };
  }

  const selected = GLOBAL_CHARTS_DATA[catKey] || GLOBAL_CHARTS_DATA.billboard;
  return {
    success: true,
    id: selected.id,
    title: selected.title,
    subtitle: selected.subtitle,
    description: selected.subtitle,
    icon: selected.icon,
    totalTracks: selected.tracks.length,
    tracks: selected.tracks.map((t, index) => ({
      ...t,
      id: `chart_${selected.id}_${index + 1}`,
      chartRank: t.rank || (index + 1),
      rankingPosition: t.rank || (index + 1),
      chartMilestone: t.streams || t.badge,
      source: 'Global Chart',
      sources: ['Global Chart', 'Deezer', 'Spotify'],
      previewUrl: `/api/stream/yt/search?q=${encodeURIComponent(`${t.artist} - ${t.title}`)}`
    }))
  };
}

/**
 * Busca faixas de paradas e tendências globais com suporte em tempo real a 100+ faixas sem limitação
 * @param {string} category 
 * @param {number} limit 
 */
async function fetchGlobalCharts(category = 'billboard_hot100', limit = 100) {
  const normLimit = Math.min(Math.max(parseInt(limit, 10) || 100, 20), 300);
  let catKey = (category || 'billboard').toLowerCase();
  if (catKey === 'billboard_hot100') catKey = 'billboard';
  if (catKey === 'spotify_billions') catKey = 'billions';
  if (catKey === 'legends_rock_pop') catKey = 'legends';
  if (catKey === 'free_legal_music') catKey = 'indie';
  if (catKey === 'top_100_global' || catKey === 'top_global') catKey = 'top_global';

  const cacheKey = `${catKey}_${normLimit}`;
  const cached = liveChartsCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < CHARTS_CACHE_TTL_MS)) {
    return cached.data;
  }

  let remoteUrl = null;
  let categoryTitle = 'Tendências Mundiais';
  let categorySubtitle = 'As melhores músicas em alta resolução';
  let categoryIcon = 'trophy';

  if (catKey === 'top_global') {
    remoteUrl = `https://api.deezer.com/chart/0/tracks?limit=${normLimit}`;
    categoryTitle = 'Top 100 Mundial (Tempo Real)';
    categorySubtitle = 'As músicas mais tocadas e em alta no planeta neste exato momento';
    categoryIcon = 'globe';
  } else if (catKey === 'billboard') {
    remoteUrl = `https://api.deezer.com/playlist/1313621735/tracks?limit=${normLimit}`;
    categoryTitle = 'Billboard Hot 100';
    categorySubtitle = 'Top 100 oficial das paradas de sucesso mundiais sem limite de faixas';
    categoryIcon = 'trophy';
  } else if (catKey === 'billions') {
    remoteUrl = `https://api.deezer.com/playlist/11054879542/tracks?limit=${normLimit}`;
    categoryTitle = 'Spotify Billions Club (1B+)';
    categorySubtitle = 'As faixas mais ouvidas da história que ultrapassaram 1 bilhão a 4 bilhões de streams';
    categoryIcon = 'sparkles';
  } else if (catKey === 'legends') {
    remoteUrl = `https://api.deezer.com/playlist/1306931615/tracks?limit=${normLimit}`;
    categoryTitle = 'Lendas do Rock & Pop';
    categorySubtitle = 'Os 100 maiores clássicos da história da música mundial';
    categoryIcon = 'crown';
  }

  if (remoteUrl) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(remoteUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const json = await res.json();
        const rawTracks = Array.isArray(json.data) ? json.data : [];
        if (rawTracks.length > 0) {
          const mappedTracks = rawTracks.map((t, idx) => mapDeezerChartTrack(t, idx, catKey, categoryTitle));
          const responseData = {
            success: true,
            id: catKey,
            title: categoryTitle,
            subtitle: categorySubtitle,
            description: `${categorySubtitle} (${mappedTracks.length} faixas completas disponíveis)`,
            icon: categoryIcon,
            totalTracks: mappedTracks.length,
            tracks: mappedTracks
          };
          liveChartsCache.set(cacheKey, { timestamp: Date.now(), data: responseData });
          return responseData;
        }
      }
    } catch (err) {
      console.warn(`[MusicService] Consulta remota de charts (${catKey}) falhou, usando acervo local:`, err.message);
    }
  }

  // Fallback seguro usando o catálogo estático curado
  const localData = getGlobalCharts(category);
  return localData;
}

/**
 * Gera links diretos e legítimos para plataformas de streaming e lojas digitais oficiais
 * @param {string} artist 
 * @param {string} title 
 */
function generateLegalPlatformLinks(artist, title) {
  const cleanArtist = (artist || '').trim();
  const cleanTitle = (title || '').trim();
  const query = encodeURIComponent(`${cleanArtist} ${cleanTitle}`.trim());

  const spotifyUrl = `https://open.spotify.com/search/${query}`;
  const appleMusicUrl = `https://music.apple.com/us/search?term=${query}`;
  const amazonMusicUrl = `https://music.amazon.com/search/${query}`;
  const youtubeMusicUrl = `https://music.youtube.com/search?q=${query}`;
  const bandcampUrl = `https://bandcamp.com/search?q=${query}`;
  const deezerUrl = `https://www.deezer.com/search/${query}`;

  const platforms = [
    {
      name: 'Spotify',
      type: 'Streaming Oficial',
      badge: 'Streaming & Offline',
      url: spotifyUrl,
      description: 'Ouça em streaming de alta fidelidade e baixe no app oficial para reprodução offline'
    },
    {
      name: 'Apple Music / iTunes Store',
      type: 'Streaming & Compra',
      badge: 'AAC 256k / iTunes',
      url: appleMusicUrl,
      description: 'Ouça em áudio espacial Lossless no Apple Music ou compre em AAC 256 kbps na iTunes Store'
    },
    {
      name: 'Amazon Music Digital',
      type: 'Compra Direta',
      badge: 'MP3 320k sem DRM',
      url: amazonMusicUrl,
      description: 'Compre faixas e álbuns em MP3 320 kbps livre de DRM para manter no seu computador para sempre'
    },
    {
      name: 'YouTube Music',
      type: 'Streaming Oficial',
      badge: 'Web & App',
      url: youtubeMusicUrl,
      description: 'Clipes oficiais, faixas de estúdio e transmissões ao vivo de alta qualidade'
    },
    {
      name: 'Bandcamp',
      type: 'Loja Independente',
      badge: 'FLAC / Apoio Direto',
      url: bandcampUrl,
      description: 'Apoie o artista diretamente e faça download em FLAC Lossless, WAV e MP3 320 kbps sem DRM'
    },
    {
      name: 'Deezer',
      type: 'Streaming Oficial',
      badge: 'Hi-Fi FLAC',
      url: deezerUrl,
      description: 'Transmissão em fidelidade Hi-Fi 16-Bit FLAC com letras sincronizadas'
    }
  ];

  return {
    success: true,
    artist: cleanArtist,
    title: cleanTitle,
    platforms,
    links: {
      spotify: spotifyUrl,
      appleMusic: appleMusicUrl,
      amazonMusic: amazonMusicUrl,
      youtubeMusic: youtubeMusicUrl,
      bandcamp: bandcampUrl,
      deezer: deezerUrl
    },
    spotify: spotifyUrl,
    appleMusic: appleMusicUrl,
    amazonMusic: amazonMusicUrl,
    youtubeMusic: youtubeMusicUrl,
    bandcamp: bandcampUrl,
    deezer: deezerUrl
  };
}

module.exports = {
  getGenres,
  getArtistsByGenre,
  getArtistFullDiscography,
  getArtistDiscographyAlbums,
  getAlbumDetailsAndTracks,
  getTopTracksByGenre,
  getGlobalCharts,
  fetchGlobalCharts,
  generateLegalPlatformLinks,
  searchTracks,
  searchArtists,
  searchUnified,
  formatDuration
};

