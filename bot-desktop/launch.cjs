const {spawn}=require('node:child_process')
const env={...process.env}
delete env.ELECTRON_RUN_AS_NODE
const child=spawn(require('electron'),[__dirname],{env,stdio:'inherit',windowsHide:false})
child.on('error',error=>{console.error('Não foi possível iniciar o painel:',error.message);process.exitCode=1})
child.on('exit',code=>{process.exitCode=code||0})
