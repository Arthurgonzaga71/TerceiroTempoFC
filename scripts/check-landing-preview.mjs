// Captura uma prévia local em tamanho de celular usando o protocolo do navegador.
import { writeFile } from 'node:fs/promises'

let response
for (let attempt = 0; attempt < 30; attempt++) {
  try { response = await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' }); break }
  catch { await new Promise(resolve => setTimeout(resolve, 250)) }
}
if (!response) throw new Error('O navegador não iniciou a tempo.')
if (!response.ok) throw new Error(`Não foi possível abrir a página: ${response.status}`)
const page = await response.json()
const socket = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
let nextId = 0
const pending = new Map()
socket.onmessage = event => {
  const message = JSON.parse(event.data)
  if (!message.id || !pending.has(message.id)) return
  const { resolve, reject } = pending.get(message.id)
  pending.delete(message.id)
  message.error ? reject(new Error(message.error.message)) : resolve(message.result)
}
function command(method, params = {}) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
await command('Page.navigate', { url: 'http://127.0.0.1:5173/' })
await new Promise(resolve => setTimeout(resolve, 4000))
const dimensions = await command('Runtime.evaluate', { expression: 'JSON.stringify({viewport:innerWidth, content:document.documentElement.scrollWidth})', returnByValue: true })
console.log(dimensions.result.value)
for (const label of ['Android', 'iPhone e iPad', 'Computador']) {
  const outcome = await command('Runtime.evaluate', { expression: `new Promise(resolve => { const button = [...document.querySelectorAll('button')].find(item => item.textContent.trim() === ${JSON.stringify(label)}); if (!button) return resolve(false); button.click(); setTimeout(() => resolve(button.getAttribute('aria-pressed') === 'true'), 50); })`, awaitPromise: true, returnByValue: true })
  if (!outcome.result.value) throw new Error(`Não foi possível selecionar ${label}`)
}
const screenshot = await command('Page.captureScreenshot', { format: 'png' })
await writeFile(process.argv[2], Buffer.from(screenshot.data, 'base64'))
socket.close()
