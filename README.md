# 🎵 SoundVault MP3 - Buscador & Downloader de Músicas

Um aplicativo full-stack moderno, veloz e elegante para buscar os **maiores sucessos de qualquer artista**, explorar os **top charts por gênero musical** e realizar o **download de músicas em MP3** diretamente para a sua pasta `musicas` ou pelo navegador.

---

## 🚀 Funcionalidades Principais

1. **Busca de Maiores Sucessos por Artista:**
   - Encontre a discografia e o ranking dos maiores sucessos de qualquer cantor ou banda (ex: Queen, Coldplay, Alok, Anitta, The Beatles, Roberto Carlos, etc.).
   - Exibição de estatísticas do artista, fotos em alta resolução e contagem de fãs.

2. **Top Charts por Gênero Musical:**
   - Navegação por cards visuais interativos com os estilos mais populares: Pop, Rock, Sertanejo, MPB, Rap/Funk, Eletrônica, Jazz & Blues, R&B, Reggae, Música Clássica e mais.
   - Carrega instantaneamente os maiores hits de cada estilo.

3. **Download Duplo de Músicas em MP3:**
   - **Download Automático**: Salva o arquivo `.mp3` diretamente na pasta `musicas` do seu computador com acompanhamento de progresso percentual em tempo real via Server-Sent Events (SSE).
   - **Download Direto (Navegador)**: Link direto para baixar através do gerenciador de downloads padrão do navegador.

4. **Player de Áudio Flutuante Integrado:**
   - Reproduza as faixas antes de baixar com controle de tempo, barra de progresso interativa (seek), controle de volume/mudo e equalizador de ondas sonoras animado.

5. **Gerenciador de Biblioteca Local (`/musicas`):**
   - Visualização de todas as faixas salvas no seu computador com tamanho em MB e data de download.
   - Botão para **abrir a pasta diretamente no Windows Explorer** com 1 clique.
   - Opção para reproduzir os arquivos locais ou excluí-los.

---

## 🛠️ Tecnologias Utilizadas

- **Backend:** Node.js (v20+ / v24), Express, CORS, Streams nativos, Server-Sent Events (SSE).
- **APIs de Mídia:** Deezer Public API (metadados ricos, capas em HD, áudio oficial MP3, top charts e artistas) sem necessidade de chaves pagas.
- **Frontend:** HTML5 Semântico, Vanilla CSS (Dark Mode com Glassmorphism, paleta Deep Violet & Slate, animações fluidas) e JavaScript Vanilla Modular.
- **Ícones:** Lucide Icons.
- **Tipografia:** Google Fonts (*Plus Jakarta Sans*).

---

## 📦 Como Instalar e Rodar o Projeto

### Pré-requisitos
- Node.js (versão 18 ou superior) instalado no seu computador.

### Passo a Passo

1. **Acesse o diretório do projeto no terminal:**
   ```bash
   cd "&songs"
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Inicie o servidor:**
   ```bash
   npm start
   ```
   *(Ou use `npm run dev` para modo de desenvolvimento com auto-reload).*

4. **Abra no seu navegador:**
   Acesse: **[http://localhost:3000](http://localhost:3000)**

---

## 🧪 Executando os Testes Automatizados

Para rodar a suíte de testes de integração e validação das APIs e sistema de arquivos:

```bash
npm test
```

Os testes validam:
- Listagem de estilos e gêneros musicais.
- Busca dos maiores sucessos por artista.
- Busca dos maiores sucessos por gênero.
- Busca geral por termo.
- Download físico do MP3 para a pasta `musicas` e integridade do arquivo.
- Listagem e exclusão de faixas locais.

---

## 📂 Estrutura de Pastas

```
├── musicas/                 # Pasta onde os arquivos MP3 baixados são salvos
├── public/                  # Frontend estático da aplicação
│   ├── css/
│   │   └── style.css        # Estilos modernos Dark Mode & Glassmorphism
│   ├── js/
│   │   └── app.js           # Lógica do player, buscas e downloads
│   └── index.html           # Interface principal da aplicação
├── src/
│   ├── routes/
│   │   └── api.js           # Rotas REST e endpoints SSE
│   └── services/
│       ├── musicService.js  # Integração e normalização de dados das APIs
│       └── downloadService.js # Gerenciador de downloads em disco e streams
├── test/
│   └── api.test.js          # Testes automatizados
├── package.json             # Dependências e scripts
├── server.js                # Ponto de entrada do servidor Express
└── README.md                # Documentação completa
```

---

## 📡 Endpoints da API REST

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/genres` | Lista os gêneros musicais disponíveis |
| `GET` | `/api/artist/top?name=Queen&limit=30` | Retorna os maiores sucessos do artista |
| `GET` | `/api/genre/top?genreId=132&limit=30` | Retorna os top hits do gênero especificado |
| `GET` | `/api/search?q=termo&limit=30` | Busca livre por faixa, artista ou álbum |
| `POST` | `/api/download/auto` | Salva o MP3 na pasta local `musicas` |
| `GET` | `/api/download/direct?url=...&title=...` | Stream de download para o navegador |
| `GET` | `/api/download/progress/:id` | Eventos SSE com porcentagem de download |
| `GET` | `/api/downloads/list` | Lista os arquivos MP3 salvos na pasta `musicas` |
| `DELETE` | `/api/downloads/:fileName` | Remove um arquivo MP3 da pasta local |
| `POST` | `/api/downloads/open-folder` | Abre a pasta `musicas` no Windows Explorer |
| `GET` | `/api/downloads/stream/:fileName` | Streaming de áudio para arquivos locais |

---

## 📄 Licença

Este projeto é disponibilizado sob a licença MIT.
