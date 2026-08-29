# 🎵 SoundVault Music PRO

> **Desenvolvido por Wellington Norberto** • [GitHub (@wellingtonnorberto91-ops)](https://github.com/wellingtonnorberto91-ops)  
> 🌐 **App Online no Firebase:** [https://soundvault-music-app.web.app](https://soundvault-music-app.web.app)  
> 📦 **Repositório GitHub:** [https://github.com/wellingtonnorberto91-ops/soundvault-music-pro](https://github.com/wellingtonnorberto91-ops/soundvault-music-pro)

Um ecossistema completo e moderno para busca, reprodução e download de áudios e músicas em alta resolução (MP3 320kbps). Disponível como **App Desktop Instalável** no Windows, **App Mobile PWA** para smartphones (Android/iOS) e **Web App** hospedado no Firebase.

---

## 🌟 Funcionalidades Principais

1. **Motor de Busca Multi-Fontes Universal:**
   - Pesquisa simultânea nas APIs do **Deezer**, **Apple Music (iTunes)**, **Spotify** e **YouTube Universal**.
   - Resolução inteligente de links diretos do Spotify (faixas, álbuns e playlists completas).
   - Suporte especializado a discografias completas de bandas clássicas e nacionais (ex: *Dream Theater, Van Halen, Dr. Sin, Golpe de Estado, Queen, etc.*).

2. **Downloads 100% Integrais em Alta Resolução (320kbps):**
   - Download de faixas completas com motor baseado em `yt-dlp` e `ffmpeg` de alta fidelidade.
   - Destino automático na pasta padrão do Windows: `C:\Users\welli\Music`.
   - Sistema de verificação de integridade que audita o tamanho dos arquivos e remove faixas incompletas ou corrompidas.
   - Gerenciamento inteligente de fila de tráfego com alertas visuais.

3. **📊 Dashboard de Perfil & Métricas do Usuário:**
   - Monitoramento em tempo real do espaço em disco ocupado (MB/GB) e média de tamanho por faixa.
   - Estatísticas de fidelidade sonora (100% 320kbps MP3) e minutos de áudio reproduzidos.
   - Ranking e barras de progresso com os artistas mais baixados e mais ouvidos.
   - Sistema de Conquistas & Badges (*Audiófilo 320kbps*, *Colecionador Master*, *Lenda do Rock*, *Explorador Musical*).

4. **Multiplataforma Nativo:**
   - 🖥️ **Versão Desktop (Electron):** Janela independente de alta performance com atalho dedicado na Área de Trabalho (`SoundVault-Desktop.bat`).
   - 📱 **Versão Mobile (PWA Pro):** Instalação com 1 toque no celular, suporte offline com Service Worker e integração com controles de mídia na tela de bloqueio (`navigator.mediaSession`).
   - 🌐 **Versão Web:** Hospedada globalmente no Firebase Hosting.

---

## 🛠️ Tecnologias Utilizadas

- **Core & Runtime:** Node.js (v20+ / v24), Express.js, Electron.
- **Áudio & Processamento:** `yt-dlp`, `ffmpeg-static`, `yt-search`.
- **APIs Conectadas:** Deezer API, Apple Music iTunes API, Spotify Web API, YouTube.
- **Frontend & PWA:** HTML5 Semântico, Vanilla CSS (Glassmorphism & Dark Mode), JavaScript Vanilla Modular, Web App Manifest, Service Worker.
- **Hospedagem & Deploy:** Firebase Hosting, Git / GitHub.

---

## 🚀 Como Executar Localmente

### Iniciar o Aplicativo Desktop:
1. Dê um duplo-clique no arquivo `Criar-Atalho-Area-De-Trabalho.bat` para gerar o atalho na sua Área de Trabalho.
2. Ou execute no terminal:
   ```bash
   npm run desktop
   ```

### Iniciar o Servidor Web:
```bash
npm start
```
Acesse no seu navegador: **[http://localhost:3000](http://localhost:3000)**

---

## 🧪 Testes Automatizados

Para rodar a suíte completa de 12 testes de integração (APIs, Spotify, integridade de download e métricas):

```bash
npm test
```

---

## 👤 Autor e Créditos

- **Autor / Desenvolvedor:** Wellington Norberto
- **GitHub:** [@wellingtonnorberto91-ops](https://github.com/wellingtonnorberto91-ops)
- **Licença:** MIT License
