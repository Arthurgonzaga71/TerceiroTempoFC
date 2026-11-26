import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Content-Type':'application/json'}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers})
const defaultPlayerPassword=Deno.env.get('DEFAULT_PLAYER_PASSWORD')

Deno.serve(async request=>{
  if(request.method==='OPTIONS')return new Response('ok',{headers})
  try{
    const token=request.headers.get('Authorization')?.replace('Bearer ','')
    if(!token)return json({error:'Não autenticado'},401)
    const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin=createClient(url,key,{auth:{autoRefreshToken:false,persistSession:false}})
    const{data:{user},error:userError}=await admin.auth.getUser(token)
    if(userError||!user)return json({error:'Sessão inválida'},401)
    const{data:caller}=await admin.from('profiles').select('organization_id,role').eq('id',user.id).single()
    if(caller?.role!=='ADMIN'||!caller.organization_id)return json({error:'Apenas administradores podem gerenciar usuários'},403)
    const body=await request.json(),action=body.action
    if(action==='create'){
      const{name,email,role='PLAYER',position='Não informado',phone=null,nickname=null,player_id}=body
      const password=body.password||(role==='PLAYER'?defaultPlayerPassword:null)
      if(!name||!email||!password)return json({error:'Nome, e-mail e senha são obrigatórios'},400)
      if(password.length<8)return json({error:'A senha deve ter ao menos 8 caracteres'},400)
      const{data:newUser,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}})
      if(error||!newUser.user)return json({error:error?.message||'Não foi possível criar o usuário'},400)
      let linkedPlayerId=player_id
      if(linkedPlayerId){const{data:existingPlayer}=await admin.from('players').select('id').eq('id',linkedPlayerId).eq('organization_id',caller.organization_id).maybeSingle();if(!existingPlayer)return json({error:'Jogador não encontrado'},404);await admin.from('players').update({primary_position:position,phone,email,nickname,updated_at:new Date().toISOString()}).eq('id',linkedPlayerId)}
      else {const parts=name.trim().split(/\s+/),first=parts.shift()||'',last=parts.join(' ');const{data:player,error:playerError}=await admin.from('players').insert({organization_id:caller.organization_id,first_name:first,last_name:last,nickname,primary_position:position,phone,email}).select('id').single();if(playerError)return json({error:playerError.message},400);linkedPlayerId=player.id}
      const{error:profileError}=await admin.from('profiles').upsert({id:newUser.user.id,organization_id:caller.organization_id,full_name:name.trim(),role,player_id:linkedPlayerId},{onConflict:'id'})
      if(profileError)return json({error:profileError.message},400)
      return json({ok:true,user_id:newUser.user.id})
    }
    if(action==='update'){
      const{player_id,name,role,position,phone,email,nickname,password}=body
      const playerId=typeof player_id==='string'?player_id.trim():''
      const fullName=typeof name==='string'?name.trim():''
      if(!playerId)return json({error:'Identificador do jogador não informado'},400)
      if(!fullName)return json({error:'Nome do jogador não informado'},400)
      const{data:target}=await admin.from('profiles').select('id,player_id').eq('player_id',playerId).eq('organization_id',caller.organization_id).maybeSingle()
      if(!target)return json({error:'Usuário não encontrado para este jogador'},404)
      const updateAuth:Record<string,string>={};if(email)updateAuth.email=email;if(password){if(password.length<8)return json({error:'A senha deve ter ao menos 8 caracteres'},400);updateAuth.password=password}
      if(Object.keys(updateAuth).length){const{error}=await admin.auth.admin.updateUserById(target.id,updateAuth);if(error)return json({error:error.message},400)}
      const parts=fullName.split(/\s+/),first=parts.shift()||'',last=parts.join(' ')
      await admin.from('players').update({first_name:first,last_name:last,nickname,primary_position:position,phone,email,updated_at:new Date().toISOString()}).eq('id',target.player_id)
      const{error}=await admin.from('profiles').update({full_name:fullName,role}).eq('id',target.id)
      if(error)return json({error:error.message},400)
      return json({ok:true})
    }
    if(action==='reset-player-password'){
      const{player_id}=body
      if(!player_id)return json({error:'Jogador não informado'},400)
      if(!defaultPlayerPassword)return json({error:'Senha padrão não configurada no servidor'},500)
      const{data:target}=await admin.from('profiles').select('id').eq('player_id',player_id).eq('organization_id',caller.organization_id).maybeSingle()
      if(target){const{error}=await admin.auth.admin.updateUserById(target.id,{password:defaultPlayerPassword});if(error)return json({error:error.message},400);return json({ok:true,created:false})}
      const{data:player,error:playerError}=await admin.from('players').select('first_name,last_name,email').eq('id',player_id).eq('organization_id',caller.organization_id).single()
      if(playerError||!player)return json({error:'Jogador não encontrado'},404)
      if(!player.email)return json({error:'Cadastre um e-mail para criar o acesso deste jogador'},400)
      const fullName=`${player.first_name} ${player.last_name}`.trim()
      const{data:newUser,error:createError}=await admin.auth.admin.createUser({email:player.email,password:defaultPlayerPassword,email_confirm:true,user_metadata:{full_name:fullName}})
      if(createError||!newUser.user)return json({error:createError?.message||'Não foi possível criar a conta de acesso'},400)
      const{error:profileError}=await admin.from('profiles').upsert({id:newUser.user.id,organization_id:caller.organization_id,full_name:fullName,role:'PLAYER',player_id},{onConflict:'id'})
      if(profileError)return json({error:profileError.message},400)
      return json({ok:true,created:true})
    }
    return json({error:'Ação inválida'},400)
  }catch(error){return json({error:error instanceof Error?error.message:'Erro interno'},500)}
})
