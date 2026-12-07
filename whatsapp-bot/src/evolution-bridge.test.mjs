import test from 'node:test'
import assert from 'node:assert/strict'
import { createEvolutionBridge } from './evolution-bridge.mjs'

test('recebe e autentica mensagens via HTTP', async t => {
  const bridge = createEvolutionBridge({ client: {}, token: 'private', instance: 'rankball', host: '127.0.0.1', port: 0 })
  const address = await bridge.listen()
  t.after(() => bridge.close())
  let message
  bridge.sock.ev.on('messages.upsert', event => { message = event.messages[0] })
  const url = `http://127.0.0.1:${address.port}/evolution`
  const body = JSON.stringify({ instance: 'rankball', event: 'messages.upsert', data: { key: { id: 'abc' }, message: { conversation: '!ping' } } })
  assert.equal((await fetch(url, { method: 'POST', body, headers: { authorization: 'Bearer wrong' } })).status, 401)
  assert.equal((await fetch(url, { method: 'POST', body, headers: { authorization: 'Bearer private' } })).status, 204)
  assert.equal(message.key.id, 'abc')
})
