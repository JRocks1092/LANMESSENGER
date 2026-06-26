const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getPeers: () => ipcRenderer.invoke('get_peers'),
  savePeer: (data) => ipcRenderer.invoke('save_peer', data),
  getMessages: () => ipcRenderer.invoke('get_messages'),
  sendMessage: (data) => ipcRenderer.invoke('send_message', data),
  clearMessages: () => ipcRenderer.invoke('clear_messages'),
  onNewMessage: (callback) => ipcRenderer.on('new_message', (_event, value) => callback(value)),
});
