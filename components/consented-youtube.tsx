'use client'

import { useEffect, useState } from 'react'
import { privateYoutubeEmbed } from '@/lib/privacy-consent'
import { useI18n } from './i18n-provider'
import { usePrivacyConsent } from './privacy-consent'

export function ConsentedYouTube({ videoUrl, title }: { videoUrl: string; title: string }) {
  const { t } = useI18n()
  const { choices, grantMedia, storageError } = usePrivacyConsent()
  const [loaded, setLoaded] = useState(false)
  const src = privateYoutubeEmbed(videoUrl)
  useEffect(() => {
    if (!choices.externalMedia) setLoaded(false)
  }, [choices.externalMedia])
  return (
    <div className="consented-video">
      {loaded && choices.externalMedia && src ? (
        <>
          <iframe src={src} title={title} loading="eager" referrerPolicy="strict-origin-when-cross-origin"
            allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
          <button className="consented-video-hide" type="button" onClick={event => {
            event.stopPropagation()
            setLoaded(false)
          }}>{t('privacyHideVideo')}</button>
        </>
      ) : (
        <div className="consented-video-placeholder">
          <p>{t('privacyVideoNotice')}</p>
          <button type="button" disabled={!src} onClick={event => {
            event.stopPropagation()
            if (choices.externalMedia || grantMedia()) setLoaded(true)
          }}>{t('privacyLoadVideo')}</button>
          {storageError && <p role="status">{t('privacyStorageError')}</p>}
        </div>
      )}
    </div>
  )
}
