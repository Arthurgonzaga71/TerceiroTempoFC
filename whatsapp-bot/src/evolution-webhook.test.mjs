import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { dispatchEvolutionWebhook } from './evolution-webhook.mjs'

test('aceita somente eventos autenticados da instância configurada', () => {
  const events = new EventEmitter()
  const received = []
  events.on('messages.upsert', event => received.push(event))
  const input = { token: 'private', instance: 'rankball', events, payload: { instance: 'rankball', event: 'messages.upsert', data: { key: { id: '1' }, message: { conversation: '!ping' } } } }
  assert.equal(dispatchEvolutionWebhook({ ...input, authorization: 'Bearer wrong' }), 401)
  assert.equal(dispatchEvolutionWebhook({ ...input, authorization: 'Bearer private', payload: { ...input.payload, instance: 'outra' } }), 400)
  assert.equal(dispatchEvolutionWebhook({ ...input, authorization: 'Bearer private' }), 204)
  assert.equal(received.length, 1)
  assert.equal(received[0].messages[0].message.conversation, '!ping')
})

test('ignora atualizações de mensagem sem votos compatíveis', () => {
  const events = new EventEmitter()
  let count = 0
  events.on('messages.update', () => count++)
  const input = { token: 'private', authorization: 'Bearer private', instance: 'rankball', events }
  assert.equal(dispatchEvolutionWebhook({ ...input, payload: { instance: 'rankball', event: 'messages.update', data: { key: { id: '1' }, update: { status: 3 } } } }), 204)
  assert.equal(count, 0)
})
