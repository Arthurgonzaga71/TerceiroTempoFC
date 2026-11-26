const CREDENTIAL_KEY='rankball_device_credential'
const SETUP_KEY='rankball_device_lock_setup'
const DISMISSED_KEY='rankball_device_lock_dismissed'

const encode=(buffer:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
const decode=(value:string)=>{const base=value.replace(/-/g,'+').replace(/_/g,'/');const raw=atob(base+'='.repeat((4-base.length%4)%4));return Uint8Array.from(raw,c=>c.charCodeAt(0))}
const challenge=()=>crypto.getRandomValues(new Uint8Array(32))

export const deviceLockSupported=()=>window.isSecureContext&&'PublicKeyCredential'in window&&Boolean(navigator.credentials)
export const hasDeviceLock=()=>Boolean(localStorage.getItem(CREDENTIAL_KEY))
export const needsDeviceLockSetup=()=>!hasDeviceLock()&&localStorage.getItem(DISMISSED_KEY)!=='1'
export const requestDeviceLockSetup=()=>{localStorage.setItem(SETUP_KEY,'1');localStorage.removeItem(DISMISSED_KEY)}
export const dismissDeviceLockSetup=()=>{localStorage.removeItem(SETUP_KEY);localStorage.setItem(DISMISSED_KEY,'1')}

export async function enrollDeviceLock(userId:string,name:string){
  if(!deviceLockSupported())throw new Error('Este aparelho ou navegador não oferece bloqueio biométrico/PIN para o PWA.')
  const credential=await navigator.credentials.create({publicKey:{
    challenge:challenge(),rp:{name:'RankBall'},user:{id:new TextEncoder().encode(userId),name:name||'Jogador RankBall',displayName:name||'Jogador RankBall'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},timeout:60_000,attestation:'none'
  }}) as PublicKeyCredential|null
  if(!credential)throw new Error('O cadastro do bloqueio foi cancelado.')
  localStorage.setItem(CREDENTIAL_KEY,encode(credential.rawId));localStorage.removeItem(SETUP_KEY);localStorage.removeItem(DISMISSED_KEY)
}

export async function unlockDevice(){
  const stored=localStorage.getItem(CREDENTIAL_KEY)
  if(!stored)throw new Error('Nenhuma proteção foi cadastrada neste aparelho.')
  const credential=await navigator.credentials.get({publicKey:{challenge:challenge(),allowCredentials:[{type:'public-key',id:decode(stored),transports:['internal']}],userVerification:'required',timeout:60_000}})
  if(!credential)throw new Error('Não foi possível confirmar sua identidade.')
}
