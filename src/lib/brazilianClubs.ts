// Nomes dos arquivos da coleção pública football-logos, organizada por país.
const files: Record<string, string> = {
  'américa-mg': 'América_Mineiro', 'athletico-pr': 'Athletico_Paranaense',
  'atlético-go': 'Atlético_Goianiense', 'atlético-mg': 'Atlético_Mineiro',
  'avaí': 'Avai', 'bahia': 'Bahia', 'botafogo': 'Botafogo_FR',
  'bragantino': 'RB_Bragantino', 'ceará': 'Ceará', 'chapecoense': 'Chapecoense',
  'corinthians': 'Corinthians', 'coritiba': 'Coritiba', 'criciúma': 'Criciúma',
  'cruzeiro': 'Cruzeiro', 'cuiabá': 'Cuiabá', 'flamengo': 'Flamengo',
  'fluminense': 'Fluminense', 'fortaleza': 'Fortaleza', 'goiás': 'Goiás',
  'grêmio': 'Grêmio', 'guarani': 'Guarani', 'internacional': 'Internacional',
  'juventude': 'Juventude', 'mirassol': 'Mirassol', 'palmeiras': 'Palmeiras',
  'paysandu': 'Paysandu', 'remo': 'Clube_do_Remo', 'santos': 'Santos_FC',
  'sport': 'Sport_Recife',
}
const fixedUrls: Record<string, string> = {
  'sao paulo': 'https://assets.football-logos.cc/logos/brazil/1500x1500/sao-paulo.84a524e3.png',
  'vasco': 'https://assets.football-logos.cc/logos/brazil/1500x1500/vasco-da-gama.c7245b3e.png',
  'vitoria': 'https://assets.football-logos.cc/logos/brazil/1500x1500/vitoria.839132be.png',
}
const normalize = (value: string) => value.trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const brazilianClubs = [
  'América-MG', 'Athletico-PR', 'Atlético-GO', 'Atlético-MG', 'Avaí', 'Bahia',
  'Botafogo', 'Bragantino', 'Ceará', 'Chapecoense', 'Corinthians', 'Coritiba',
  'Criciúma', 'Cruzeiro', 'Cuiabá', 'Flamengo', 'Fluminense', 'Fortaleza',
  'Goiás', 'Grêmio', 'Guarani', 'Internacional', 'Juventude', 'Mirassol',
  'Palmeiras', 'Paysandu', 'Remo', 'Santos', 'São Paulo', 'Sport', 'Vasco', 'Vitória',
] as const

export function clubCrest(club?: string | null, custom?: string | null) {
  if (custom && /^https:\/\//i.test(custom)) return custom
  const key = normalize(club || '')
  const file = Object.entries(files).find(([name]) => normalize(name) === key)?.[1]
  return fixedUrls[key] || (file ? `https://raw.githubusercontent.com/JoseArroyave/football-logos/main/logos/brazil/${encodeURIComponent(file)}.svg` : null)
}
