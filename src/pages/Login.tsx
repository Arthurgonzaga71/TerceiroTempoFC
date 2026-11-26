import{useState}from'react'
import{ArrowRight,LockKeyhole,Mail,ShieldCheck}from'lucide-react'
import{Link,Navigate}from'react-router-dom'
import{toast}from'sonner'
import{useAuth}from'@/contexts/AuthContext'
import{isConfigured}from'@/lib/supabase'
import{authError}from'@/lib/utils'
import{Setup}from'@/components/ui'

export default function Login(){
  const{session,signIn}=useAuth();const[email,setEmail]=useState('');const[password,setPassword]=useState('');const[busy,setBusy]=useState(false)
  if(session)return <Navigate to="/app"/>
  async function enter(e:React.FormEvent){e.preventDefault();if(busy)return;setBusy(true);const error=await signIn(email.trim(),password);setBusy(false);if(error)return toast.error(authError(error.message,error.status))}
  return <div className="grid min-h-screen place-items-center px-4"><div className="w-full max-w-md">
    <div className="mb-8 text-center"><img src="/terceiro-tempo-logo.png" alt="Escudo Terceiro Tempo FC" className="mx-auto h-24 w-24 object-contain"/><h1 className="mt-4 font-display text-2xl font-extrabold">Entre em campo</h1><p className="mt-1 text-sm text-white/35">Seu futebol. Seus números. Sua história.</p></div>
    {!isConfigured?<Setup/>:<form onSubmit={enter} className="panel p-6"><div className="mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-pitch-500/10"><LockKeyhole className="text-pitch-400"/></div><h2 className="font-display text-xl font-extrabold">Acesse sua conta</h2><p className="mt-2 text-sm leading-6 text-white/40">Entre com o e-mail e a senha cadastrados.</p><div className="mt-6 grid gap-3"><label className="relative"><Mail className="absolute left-4 top-3.5 text-white/25" size={17}/><input required type="email" autoComplete="email" className="field pl-11" placeholder="Seu e-mail" value={email} onChange={e=>setEmail(e.target.value)}/></label><label className="relative"><LockKeyhole className="absolute left-4 top-3.5 text-white/25" size={17}/><input required type="password" minLength={8} autoComplete="current-password" className="field pl-11" placeholder="Sua senha" value={password} onChange={e=>setPassword(e.target.value)}/></label></div><button className="btn-primary mt-5 w-full" disabled={busy}>{busy?'Entrando...':'Entrar'}<ArrowRight size={17}/></button><p className="mt-5 text-center text-sm text-white/35">Ainda não tem conta? <Link to="/cadastro" className="font-bold text-pitch-400 hover:text-pitch-300">Cadastrar com chave</Link></p><div className="mt-5 flex items-center justify-center gap-2 text-[11px] text-white/25"><ShieldCheck size={14}/>Acesso protegido pelo Supabase</div></form>}
  </div></div>
}
