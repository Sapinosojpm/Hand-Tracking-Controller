import { app, BrowserWindow, ipcMain, shell, screen as electronScreen, Tray, Menu } from 'electron';


import path from 'path';
import { mouse, keyboard, screen, Point, Button, Key } from '@nut-tree-fork/nut-js';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const iconPath = path.join(__dirname, 'assets/icon.png');

// Disable throttling of background processes
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');

let mainWindow;
let hudWindow;
let tray;

// Configure nut-js
mouse.config.autoDelayMs = 0;

function createHUDWindow() {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
  
  const { width } = electronScreen.getPrimaryDisplay().workAreaSize;
  
  hudWindow = new BrowserWindow({
    width: 220,
    height: 150,
    x: width - 240,
    y: 40,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });

  hudWindow.setIgnoreMouseEvents(true);

  if (isDev) {
    hudWindow.loadURL('http://localhost:5173/hud.html');
  } else {
    hudWindow.loadFile(path.join(__dirname, '../../dist/renderer/hud.html'));
  }
}

function createTray() {
  tray = new Tray(iconPath);
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show AI Air Control', click: () => {
      mainWindow.show();
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }},
    { type: 'separator' },
    { label: 'Quit', click: () => {
      app.isQuitting = true;
      app.quit();
    }}
  ]);
  tray.setToolTip('AI Air Control');
  tray.setContextMenu(contextMenu);
  
  tray.on('double-click', () => {
    mainWindow.show();
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: iconPath,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
    },
    title: 'AI Air Control',
  });

  // Minimize to tray logic
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../../dist/renderer/index.html'));
  }
}


app.whenReady().then(() => {
  // Grant microphone permissions
  import('electron').then(({ session }) => {
    session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
      if (permission === 'media') {
        return callback(true);
      }
      callback(false);
    });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      createHUDWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Relay HUD updates
ipcMain.on('hud-state-update', (event, data) => {
  if (hudWindow && !hudWindow.isDestroyed()) {
    hudWindow.webContents.send('hud-update', data);
  }
});

// --- System Control Listeners (nut-js) ---

ipcMain.on('mouse-move', async (event, { x, y }) => {
  try {
    const displays = electronScreen.getAllDisplays();
    const totalBounds = displays.reduce((acc, display) => ({
      x: Math.min(acc.x, display.bounds.x),
      y: Math.min(acc.y, display.bounds.y),
      right: Math.max(acc.right, display.bounds.x + display.bounds.width),
      bottom: Math.max(acc.bottom, display.bounds.y + display.bounds.height)
    }), { x: 0, y: 0, right: 0, bottom: 0 });

    const totalWidth = totalBounds.right - totalBounds.x;
    const totalHeight = totalBounds.bottom - totalBounds.y;

    const targetX = totalBounds.x + (x * totalWidth);
    const targetY = totalBounds.y + (y * totalHeight);
    
    await mouse.setPosition(new Point(targetX, targetY));
  } catch (err) {
    console.error('nut-js move error:', err);
  }
});


ipcMain.on('mouse-click', async (event) => {
  try {
    await mouse.leftClick();
  } catch (err) {
    console.error('nut-js click error:', err);
  }
});

ipcMain.on('mouse-right-click', async (event) => {
  try {
    await mouse.rightClick();
  } catch (err) {
    console.error('nut-js right click error:', err);
  }
});

ipcMain.on('mouse-scroll', async (event, { amount }) => {
  try {
    // amount > 0 is up, < 0 is down
    if (amount > 0) {
      await mouse.scrollUp(amount);
    } else {
      await mouse.scrollDown(Math.abs(amount));
    }
  } catch (err) {
    console.error('nut-js scroll error:', err);
  }
});

ipcMain.on('key-tap', async (event, { key, modifier }) => {
  try {
    // Mapping robotjs keys to nut-js Keys if necessary
    // For now assuming direct mapping for simple keys like 'space', 'w'
    let nutKey;
    switch(key.toLowerCase()) {
      case 'space': nutKey = Key.Space; break;
      case 'w': nutKey = Key.W; break;
      case 'control': nutKey = Key.LeftControl; break;
      default: nutKey = Key[key.charAt(0).toUpperCase() + key.slice(1)];
    }

    if (modifier === 'control') {
      await keyboard.pressKey(Key.LeftControl);
      await keyboard.type(nutKey);
      await keyboard.releaseKey(Key.LeftControl);
    } else {
      await keyboard.type(nutKey);
    }
  } catch (err) {
    console.error('nut-js keyTap error:', err);
  }
});

ipcMain.on('volume-control', async (event, { direction }) => {
  try {
    if (direction === 'up') {
      await keyboard.type(Key.AudioRaiseVolume);
    } else {
      await keyboard.type(Key.AudioLowerVolume);
    }
  } catch (err) {
    console.error('nut-js volume error:', err);
  }
});

ipcMain.on('open-url', async (event, { url }) => {
  try {
    await shell.openExternal(url);
  } catch (err) {
    console.error('Failed to open URL:', err);
  }
});

ipcMain.on('show-desktop', async () => {
  try {
    await keyboard.pressKey(Key.LeftWin);
    await keyboard.type(Key.D);
    await keyboard.releaseKey(Key.LeftWin);
  } catch (err) {
    console.error('Failed to show desktop:', err);
  }
});

ipcMain.on('maximize-window', async () => {
  try {
    await keyboard.pressKey(Key.LeftWin);
    await keyboard.type(Key.Up);
    await keyboard.releaseKey(Key.LeftWin);
  } catch (err) {
    console.error('Failed to maximize window:', err);
  }
});

ipcMain.on('minimize-window', async () => {
  try {
    await keyboard.pressKey(Key.LeftWin);
    await keyboard.type(Key.Down);
    await keyboard.releaseKey(Key.LeftWin);
  } catch (err) {
    console.error('Failed to minimize window:', err);
  }
});

// Wait for app ready to create HUD
app.on('ready', () => {
  if (!hudWindow) createHUDWindow();
  if (!tray) createTray();
});


