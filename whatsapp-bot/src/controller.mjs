import 'dotenv/config'
import http from 'node:http'
import { spawn } from 'node:child_process'
import { timingSafeEqual } from 'node:crypto'
import { randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

const token = process.env.BOT_QR_TOKEN
if (!token || token.length < 24) throw new Error('BOT_QR_TOKEN precisa ter pelo menos 24 caracteres.')
const port = Number(process.env.PORT || 3000)
const childPort = Number(process.env.BOT_INTERNAL_PORT || 3001)
const allowedOrigin = process.env.PANEL_ORIGIN
let child = null
let lastError = ''
let lastAction = null
let stopping = false
let restartTimer = null
let restartAttempts = 0
let lastStartedAt = null
let lastStoppedAt = null
const sessionFile=path.join(process.cwd(),'auth_info_desktop_current.json')
function readLocalSession(){try{const value=JSON.parse(fs.readFileSync(sessionFile,'utf8'));return typeof value.id==='string'&&/^[0-9a-f-]{36}$/i.test(value.id)?value:null}catch{return null}}
let localSession=readLocalSession()

function authorized(value) {
  const actual = Buffer.from(value || '')
  const expected = Buffer.from(`Bearer ${token}`)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
function startBot() {
  if (child) return
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null }
  stopping = false
  lastStartedAt = new Date().toISOString()
  const processChild = spawn(process.execPath, ['src/index.mjs'], {
    env: { ...process.env, PORT: String(childPort), BOT_BIND_HOST: '127.0.0.1', ...(localSession?{BAILEYS_AUTH_DIR:`./auth_info_desktop_${localSession.id}`,BOT_SESSION_ID:`desktop-${localSession.id}`}:{}) }, stdio: ['ignore', 'pipe', 'pipe']
  })
  child = processChild
  processChild.stdout.on('data', chunk => process.stdout.write(chunk))
  processChild.stderr.on('data', chunk => { lastError = 'O bot encontrou um erro. Consulte os logs do serviço.'; process.stderr.write(chunk) })
  processChild.on('error', error => { lastError = error.message })
  processChild.on('exit', code => { if (child === processChild) child = null; lastStoppedAt = new Date().toISOString(); if (!stopping) { lastError = `O bot parou inesperadamente (código ${code}); tentando reiniciar.`; const delay=Math.min(60000,3000*2**Math.min(restartAttempts++,5)); restartTimer=setTimeout(()=>{restartTimer=null;startBot()},delay) } })
}
function stopBot() { stopping = true; if(restartTimer){clearTimeout(restartTimer);restartTimer=null} if (child) child.kill('SIGINT') }
async function childRequest(path) {
  return fetch(`http://127.0.0.1:${childPort}${path}`, { signal: AbortSignal.timeout(4000) })
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin
  if (origin && origin === allowedOrigin) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  }
  res.setHeader('Cache-Control', 'no-store')
  if (req.method === 'OPTIONS') { res.writeHead(origin === allowedOrigin ? 204 : 403); return res.end() }
  const path = new URL(req.url, 'http://localhost').pathname
  if (path === '/health' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true })) }
  if (!authorized(req.headers.authorization)) { res.writeHead(401); return res.end('Não autorizado') }
  if (path === '/api/status' && req.method === 'GET') {
    let connected = false
    if (child) try { connected = (await (await childRequest('/health')).json()).whatsappConnected === true; if(connected)restartAttempts=0 } catch {}
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ running: !!child, connected, reconnecting:!!restartTimer, lastStartedAt, lastStoppedAt, error: lastError, lastAction }))
  }
  if (path === '/api/start' && req.method === 'POST') { lastError = ''; startBot(); res.writeHead(202); return res.end() }
  if (path === '/api/stop' && req.method === 'POST') { stopBot(); res.writeHead(202); return res.end() }
  if (path === '/api/new-qr' && req.method === 'POST') {
    if(process.env.BOT_PROVIDER==='evolution'){res.writeHead(400);return res.end('A renovação de sessão pela Evolution ainda não está disponível neste painel.')}
    if(child){
      let state
      try{const response=await childRequest('/health');if(!response.ok)throw Error('health');state=await response.json()}catch{res.writeHead(503);return res.end('Não foi possível verificar a conexão. Tente novamente.')}
      if(state.whatsappConnected){res.writeHead(409);return res.end('O WhatsApp já está conectado. Não é necessário gerar outro QR.')}
      const previous=child
      const exited=new Promise(resolve=>previous.once('exit',()=>resolve(true)))
      stopBot()
      const stopped=await Promise.race([exited,new Promise(resolve=>setTimeout(()=>resolve(false),5000))])
      if(!stopped){res.writeHead(503);return res.end('O bot ainda está encerrando. Tente novamente em instantes.')}
    }
    try{
      const next={id:randomUUID()}
      fs.writeFileSync(sessionFile,JSON.stringify(next),{mode:0o600})
      localSession=next
      lastError=''
      startBot()
      res.writeHead(202);return res.end('Uma nova sessão está iniciando; o QR aparecerá quando estiver pronto.')
    }catch(error){startBot();res.writeHead(500);return res.end('Não foi possível iniciar uma nova sessão. A sessão anterior foi preservada.')}
  }
  if (path === '/api/groups' && req.method === 'GET') {
    if (!child) { res.writeHead(409); return res.end('Inicie o bot primeiro.') }
    try {
      const response = await fetch(`http://127.0.0.1:${childPort}/internal/groups`, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) })
      res.writeHead(response.status, { 'Content-Type': 'application/json; charset=utf-8' }); return res.end(await response.text())
    } catch { res.writeHead(503); return res.end('Bot indisponível.') }
  }
  if (req.method === 'POST' && ['/api/send-list', '/api/send-menu', '/api/send-vote'].includes(path)) {
    if (!child) { res.writeHead(409); return res.end('Inicie o bot primeiro.') }
    try {
      const groupId = new URL(req.url, 'http://localhost').searchParams.get('group') || ''
      if (!/^[0-9a-f-]{36}$/i.test(groupId)) { res.writeHead(400); return res.end('Selecione um grupo válido.') }
      const response = await fetch(`http://127.0.0.1:${childPort}/internal/${path.slice(5)}?group=${encodeURIComponent(groupId)}`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(30000)
      })
      lastAction = { action:path.slice(5), at:new Date().toISOString(), ok:response.ok }
      res.writeHead(response.status, { 'Content-Type': 'text/plain; charset=utf-8' })
      return res.end(await response.text())
    } catch { lastAction = { action:path.slice(5), at:new Date().toISOString(), ok:false }; res.writeHead(503); return res.end('Não foi possível acionar o bot.') }
  }
  if (path === '/api/qr' && req.method === 'GET') {
    if (!child) { res.writeHead(409); return res.end('Inicie o bot primeiro.') }
    try {
      const response = await childRequest(`/qr?token=${encodeURIComponent(token)}`)
      const html = await response.text()
      const image = html.match(/src="(data:image\/png;base64,[^"]+)"/)?.[1]
      if (!image) { res.writeHead(404); return res.end('QR ainda não disponível.') }
      res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ image }))
    } catch { res.writeHead(503); return res.end('Bot ainda está iniciando.') }
  }
  res.writeHead(404); res.end('Não encontrado')
})
server.listen(port, '0.0.0.0', () => { console.log(`Controlador escutando na porta ${port}`); startBot() })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { stopBot(); server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 5000).unref() })
