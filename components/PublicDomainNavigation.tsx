'use client'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { publicDomainDestination } from '@/lib/public-domain'

export function PublicDomainNavigation() {
  const pathname=usePathname()
  useEffect(()=>{
    const installed=window.matchMedia?.('(display-mode: standalone)').matches||
      (window.navigator as Navigator & { standalone?: boolean }).standalone===true
    const next=publicDomainDestination(new URL(window.location.href),window.top===window.self,installed)
    if(next)window.location.replace(next.href)
  },[pathname])
  return null
}
