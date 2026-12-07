const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('bot',{status:()=>ipcRenderer.invoke('bot:status'),qr:()=>ipcRenderer.invoke('bot:qr'),start:()=>ipcRenderer.invoke('bot:start'),stop:()=>ipcRenderer.invoke('bot:stop'),newQr:()=>ipcRenderer.invoke('bot:new-qr')})
