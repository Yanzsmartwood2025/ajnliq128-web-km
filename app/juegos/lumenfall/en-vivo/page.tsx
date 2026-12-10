import { LumenLiveOperatorFrame } from './operator-frame'

export default function LumenLivePage() {
  // The versioned studio must be installed under this origin by the release
  // operator. An external or user-supplied iframe URL is deliberately rejected.
  if(process.env.LUMENFALL_LIVE_BUNDLE_READY !== 'true'){
    return <main className="grid min-h-dvh place-items-center"><div><h1>En vivo de Lumenfall</h1><p>El estudio aún no está instalado en este dominio.</p></div></main>
  }
  return <LumenLiveOperatorFrame src="/lumenfall-live/comentario.html" />
}
