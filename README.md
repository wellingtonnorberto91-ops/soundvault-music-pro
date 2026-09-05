# 🎵 SoundVault Music PRO

> **Desenvolvido por Wellington Norberto** • [GitHub (@wellingtonnorberto91-ops)](https://github.com/wellingtonnorberto91-ops)  
> 🌐 **App Online no Firebase:** [https://soundvault-music-app.web.app](https://soundvault-music-app.web.app)  
> 📦 **Repositório GitHub:** [https://github.com/wellingtonnorberto91-ops/soundvault-music-pro](https://github.com/wellingtonnorberto91-ops/soundvault-music-pro)

Um ecossistema completo, moderno e de alta fidelidade para busca, reprodução, gerenciamento e download de áudios e músicas em alta resolução (MP3 320kbps). Disponível como **App Desktop Instalável** no Windows, **App Mobile PWA** para smartphones (Android/iOS) e **Web App** hospedado no Firebase.

---

## 🌟 Funcionalidades Principais

### 1. 🏆 Hub de Tendências Globais & Charts Mundiais (Novo - Fase 19)
- **Billboard Hot 100 All-Time:** Os maiores clássicos da história das paradas mundiais (*Blinding Lights*, *Shape of You*, *Someone You Loved*, *Starboy*, *Sunflower*, *As It Was*, etc.).
- **Spotify Billions Club (3B+):** Faixas que romperam a barreira de 3 e 4 bilhões de streams no Spotify.
- **Lendas Mundiais do Rock & Pop:** Obras-primas atemporais (*Bohemian Rhapsody*, *Billie Jean*, *Back in Black*, *Hotel California*, *Sweet Child O' Mine*, *Smells Like Teen Spirit*).
- **Músicas Livres & Independentes:** Destaques com licença aberta, royalty-free e download gratuito legal (*Creative Commons*, *NCS*, *FMA*, *Bandcamp*).
- **Acesso & Download Oficial Legítimo:** Links diretos nos detalhes de cada faixa para as plataformas oficiais:
  - **Spotify:** Streaming oficial em alta fidelidade e download offline no aplicativo.
  - **Apple Music / iTunes Store:** Áudio espacial Lossless ou compra oficial em AAC 256 kbps.
  - **Amazon Music Digital:** Compra de arquivos digitais em MP3 320 kbps livre de DRM.
  - **YouTube Music:** Clipes e gravações oficiais de estúdio e ao vivo.
  - **Bandcamp:** Apoio direto a artistas com download sem DRM em FLAC Lossless, WAV e MP3 320k.

### 2. 🎚️ Crossfade Suave entre Faixas & Mixer Web Audio (Fase 18)
- **Transição Estilo DJ/Rádio (0 a 12s):** Ajuste personalizável de tempo de crossfade com curvas lineares e exponenciais sem cortes abruptos ou estalos acústicos.
- **Troca Antecipada Automática:** Detecta os últimos segundos da faixa e faz a transição contínua para a próxima música da fila ou playlist.
- **Seletor de Formato & Fidelidade de Extração:** Escolha entre **MP3 320 kbps** (Audiófilo), **MP3 192 kbps** (Compacto), **FLAC Lossless** (Áudio Puro) e **M4A / AAC 256 kbps**.

### 2. ⌨️ Atalhos Globais de Teclado & Guia Visual de Ajuda (Fase 18)
- Controle completo pelo teclado: <kbd>Espaço</kbd> (Play/Pause), setas de avanço (±5s) e volume (±5%), <kbd>M</kbd> (Mudo), <kbd>L</kbd> (Letras/Karaokê), <kbd>E</kbd> (Equalizador), <kbd>Q</kbd> (Fila), <kbd>T</kbd> (Sleep Timer), <kbd>/</kbd> ou <kbd>F</kbd> (Busca) e <kbd>?</kbd> (Guia).
- Modal visual interativo em glassmorphism com estilo de teclas físicas mecânicas.

### 3. 🕒 Histórico Recente de Buscas & Dropdown Interativo (Fase 18)
- Dropdown moderno acoplado à barra de pesquisa com histórico das últimas buscas salvas localmente.
- Clique para buscar instantaneamente, exclusão individual de termos e botão para limpar histórico.

### 4. 📦 Download em Lote de Playlists Locais (Fase 18)
- Botão *"Baixar Playlist"* na visualização de detalhes que enfileira todas as faixas com um único clique.
- Monitoramento de fila inteligente e sincronização em segundo plano.

### 5. 💿 Motor de Discografia Oficial por Álbuns (Fase 17)
- **Catálogo Cronológico Completo:** Pesquise por qualquer artista e explore todos os seus lançamentos oficiais categorizados em **Álbuns de Estúdio**, **Singles & EPs**, **Álbuns Ao Vivo** e **Coletâneas**.
- **Alternador de Visualização:** Alterne instantaneamente entre *"Músicas Mais Tocadas"* e *"Discografia por Álbuns"*.
- **Ações Rápidas por Álbum:**
  - **Ouvir Álbum Completo:** Toca sequencialmente todas as faixas do álbum no player integrado.
  - **Baixar Álbum Completo:** Enfileira o download em lote de todas as faixas do álbum em MP3 320kbps.
  - **Gaveta Expansível (*Accordion*):** Veja a tracklist oficial com número da faixa, duração, botão de play e download individual.

### 2. 🎛️ Equalizador Gráfico de 10 Bandas & Visualizador Espectro (Fase 16)
- **10 Filtros Biquad Analógicos (Web Audio API):** `32Hz`, `64Hz`, `125Hz`, `250Hz`, `500Hz`, `1kHz`, `2kHz`, `4kHz`, `8kHz` e `16kHz` com ganho de `-12 dB` a `+12 dB`.
- **9 Presets Audiófilos:** *Flat*, *Bass Boost*, *Rock*, *Heavy Metal*, *Pop*, *Jazz*, *Electronic*, *Classical* e *Vocal Boost*.
- **Bypass Switch:** Alterne instantaneamente entre áudio puro e processado.
- **Visualizador Canvas em Tempo Real:** Gráfico de espectro sonoro a 60 FPS com gradiente pulsante.

### 3. 📑 Gerenciador de Playlists Locais (Fase 16)
- Crie, edite e organize playlists personalizadas com suas músicas salvas no computador.
- Reordenação de faixas com botões intuitivos de subir e descer.
- Modos de reprodução sequencial e aleatória (*Shuffle*).
- **Importação e Exportação Universal:** Compatível com arquivos `.m3u` e `.json` para tocar em qualquer player (VLC, Windows Media Player, etc.).

### 4. 🏷️ Editor de Tags ID3 e Metadados (Fase 16)
- Edição de Título, Artista, Álbum, Ano de Lançamento, Gênero e URL de Capa.
- **Renomeação Física Segura:** Renomeia o arquivo `.mp3` diretamente no disco (`C:\Users\welli\Music`) mantendo as referências e histórico intactos.

### 5. 🔍 Motor de Busca Multi-Fontes Universal
- Pesquisa simultânea nas APIs do **Deezer**, **Apple Music (iTunes)**, **Spotify** e **YouTube Universal**.
- Resolução inteligente de links do Spotify (faixas, álbuns e playlists completas).
- Suporte especializado a artistas e discografias clássicas (ex: *Queen, Pink Floyd, Dream Theater, Van Halen, Dr. Sin, Golpe de Estado, etc.*).

### 6. 📥 Downloads 100% Integrais em Alta Resolução (320kbps)
- Download de faixas completas com motor baseado em `yt-dlp` e `ffmpeg` de alta fidelidade.
- Destino automático na pasta padrão do Windows: `C:\Users\welli\Music`.
- Sistema de verificação de integridade que audita o tamanho dos arquivos e remove faixas corrompidas.
- Gerenciamento inteligente de fila de tráfego com alertas visuais.

### 7. 📊 Dashboard de Perfil & Métricas do Usuário
- Monitoramento em tempo real do espaço em disco ocupado (MB/GB) e média de tamanho por faixa.
- Estatísticas de fidelidade sonora (100% 320kbps MP3) e minutos de áudio reproduzidos.
- Ranking de artistas mais baixados e sistema de Conquistas/Badges (*Audiófilo 320kbps*, *Colecionador Master*, etc.).

---

## 🛠️ Tecnologias Utilizadas

- **Core & Runtime:** Node.js (v20+ / v24), Express.js, Electron.
- **Processamento de Áudio:** Web Audio API (BiquadFilters, AnalyserNode), `yt-dlp`, `ffmpeg-static`, `yt-search`.
- **APIs Conectadas:** Deezer API, Apple Music iTunes API, Spotify Web API, LRCLib (Letras), YouTube.
- **Frontend & PWA:** HTML5 Semântico, Vanilla CSS (Glassmorphism, Dark Mode, Micro-animações), JavaScript Vanilla Modular, Web App Manifest, Service Worker.
- **Hospedagem & Deploy:** Firebase Hosting, Git / GitHub.

---

## 🚀 Como Executar Localmente

### Iniciar o Aplicativo Desktop:
1. Dê um duplo-clique no arquivo `Criar-Atalho-Area-De-Trabalho.bat` para gerar o atalho na sua Área de Trabalho.
2. Ou execute no terminal:
   ```bash
   npm run desktop
   ```

### Gerar o Executável Nativo Windows (.exe):
```bash
npm run build:desktop
```
O executável portátil `SoundVault-Music-PRO.exe` será gerado em `dist-desktop/`.

### Iniciar o Servidor Web:
```bash
npm start
```
Acesse no seu navegador: **[http://localhost:3000](http://localhost:3000)**

---

## 🧪 Testes Automatizados

Para rodar a suíte completa de 21 testes de integração automatizados:

```bash
npm test
```

```
====================================================
📊  Resultados: 21 passaram, 0 falharam. (100% de Aprovação)
====================================================
```

---

## 👤 Autor e Créditos

- **Autor / Desenvolvedor:** Wellington Norberto
- **GitHub:** [@wellingtonnorberto91-ops](https://github.com/wellingtonnorberto91-ops)
- **Licença:** MIT License
