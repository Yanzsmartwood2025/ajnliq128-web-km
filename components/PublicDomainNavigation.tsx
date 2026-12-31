'use client'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { canonicalProtectedDestination, publicDomainDestination } from '@/lib/public-domain'
import { useI18n } from '@/components/i18n-provider'

export function PublicDomainNavigation() {
  const {t}=useI18n()
  const pathname=usePathname(),[canonicalLink,setCanonicalLink]=useState<string|null>(null)
  useEffect(()=>{
    const installed=window.matchMedia?.('(display-mode: standalone)').matches||
      (window.navigator as Navigator & { standalone?: boolean }).standalone===true
    const url=new URL(window.location.href),topLevel=window.top===window.self
    const canonical=canonicalProtectedDestination(url,topLevel)
    if(canonical){if(installed){setCanonicalLink(canonical.href);return}window.location.replace(canonical.href);return}
    setCanonicalLink(null)
    const next=publicDomainDestination(new URL(window.location.href),window.top===window.self,installed)
    if(next)window.location.replace(next.href)
  },[pathname])
  return canonicalLink?<aside role="status" style={{position:'fixed',top:'max(8px, env(safe-area-inset-top))',left:'50%',transform:'translateX(-50%)',zIndex:3000,width:'min(90vw, 420px)',background:'#161b20',border:'1px solid #8c9199',borderRadius:'12px',padding:'12px',color:'#fff',textAlign:'center',boxShadow:'0 4px 24px #0008'}}><p style={{margin:'0 0 8px'}}>{t('officialDomainNotice')}</p><a href={canonicalLink} target="_blank" rel="noopener noreferrer" style={{display:'inline-block',background:'#eee',color:'#111',borderRadius:'8px',padding:'8px 14px',fontWeight:600}}>{t('officialDomainOpen')}</a></aside>:null
}
