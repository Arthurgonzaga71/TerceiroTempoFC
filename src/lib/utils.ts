import {clsx,type ClassValue} from 'clsx';import{twMerge}from'tailwind-merge'
export const cn=(...x:ClassValue[])=>twMerge(clsx(x))
export const initials=(name:string)=>name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()
export const fmtDate=(d:string)=>new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}).format(new Date(d))
export const statusLabel={SCHEDULED:'Agendada',LIVE:'Ao vivo',FINISHED:'Finalizada',CANCELLED:'Cancelada'} as const
export function authError(message:string,status?:number){const m=message.toLowerCase();if(status===429||m.includes('rate limit')||m.includes('too many'))return 'Muitas tentativas. Aguarde antes de tentar novamente.';if(m.includes('invalid login credentials'))return 'E-mail ou senha incorretos.';if(m.includes('email not confirmed'))return 'Confirme seu e-mail antes de entrar.';if(m.includes('user already registered'))return 'Este e-mail já possui uma conta.';if(m.includes('password'))return 'A senha não atende aos requisitos de segurança.';return message}
