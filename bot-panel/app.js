const $ = id => document.getElementById(id)
let base = sessionStorage.getItem('botUrl') || ''
let secret = sessionStorage.getItem('botToken') || ''
let busy = false
let groupsLoaded = false
async function loadGroups() {
  const groups = await (await request('/api/groups')).json()
  const select = $('group'); const previous = select.value
  select.replaceChildren()
  const placeholder = document.createElement('option'); placeholder.value = ''; placeholder.textContent = groups.length ? 'Selecione um grupo' : 'Nenhum grupo ativo cadastrado'; select.append(placeholder)
  for (const group of groups) { const option = document.createElement('option'); option.value = group.id; option.textContent = group.name || 'Grupo sem nome'; select.append(option) }
  if (groups.some(group => group.id === previous)) select.value = previous
  groupsLoaded = true
}
async function request(path, options = {}) {
  const response = await fetch(base + path, { ...options, headers: { Authorization: `Bearer ${secret}` }, cache: 'no-store' })
  if (!response.ok) throw new Error(response.status === 401 ? 'Chave de acesso inválida.' : await response.text() || 'Não foi possível acessar o serviço.')
  return response
}
function display(connected) { $('login').classList.toggle('hidden', connected); $('dashboard').classList.toggle('hidden', !connected) }
async function refresh() {
  if (!base || !secret) return
  try {
    const status = await (await request('/api/status')).json()
    $('status').textContent = status.connected ? 'WhatsApp conectado' : status.running ? 'Bot iniciado · WhatsApp desconectado' : 'Bot desligado'
    $('detail').textContent = status.connected ? 'Pronto para receber comandos.' : status.running ? 'Se necessário, conecte pelo QR code.' : 'Inicie o bot para usar o WhatsApp.'
    $('last-action').textContent = status.lastAction ? `${({'send-list':'Lista','send-menu':'Comandos','send-vote':'Votação'})[status.lastAction.action] || 'Ação'}: ${status.lastAction.ok ? 'enviada' : 'falhou'} em ${new Date(status.lastAction.at).toLocaleString('pt-BR', {timeZone:'America/Bahia'})}.` : 'Nenhuma ação manual registrada desde que o serviço iniciou.'
    $('last-error').textContent = status.error || ''
    $('dot').classList.toggle('online', status.connected)
    if (status.running && !groupsLoaded) await loadGroups()
    $('start').disabled = status.running || busy; $('stop').disabled = !status.running || busy; $('qr').disabled = !status.running || busy
    $('send-list').disabled = !status.connected || busy; $('send-menu').disabled = !status.connected || busy; $('send-vote').disabled = !status.connected || busy
  } catch (error) { $('status').textContent = 'Serviço indisponível'; $('detail').textContent = 'Confira o endereço e a conexão.'; $('dot').classList.remove('online'); $('message').textContent = error.message }
}
$('form').addEventListener('submit', async event => { event.preventDefault(); base = $('url').value.trim().replace(/\/$/, ''); secret = $('token').value; try { await request('/api/status'); sessionStorage.setItem('botUrl', base); sessionStorage.setItem('botToken', secret); display(true); refresh() } catch (error) { alert(error.message) } })
$('logout').onclick = () => { sessionStorage.clear(); base = ''; secret = ''; groupsLoaded = false; $('token').value = ''; $('qr-area').classList.add('hidden'); display(false) }
for (const action of ['start', 'stop']) $(action).onclick = async () => { busy = true; $('message').textContent = ''; try { await request(`/api/${action}`, { method: 'POST' }); $('qr-area').classList.add('hidden'); $('message').textContent = action === 'start' ? 'O bot está iniciando.' : 'O bot está desligando.' } catch (error) { $('message').textContent = error.message } finally { busy = false; setTimeout(refresh, 1500) } }
$('qr').onclick = async () => { try { const data = await (await request('/api/qr')).json(); $('qr-image').src = data.image; $('qr-area').classList.remove('hidden'); $('message').textContent = '' } catch (error) { $('message').textContent = error.message } }
for (const action of ['send-list', 'send-menu', 'send-vote']) $(action).onclick = async () => { const group = $('group').value; if (!group) { $('message').textContent = 'Selecione um grupo antes de enviar.'; return } busy = true; await refresh(); $('message').textContent = 'Enviando...'; try { $('message').textContent = await (await request(`/api/${action}?group=${encodeURIComponent(group)}`, { method: 'POST' })).text() } catch (error) { $('message').textContent = error.message } finally { busy = false; refresh() } }
if (base && secret) { display(true); refresh() } else display(false)
setInterval(refresh, 10000)
