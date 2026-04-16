const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const os = require('os');

const isDev = process.env.NODE_ENV === 'development';
const PORT = 3000;

// Iniciar servidor Express interno
let serverStarted = false;
function startServer() {
  if (serverStarted) return;
  serverStarted = true;
  require('../server/index');
  console.log(`Servidor CENTER.DI iniciado en puerto ${PORT}`);
}

// Obtener IP local
function getLocalIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    icon: path.join(__dirname, '../assets/icon.png'),
    title: 'CENTER.DI',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
    show: false,
    backgroundColor: '#f0f4f8',
  });

  // En desarrollo carga desde Vite, en producción desde dist
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    // DevTools deshabilitado — usar Ctrl+Shift+I para abrir manualmente si se necesita depurar
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../client/dist/index.html'));
  }

  // Atajo de teclado para abrir DevTools solo si se necesita depurar (Ctrl+Shift+I)
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.control && input.shift && input.key === 'I') {
      mainWindow.webContents.toggleDevTools();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.maximize();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Manejar window.open: permitir ventanas de impresión internas, abrir el resto en navegador
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // Permitir about:blank para ventanas de impresión (document.write)
    if (url === 'about:blank' || url === '') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          title: 'Imprimir — CENTER.DI',
          width: 900, height: 750,
          webPreferences: { nodeIntegration: false, contextIsolation: false },
        },
      };
    }
    // Permitir localhost (PDFs, archivos del servidor)
    if (url.startsWith('http://localhost') || url.startsWith('blob:')) {
      return { action: 'allow' };
    }
    // Todo lo demás se abre en el navegador del sistema
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// IPC: obtener IP local
ipcMain.handle('get-local-ip', () => getLocalIP());

// IPC: obtener path de datos
ipcMain.handle('get-app-path', () => {
  return isDev
    ? path.join(__dirname, '../datos')
    : path.join(app.getPath('userData'), 'datos');
});

app.whenReady().then(() => {
  startServer();

  // Esperar brevemente para que el servidor levante
  setTimeout(() => {
    createWindow();
  }, 800);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Manejar errores no capturados
process.on('uncaughtException', (err) => {
  console.error('Error no capturado:', err);
});
