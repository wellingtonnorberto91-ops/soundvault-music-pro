/**
 * spotifyService.js
 * Serviço de Integração com a API do Spotify.
 * Suporta autenticação automática via Client Credentials (com ou sem .env),
 * busca de faixas/álbuns/playlists e conversão de links do Spotify.
 */

const https = require('https');

let cachedToken = null;
let tokenExpiresAt = 0;

/**
 * Obtém token de acesso para a API do Spotify
 * Utiliza SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET do .env se fornecidos,
 * ou gera um token de acesso de cliente da Web API do Spotify automaticamente.
 */
async function getSpotifyAccessToken() {
  const now = Date.now();
  if (cachedToken && now < tokenExpiresAt - 60000) {
    return cachedToken;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  // 1. Se o usuário forneceu credenciais oficiais no .env
  if (clientId && clientSecret) {
    try {
      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body: 'grant_type=client_credentials'
      });

      if (response.ok) {
        const data = await response.json();
        if (data.access_token) {
          cachedToken = data.access_token;
          tokenExpiresAt = now + (data.expires_in || 3600) * 1000;
          return cachedToken;
        }
      }
    } catch (err) {
      if (process.env.DEBUG) console.warn('[SpotifyService] Erro com credenciais personalizadas:', err.message);
    }
  }

  // 2. Fallback: Token anônimo da Web API pública do Spotify
  try {
    const tokenRes = await fetch('https://open.spotify.com/get_access_token?reason=transport&productType=web_player', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json'
      }
    });

    if (tokenRes.ok) {
      const tokenData = await tokenRes.json();
      if (tokenData.accessToken) {
        cachedToken = tokenData.accessToken;
        tokenExpiresAt = tokenData.accessTokenExpirationTimestampMs || (now + 3600 * 1000);
        return cachedToken;
      }
    }
  } catch (err) {
    if (process.env.DEBUG) console.warn('[SpotifyService] Erro ao obter token web anônimo:', err.message);
  }

  return null;
}

/**
 * Normaliza uma faixa do Spotify para o padrão do SoundVault
 */
function normalizeSpotifyTrack(track) {
  const artists = (track.artists || []).map(a => a.name).join(', ') || 'Artista Spotify';
  const durationSec = track.duration_ms ? Math.floor(track.duration_ms / 1000) : 0;
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;
  const durationFormatted = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const covers = track.album?.images || [];
  const albumCover = covers.length > 0 ? covers[0].url : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=500&q=80';
  const albumCoverThumb = covers.length > 1 ? covers[1].url : albumCover;

  return {
    id: `sp_${track.id}`,
    rawId: String(track.id),
    title: track.name || 'Sem título',
    titleShort: track.name,
    artist: artists,
    artistId: track.artists && track.artists[0] ? String(track.artists[0].id) : null,
    artistPicture: null,
    album: track.album ? track.album.name : 'Spotify Single',
    albumCover,
    albumCoverThumb,
    duration: durationSec,
    durationFormatted,
    previewUrl: track.preview_url || '',
    spotifyUrl: track.external_urls?.spotify || `https://open.spotify.com/track/${track.id}`,
    explicitLyrics: !!track.explicit,
    popularity: track.popularity || 70,
    rank: (track.popularity || 70) * 10000,
    source: 'Spotify',
    sources: ['Spotify']
  };
}

/**
 * Pesquisa faixas na API do Spotify
 */
async function searchTracks(query, limit = 20) {
  try {
    const token = await getSpotifyAccessToken();
    if (!token) return [];

    const url = `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=track&limit=${limit}&market=BR`;
    const response = await fetch(url, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) return [];
    const data = await response.json();

    if (data.tracks && Array.isArray(data.tracks.items)) {
      return data.tracks.items.map(normalizeSpotifyTrack);
    }
    return [];
  } catch (error) {
    console.warn('[SpotifyService] Erro na busca do Spotify:', error.message);
    return [];
  }
}

async function resolveSpotifyUrl(spotifyUrl) {
  try {
    const match = spotifyUrl.match(/open\.spotify\.com\/(track|playlist|album)\/([a-zA-Z0-9]+)/);
    if (!match) {
      throw new Error('Link do Spotify inválido. Utilize um link de faixa, álbum ou playlist.');
    }

    const type = match[1];
    const id = match[2];

    const token = await getSpotifyAccessToken();
    if (!token) {
      // Fallback resiliente via OEmbed público do Spotify (não requer token)
      try {
        const oembedRes = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(spotifyUrl)}`);
        if (oembedRes.ok) {
          const oembedData = await oembedRes.json();
          return {
            type,
            id,
            title: oembedData.title || 'Faixa Spotify',
            cover: oembedData.thumbnail_url || '',
            description: `Importado do Spotify: ${oembedData.title}`,
            tracks: [
              {
                id: `sp_${id}`,
                title: oembedData.title,
                artist: oembedData.author_name || 'Spotify Artist',
                album: oembedData.title,
                albumCover: oembedData.thumbnail_url || '',
                albumCoverThumb: oembedData.thumbnail_url || '',
                duration: 210,
                durationFormatted: '3:30',
                previewUrl: '',
                spotifyUrl,
                explicitLyrics: false,
                popularity: 80,
                source: 'Spotify',
                sources: ['Spotify']
              }
            ]
          };
        }
      } catch (oembedErr) {
        console.warn('[SpotifyService] OEmbed fallback erro:', oembedErr.message);
      }
      throw new Error('Não foi possível autenticar na API do Spotify. Você pode configurar SPOTIFY_CLIENT_ID no arquivo .env.');
    }

    if (type === 'track') {
      const res = await fetch(`https://api.spotify.com/v1/tracks/${id}?market=BR`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Faixa do Spotify não encontrada.');
      const data = await res.json();
      return {
        type: 'track',
        total: 1,
        tracks: [normalizeSpotifyTrack(data)]
      };
    }

    if (type === 'playlist') {
      const res = await fetch(`https://api.spotify.com/v1/playlists/${id}?market=BR`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Playlist do Spotify não encontrada.');
      const data = await res.json();
      const rawTracks = data.tracks?.items || [];
      const tracks = rawTracks
        .filter(item => item && item.track)
        .map(item => normalizeSpotifyTrack(item.track));

      return {
        type: 'playlist',
        title: data.name,
        description: data.description,
        cover: data.images && data.images[0] ? data.images[0].url : null,
        total: tracks.length,
        tracks
      };
    }

    if (type === 'album') {
      const res = await fetch(`https://api.spotify.com/v1/albums/${id}?market=BR`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Álbum do Spotify não encontrado.');
      const data = await res.json();
      const albumCover = data.images && data.images[0] ? data.images[0].url : null;
      const tracks = (data.tracks?.items || []).map(t => {
        t.album = { name: data.name, images: data.images };
        return normalizeSpotifyTrack(t);
      });

      return {
        type: 'album',
        title: data.name,
        artist: (data.artists || []).map(a => a.name).join(', '),
        cover: albumCover,
        total: tracks.length,
        tracks
      };
    }

    throw new Error('Tipo de link do Spotify não suportado.');
  } catch (error) {
    console.error('[SpotifyService] Erro ao resolver link:', error.message);
    throw error;
  }
}

module.exports = {
  getSpotifyAccessToken,
  searchTracks,
  resolveSpotifyUrl,
  normalizeSpotifyTrack
};
