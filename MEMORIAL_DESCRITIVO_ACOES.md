# 📜 MEMORIAL DESCRITIVO DE AÇÕES E EVOLUÇÃO DO PROJETO

**Projeto:** SoundVault MP3 — Aplicação Full-Stack Multiplataforma (Desktop PC & Mobile App)  
**Diretório do Projeto:** `c:\Users\welli\OneDrive\Documentos\Antigravit\&songs`  
**Pasta de Armazenamento Local:** `C:\Users\welli\Music`  
**Data da Última Atualização:** 29 de Agosto de 2026  
**Status Atual:** 100% Funcional, Testado e Homologado  

---

## 1. 🎯 Objetivo Geral do Projeto

Desenvolver uma aplicação de ponta com **arquitetura multiplataforma** dividida em:
1. **Versão Desktop Instalável para Computadores**: Aplicativo nativo Windows com Electron, aceleração de hardware, atalho na Área de Trabalho (`SoundVault-Desktop.bat`) e controle direto da pasta `C:\Users\welli\Music`.
2. **Versão Mobile Instalável (Android e iOS)**: Progressive Web App (PWA Pro) com `manifest.json`, `sw.js` (Service Worker para modo offline e carregamento ultra-rápido), controles de reprodução na tela de bloqueio (`navigator.mediaSession`) e botão de instalação com 1 toque.
3. **Motor Universal Multi-Fontes**: Busca combinada em Deezer, Apple Music / iTunes e YouTube com download integral em MP3 (320kbps).

---

## 2. 🏗️ Arquitetura e Tecnologias Empregadas

| Camada / Versão | Tecnologia / Padrão | Finalidade |
| :--- | :--- | :--- |
| **Versão Desktop (PC)** | Electron (v44+), Node.js, Batch Scripts | Aplicativo de desktop nativo para Windows sem abrir navegador manual |
| **Versão Mobile** | PWA (Progressive Web App), Service Worker (`sw.js`), `manifest.json` | Instalação na tela de início do celular (Android/iOS) com suporte offline |
| **Mobile Lockscreen** | `navigator.mediaSession` API | Título, artista, capa e botões de play/pause na tela de bloqueio e fones bluetooth |
| **Backend** | Node.js (v24.15.0) & Express (v4.21.2) | Servidor HTTP RESTful, streaming e motor multi-fontes |
| **Motor Multi-Fontes** | Deezer API + Apple Music (iTunes) + YouTube Search (`yt-search`) | Pesquisa simultânea nas 3 maiores plataformas do mundo com fusão e deduplicação |
| **Pasta de Músicas** | `C:\Users\welli\Music` | Armazenamento definitivo de todas as músicas baixadas |
| **Frontend** | HTML5 Semântico, CSS3 Moderno (Glassmorphism), JavaScript Vanilla (ES6+) | Interface responsiva com badges de procedência, player e reatividade |
| **Downloads Integrais**| `yt-search`, `yt-dlp-wrap` & `ffmpeg-static` | Localização e extração de áudio integral de alta fidelidade (MP3 320kbps / 3-25+ MB) |
| **Gestão de Tráfego**| Fila Concorrente Controlada & SSE | Processamento de downloads em fila (máx 2 simultâneos) com alerta visual de tráfego |
| **Integridade** | Validador de Tamanho e Formato (`>= 1 MB`) | Limpeza automática de arquivos incompletos e sincronização em tempo real |
| **Testes** | Suíte Automatizada Nativa (`node test/api.test.js`) | Validação contínua com 10 testes automatizados |

---

## 3. ⏱️ Histórico Cronológico de Ações e Implementações (Fases 1 a 13)

### 🔹 Fases 1 a 12: Motor de Busca Multi-Fontes, Artistas e Downloads
- Implementação de streaming, download em 320kbps, armazenamento em `C:\Users\welli\Music`, validação de integridade, gestão de tráfego, busca multi-fontes e catálogo expandido de artistas (Dream Theater, Van Halen, Dr. Sin, Golpe de Estado, etc.).

---

### 🔹 Fase 13: Aplicativo Desktop Instalável (PC) & Versão Mobile (PWA)
- **Versão Desktop para Computadores**:
  - Implementado `main.electron.js` configurado com aceleração de hardware, janela moderna (`1280x860`), menu de aplicação limpo e backend Express embutido.
  - Criado o script executável [`SoundVault-Desktop.bat`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/SoundVault-Desktop.bat) para iniciar o app com 1 duplo-clique.
  - Criado o script instalador [`Criar-Atalho-Area-De-Trabalho.bat`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/Criar-Atalho-Area-De-Trabalho.bat) que adiciona automaticamente o atalho *"SoundVault MP3 PRO"* na Área de Trabalho do Windows.
