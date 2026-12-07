// HTTP transport for the locally hosted Evolution API. It does not create or
// connect an instance automatically; changing a live WhatsApp session is explicit.
export function createEvolutionClient({ baseUrl, apiKey, instance, fetchImpl = fetch }) {
  if (!baseUrl || !apiKey || !instance) throw new Error('Configure URL, chave e instância da Evolution API.')
  const base = new URL(baseUrl)
  if (!['http:', 'https:'].includes(base.protocol)) throw new Error('URL da Evolution API inválida.')
  const instancePath = encodeURIComponent(instance)
  async function request(path, { method = 'GET', body } = {}) {
    const response = await fetchImpl(new URL(path, base), {
      method,
      headers: { apikey: apiKey, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15000),
    })
    if (!response.ok) { const error = new Error(`Evolution API respondeu HTTP ${response.status}.`); error.status = response.status; throw error }
    return response.json()
  }
  return {
    createInstance: webhook => request('/instance/create', { method: 'POST', body: { instanceName: instance, integration: 'WHATSAPP-BAILEYS', qrcode: true, webhook } }),
    setWebhook: webhook => request(`/webhook/set/${instancePath}`, { method: 'POST', body: { webhook } }),
    status: () => request(`/instance/connectionState/${instancePath}`),
    connect: () => request(`/instance/connect/${instancePath}`),
    groupMetadata: jid => request(`/group/findGroupInfos/${instancePath}?groupJid=${encodeURIComponent(jid)}`),
    sendMessage: (jid, content) => {
      if (typeof content.text === 'string' && content.edit) return request(`/chat/updateMessage/${instancePath}`, { method: 'POST', body: { number: jid, text: content.text, key: content.edit } })
      if (typeof content.text === 'string') return request(`/message/sendText/${instancePath}`, { method: 'POST', body: { number: jid, text: content.text } })
      if (content.poll) return request(`/message/sendPoll/${instancePath}`, { method: 'POST', body: { number: jid, ...content.poll } })
      throw new Error('Tipo de mensagem não suportado pela integração Evolution.')
    },
  }
}
