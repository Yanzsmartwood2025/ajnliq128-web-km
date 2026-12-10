import { LumenLiveOperatorFrame } from './operator-frame'

export default function LumenLivePage() {
  // The versioned studio must be installed under this origin by the release
  // operator. An external or user-supplied iframe URL is deliberately rejected.
  if(process.env.LUMENFALL_LIVE_BUNDLE_READY !== 'true'){
    return <LumenLiveOperatorFrame />
  }
  return <LumenLiveOperatorFrame src="/lumenfall-live/comentario.html" />
}
