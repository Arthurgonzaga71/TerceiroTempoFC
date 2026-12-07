const $=id=>document.getElementById(id)
let refreshing=false
async function refresh(){
 if(refreshing)return
 refreshing=true
 try{
  const state=await window.bot.status()
  $('error').textContent=state.error||''
  $('dot').classList.toggle('online',state.connected)
  $('status').textContent=state.connected?'WhatsApp conectado':state.running?'Aguardando conexão':state.reconnecting?'Reiniciando o bot':'Bot parado'
  $('detail').textContent=state.connected?'Pronto para receber comandos.':state.running?'Use o QR code abaixo para conectar.':'Inicie o bot para gerar um QR code.'
  $('connect').hidden=state.connected
  $('connected').hidden=!state.connected
  $('start').disabled=state.running
  $('stop').disabled=!state.running
  $('new-qr').disabled=!!state.connected
  if(!state.running){$('qr').hidden=true;$('qr-message').hidden=false;$('qr-message').textContent='Inicie o bot para gerar um QR code.'}
  if(state.running&&!state.connected){try{const data=await window.bot.qr();if(data.image){if($('qr').src!==data.image)$('qr').src=data.image;$('qr').hidden=false;$('qr-message').hidden=true}else{$('qr').hidden=true;$('qr-message').hidden=false;$('qr-message').textContent='Aguardando QR code. Se ele não aparecer, use “Gerar novo QR”.'}}catch{$('qr').hidden=true;$('qr-message').hidden=false;$('qr-message').textContent='Não foi possível carregar o QR. Tente novamente.'}}
 }catch(error){$('status').textContent='Serviço indisponível';$('detail').textContent='Não foi possível acessar o bot local.';$('dot').classList.remove('online');$('error').textContent=error.message}
 finally{refreshing=false}
}
$('start').onclick=async()=>{try{await window.bot.start();await refresh()}catch(error){$('error').textContent=error.message}}
$('stop').onclick=async()=>{if(!confirm('Parar o bot neste computador? A sessão salva será preservada.'))return;try{await window.bot.stop();await refresh()}catch(error){$('error').textContent=error.message}}
$('retry').onclick=refresh
$('new-qr').onclick=async()=>{if(!confirm('Gerar um novo QR? A sessão anterior será preservada.'))return;$('new-qr').disabled=true;try{const result=await window.bot.newQr();if(!result.connected){$('qr').hidden=true;$('qr-message').hidden=false;$('qr-message').textContent='Preparando uma nova conexão...'}$('error').textContent='';await refresh()}catch(error){$('error').textContent=error.message}finally{await refresh()}}
refresh();setInterval(refresh,3000)
