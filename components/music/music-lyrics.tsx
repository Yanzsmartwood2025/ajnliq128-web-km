'use client'
import { useState } from 'react'
import { useI18n } from '@/components/i18n-provider'
import { languages, type Locale } from '@/lib/i18n'
import type { Track } from '@/lib/music/catalog'
import type { ArchivalLyric } from '@/lib/music/archival-lyrics'

/** Exact authored lyric documents only. Never fabricate a translation or substitute a different track. */
export function MusicLyrics({ track, preferred, archive }: { track: Track; preferred?: Locale; archive?: ArchivalLyric[] }) {
  const { locale, t } = useI18n()
  const available = languages.filter(item => Boolean(track.lyrics?.[item.code]))
  const [choice, setChoice] = useState<Locale|null>(null)
  // Use chosen or selected track locale only when provided. Indicate the language in the UI.
  const language = choice && available.some(item => item.code===choice) ? choice
    : available.some(item => item.code===(preferred??locale)) ? (preferred??locale)
    : available.some(item => item.code===locale) ? locale : available[0]?.code
  if (!available.length || !language) return archive?.length
    ? <ArchiveLyrics records={archive} preferred={preferred??locale}/>
    : <p className="music-lyrics-unavailable">{t('musicLyricsUnavailable')}</p>
  return <div className="music-lyrics-content">
    <div className="music-versions music-lyrics-versions"><span>{t('musicLyrics')} · {t('language')}</span>
      {available.map(v => <button key={v.code} type="button" aria-label={v.name} aria-pressed={language===v.code} onClick={() => setChoice(v.code)}>{v.code.toUpperCase()}</button>)}
    </div>
    <div className="music-lyrics" lang={language}>{track.lyrics?.[language]}</div>
  </div>
}

function ArchiveLyrics({records,preferred}:{records:ArchivalLyric[];preferred:Locale}){
  const {t}=useI18n()
  const [choice,setChoice]=useState<Locale|null>(null)
  const selected=records.find(record=>record.language===(choice??preferred))??records[0]
  return <div className="music-lyrics-content">
    {records.length>1&&<div className="music-versions music-lyrics-versions"><span>{t('musicLyrics')} · {t('language')}</span>
      {records.filter(record=>record.language).map(record=><button type="button" key={record.language} aria-label={languages.find(item=>item.code===record.language)?.name} aria-pressed={record===selected}
        onClick={()=>setChoice(record.language!)}>{record.language?.toUpperCase()}</button>)}
    </div>}
    <p className="music-lyrics-unavailable">{t(selected.status==='candidate'?'musicCandidateLyrics':(selected.status==='archival'||selected.status==='duration-matched')?'musicArchivalLyrics':'musicApprovedLyrics')}
      {selected.status==='approved-missing-local-audio'&&<> · {t('musicAwaitingAudio')}</>}
    </p>
    <div className="music-lyrics" lang={selected.language}>{selected.lines.join('\n')}</div>
  </div>
}
