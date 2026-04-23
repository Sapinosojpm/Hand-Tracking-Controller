const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electron', {
  send: (channel, data) => {
    const validChannels = [
      'mouse-move', 
      'mouse-click', 
      'mouse-right-click',
      'mouse-scroll', 
      'key-tap', 
      'volume-control', 
      'open-url',
      'close-window',
      'maximize-window',
      'minimize-window',
      'show-desktop',
      'hud-state-update'
    ];

    if (validChannels.includes(channel)) {
      ipcRenderer.send(channel, data);
    }
  },
  on: (channel, callback) => {
    const validChannels = ['hud-update'];
    if (validChannels.includes(channel)) {
      ipcRenderer.on(channel, (event, ...args) => callback(...args));
    }
  }
});
