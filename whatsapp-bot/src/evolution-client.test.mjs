import test from 'node:test'
import assert from 'node:assert/strict'
import { createEvolutionClient } from './evolution-client.mjs'

test('envia texto, edição e enquete aos endpoints correspondentes', async () => {
  const calls = []
  const client = createEvolutionClient({ baseUrl: 'http://localhost:8080', apiKey: 'secret', instance: 'rank ball', fetchImpl: async (url, options) => {
    calls.push({ path: url.pathname, headers: options.headers, body: JSON.parse(options.body) })
    return { ok: true, json: async () => ({ key: { id: '123' } }) }
  } })
  await client.sendMessage('123@g.us', { text: 'Olá' })
  await client.sendMessage('123@g.us', { text: 'Nova', edit: { id: '123', fromMe: true, remoteJid: '123@g.us' } })
  await client.sendMessage('123@g.us', { poll: { name: 'Presença', values: ['Sim', 'Não'], selectableCount: 1 } })
  assert.deepEqual(calls.map(call => call.path), ['/message/sendText/rank%20ball', '/chat/updateMessage/rank%20ball', '/message/sendPoll/rank%20ball'])
  assert.equal(calls[0].headers.apikey, 'secret')
  assert.equal(calls[1].body.key.id, '123')
  assert.deepEqual(calls[2].body.values, ['Sim', 'Não'])
})

test('erros da API não expõem dados nem a chave', async () => {
  const client = createEvolutionClient({ baseUrl: 'http://localhost:8080', apiKey: 'secret', instance: 'rankball', fetchImpl: async () => ({ ok: false, status: 401 }) })
  await assert.rejects(client.status(), { message: 'Evolution API respondeu HTTP 401.' })
})
