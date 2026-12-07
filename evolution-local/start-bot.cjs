const { spawn } = require('node:child_process')
const { randomBytes } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const botDir = path.resolve(__dirname, '../whatsapp-bot')
const dotenv = require(path.join(botDir, 'node_modules/dotenv'))
const evolutionConfig = dotenv.parse(fs.readFileSync(path.join(__dirname, '.env')))
if (!evolutionConfig.AUTHENTICATION_API_KEY) throw Error('A chave da Evolution não está configurada em evolution-local/.env.')
const env = {
  ...process.env,
  BOT_PROVIDER: 'evolution',
  BOT_DISABLE_AUTOMATION: 'true',
  PORT: '3200',
  BOT_INTERNAL_PORT: '3201',
  EVOLUTION_WEBHOOK_PORT: '3202',
  EVOLUTION_WEBHOOK_URL: 'http://host.docker.internal:3202/evolution',
  EVOLUTION_API_KEY: evolutionConfig.AUTHENTICATION_API_KEY,
  EVOLUTION_WEBHOOK_TOKEN: randomBytes(32).toString('hex'),
}
const child = spawn(process.execPath, ['src/controller.mjs'], { cwd: botDir, env, stdio: 'inherit' })
child.on('exit', code => { process.exitCode = code ?? 1 })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
