'use strict';
const path = require('node:path');
const { app, BrowserWindow, shell } = require('electron');
const { startLocalServer } = require('./local-server.cjs');

let backend = null;

app.setAppUserModelId('com.designcollab.bureau');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  app.whenReady().then(async () => {
    backend = await startLocalServer({
      rootDir: app.getAppPath(),
      dataDir: app.getPath('userData'),
    });

    const window = new BrowserWindow({
      width: 1440,
      height: 940,
      minWidth: 1080,
      minHeight: 700,
      title: 'DesignCollab',
      backgroundColor: '#F6F6F2',
      autoHideMenuBar: true,
      icon: path.join(__dirname, 'icon.png'),
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: true,
      },
    });

    window.loadURL(backend.url);

    window.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) app.emit('ready');
    });
  });

  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => {
    if (backend) void backend.close();
  });
}
