import http from 'node:http'
import { EventEmitter } from 'node:events'
import { dispatchEvolutionWebhook } from './evolution-webhook.mjs'

// Receives webhooks from the local Docker network. All requests are authenticated
// before being dispatched and large bodies are rejected.
export function createEvolutionBridge({ client, token, instance, host = '0.0.0.0', port = 3002 }) {
  const ev = new EventEmitter()
  const server = http.createServer(async (req, res) => {
    if (req.method !== 'POST' || req.url !== '/evolution') { res.writeHead(404).end(); return }
    const chunks = []; let length = 0
    try {
      for await (const chunk of req) {
        length += chunk.length
        if (length > 1024 * 1024) { res.writeHead(413).end(); req.resume(); return }
        chunks.push(chunk)
      }
      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      const status = dispatchEvolutionWebhook({ authorization: req.headers.authorization, token, instance, payload, events: ev })
      res.writeHead(status).end()
    } catch { if (!res.headersSent) res.writeHead(400).end() }
  })
  const sock = { ...client, ev, user: {}, signalRepository: { lidMapping: { getPNForLID: async () => null } },
    sendMessage: (jid, content) => {
      if (content.poll) throw new Error('Enquetes indisponíveis na integração Evolution até a validação dos votos.')
      return client.sendMessage(jid, content)
    } }
  return {
    sock,
    listen: () => new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, () => { server.off('error', reject); resolve(server.address()) }) }),
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  }
}
