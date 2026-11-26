import { writeFile } from 'node:fs/promises'

let response
for (let attempt = 0; attempt < 30; attempt++) {
  try { response = await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' }); break }
  catch { await new Promise(resolve => setTimeout(resolve, 250)) }
}
if (!response?.ok) throw new Error('Não foi possível iniciar a prévia.')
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
await command('Page.enable')
for (const width of [320, 375, 390, 430, 768]) {
  await command('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true })
  await command('Page.navigate', { url: 'http://127.0.0.1:5173/scripts/mobile-app-preview.html' })
  await new Promise(resolve => setTimeout(resolve, 2200))
  const result = await command('Runtime.evaluate', {
    expression: `new Promise(resolve => {
      const header=document.querySelector('.mobile-header');
      const menu=header?.querySelector('.menu-toggle');
      const nav=document.querySelector('.mobile-bottom-nav');
      const rect=menu?.getBoundingClientRect();
      const data={viewport:innerWidth,content:document.documentElement.scrollWidth,headerRight:header?.getBoundingClientRect().right,menuRight:rect?.right,menuLeft:rect?.left,navVisible:!!nav&&getComputedStyle(nav).display!=='none'};
      if (!menu) return resolve(data);
      menu.click();
      setTimeout(()=>{data.open=menu.getAttribute('aria-expanded')==='true';data.drawerVisible=document.querySelector('#app-navigation')?.getBoundingClientRect().right>0;resolve(data)},250);
    })`,
    awaitPromise: true,
    returnByValue: true,
  })
  const value = result.result.value
  console.log(JSON.stringify({ width, ...value }))
  if (!value || value.content > width || value.menuRight > width || value.menuLeft < 0 || !value.navVisible || !value.open || !value.drawerVisible) throw new Error(`Falha na navegação em ${width}px`)
  if (width === 390) {
    await command('Runtime.evaluate', { expression: "document.querySelector('.menu-toggle').click()" })
    await new Promise(resolve => setTimeout(resolve, 300))
    const screenshot = await command('Page.captureScreenshot', { format: 'png' })
    await writeFile(process.argv[2], Buffer.from(screenshot.data, 'base64'))
  }
}
socket.close()
