import {createTournamentFeed} from './tournament-feed.mjs?v=torneo-1'
import {createTournamentDirector} from './tournament-director.mjs?v=torneo-1'

const $=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const name=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim():fallback
const plain=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n)
const uiNumber=(form,key)=>Number(form.elements.namedItem(key)?.value)||0

export function mountTournament({prime,beginFight,pauseFight,finish,getMatchNames,getRounds,previewComment}){
  const home=$('prepare-tournament'), start=$('confirm-tournament'), form=$('tournament-form')
  const dialog=$('tournament-options'), overlay=$('tournament-overlay'), title=$('tournament-title'), line=$('tournament-line')
  const countdown=$('tournament-countdown'), badge=$('tournament-badge'), ad=$('tournament-ad-video')
  const controls=$('tournament-operator'), skip=$('tournament-skip'), comment=$('tournament-comment-display')
  const caption=$('tournament-caption'), captionSpeaker=$('tournament-speaker'), captionLine=$('tournament-caption-line')
  const adInput=form.elements.namedItem('adFile')
  const feed=createTournamentFeed()
  const commentForm=$('tournament-comment-form')
  let raf=0,last=0,objectUrl='',activeAd=null,voiceMode='local',speaker=0,spokenAt=-Infinity,captionTimer,commentTimer
  let lineup=['Joziel','Aria'], clockPhase='',selected=false,pausedByOperator=false
  let voiceRequest=0, voiceAudio=null, voiceObjectUrl='', adStartTimer, favorite
  const fighterId=value=>plain(value,20).toLowerCase()
  function stopClip(){
    if(voiceAudio)voiceAudio.pause()
    voiceAudio=null
    if(voiceObjectUrl){URL.revokeObjectURL(voiceObjectUrl);voiceObjectUrl=''}
  }
  let publicIntro=true

  function hidePlayer(){
    clearTimeout(adStartTimer)
    activeAd=null
    ad.onended=ad.onerror=null
    ad.pause();ad.hidden=true
    if(ad.hasAttribute('src')){ad.removeAttribute('src');ad.load()}
  }
  function stopVoice(){
    globalThis.speechSynthesis?.cancel()
    voiceRequest++
    stopClip()
  }
  function unveil(kind,label,description){
    overlay.dataset.phase=kind
    text(title,label)
    text(line,description)
    text(countdown,'')
    overlay.hidden=false
    clockPhase=kind
  }
  function localVoice(message,who){
    if(!globalThis.speechSynthesis||typeof SpeechSynthesisUtterance!=='function')return
    const api=globalThis.speechSynthesis
    const list=api.getVoices().filter(v=>/^es([_-]|$)/i.test(v.lang))
    const preferred=[...list].sort((a,b)=>Number(b.localService)-Number(a.localService))
    const audio=new SpeechSynthesisUtterance(message)
    audio.lang=preferred[0]?.lang??'es-EC'
    if(preferred.length)audio.voice=preferred[who%preferred.length]
    audio.rate=who?.99:.90;audio.pitch=who?1.15:.92
    api.speak(audio)
  }
  function concertVoice(facts,message,who){
    if(window.parent===window||!facts.cue||facts.cue==='hurt'&&!(facts.hp>0&&facts.hp<=35)){localVoice(message,who);return}
    const generation=++voiceRequest
    const bus=new MessageChannel()
    const timer=setTimeout(()=>complete(null),4900)
    function complete(response){
      clearTimeout(timer);bus.port1.close()
      if(generation!==voiceRequest||!director.getState().active||pausedByOperator)return
      if(!response?.ok||!(response.audio instanceof ArrayBuffer)||typeof response.mime!=='string'){
        localVoice(message,who);return
      }
      stopClip()
      voiceObjectUrl=URL.createObjectURL(new Blob([response.audio],{type:response.mime}))
      const clip=voiceAudio=new Audio(voiceObjectUrl)
      clip.onended=()=>{if(voiceAudio===clip)stopClip()}
      void clip.play().catch(()=>{
        if(voiceAudio!==clip)return
        stopClip()
        if(generation===voiceRequest)localVoice(message,who)
      })
    }
    bus.port1.onmessage=event=>complete(event.data)
    window.parent.postMessage({type:'TUNKAY_TOURNAMENT_VOICE',facts:{
      speaker:who?'noa':'maia',cue:facts.cue,
      fighter:fighterId(facts.fighter),opponent:fighterId(facts.opponent),
      hp:Number.isFinite(facts.hp)?Math.round(facts.hp):undefined,
    }},location.origin,[bus.port2])
  }
  function say(message,{priority=false,quiet=false,...facts}={}){
    if(!message)return
    const time=performance.now()
    if(!priority&&time-spokenAt<6900)return
    if(!priority&&(voiceAudio||globalThis.speechSynthesis?.speaking))return
    if(priority)stopVoice()
    const who=speaker++%2
    spokenAt=time
    clearTimeout(captionTimer)
    text(captionSpeaker,who?'Noa':'Maia');text(captionLine,message)
    caption.hidden=false
    captionTimer=setTimeout(()=>{caption.hidden=true},Math.max(4300,message.length*52))
    if(!quiet&&voiceMode==='local')localVoice(message,who)
    if(!quiet&&voiceMode==='concert')concertVoice(facts,message,who)
  }
  function mediaFor(url){
    if(typeof url!=='string'||!url)return ''
    if(url===objectUrl)return url
    try {
      const src=new URL(url,location.href)
      if(src.username||src.password)return ''
      if(src.origin===location.origin&&/\.(mp4|webm|m4v)$/i.test(src.pathname))return src.href
      return src.protocol==='https:'&&/\.(mp4|webm|m4v)$/i.test(src.pathname)?src.href:''
    }catch{return ''}
  }
  function nextPhase(){
    if(!director.getState().active)return
    if(director.getState().phase==='ad')director.skipAd()
  }
  function onEvent(event){
    document.dispatchEvent(new CustomEvent('tunkay-tournament-cue',{detail:event}))
    switch(event.type){
      case 'intro':
        if(publicIntro)unveil('intro','La Flama Blanca','La arena despierta. Aún no conoces a todos los que cruzarán sus puertas.')
        else unveil('intro','La Flama Blanca','El combate está por comenzar.')
        controls.hidden=false
        say('Algo se mueve al otro lado de la arena. Bienvenidos al torneo de La Flama Blanca.',{priority:true,cue:'intro'})
        break
      case 'countdown':
        if(event.phase==='transition'&&clockPhase!=='transition'){
          pauseFight()
          unveil('transition','Siguiente combate','Los luchadores vuelven a sus posiciones.')
        }
        if(clockPhase===event.phase)text(countdown,String(event.seconds??''))
        break
      case 'fight-start':
        hidePlayer();overlay.hidden=true;skip.hidden=true;clockPhase=''
        lineup=getMatchNames()
        text(badge,'TORNEO · COMBATE '+event.number)
        controls.hidden=false
        beginFight(event)
        say('En la arena: '+lineup.join(' contra ')+'. Que comience el combate.',{priority:publicIntro===false||event.number>1,cue:'fight',fighter:lineup[0],opponent:lineup[1]})
        break
      case 'lead': {
        const lead=lineup[event.fighter]
        if(typeof lead==='string')say(lead+' toma la ventaja, pero todavía queda pelea.',{cue:'lead',fighter:lead,opponent:lineup[1-event.fighter],hp:event.hp?.[event.fighter]})
        break
      }
      case 'damage': {
        const subject=typeof event.fighter==='number'?lineup[event.fighter]:event.name??event.fighter
        if(typeof subject==='string')say(subject+' acaba de recibir un golpe fuerte. Veamos cómo se recupera.',{cue:'hurt',fighter:subject,hp:event.hp?.[event.fighter]})
        break
      }
      case 'favorite':
        if(lineup[event.fighter])say(lineup[event.fighter]+', el favorito elegido para esta pelea, se mantiene al frente.',{cue:'lead',fighter:lineup[event.fighter],opponent:lineup[1-event.fighter]})
        break
      case 'round-end':
        if(event.winner==='draw')say('Ronda en empate.',{cue:'draw'})
        else if(Number.isInteger(event.winner))say(lineup[event.winner]+' se lleva la ronda.')
        break
      case 'match-end':
        say(event.winner==='draw'?'Este combate termina en empate.':
          name(lineup[event.winner],'El marcador')+(event.winner===0||event.winner===1?' gana este combate.':' cierra el combate.'),{priority:true,cue:event.winner==='draw'?'draw':'win',fighter:lineup[event.winner]})
        break
      case 'ad-start': {
        pauseFight()
        const played=mediaFor(event.url??event.adUrl??director.getState().settings.adUrl)
        activeAd=event.adId??null
        unveil('ad',played?'Pausa publicitaria':'Volvemos enseguida',played?'El torneo continúa al regresar.':'El siguiente combate se está preparando.')
        skip.hidden=false
        say(played?'Hacemos una pausa publicitaria. Enseguida continúa el torneo.':'Una pausa breve. Enseguida volvemos a la arena.',
          {priority:true,cue:'ads'})
        if(played){
          const id=activeAd
          // Allow the verbal handoff before the ad audio starts.
          adStartTimer=setTimeout(()=>{
            if(activeAd!==id||director.getState().phase!=='ad')return
            stopVoice()
            ad.hidden=false
            ad.onended=()=>director.adEnded(id??undefined)
            ad.onerror=()=>{hidePlayer();text(title,'Volvemos enseguida');text(line,'El video no cargó. La pelea continuará al terminar la pausa.')}
            ad.src=played
            if(!pausedByOperator)void ad.play().catch(()=>{hidePlayer();text(title,'Volvemos enseguida');text(line,'El video no pudo iniciar. La próxima pelea empieza al terminar la pausa.')})
          },Math.min(2300,Math.max(0,(event.seconds??30)*1000-1500)))
        }
        break
      }
      case 'ad-end':
        hidePlayer();skip.hidden=true
        unveil('transition','Regresamos a la arena','La siguiente pelea está por comenzar.')
        say('Ya regresamos. El torneo continúa y los luchadores se preparan.',{priority:true,cue:'return'})
        break
      case 'transition':
        if(overlay.hidden){
          pauseFight()
          unveil('transition','Siguiente combate','Los luchadores vuelven a sus posiciones.')
        }
        break
      case 'closed':
        controls.hidden=true;overlay.hidden=true;skip.hidden=true
        comment.hidden=true;caption.hidden=true
        feed.clear()
        commentForm.reset()
        clearTimeout(captionTimer);clearTimeout(commentTimer)
        hidePlayer();stopVoice()
        if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=''}
        finish(event)
        break
    }
  }
  const director=createTournamentDirector({onEvent})
  function pulse(now){
    raf=0
    if(!director.getState().active){last=0;return}
    const dt=last?Math.min(.1,(now-last)/1000):0
    last=now
    if(!document.hidden&&!pausedByOperator)director.advance(dt)
    const state=director.getState()
    if(state.phase==='ad'&&ad.hidden)text(countdown,String(Math.ceil(state.remaining)))
    if(state.active)raf=requestAnimationFrame(pulse)
  }
  function menu(){
    if(!selected)return
    lineup=getMatchNames()
    text($('tournament-matchup'),lineup.join(' vs. '))
    form.elements.namedItem('rounds').value=String(getRounds())
    dialog.showModal()
  }
  form.addEventListener('submit',event=>{
    event.preventDefault()
    if(!selected||director.getState().active)return
    const mode=form.elements.namedItem('adMode').value
    const file=adInput.files?.[0]
    const url=plain(form.elements.namedItem('adUrl').value,1024)
    const liveAd=mode!=='off'
    const hint=$('tournament-warning')
    if(liveAd&&file&&!/^video\/(mp4|webm|x-m4v)$/i.test(file.type)&&!/\.(mp4|webm|m4v)$/i.test(file.name)){
      text(hint,'Elige un video MP4 o WebM.');return
    }
    if(liveAd&&url&&!file&&!mediaFor(url)){
      text(hint,'Usa un enlace directo HTTPS a un MP4 o WebM. No una página de Facebook.');return
    }
    text(hint,'')
    if(objectUrl)URL.revokeObjectURL(objectUrl)
    objectUrl=liveAd&&file?URL.createObjectURL(file):''
    voiceMode=form.elements.namedItem('voice').value
    speaker=0;spokenAt=-Infinity;publicIntro=form.elements.namedItem('openingStyle').checked
    pausedByOperator=false
    text($('tournament-pause'),'Pausar')
    const chosenFavorite=form.elements.namedItem('favorite').value
    favorite=chosenFavorite===''?undefined:Number(chosenFavorite)
    const settings={
      introSeconds:uiNumber(form,'intro'),roundSeconds:uiNumber(form,'seconds'),rounds:uiNumber(form,'rounds'),
      adEveryMatches:mode==='time'?0:mode==='off'?0:uiNumber(form,'adMatches'),
      adEveryMinutes:mode==='matches'?0:mode==='off'?0:uiNumber(form,'adMinutes'),
      adSeconds:uiNumber(form,'adSeconds'),adUrl:liveAd?objectUrl||mediaFor(url):'',
      transitionSeconds:4,maxMatches:uiNumber(form,'matches'),
    }
    dialog.close()
    prime()
    director.start(settings)
    if(!raf){last=0;raf=requestAnimationFrame(pulse)}
  })
  $('tournament-cancel').onclick=()=>dialog.close()
  $('tournament-stop').onclick=()=>director.stop()
  $('tournament-pause').onclick=()=>{
    if(!director.getState().active)return
    pausedByOperator=!pausedByOperator
    const control=$('tournament-pause')
    text(control,pausedByOperator?'Continuar':'Pausar')
    if(pausedByOperator){ad.pause();stopVoice()}
    else if(activeAd&&!ad.hidden)void ad.play().catch(()=>{})
    pauseFight(pausedByOperator||director.getState().phase!=='fight')
  }
  skip.onclick=nextPhase
  start.onclick=menu
  function presentComment(displayName,message){
    if(!director.getState().active)return false
    const entry=feed.push({source:'manual',author:displayName,text:message})
    if(!entry)return false
    text(comment,entry.author+': '+entry.text)
    comment.hidden=false
    clearTimeout(commentTimer)
    commentTimer=setTimeout(()=>{comment.hidden=true},9500)
    previewComment?.()
    return true
  }
  commentForm.addEventListener('submit',event=>{
    event.preventDefault()
    if(!presentComment(commentForm.elements.namedItem('author').value,commentForm.elements.namedItem('message').value))return
    commentForm.reset()
    commentForm.closest('details')?.removeAttribute('open')
  })
  return {
    active:()=>director.getState().active,
    setAvailable(value){selected=Boolean(value);start.disabled=!selected},
    open:menu,
    fromIntro(){home.focus()},
    stop:()=>director.stop(),
    combatTick(dt,stats){director.combatTick(dt,{...stats,favorite})},
    roundEnd(result){director.roundEnd(result)},
    matchEnd(result){director.matchEnd(result)},
    presentComment,
  }
}
