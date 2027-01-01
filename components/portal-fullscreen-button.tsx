'use client'
import {useEffect,useRef,useState} from 'react'
import {Maximize,Minimize} from 'lucide-react'
import {useI18n} from './i18n-provider'
import {portalFullscreenElement,togglePortalFullscreen} from '@/lib/portal-fullscreen'
import {toast} from '@/components/ui/toast'
const copy={
 es:['Pantalla completa','Salir de pantalla completa','El navegador no permitió cambiar la pantalla. Abre AJN desde Chrome o desde el icono instalado.'],
 en:['Fullscreen','Exit fullscreen','The browser did not allow the screen to change. Open AJN from Chrome or the installed app icon.'],
 pt:['Tela cheia','Sair da tela cheia','O navegador não permitiu mudar a tela. Abra AJN no Chrome ou pelo ícone instalado.'],
 fr:['Plein écran','Quitter le plein écran','Le navigateur a bloqué le changement d’écran. Ouvrez AJN dans Chrome ou depuis l’icône installée.'],
 it:['Schermo intero','Esci dallo schermo intero','Il browser ha bloccato il cambio di schermo. Apri AJN da Chrome o dall’icona installata.'],
 de:['Vollbild','Vollbild verlassen','Der Browser hat den Bildschirmwechsel nicht erlaubt. Öffne AJN in Chrome oder über das installierte App-Symbol.'],
 ru:['Полноэкранный режим','Выйти из полноэкранного режима','Браузер не разрешил изменить режим экрана. Откройте AJN в Chrome или через значок приложения.'],
 ja:['全画面','全画面を終了','ブラウザーが画面の変更を許可しませんでした。Chrome またはインストール済みのアイコンから AJN を開いてください。'],
 ko:['전체 화면','전체 화면 종료','브라우저가 화면 전환을 허용하지 않았습니다. Chrome 또는 설치된 앱 아이콘에서 AJN을 여세요.'],
 zh:['全屏','退出全屏','浏览器未允许更改屏幕模式。请从 Chrome 或已安装的应用图标打开 AJN。'],
} as const
export function PortalFullscreenButton({className,compact=false}:{className?:string;compact?:boolean}){
 const {locale}=useI18n(),labels=copy[locale]??copy.en
 const [active,setActive]=useState(false),[busy,setBusy]=useState(false)
 const pending=useRef(false)
 useEffect(()=>{
   const sync=()=>setActive(Boolean(portalFullscreenElement(document)))
   sync()
   document.addEventListener('fullscreenchange',sync)
   document.addEventListener('webkitfullscreenchange',sync)
   return()=>{document.removeEventListener('fullscreenchange',sync);document.removeEventListener('webkitfullscreenchange',sync)}
 },[])
 const label=labels[active?1:0]
 const toggle=()=>{
   if(pending.current)return
   pending.current=true;setBusy(true)
   void togglePortalFullscreen(document).then(ok=>{
     setActive(Boolean(portalFullscreenElement(document)))
     if(!ok)toast.add({title:label,description:labels[2],type:'info'})
   }).finally(()=>{pending.current=false;setBusy(false)})
 }
 return <button type="button" className={className} data-portal-fullscreen aria-label={label} title={label} aria-pressed={active} disabled={busy} onClick={toggle}>
   {compact?(active?<Minimize size={20} aria-hidden="true"/>:<Maximize size={20} aria-hidden="true"/>):label}
 </button>
}