- **Versão Mobile Instalável (Android & iOS)**:
  - Criado [`public/manifest.json`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/public/manifest.json) com `display: "standalone"`, tema `#8b5cf6` e ícones de 192x192 e 512x512.
  - Criado [`public/sw.js`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/public/sw.js) (Service Worker) com cache inteligente e modo offline.
  - Adicionado banner superior e botão no header *"📲 Instalar App"* que aciona a instalação nativa do Android/iOS/Chrome.
  - Integrada a API `navigator.mediaSession` para exibição de capa, nome da faixa e controles de play/pause na tela de bloqueio e centrais de notificação de smartphones.

---

## 4. 📡 Mapeamento de Rotas da API RESTful

| Método | Endpoint | Parâmetros | Descrição |
| :--- | :--- | :--- | :--- |
| `GET` | `/manifest.json` | — | Manifesto oficial de PWA para instalação no celular e PC |
| `GET` | `/sw.js` | — | Service Worker para modo offline e aceleração de cache |
| `GET` | `/api/genres` | — | Lista todos os estilos e gêneros musicais com capas |
| `GET` | `/api/genre/:genreId/artists` | `genreId` (path) | Retorna todos os artistas autênticos do gênero selecionado |
| `GET` | `/api/artists/search` | `q` (query), `limit` | Pesquisa especializada de artistas em múltiplas bases |
| `GET` | `/api/artist/tracks` | `name` ou `id` (query) | Retorna discografia autêntica consolidada nas 3 fontes |
| `GET` | `/api/search` | `q` (query), `limit` | Busca unificada multi-fontes (Deezer + Apple Music + YouTube) |
| `GET` | `/api/stream/yt/:videoId` | `videoId` (path) | Streaming direto de áudio do YouTube para o player web |
| `POST` | `/api/download/auto` | `track` (JSON body) | Enfileira e extrai áudio integral (320kbps MP3) para `C:\Users\welli\Music` |
| `POST` | `/api/download/batch` | `tracks` (Array body) | Dispara o download em lote com fila inteligente |
| `GET` | `/api/download/progress/:id`| `trackId` (path) | Stream SSE com progresso e status em tempo real |
| `GET` | `/api/download/direct` | `url`, `title`, `artist` | Fornece stream direto de download para o navegador |
| `GET` | `/api/downloads/traffic` | — | Retorna status de tráfego da fila (ativos, pendentes, sobrecarga) |
| `POST` | `/api/downloads/verify` | — | Executa verificação de integridade e limpeza de faixas incompletas |
| `GET` | `/api/downloads/list` | — | Lista os arquivos MP3 completos salvos em `C:\Users\welli\Music` |
| `GET` | `/api/downloads/stream/:file`| `fileName` (path) | Permite ouvir via streaming as músicas salvas no PC |
| `DELETE`| `/api/downloads/:fileName` | `fileName` (path) | Exclui fisicamente uma música da pasta |
| `POST` | `/api/downloads/open-folder` | — | Abre `C:\Users\welli\Music` no Windows Explorer |

---

## 5. 🧪 Relatório da Suíte de Testes Automatizados

Comando de Execução: `node test/api.test.js`

```text
====================================================
🧪  Iniciando Suíte de Testes Automatizados SoundVault
====================================================

⏳ Testando: 1. Listar estilos/gêneros musicais populares... ✅ PASSOU
⏳ Testando: 2. Busca Unificada por Nome de Artista ("Queen")... ✅ PASSOU
⏳ Testando: 3. Busca Especializada de Artistas (Dream Theater, Van Halen, Dr. Sin, Golpe de Estado)... ✅ PASSOU
⏳ Testando: 4. Motor de Busca Multi-Fontes (Lady Gaga & Bruno Mars, Dragon Ball GT, Remixes)... ✅ PASSOU
⏳ Testando: 5. Catálogo de Artistas Autênticos por Gênero (Rock com Dream Theater, Van Halen, etc.)... ✅ PASSOU
⏳ Testando: 6. Discografia autêntica de artista ("Coldplay")... ✅ PASSOU
⏳ Testando: 7. Destino de salvamento e verificação de integridade... 
      [Pasta ativa: C:\Users\welli\Music]
✅ PASSOU
⏳ Testando: 8. Download de Áudio Completo (faixa integral > 1 MB)... 
      [Tamanho do arquivo gravado: 9.78 MB (10258173 bytes)]
✅ PASSOU
⏳ Testando: 9. Gerenciador de tráfego e listagem de faixas salvas... ✅ PASSOU
⏳ Testando: 10. Exclusão de arquivo de teste... ✅ PASSOU

====================================================
📊  Resultados: 10 passaram, 0 falharam. (100% de sucesso)
====================================================
```

