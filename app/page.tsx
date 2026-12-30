import './home-music.css'
import { BackgroundProvider } from '@/components/BackgroundManager'
import { FuegoHome } from '@/components/fuego-home'
import { Suspense } from 'react'
import { T } from '@/components/i18n-provider'

export default function Page() {
  return (
    <BackgroundProvider>
      <div style={{ position: 'relative', zIndex: 0, backgroundColor: 'transparent', minHeight: '100svh' }}>
        <Suspense fallback={<div><T id="loading" /></div>}>
          <FuegoHome />
        </Suspense>
      </div>
    </BackgroundProvider>
  )
}
