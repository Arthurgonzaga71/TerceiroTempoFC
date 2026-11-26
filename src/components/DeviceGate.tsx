import{useEffect,useRef,useState,type ReactNode}from'react'
import{Fingerprint,LockKeyhole,ShieldCheck,Smartphone}from'lucide-react'
import{toast}from'sonner'
import{useAuth}from'@/contexts/AuthContext'
import{deviceLockSupported,dismissDeviceLockSetup,enrollDeviceLock,hasDeviceLock,needsDeviceLockSetup,unlockDevice}from'@/lib/deviceLock'
import{supabase}from'@/lib/supabase'

const DEVICE_ID_KEY='rankball-device-id'
function deviceId(){let id=localStorage.getItem(DEVICE_ID_KEY);if(!id&&crypto.randomUUID){id=crypto.randomUUID();localStorage.setItem(DEVICE_ID_KEY,id)}return id}
function deviceName(){const ua=navigator.userAgent;if(/android/i.test(ua))return 'Android';if(/iphone|ipad/i.test(ua))return 'iPhone/iPad';if(/windows/i.test(ua))return 'Computador Windows';if(/macintosh/i.test(ua))return 'Mac';return 'Dispositivo Terceiro Tempo'}

export default function DeviceGate({children}:{children:ReactNode}){
  const{session,profile}=useAuth();const setup=needsDeviceLockSetup()&&!hasDeviceLock();const[locked,setLocked]=useState(hasDeviceLock());const[enrolling,setEnrolling]=useState(setup);const[busy,setBusy]=useState(false);const hiddenAt=useRef(0)
  useEffect(()=>{const visibility=()=>{if(document.hidden)hiddenAt.current=Date.now();else if(hasDeviceLock()&&hiddenAt.current&&Date.now()-hiddenAt.current>30_000)setLocked(true)};document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility)},[])
  useEffect(()=>{const id=deviceId();if(!session||!id)return;supabase.rpc('record_rankball_device',{device_uuid:id,device_label:deviceName(),agent:navigator.userAgent}).then(({error})=>{if(error)console.warn('Não foi possível registrar o dispositivo:',error.message)})},[session])
  async function enroll(){if(!session)return;setBusy(true);try{await enrollDeviceLock(session.user.id,profile?.full_name||'Jogador Terceiro Tempo');setEnrolling(false);setLocked(false);toast.success('Bloqueio do celular ativado')}catch(e){toast.error(e instanceof Error?e.message:'Não foi possível ativar o bloqueio')}finally{setBusy(false)}}
  async function unlock(){setBusy(true);try{await unlockDevice();setLocked(false)}catch(e){toast.error(e instanceof Error?e.message:'Verificação cancelada')}finally{setBusy(false)}}
  function skip(){dismissDeviceLockSetup();setEnrolling(false)}
  if(enrolling)return <GateShell icon={<Fingerprint size={34}/>} title="Proteja o Terceiro Tempo" text="Ative o desbloqueio deste celular. O aparelho poderá usar biometria, Face ID ou PIN."><button className="btn-primary w-full" onClick={enroll} disabled={busy}>{busy?'Aguardando o celular...':'Ativar biometria ou PIN'}</button><button className="btn-ghost mt-3 w-full" onClick={skip} disabled={busy}>Agora não</button>{!deviceLockSupported()&&<p className="mt-4 text-xs text-yellow-300/70">Abra o PWA por HTTPS em um navegador compatível.</p>}</GateShell>
  if(locked)return <GateShell icon={<LockKeyhole size={32}/>} title="Terceiro Tempo bloqueado" text="Confirme sua identidade usando o bloqueio configurado neste celular."><button className="btn-primary w-full" onClick={unlock} disabled={busy}><Fingerprint size={18}/>{busy?'Verificando...':'Desbloquear'}</button></GateShell>
  return children
}

function GateShell({icon,title,text,children}:{icon:ReactNode;title:string;text:string;children:ReactNode}){return <div className="grid min-h-screen place-items-center bg-pitch-950 px-4"><div className="w-full max-w-sm text-center"><div className="mx-auto mb-6 grid h-20 w-20 place-items-center rounded-[1.75rem] bg-pitch-500/10 text-pitch-400 ring-1 ring-pitch-500/20">{icon}</div><p className="label mb-2 text-pitch-400">Acesso seguro</p><h1 className="font-display text-2xl font-extrabold">{title}</h1><p className="mx-auto mb-7 mt-3 max-w-xs text-sm leading-6 text-white/40">{text}</p><div className="panel p-5">{children}<div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-white/25"><ShieldCheck size={13}/>Seus dados biométricos nunca saem do aparelho</div></div><div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-white/20"><Smartphone size={13}/>Proteção local deste dispositivo</div></div></div>}
