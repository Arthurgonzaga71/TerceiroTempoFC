const fs = require('node:fs')
const path = require('node:path')
const { randomBytes } = require('node:crypto')
const target = path.join(__dirname, '.env')
if (!fs.existsSync(target)) {
  const secret = () => randomBytes(32).toString('hex')
  fs.writeFileSync(target, `POSTGRES_PASSWORD=${secret()}\nAUTHENTICATION_API_KEY=${secret()}\nTELEMETRY_ENABLED=false\n`, { mode: 0o600, flag: 'wx' })
  console.log('Credenciais locais criadas em evolution-local/.env.')
} else console.log('Credenciais locais existentes preservadas.')
