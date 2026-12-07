import { timingSafeEqual } from 'node:crypto'

// Translate Evolution's webhook envelope into the events used by the bot.
// The server owning this handler must enforce a request size limit.
export function dispatchEvolutionWebhook({ authorization, token, instance, payload, events }) {
  if (!token || !instance) throw new Error('Webhook da Evolution sem credenciais configuradas.')
  const expected = Buffer.from(`Bearer ${token}`)
  const actual = Buffer.from(authorization || '')
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return 401
  if (!payload || payload.instance !== instance || typeof payload.event !== 'string') return 400
  const data = payload.data
  switch (payload.event.toLowerCase().replace(/_/g, '.')) {
    case 'messages.upsert':
      if (!data || !data.key || !data.message) return 400
      events.emit('messages.upsert', { messages: [data], type: 'notify' })
      break
    case 'messages.update': {
      const updates = Array.isArray(data) ? data : [data]
      const compatible = updates.filter(item => item?.key && item?.update?.pollUpdates)
      if (compatible.length) events.emit('messages.update', compatible)
      break
    }
    case 'connection.update':
      if (!data || typeof data.state !== 'string') return 400
      events.emit('connection.update', { connection: data.state })
      break
    case 'qrcode.updated':
      if (typeof data?.qrcode?.base64 === 'string') events.emit('evolution.qr', data.qrcode.base64)
      else if (typeof data?.base64 === 'string') events.emit('evolution.qr', data.base64)
      break
    default:
      break
  }
  return 204
}
