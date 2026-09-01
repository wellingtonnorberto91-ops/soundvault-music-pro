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

/**
 * Obtém a lista de gêneros musicais populares com imagens e IDs
 */
async function getGenres() {
  const defaultGenres = [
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

  try {
    const response = await fetch('https://api.deezer.com/genre');
    if (!response.ok) return defaultGenres;
    const data = await response.json();
    
    if (data && data.data && data.data.length > 0) {
      return defaultGenres.map(dg => {
        const found = data.data.find(g => g.id === dg.id || g.name.toLowerCase() === dg.name.toLowerCase());
        if (found && found.picture_medium) {
          return { ...dg, picture: found.picture_big || found.picture_medium };
        }
        return dg;
      });
    }

    return defaultGenres;
  } catch (error) {
    console.error('Erro ao buscar gêneros:', error.message);
    return defaultGenres;
  }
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
 * Retorna todos os artistas correspondentes com imagem, fãs e gênero
 */
async function searchArtists(query, limit = 20) {
  if (!query || !query.trim()) return [];
  const cleanQuery = query.trim();

  const [deezerRes, itunesRes] = await Promise.allSettled([
    fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanQuery)}&limit=${limit}`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQuery)}&entity=musicArtist&limit=${limit}&country=BR`).then(r => r.json())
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
  const batchSize = 6;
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
async function getTopTracksByGenre(genreId = 0, limit = 50) {
  const gId = parseInt(genreId, 10) || 0;
  let chartUrl = `https://api.deezer.com/chart/${gId}/tracks?limit=${limit}`;
  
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
async function searchUnified(query, limit = 50) {
  if (!query || !query.trim()) {
    const defaultChart = await getTopTracksByGenre(0, limit);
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

  // Executa simultaneamente em 5 endpoints paralelos (Deezer, iTunes, YouTube e Spotify):
  const [deezerTracksRes, deezerArtistRes, itunesRes, ytRes, spotifyTracksRes] = await Promise.allSettled([
    fetch(`https://api.deezer.com/search?q=${encodeURIComponent(cleanQuery)}&limit=${limit}`).then(r => r.json()),
    fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(cleanQuery)}&limit=25`).then(r => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(cleanQuery)}&entity=song&limit=${limit}&country=BR`).then(r => r.json()),
    ytSearch(cleanQuery),
    spotifyService.searchTracks(cleanQuery, limit)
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

  // 4. Processa YouTube Universal Tracks
  if (ytRes.status === 'fulfilled' && ytRes.value?.videos) {
    const ytVideos = ytRes.value.videos.slice(0, 25);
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
          const topRes = await fetch(`https://api.deezer.com/artist/${exactArtist.id}/top?limit=50`);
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
        } catch (_) {}
      }
    }
  }

  // Se ainda não identificou artista pelo endpoint de artistas, verifica se as faixas retornadas pertencem a um artista com este nome exato
  if (!artistData && deezerTracksRes.status === 'fulfilled' && deezerTracksRes.value?.data?.length > 0) {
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
    .slice(0, limit)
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
 * Busca de músicas por palavra-chave
 */
async function searchTracks(query, limit = 30) {
  const result = await searchUnified(query, limit);
  return {
    query: result.query,
    total: result.total,
    tracks: result.tracks
  };
}

module.exports = {
  getGenres,
  getArtistsByGenre,
  getArtistFullDiscography,
  getArtistDiscographyAlbums,
  getAlbumDetailsAndTracks,
  getTopTracksByGenre,
  searchTracks,
  searchArtists,
  searchUnified,
  formatDuration
};

