const {app,BrowserWindow,Tray,Menu,ipcMain,nativeImage,shell}=require('electron')
const {spawn}=require('node:child_process')
const fs=require('node:fs')
const path=require('node:path')
const dotenv=require('../whatsapp-bot/node_modules/dotenv')

const root=path.resolve(__dirname,'..')
const botDir=path.join(root,'whatsapp-bot')
const config=dotenv.parse(fs.readFileSync(path.join(botDir,'.env')))
const token=config.BOT_QR_TOKEN
if(!token||token.length<24)throw Error('Configure BOT_QR_TOKEN no arquivo whatsapp-bot/.env.')
const base=`http://127.0.0.1:${process.env.BOT_DESKTOP_PORT||'3000'}`
let windowRef=null,tray=null,quitting=false,starting=null

async function request(endpoint,method='GET'){
 const response=await fetch(base+endpoint,{method,headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)})
 if(!response.ok)throw Error((await response.text()).slice(0,300)||'Serviço indisponível')
 return response
}
async function ensureController(){
 try{await request('/api/status');return}catch{}
 if(process.env.BOT_DESKTOP_PORT)throw Error('Inicie primeiro o controlador do bot nesta porta.')
 if(starting)return starting
 starting=(async()=>{
  const authDir=fs.existsSync(path.join(botDir,'auth_info_reconnect_20261202'))?'./auth_info_reconnect_20261202':(config.BAILEYS_AUTH_DIR||'./auth_info')
  const child=spawn(process.execPath,['src/controller.mjs'],{cwd:botDir,detached:true,windowsHide:true,stdio:'ignore',env:{...process.env,ELECTRON_RUN_AS_NODE:'1',BOT_DISABLE_AUTOMATION:'true',BAILEYS_AUTH_DIR:authDir}})
  child.unref()
  for(let attempt=0;attempt<20;attempt++){await new Promise(resolve=>setTimeout(resolve,500));try{await request('/api/status');return}catch{}}
  throw Error('O controlador não iniciou. Confira as configurações do bot.')
 })().finally(()=>{starting=null})
 return starting
}
function createWindow(){
 windowRef=new BrowserWindow({width:720,height:800,minWidth:440,minHeight:610,show:true,backgroundColor:'#111110',title:'Terceiro Tempo · Bot',icon:path.join(root,'public','terceiro-tempo-192.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 windowRef.loadFile(path.join(__dirname,'index.html')).catch(error=>{console.error('Não foi possível abrir o painel:',error.message)})
 windowRef.once('ready-to-show',()=>windowRef.show())
 windowRef.on('close',event=>{if(!quitting&&tray){event.preventDefault();windowRef.hide()}})
 windowRef.webContents.setWindowOpenHandler(({url})=>{if(url==='https://rank-ball-ofc.vercel.app/')void shell.openExternal(url);return {action:'deny'}})
}
const gotLock=app.requestSingleInstanceLock()
if(!gotLock){app.quit()}else{
 app.on('second-instance',()=>{if(windowRef){if(windowRef.isMinimized())windowRef.restore();windowRef.show();windowRef.focus()}})
 app.whenReady().then(()=>{
  ipcMain.handle('bot:status',async()=>{await ensureController();return (await request('/api/status')).json()})
  ipcMain.handle('bot:qr',async()=>{await ensureController();const response=await fetch(base+'/api/qr',{headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(5000)});if(response.status===404||response.status===503||response.status===409)return {image:null};if(!response.ok)throw Error((await response.text()).slice(0,300)||'Não foi possível buscar o QR.');return response.json()})
  ipcMain.handle('bot:start',async()=>{await ensureController();await request('/api/start','POST');return true})
  ipcMain.handle('bot:stop',async()=>{await request('/api/stop','POST');return true})
  ipcMain.handle('bot:new-qr',async()=>{await ensureController();const response=await fetch(base+'/api/new-qr',{method:'POST',headers:{Authorization:`Bearer ${token}`},signal:AbortSignal.timeout(12000)});if(response.status===409)return {connected:true};if(!response.ok)throw Error((await response.text()).slice(0,300)||'Não foi possível gerar um novo QR.');return {connected:false}})
  createWindow()
  try{const icon=nativeImage.createFromPath(path.join(root,'public','terceiro-tempo-192.png')).resize({width:24,height:24});tray=new Tray(icon);tray.setToolTip('Terceiro Tempo · Bot');tray.setContextMenu(Menu.buildFromTemplate([{label:'Abrir painel',click:()=>windowRef?.show()},{label:'Sair do painel',click:()=>{quitting=true;app.quit()}}]));tray.on('double-click',()=>windowRef?.show())}catch{tray=null}
 })
 app.on('before-quit',()=>{quitting=true})
 app.on('window-all-closed',()=>{if(!tray)app.quit()})
}
