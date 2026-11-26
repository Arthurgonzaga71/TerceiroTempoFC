import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BarChart3, CalendarDays, ChevronDown, Download, Menu, Share, Smartphone, Trophy, X } from 'lucide-react'

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type Device = 'android' | 'iphone' | 'computer'
const instructions: Record<Device, { title: string; intro: string; steps: string[] }> = {
  android: { title: 'Android', intro: 'Abra este site no Google Chrome.', steps: ['Toque no menu de três pontos no canto superior.', 'Escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.', 'Confirme a instalação. O ícone aparecerá na sua tela inicial.'] },
  iphone: { title: 'iPhone e iPad', intro: 'Abra este site no Safari.', steps: ['Toque no botão Compartilhar na barra do Safari.', 'Desça a lista e escolha “Adicionar à Tela de Início”.', 'Toque em “Adicionar”. O ícone aparecerá na sua tela inicial.'] },
  computer: { title: 'Computador', intro: 'Abra este site no Chrome ou no Microsoft Edge.', steps: ['Na barra de endereço, procure o ícone de instalação.', 'Clique em “Instalar” e confirme.', 'Se não aparecer, abra o menu do navegador e procure “Instalar aplicativo”.'] },
}
function detectDevice(): Device {
  const ua = navigator.userAgent
  if (/iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone'
  return /Android/i.test(ua) ? 'android' : 'computer'
}

export default function Landing() {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)
  const [device, setDevice] = useState<Device>(detectDevice)
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches || Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
    const ready = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent) }
    const done = () => { setInstalled(true); setInstallPrompt(null) }
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', done) }
  }, [])
  async function install() {
    if (installed) { window.location.href = '/app'; return }
    if (installPrompt) {
      await installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
      return
    }
    document.getElementById('instalar')?.scrollIntoView({ behavior: 'smooth' })
  }
  const guide = instructions[device]
  return <div className="install-site">
    <header className="install-header"><div className="install-header-inner">
      <Brand /><nav className="hidden items-center gap-8 md:flex" aria-label="Navegação"><a href="#recursos">O aplicativo</a><a href="#instalar">Como instalar</a><Link to="/login">Entrar</Link></nav>
      <button className="install-button hidden sm:inline-flex" onClick={install}>{installed ? 'Abrir aplicativo' : 'Instalar aplicativo'} <Download size={17} /></button>
      <button className="install-menu md:hidden" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
    </div>{menu && <nav className="install-mobile-nav md:hidden"><a href="#recursos" onClick={() => setMenu(false)}>O aplicativo</a><a href="#instalar" onClick={() => setMenu(false)}>Como instalar</a><Link to="/login" onClick={() => setMenu(false)}>Entrar</Link></nav>}</header>

    <main>
      <section className="install-hero"><div className="install-hero-inner">
        <div className="install-hero-copy"><p className="install-eyebrow"><span /> FUTEBOL. AMIZADE. RESENHA.</p><h1>O jogo continua <em>fora de campo.</em></h1><p className="install-hero-description">Presença, partidas e rankings da sua turma em um só lugar. Instale o Terceiro Tempo e fique perto de cada rodada.</p>
          <div className="mt-8 flex flex-wrap gap-3"><button className="install-button install-button-large" onClick={install}><Download size={19} />{installed ? 'Abrir aplicativo' : 'Instalar no meu dispositivo'}</button><Link to="/login" className="install-outline">Já tenho conta</Link></div>
          <p className="mt-5 text-sm text-white/55">Para Android, iPhone e computador · sem precisar de loja</p>
        </div>
        <div className="install-hero-art"><div className="install-orbit install-orbit-one" /><div className="install-orbit install-orbit-two" /><img src="/terceiro-tempo-logo.png" alt="Escudo do Terceiro Tempo FC" /><div className="install-art-caption"><span>TERCEIRO TEMPO FC</span><strong>Garra. União. Respeito.</strong></div></div>
      </div><a href="#recursos" className="install-scroll">CONHEÇA O APP <ChevronDown size={16} /></a></section>

      <section id="recursos" className="install-section"><div className="install-section-heading"><p className="install-kicker">O SEU FUTEBOL, ORGANIZADO</p><h2>Tudo da sua turma.<br /><span>Em um só lugar.</span></h2><p>Acompanhe a próxima partida, os números dos jogadores e os momentos que merecem ser lembrados.</p></div>
        <div className="install-feature-grid">{[
          { icon: CalendarDays, title: 'Partidas e presença', text: 'Confira a agenda, confirme sua presença e acompanhe a lista da rodada.' },
          { icon: BarChart3, title: 'Rankings da turma', text: 'Veja gols, assistências e destaques de cada posição em um só lugar.' },
          { icon: Trophy, title: 'Hall da Fama', text: 'Guarde as fotos das partidas e do time da semana.' },
        ].map(({ icon: Icon, title, text }) => <article className="install-feature" key={title}><span><Icon size={22} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>

      <section id="instalar" className="install-guide-section"><div className="install-guide-layout"><div className="install-guide-copy"><p className="install-kicker">TENHA O APP SEMPRE POR PERTO</p><h2>Na sua tela.<br /><span>Pronto pro jogo.</span></h2><p>O Terceiro Tempo é instalado diretamente pelo navegador. Escolha seu dispositivo e siga os passos.</p><button className="install-button mt-7" onClick={install}><Download size={18} />{installed ? 'Abrir aplicativo' : 'Instalar agora'}</button></div>
        <div className="install-guide-card"><div className="flex items-center gap-3"><span className="install-guide-icon"><Smartphone size={22} /></span><div><p className="text-xs font-bold uppercase tracking-widest text-pitch-400">PASSO A PASSO</p><h3 className="mt-1 text-xl font-extrabold">Como instalar</h3></div></div>
          <div className="install-device-tabs" role="group" aria-label="Escolha seu dispositivo">{(['android', 'iphone', 'computer'] as const).map(key => <button key={key} className={device === key ? 'selected' : ''} aria-pressed={device === key} onClick={() => setDevice(key)}>{instructions[key].title}</button>)}</div>
          <p className="mt-6 text-sm font-semibold text-white/75">{guide.intro}</p><ol className="install-steps">{guide.steps.map((step, index) => <li key={step}><span>{index + 1}</span><p>{step}</p></li>)}</ol>
          {device === 'iphone' && <p className="install-tip"><Share size={16} /> O ícone de compartilhar é um quadrado com uma seta para cima.</p>}
          <p className="mt-5 text-xs leading-5 text-white/50">A instalação pode variar conforme a versão do navegador. Você também pode acessar o aplicativo por este site.</p>
        </div>
      </div></section>
      <section className="install-final"><div><p className="install-kicker">É HORA DE ENTRAR EM CAMPO</p><h2>O próximo capítulo é da sua turma.</h2><p>Instale o aplicativo ou acesse sua conta para acompanhar o Terceiro Tempo.</p></div><div className="flex flex-wrap gap-3"><button className="install-button" onClick={install}><Download size={18} />Instalar aplicativo</button><Link to="/login" className="install-outline">Entrar na minha conta</Link></div></section>
    </main>
    <footer className="install-footer"><Brand /><p>© {new Date().getFullYear()} Terceiro Tempo FC · Futebol e resenha.</p><Link to="/login">Acessar aplicativo</Link></footer>
  </div>
}

function Brand() {
  return <Link to="/" className="install-brand"><img src="/terceiro-tempo-logo.png" alt="" /><span>TERCEIRO <strong>TEMPO</strong><small>FUTEBOL CLUBE</small></span></Link>
}
