import{generateKeyPairSync}from'node:crypto'
import{readFileSync,writeFileSync,existsSync}from'node:fs'
const{publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const pub=publicKey.export({format:'jwk'}),priv=privateKey.export({format:'jwk'})
const b64=s=>Buffer.from(s,'base64url');const vapidPublic=Buffer.concat([Buffer.from([4]),b64(pub.x),b64(pub.y)]).toString('base64url')
const envPath='.env';let env=existsSync(envPath)?readFileSync(envPath,'utf8').trimEnd():''
const line=`VITE_VAPID_PUBLIC_KEY=${vapidPublic}`
env=/^VITE_VAPID_PUBLIC_KEY=.*$/m.test(env)?env.replace(/^VITE_VAPID_PUBLIC_KEY=.*$/m,line):`${env}\n${line}`
writeFileSync(envPath,`${env.trim()}\n`)
writeFileSync('supabase/.env.notifications',`VAPID_PUBLIC_KEY=${vapidPublic}\nVAPID_PRIVATE_KEY=${priv.d}\nVAPID_SUBJECT=mailto:admin@rankball.app\n`)
process.stdout.write('Chaves VAPID geradas. A chave pública foi adicionada ao .env e os segredos foram protegidos em supabase/.env.notifications.\n')
