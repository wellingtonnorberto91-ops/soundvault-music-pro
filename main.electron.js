/**
 * main.electron.js
 * Ponto de entrada do aplicativo Desktop para Windows/PC via Electron.
 * Inicializa o backend Express embutido e carrega a interface nativa em janela acelerada por GPU.
 */

const { app, BrowserWindow, Menu, Tray, shell } = require('electron');
const path = require('path');
const http = require('http');

let mainWindow = null;
let serverProcess = null;
const PORT = process.env.PORT || 3030;
 
 /**
  * Verifica se o servidor backend SoundVault já está rodando
  * Valida tanto o status HTTP 200 quanto a resposta JSON da API para evitar colisões com outros servidores
  */
function checkServerRunning(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://localhost:${port}/api/genres`, (res) => {
      const contentType = res.headers['content-type'] || '';
      if (res.statusCode === 200 && contentType.includes('application/json')) {
        let body = '';
        res.on('data', (chunk) => { body += chunk; });
        res.on('end', () => {
          try {
            const data = JSON.parse(body);
            resolve(Boolean(data && data.success === true));
          } catch {
            resolve(false);
          }
        });
      } else {
        // Se retornou página HTML (como Vite/React) ou status diferente de 200, não é o backend do SoundVault!
        resolve(false);
      }
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Cria a janela nativa do aplicativo
 */
function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 940,
    minHeight: 620,
    title: 'SoundVault MP3 PRO',
    backgroundColor: '#0a0c14',
    icon: path.join(__dirname, 'public/icons/icon-512.svg'),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Remove menu padrão para visual moderno de aplicativo
  Menu.setApplicationMenu(null);

  // Carrega a URL da aplicação local
  mainWindow.loadURL(`http://localhost:${PORT}`);

  // Abre links externos no navegador padrão do usuário
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Inicialização do ciclo de vida do Electron
app.whenReady().then(async () => {
  const isRunning = await checkServerRunning(PORT);

  if (!isRunning) {
    console.log('[Electron] Inicializando backend Express embutido...');
    try {
      require('./server.js');
    } catch (err) {
      console.error('[Electron] Erro ao carregar server.js:', err);
    }
    // Aguarda 800ms para o servidor inicializar
    await new Promise(r => setTimeout(r, 800));
  }

  createMainWindow();

  // Habilita atalhos de desenvolvimento e recarregamento rápido
  const { globalShortcut } = require('electron');
  globalShortcut.register('CommandOrControl+R', () => {
    if (mainWindow) mainWindow.reload();
  });
  globalShortcut.register('F5', () => {
    if (mainWindow) mainWindow.reload();
  });
  globalShortcut.register('CommandOrControl+Shift+I', () => {
    if (mainWindow) mainWindow.webContents.toggleDevTools();
  });
  globalShortcut.register('F12', () => {
    if (mainWindow) mainWindow.webContents.toggleDevTools();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

// Fechamento da aplicação
app.on('window-all-closed', () => {
  const { globalShortcut } = require('electron');
  globalShortcut.unregisterAll();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
