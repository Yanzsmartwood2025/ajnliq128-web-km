'use client'
import {useEffect,useRef,useState} from 'react'
import {fetchAriaPrologue,PROLOGUE_IDLE_MS,PROLOGUE_TIMEOUT_MS} from '@/lib/owner-demo/client-prologue.mjs'
import {ARIA_PROLOGUE} from '@/lib/owner-demo/prologue-spec.mjs'
import styles from './owner-demo.module.css'
import {Play,Pause,Volume2,VolumeX} from 'lucide-react'
import {PortalFullscreenButton} from './portal-fullscreen-button'

type Props={getToken:(force:boolean)=>Promise<string>;isCurrent:()=>boolean;onContinue:()=>void;locale:string;muted?:boolean;load?:typeof fetchAriaPrologue}
type Phase='loading'|'available'|'failed'
const prologueLabels = {
  "es": {
    "title": "Prólogo de Aria",
    "unavailable": "Prólogo no disponible",
    "preparing": "Preparando el prólogo",
    "download": "Descarga del prólogo",
    "continueMsg": "El juego continuará.",
    "skipMsg": "Puedes omitirlo en cualquier momento.",
    "play": "Reproducir",
    "pause": "Pausar",
    "continue": "Continuar al juego",
    "skip": "Omitir prólogo"
  },
  "en": {
    "title": "Aria prologue",
    "unavailable": "Prologue unavailable",
    "preparing": "Preparing the prologue",
    "download": "Prologue download",
    "continueMsg": "The game will continue.",
    "skipMsg": "You can skip at any time.",
    "play": "Play",
    "pause": "Pause",
    "continue": "Continue to game",
    "skip": "Skip prologue"
  },
  "pt": {
    "title": "Prólogo de Aria",
    "unavailable": "Prólogo indisponível",
    "preparing": "Preparando o prólogo",
    "download": "Download do prólogo",
    "continueMsg": "O jogo continuará.",
    "skipMsg": "Podes saltá-lo a qualquer momento.",
    "play": "Reproduzir",
    "pause": "Pausar",
    "continue": "Continuar para o jogo",
    "skip": "Saltar prólogo"
  },
  "fr": {
    "title": "Prologue d’Aria",
    "unavailable": "Prologue indisponible",
    "preparing": "Préparation du prologue",
    "download": "Téléchargement du prologue",
    "continueMsg": "Le jeu va continuer.",
    "skipMsg": "Vous pouvez passer le prologue à tout moment.",
    "play": "Lire",
    "pause": "Pause",
    "continue": "Continuer vers le jeu",
    "skip": "Passer le prologue"
  },
  "it": {
    "title": "Prologo di Aria",
    "unavailable": "Prologo non disponibile",
    "preparing": "Preparazione del prologo",
    "download": "Download del prologo",
    "continueMsg": "Il gioco continuerà.",
    "skipMsg": "Puoi saltare il prologo in qualsiasi momento.",
    "play": "Riproduci",
    "pause": "Pausa",
    "continue": "Continua al gioco",
    "skip": "Salta il prologo"
  },
  "de": {
    "title": "Arias Prolog",
    "unavailable": "Prolog nicht verfügbar",
    "preparing": "Prolog wird vorbereitet",
    "download": "Prolog-Download",
    "continueMsg": "Das Spiel wird fortgesetzt.",
    "skipMsg": "Du kannst den Prolog jederzeit überspringen.",
    "play": "Abspielen",
    "pause": "Pause",
    "continue": "Weiter zum Spiel",
    "skip": "Prolog überspringen"
  },
  "ru": {
    "title": "Пролог Арии",
    "unavailable": "Пролог недоступен",
    "preparing": "Подготовка пролога",
    "download": "Загрузка пролога",
    "continueMsg": "Игра продолжится.",
    "skipMsg": "Пролог можно пропустить в любой момент.",
    "play": "Воспроизвести",
    "pause": "Пауза",
    "continue": "Продолжить игру",
    "skip": "Пропустить пролог"
  },
  "ja": {
    "title": "アリアのプロローグ",
    "unavailable": "プロローグを利用できません",
    "preparing": "プロローグを準備中",
    "download": "プロローグをダウンロード中",
    "continueMsg": "ゲームを続行します。",
    "skipMsg": "いつでもスキップできます。",
    "play": "再生",
    "pause": "一時停止",
    "continue": "ゲームへ進む",
    "skip": "プロローグをスキップ"
  },
  "ko": {
    "title": "아리아의 프롤로그",
    "unavailable": "프롤로그를 사용할 수 없음",
    "preparing": "프롤로그 준비 중",
    "download": "프롤로그 다운로드",
    "continueMsg": "게임이 계속됩니다.",
    "skipMsg": "언제든 건너뛸 수 있습니다.",
    "play": "재생",
    "pause": "일시 정지",
    "continue": "게임 계속하기",
    "skip": "프롤로그 건너뛰기"
  },
  "zh": {
    "title": "阿莉娅序章",
    "unavailable": "序章暂不可用",
    "preparing": "正在准备序章",
    "download": "序章下载进度",
    "continueMsg": "游戏将继续。",
    "skipMsg": "你可以随时跳过序章。",
    "play": "播放",
    "pause": "暂停",
    "continue": "继续游戏",
    "skip": "跳过序章"
  }
} as const
const smallControls={es:['Saltar','Silenciar','Activar sonido'],en:['Skip','Mute','Unmute'],pt:['Pular','Silenciar','Ativar som'],fr:['Passer','Couper le son','Rétablir le son'],it:['Salta','Silenzia','Attiva audio'],de:['Überspringen','Stummschalten','Ton einschalten'],ru:['Пропустить','Выключить звук','Включить звук'],ja:['スキップ','ミュート','ミュート解除'],ko:['건너뛰기','음소거','음소거 해제'],zh:['跳过','静音','取消静音']} as const
const prologueBrand={first:'AR',last:'IA',title:' · CODE OF LIGHT'} as const
export function AriaPrologue({getToken,isCurrent,onContinue,locale,muted=false,load=fetchAriaPrologue}:Props){
 const l=prologueLabels[locale as keyof typeof prologueLabels]??prologueLabels.en, [phase,setPhase]=useState<Phase>('loading'),[source,setSource]=useState(''),[paused,setPaused]=useState(true),[loaded,setLoaded]=useState(0)
 const [chrome,setChrome]=useState(true),[early,setEarly]=useState(true),[silent,setSilent]=useState(muted)
 const revealTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const controls=smallControls[locale as keyof typeof smallControls]??smallControls.en
 const clearReveal=()=>{if(revealTimer.current)clearTimeout(revealTimer.current);revealTimer.current=null}
 const reveal=()=>{clearReveal();setChrome(true);if(!paused&&phase==='available')revealTimer.current=setTimeout(()=>setChrome(false),2200)}
 useEffect(()=>()=>clearReveal(),[])
 const video=useRef<HTMLVideoElement>(null),callbacks=useRef({getToken,isCurrent,onContinue,load}),finished=useRef(false),attempted=useRef(''),control=useRef<AbortController|null>(null)
 callbacks.current={getToken,isCurrent,onContinue,load}
 const finish=()=>{if(finished.current)return;finished.current=true;control.current?.abort();if(video.current){video.current.pause();video.current.removeAttribute('src');video.current.load()}callbacks.current.onContinue()}
 const finishRef=useRef(finish);finishRef.current=finish
 useEffect(()=>{
   const controller=new AbortController();control.current=controller
   let live=true,url='',failed=false;const active=()=>live&&!finished.current&&!controller.signal.aborted&&callbacks.current.isCurrent()
   let idleTimer:ReturnType<typeof setTimeout>|undefined,hardTimer:ReturnType<typeof setTimeout>|undefined,lastProgress=0
   const stopTimers=()=>{clearTimeout(idleTimer);clearTimeout(hardTimer)}
   const unavailable=()=>{if(!live||finished.current||failed)return;failed=true;stopTimers();controller.abort();setPhase('failed')}
   const resetIdle=()=>{clearTimeout(idleTimer);idleTimer=setTimeout(unavailable,PROLOGUE_IDLE_MS)}
   controller.signal.addEventListener('abort',stopTimers,{once:true})
   resetIdle()
   hardTimer=setTimeout(unavailable,PROLOGUE_TIMEOUT_MS)
   void (async()=>{
     try{
       const bytes=await callbacks.current.load({getToken:(force:boolean)=>callbacks.current.getToken(force),isCurrent:active,signal:controller.signal,onProgress:(received:number,total:number)=>{
         if(!active()||!Number.isSafeInteger(received)||total!==ARIA_PROLOGUE.bytes||received<=lastProgress||received>total)return;
         lastProgress=received;resetIdle();setLoaded(received)
       }})
       if(!active()){if(live&&!finished.current&&!failed)unavailable();return}
       url=URL.createObjectURL(new Blob([bytes as BlobPart],{type:'video/mp4'}))
       if(!active()){URL.revokeObjectURL(url);url='';unavailable();return}
       stopTimers();setSource(url);setPhase('available')
     }catch{unavailable()}
   })()
   return ()=>{live=false;controller.abort();stopTimers();if(url)URL.revokeObjectURL(url)}
 },[])
 // Failure is optional media only: automatic handoff to game, with an immediate Continue button.
 useEffect(()=>{if(phase!=='failed')return;const timer=setTimeout(()=>finishRef.current(),1500);return ()=>clearTimeout(timer)},[phase])
 function fail(){if(!finished.current)setPhase('failed')}
 function tryPlay(){const element=video.current;if(!element||finished.current||!callbacks.current.isCurrent())return
    void element.play().catch((error:DOMException)=>{if(error?.name!=='NotAllowedError'&&!finished.current&&error?.name!=='AbortError')fail()})
 }
 useEffect(()=>{if(phase==='available'&&source&&attempted.current!==source){attempted.current=source;tryPlay()}},[phase,source])
 // When a verified file cannot actually decode or buffer, never trap the player.
 useEffect(()=>{if(phase!=='available'||!source)return;const timer=setTimeout(()=>{if(video.current&&video.current.readyState<2)fail()},5000);return ()=>clearTimeout(timer)},[phase,source])
 const mb=new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2})
 const progressText=mb.format(loaded/1_000_000)+' / '+mb.format(ARIA_PROLOGUE.bytes/1_000_000)+' MB · '+Math.floor(loaded/ARIA_PROLOGUE.bytes*100)+'%'
 return <section className={styles.prologue} aria-label={l.title} data-phase={phase} data-playing={phase==='available'&&!paused} data-chrome={chrome} data-early={early}
    onPointerDown={reveal} onKeyDown={reveal} onFocusCapture={reveal}>
   {phase==='available'&&source?<video ref={video} className={styles.prologueVideo} src={source} muted={silent} playsInline preload="auto"
      disablePictureInPicture controlsList="nodownload noremoteplayback" onEnded={finish} onError={fail} onTimeUpdate={()=>{if(video.current&&video.current.currentTime>=10&&early)setEarly(false)}} onPlay={()=>{clearReveal();setPaused(false);setChrome(false)}} onPause={()=>{clearReveal();setPaused(true);setChrome(true)}} />:
    <div className={styles.prologuePanel} role="status" aria-live="polite">
      <span>{prologueBrand.first}<span className={styles.prologueSignal}>{prologueBrand.last}</span>{prologueBrand.title}</span>
      <h2>{phase==='failed'?l.unavailable:l.preparing}</h2>
      {phase==='loading'&&<div className={styles.prologueProgress}>
        <progress className={styles.prologueMeter} aria-label={l.download} value={loaded} max={ARIA_PROLOGUE.bytes} />
        <span aria-live="off">{progressText}</span>
      </div>}
      <p>{phase==='failed'?l.continueMsg:l.skipMsg}</p>
    </div>}
   <button type="button" className={styles.cinematicSkip} aria-label={phase==='failed'?l.continue:l.skip} onClick={finish}><span>{phase==='failed'?l.continue:controls[0]}</span></button>
   <div className={styles.cinematicControls}>
    {phase==='available'&&<>
      <button type="button" className={styles.cinematicIcon} aria-label={paused?l.play:l.pause} title={paused?l.play:l.pause} onClick={event=>{if(event.detail)event.currentTarget.blur();paused?tryPlay():video.current?.pause()}}>{paused?<Play size={18} aria-hidden="true"/>:<Pause size={18} aria-hidden="true"/>}</button>
      <button type="button" className={styles.cinematicIcon} aria-label={silent?controls[2]:controls[1]} title={silent?controls[2]:controls[1]} aria-pressed={silent} onClick={()=>setSilent(value=>!value)}>{silent?<VolumeX size={18} aria-hidden="true"/>:<Volume2 size={18} aria-hidden="true"/>}</button>
    </>}
    <PortalFullscreenButton compact className={styles.cinematicIcon}/>
   </div>
 </section>
}
