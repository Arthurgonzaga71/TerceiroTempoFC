import webpush from'npm:web-push@3.6.7'
import{createClient}from'npm:@supabase/supabase-js@2'

const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type'}
Deno.serve(async req=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors})
  try{
    const auth=req.headers.get('Authorization');if(!auth)throw new Error('Sessão ausente')
    const url=Deno.env.get('SUPABASE_URL')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}});const{data:{user}}=await userClient.auth.getUser();if(!user)throw new Error('Sessão inválida')
    const admin=createClient(url,service);const{data:profile}=await admin.from('profiles').select('role,organization_id').eq('id',user.id).single();if(profile?.role!=='ADMIN')return new Response('Proibido',{status:403,headers:cors})
    const{playerName,metricLabel,value}=await req.json();const title='Ranking atualizado';const body=`${playerName} agora tem ${value} em ${metricLabel}.`
    await admin.from('notifications').insert({organization_id:profile.organization_id,title,body,url:'/rankings'})
    const{subscriptions}=await admin.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('organization_id',profile.organization_id)
    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')||'mailto:admin@rankball.app',Deno.env.get('VAPID_PUBLIC_KEY')!,Deno.env.get('VAPID_PRIVATE_KEY')!)
    const expired:string[]=[];await Promise.allSettled((subscriptions||[]).map(async sub=>{try{await webpush.sendNotification({endpoint:sub.endpoint,keys:{p256dh:sub.p256dh,auth:sub.auth}},JSON.stringify({title,body,url:'/rankings'}))}catch(error){const status=(error as{statusCode?:number}).statusCode;if(status===404||status===410)expired.push(sub.id)}}));if(expired.length)await admin.from('push_subscriptions').delete().in('id',expired)
    return new Response(JSON.stringify({sent:(subscriptions||[]).length-expired.length}),{headers:{...cors,'Content-Type':'application/json'}})
  }catch(error){return new Response(JSON.stringify({error:error instanceof Error?error.message:'Erro desconhecido'}),{status:400,headers:{...cors,'Content-Type':'application/json'}})}
})
