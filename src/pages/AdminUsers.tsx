import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { LockKeyhole, Plus, Save, Trash2, UserCog } from 'lucide-react'
import { toast } from 'sonner'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { Loading, PageTitle } from '@/components/ui'

type PlayerRow={id:string;first_name:string;last_name:string;nickname:string|null;primary_position:string;phone:string|null;email:string|null;active:boolean}
type PositionRow={name:string}
async function errorText(error:unknown){const response=(error as {context?:Response})?.context;if(response){try{const body=await response.clone().json() as {error?:string};if(body.error)return body.error}catch{/* Fallback abaixo. */}}return error instanceof Error?error.message:'Não foi possível concluir a operação'}

export default function AdminUsers(){
  const{profile}=useAuth();const qc=useQueryClient();const[selected,setSelected]=useState<PlayerRow|null>(null);const[open,setOpen]=useState(false);const[busy,setBusy]=useState(false);const[removing,setRemoving]=useState('')
  const{data:players=[],isLoading}=useQuery({queryKey:['admin-players'],queryFn:async()=>{const{data,error}=await supabase.from('players').select('id,first_name,last_name,nickname,primary_position,phone,email,active').eq('active',true).order('first_name');if(error)throw error;return data as PlayerRow[]}})
  const{data:positionRows=[]}=useQuery({queryKey:['positions'],queryFn:async()=>{const{data,error}=await supabase.from('positions').select('name').order('name');if(error)throw error;return data as PositionRow[]}})
  const positions=['Não informado',...positionRows.map(position=>position.name)]
  if(profile?.role!=='ADMIN')return <Navigate to="/app"/>
  async function refresh(){await Promise.all([qc.invalidateQueries({queryKey:['admin-players']}),qc.invalidateQueries({queryKey:['players']})])}
  async function submit(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return
    const form=new FormData(e.currentTarget),playerId=selected?.id,parts=String(form.get('name')||'').trim().split(/\s+/),first=parts.shift()||'',last=parts.join(' '),password=String(form.get('password')||'')
    if(!first||!last)return toast.error('Informe nome e sobrenome')
    const payload={name:`${first} ${last}`,nickname:String(form.get('nickname')||'').trim()||null,position:String(form.get('position')||''),phone:String(form.get('phone')||'').replace(/\D/g,''),email:String(form.get('email')||'').trim().toLowerCase(),password:password||undefined}
    setBusy(true)
    if(playerId){
      const{error:functionError}=await supabase.functions.invoke('admin-user-management',{body:{action:'update',player_id:playerId,...payload}})
      if(functionError){
        const message=await errorText(functionError)
        if(!message.toLowerCase().includes('usuário não encontrado')&&!message.toLowerCase().includes('usuario não encontrado')){setBusy(false);return toast.error(message)}
        if(password){
          if(password.length<8){setBusy(false);return toast.error('A senha deve ter ao menos 8 caracteres')}
          const{error:createError}=await supabase.functions.invoke('admin-user-management',{body:{action:'create',role:'PLAYER',player_id:playerId,...payload}})
          if(createError){setBusy(false);return toast.error(await errorText(createError))}
          toast.success('Acesso do jogador criado com sucesso')
          setBusy(false);setOpen(false);setSelected(null);refresh();return
        }
        const{error:playerError}=await supabase.from('players').update({first_name:first,last_name:last,nickname:payload.nickname,primary_position:payload.position,phone:payload.phone||null,email:payload.email||null}).eq('id',playerId)
        if(playerError){setBusy(false);return toast.error(playerError.message)}
        toast.success('Jogador atualizado. Ele ainda não possui login no app.')
      }else toast.success('Jogador atualizado')
    }else{
      if(!password){setBusy(false);return toast.error('Defina uma senha para o jogador')}
      if(password.length<8){setBusy(false);return toast.error('A senha deve ter ao menos 8 caracteres')}
      const{error}=await supabase.functions.invoke('admin-user-management',{body:{action:'create',role:'PLAYER',...payload}})
      if(error){setBusy(false);return toast.error(await errorText(error))}
      toast.success('Jogador cadastrado com acesso criado')
    }
    setBusy(false);setOpen(false);setSelected(null);refresh()
  }
  async function remove(player:PlayerRow){const name=player.nickname||`${player.first_name} ${player.last_name}`;if(!window.confirm(`Remover ${name} da lista? O histórico de partidas será preservado.`))return;setRemoving(player.id);const{error}=await supabase.from('players').update({active:false}).eq('id',player.id);if(!error)await supabase.from('whatsapp_player_links').update({active:false}).eq('player_id',player.id);setRemoving('');if(error)return toast.error(error.message);toast.success(`${name} removido da lista`);refresh()}
  return <><PageTitle eyebrow="Cadastre acesso e número do bot" title="Jogadores"><button className="btn-primary" onClick={()=>{setSelected(null);setOpen(true)}}><Plus size={16}/>Novo jogador</button></PageTitle>{open&&<form onSubmit={submit} className="panel mb-6 grid gap-3 p-5 sm:grid-cols-2"><input required name="name" className="field" placeholder="Nome completo" defaultValue={selected?`${selected.first_name} ${selected.last_name}`:''}/><input name="nickname" className="field" placeholder="Apelido (opcional)" defaultValue={selected?.nickname||''}/><input required name="email" type="email" className="field" placeholder="E-mail" defaultValue={selected?.email||''}/><input required name="phone" inputMode="numeric" className="field" placeholder="WhatsApp: 5571999999999" defaultValue={selected?.phone||''}/><select required name="position" className="field sm:col-span-2" defaultValue={selected?.primary_position||'Não informado'}>{positions.map(position=><option className="bg-[#102019]" value={position} key={position}>{position}</option>)}</select><label className="relative sm:col-span-2"><LockKeyhole className="absolute left-4 top-3.5 text-white/25" size={17}/><input name="password" required={!selected} type="password" minLength={8} className="field pl-11" placeholder={selected?'Senha: informe para criar/alterar acesso':'Senha do jogador (mínimo 8 caracteres)'}/></label><p className="text-xs text-white/35 sm:col-span-2">{selected?'Se ele ainda não tiver login, informe uma senha e salve para criar o acesso.':'O jogador usará este e-mail e esta senha para entrar.'}</p><button disabled={busy} className="btn-primary sm:col-span-2"><Save size={16}/>{busy?'Salvando...':selected?'Salvar jogador':'Cadastrar jogador'}</button></form>}{isLoading?<Loading/>:<div className="panel overflow-hidden">{players.map(player=>{const name=player.nickname||`${player.first_name} ${player.last_name}`;return <div key={player.id} className="flex items-center gap-3 border-b border-white/[.06] p-4 last:border-0"><button onClick={()=>{setSelected(player);setOpen(true)}} className="flex min-w-0 flex-1 items-center gap-3 text-left"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-pitch-500/10 text-pitch-400"><UserCog size={18}/></span><span className="min-w-0 flex-1"><b className="block truncate">{name}</b><small className="text-white/35">{player.primary_position} · {player.phone||'Sem WhatsApp'}</small></span><span className="text-xs text-pitch-400">Editar</span></button><button type="button" title={`Remover ${name}`} disabled={removing===player.id} onClick={()=>remove(player)} className="btn-ghost !h-9 !w-9 !shrink-0 !p-0 text-red-300 hover:text-red-200"><Trash2 size={16}/></button></div>})}</div>}</>}