---

---

## 7. 🟢 Fase 14 — Integração Spotify, Métricas de Perfil, Git & Firebase

1. **Integração com a API do Spotify:**
   - Implementado [`src/services/spotifyService.js`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/src/services/spotifyService.js) com suporte híbrido (Token anônimo automático + suporte opcional para `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET`).
   - Resolução inteligente de links de faixas, álbuns e playlists (`open.spotify.com/playlist/...`, `open.spotify.com/track/...`).
   - Badge visual verde `#1db954` nos cards identificando músicas provenientes do Spotify.

2. **Dashboard de Métricas e Perfil de Usuário:**
   - Criado [`src/services/metricsService.js`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/src/services/metricsService.js) para análise do acervo em `C:\Users\welli\Music`.
   - Monitoramento de espaço em disco (MB/GB), contagem de faixas, cálculo de média por faixa e percentual em 320kbps MP3 de alta fidelidade.
   - Sistema de Badges & Conquistas de Audiófilo (*Audiófilo 320kbps*, *Colecionador Master*, *Lenda do Rock*, *Explorador Musical*).
   - Painel interativo adicionado na aba **"📊 Perfil & Métricas"** do aplicativo.

3. **Repositório Git & Configuração do Firebase:**
   - Repositório Git local inicializado com `.gitignore` completo.
   - Commits registrados cobrindo todo o ecossistema Desktop, Mobile PWA, Backend, Spotify e Métricas.
   - Criados [`firebase.json`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/firebase.json) e [`deploy-firebase.bat`](file:///c:/Users/welli/OneDrive/Documentos/Antigravit/&songs/deploy-firebase.bat) para publicação no Firebase Hosting com 1 clique.

---

## 8. 💎 Fase 15 — Sistema Avançado de Busca Local, Ficha Técnica HD, Lyrics & Diagnóstico

1. **Mecanismo de Busca Local & Filtros em Músicas Salvas:**
   - Implementada busca textual em tempo real no backend (`/api/downloads/search`) com suporte a termos de busca (`q`), filtros por artista e 7 critérios de ordenação (`recent`, `oldest`, `title_asc`, `title_desc`, `artist_asc`, `size_desc`, `size_asc`).
   - Chips dinâmicos com contagem individual por artista na biblioteca local para filtragem instantânea com 1 clique.
   - Barra de métricas rápidas (total de faixas e consumo total em MB/GB).

2. **Modal de Ficha Técnica, Metadados Oficiais & Diagnóstico de Áudio:**
   - Criado modal ultra moderno com backdrop blur com resolução de capa em alta definição, nome oficial do álbum, ano de lançamento, gênero, formato (MP3 Stereo 44.1 kHz), taxa de bits 320kbps CBR e integridade 100%.
   - Ações rápidas no modal: *"Ouvir Música"*, *"Abrir no Explorer"* e *"Copiar Caminho do Arquivo"*.

3. **Motor de Busca de Letras Oficiais (Lyrics):**
   - Integração com a API do LRCLib (`/api/downloads/lyrics/:fileName`) com fallback sincronizado, formatação tipográfica refinada e botão com feedback visual para copiar a letra da música.

4. **Enriquecimento em Lote em Segundo Plano:**
   - Rota `/api/downloads/enrich-all` para auto-enriquecimento assíncrono de capas e fichas técnicas de todas as faixas locais.

5. **Suíte de Testes Automatizados Expandida (16/16):**
   - Execução com 100% de aprovação em 16 testes ponta a ponta (`node test/api.test.js`).

---

## 📅 Fase 16: Playlists Locais, Equalizador de 10 Bandas, Editor de Tags ID3 & Desktop Windows (30/08/2026)

### 🎯 Objetivos Concluídos (Todas as 4 Frentes Solicitadas):
1. **Gerenciador de Playlists Locais Personalizadas:**
   - Criação, edição, exclusão e visualização detalhada de playlists (`src/services/playlistService.js`).
   - Cards visuais com mosaico dinâmico de até 4 capas e gradientes vibrantes personalizáveis.
   - Adição instantânea de músicas a partir da busca (Explorar) e da biblioteca (Músicas Salvas).
   - Reprodução contínua sequencial e modo aleatório (*Shuffle*) com reordenação de faixas.
   - Exportação e importação padrão `.m3u` / `.m3u8` e `.json`.

2. **Equalizador Gráfico de Áudio de 10 Bandas & Visualizador em Tempo Real (Web Audio API):**
   - Cadeia de áudio de alta fidelidade com 10 filtros Biquad: `32Hz`, `64Hz`, `125Hz`, `250Hz`, `500Hz`, `1kHz`, `2kHz`, `4kHz`, `8kHz` e `16kHz`.
   - Controle de ganho Pré-Amplificador (Pre-Amp Gain) de -12 dB a +12 dB.
   - Presets de fábrica para audiófilos: *Flat*, *Bass Boost*, *Rock*, *Heavy Metal*, *Pop*, *Jazz*, *Electronic*, *Classical* e *Vocal Boost*.
   - Interruptor Bypass para alternar áudio original e equalizado sem estalos.
   - Visualizador de espectro sonoro em tempo real renderizado em Canvas com gradiente neon pulsante.

3. **Editor de Tags ID3 e Metadados de Músicas Salvas:**
   - Modal com formulário de edição de Título, Artista, Álbum, Ano de Lançamento, Gênero e URL de Capa.
   - Renomeação física automática e segura do arquivo `.mp3` no disco (`C:\Users\welli\Music`) com proteção contra colisões.
   - Sincronização em tempo real do cache de metadados e referências em playlists existentes.

4. **Empacotamento & Instalador Desktop Windows (`.exe`):**
   - Script de compilação automatizada `build-desktop-app.bat` gerando a distribuição portátil em `dist-desktop/` com executável nativo `SoundVault-Music-PRO.exe`.
   - Script `"build:desktop"` adicionado ao `package.json`.

5. **Suíte de Testes Automatizados Expandida (19/19 Passaram):**
   - Execução com 100% de aprovação em 19 testes automatizados de ponta a ponta (`npm test`).

---

## 📅 Fase 17: Listagem de Pesquisas por Discografia Oficial (Álbuns, EPs, Singles, Ao Vivo e Coletâneas) (30/08/2026)

### 🎯 Objetivos Concluídos:
1. **Motor de Busca e Agregação de Discografia por Álbuns:**
   - Métodos `getArtistDiscographyAlbums(artistIdent)` e `getAlbumDetailsAndTracks(albumId)` implementados em `src/services/musicService.js`.
   - Consulta paralela e enriquecida nas bases de dados oficiais do Deezer, Apple Music e Spotify.
   - Categorização automática e inteligente de tipos de lançamentos: *Álbum de Estúdio*, *Single*, *EP*, *Álbum Ao Vivo* e *Coletânea*.

2. **Rotas REST da API de Discografia:**
   - `GET /api/artist/discography` e `GET /api/artist/:artistId/discography`: Catálogo de álbuns, metadados cronológicos, estatísticas e capas em alta resolução.
   - `GET /api/album/:albumId/tracks`: Faixas numeradas originais do álbum com duração, prévias e dados de alta fidelidade.

3. **Interface e Experiência do Usuário (UI/UX Pro Max):**
   - **Novo Modo de Busca "Discografia":** Aba dedicada nas `search-tabs` para explorar discografias diretamente.
   - **Alternador de Visualização no Resultado do Artista:** Alternância fluida entre *"🔥 Músicas Mais Tocadas"* e *"💿 Discografia por Álbuns"*.
   - **Filtros e Ordenação de Lançamentos:**
     - Filtros rápidos: *Todos os Lançamentos*, *Álbuns de Estúdio*, *Singles & EPs*, *Ao Vivo & Coletâneas*.
     - Ordenação: *Mais Recentes ➔ Mais Antigos*, *Cronológico (Mais Antigos ➔ Mais Recentes)*, *Nome (A-Z)*, *Mais Faixas*.
   - **Cards de Álbuns com Gaveta Expansível (*Accordion*):**
     - Capa do álbum com efeito glow, badge de ano e tipo de lançamento.
     - Botão **"Ouvir Álbum Completo"**: Toca o álbum do começo ao fim sequencialmente.
     - Botão **"Baixar Álbum"**: Enfileira o download de todas as músicas do álbum em lote para `C:\Users\welli\Music`.
     - Botão **"Ver Faixas"**: Expande gaveta sanfonada com a tracklist numerada, permitindo tocar ou baixar faixas individuais.

4. **Suíte de Testes Automatizados Expandida (21/21 Passaram):**
   - Execução com 100% de aprovação em 21 testes automatizados de ponta a ponta (`node test/api.test.js`).

---
*Memorial registrado e validado em 30/08/2026.*



