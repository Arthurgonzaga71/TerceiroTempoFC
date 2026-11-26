import {createClient} from '@supabase/supabase-js'
const url=(import.meta.env.VITE_SUPABASE_URL as string|undefined)||'https://wheknklgyahabyfuyznk.supabase.co'
const key=(import.meta.env.VITE_SUPABASE_ANON_KEY as string|undefined)||'sb_publishable_RfFsTTCyq5SBq1DKPIVDbg_FP9XVqtV'
export const isConfigured=Boolean(url&&key&&!url.includes('seu-projeto'))
export const supabase=createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true}})
