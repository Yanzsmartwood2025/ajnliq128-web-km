import {fighterStories} from './fighter-stories.mjs'
import {decorateFader} from './fuego-dials.mjs?v=1'
import {safeTournamentLevels,tournamentGain,tournamentMixLimits} from './tournament-mixer.mjs?v=fuego-live-dupla-1'
import {concertAdRequest,createConcertAdQueue} from './tournament-facebook.mjs?v=fuego-facebook-2'
import {FUEGO_COMMENTATORS,TOURNAMENT_VOICES,tournamentVoice} from './tournament-voices.mjs?v=fuego-live-dupla-1'
import {createTournamentFeed} from './tournament-feed.mjs?v=torneo-1'
import {createTournamentDirector} from './tournament-director.mjs?v=torneo-1'

const $=id=>document.getElementById(id)
const text=(node,value)=>{if(node.textContent!==value)node.textContent=value}
const name=(v,fallback)=>typeof v==='string'&&v.trim()?v.trim():fallback
const plain=(v,n)=>String(v??'').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,n)
const uiNumber=(form,key)=>Number(form.elements.namedItem(key)?.value)||0

export function mountTournament({prime,beginFight,pauseFight,finish,getMatchNames,getRounds,previewComment,setGameGain=()=>{},previewAudio=()=>{},audioContext=()=>null,canOperate=()=>false}){
  const home=$('prepare-tournament'), start=$('confirm-tournament'), form=$('tournament-form')
  const dialog=$('tournament-options'), overlay=$('tournament-overlay'), title=$('tournament-title'), line=$('tournament-line')
  const countdown=$('tournament-countdown'), badge=$('tournament-badge'), ad=$('tournament-ad-video')
  const controls=$('tournament-operator'), skip=$('tournament-skip'), comment=$('tournament-comment-display')
  const caption=$('tournament-caption'), captionSpeaker=$('tournament-speaker'), captionLine=$('tournament-caption-line')
  const adInput=form.elements.namedItem('adFile')
  const narration=form.elements.namedItem('voice')
  narration.replaceChildren(new Option('Gemini + Deepgram','concert'),new Option('Solo subtítulos','caption'))
  let levels=safeTournamentLevels()
  try{levels=safeTournamentLevels(JSON.parse(localStorage.getItem('fuego-live-levels-v1')))}catch{}
  let narrationNodes=null
  const mixerPanels=[]
  function refreshMixer(){
    if(canOperate()&&director.getState().active)setGameGain(tournamentGain(levels,'game'))
    ad.volume=Math.min(1,tournamentGain(levels,'ads'))
    if(narrationNodes){
      const {gain,context}=narrationNodes
      gain.gain.setTargetAtTime(1.5*tournamentGain(levels,'voice'),context.currentTime,.025)
    }else if(voiceAudio)voiceAudio.volume=Math.min(1,tournamentGain(levels,'voice'))
    for(const entries of mixerPanels)for(const [channel,input,sync] of entries){
      input.value=String(levels[channel]);sync()
    }
  }
  function mixerPanel(host){
    if(!host)return
    const entries=Object.entries({master:'Volumen general',voice:'Comentaristas',game:'Juego',ads:'Publicidad'}).map(([channel,label])=>{
      const field=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output')
      field.textContent=label+' ';input.type='range';input.min='0';input.max=String(tournamentMixLimits[channel])
      input.value=String(levels[channel]);value.value=levels[channel]+'%'
      field.append(input,value);host.append(field)
      input.addEventListener('input',()=>{
        levels=safeTournamentLevels({...levels,[channel]:Number(input.value)})
        try{localStorage.setItem('fuego-live-levels-v1',JSON.stringify(levels))}catch{}
        refreshMixer()
      })
      return [channel,input,decorateFader(input,value)]
    })
    mixerPanels.push(entries)
  }
  mixerPanel($('tournament-mixer-setup'));mixerPanel($('tournament-mixer-live'))
  const voiceSettings=document.createElement('fieldset')
  voiceSettings.className='tournament-voice-settings'
  const voiceLegend=document.createElement('legend')
  voiceLegend.textContent='Comentaristas del Modo Live'
  voiceSettings.append(voiceLegend)
  const voiceControls=['maia','noa'].map((part,index)=>{
    const label=document.createElement('label')
    label.textContent='Voz '+(index+1)
    const select=document.createElement('select')
    select.name=part+'Voice'
    for(const [gender,title] of [['female','Voces femeninas'],['male','Voces masculinas']]){
      const group=document.createElement('optgroup')
      group.label=title
      for(const voice of TOURNAMENT_VOICES.filter(row=>row.group===gender)){
        const alias=voice.id===FUEGO_COMMENTATORS[part].voice?FUEGO_COMMENTATORS[part].name+' · ':''
        group.append(new Option(alias+voice.label,voice.id))
      }
      select.append(group)
    }
    select.value=FUEGO_COMMENTATORS[part].voice
    label.append(select)
    const button=document.createElement('button')
    button.type='button'
    button.textContent='Probar voz de '+FUEGO_COMMENTATORS[part].name
    label.append(button)
    voiceSettings.append(label)
    return {part,select,button}
  })
  const voiceStatus=document.createElement('p')
  voiceStatus.setAttribute('role','status')
  voiceSettings.append(voiceStatus)
  narration.closest('fieldset').after(voiceSettings)
  const selectedVoice=({part,select})=>tournamentVoice(select.value)??tournamentVoice(FUEGO_COMMENTATORS[part].voice)
  const voiceName=who=>{
    const control=voiceControls[who]
    return FUEGO_COMMENTATORS[control.part].name
  }
  function syncVoiceSettings(){
    voiceSettings.hidden=narration.value!=='concert'
    text(voiceStatus,'Escucha una muestra antes de empezar. Si Deepgram no responde, el torneo sigue con subtítulos.')
  }
  const feed=createTournamentFeed()
  const commentForm=$('tournament-comment-form')
  let raf=0,last=0,objectUrl='',activeAd=null,voiceMode='concert',speaker=0,spokenAt=-Infinity,captionTimer,commentTimer
  let lineup=['Joziel','Aria'], clockPhase='',selected=false,pausedByOperator=false
  let voiceRequest=0, voicePending=false, voiceAudio=null, voiceObjectUrl='', adStartTimer, favorite
  const fighterId=value=>{
    const id=plain(value,20).toLowerCase()
    return ['aria','joziel','black','nayla','lore'].includes(id)?id:undefined
  }
  function stopClip(){
    if(voiceAudio)voiceAudio.pause()
    if(narrationNodes){
      for(const node of narrationNodes.nodes)node.disconnect()
      narrationNodes=null
    }
    voiceAudio=null
    if(voiceObjectUrl){URL.revokeObjectURL(voiceObjectUrl);voiceObjectUrl=''}
  }
  let publicIntro=true, roundVoiceHeld=false
  const adSound=$('tournament-ad-sound'),adChannel=$('tournament-ad-channel')
  let autoFacebook=false,pendingConcertAd=null,waitingForFacebook=false
  const queue=createConcertAdQueue({video:ad,
    onMuted:muted=>{adSound.hidden=!muted},
    onClip:clip=>{text(adChannel,'Facebook · '+(clip.channel==='Aria'?'Ariaoficial':'Joziel'));adChannel.hidden=false},
    onComplete:()=>{waitingForFacebook=false;director.adEnded(activeAd??undefined)},
    onUnavailable:()=>{waitingForFacebook=false;adChannel.hidden=true;text(title,'Volvemos enseguida');text(line,'No cargó la publicidad de Facebook. La próxima pelea sigue al terminar la pausa.')}
  })
  adSound.onclick=()=>queue.unmute()
  let narrationSession
  const voiceSourceLabel=({source,reason,memory})=>{
    const explanation={quota:'cuota temporal de Gemini',cooldown:'Gemini en espera',timeout:'Gemini tardó',repeat:'frase repetida descartada',invalid:'respuesta no válida',provider:'Gemini no respondió',unconfigured:'Gemini no configurado',fixed:'dato del combate'}
    const origin=source==='gemini'?'Gemini + Deepgram (frase nueva)':'Guion + Deepgram'+(Object.hasOwn(explanation,reason)?' ('+explanation[reason]+')':'')
    return origin+(memory==='supabase'?' · memoria Supabase':memory==='local'?' · memoria temporal':'')
  }

  function hidePlayer(){
    waitingForFacebook=false;queue.stop();adSound.hidden=true;adChannel.hidden=true;pendingConcertAd=null
    clearTimeout(adStartTimer)
    activeAd=null
    ad.onended=ad.onerror=null
    ad.pause();ad.hidden=true
    if(ad.hasAttribute('src')){ad.removeAttribute('src');ad.load()}
  }
  function stopVoice(){
    voiceRequest++
    voicePending=false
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
  function concertVoice(facts,who,{preview=false}={}){
    if(!canOperate()||window.parent===window||!facts.cue)return
    const generation=++voiceRequest
    voicePending=true
    const bus=new MessageChannel()
    let finished=false
    const timer=setTimeout(()=>complete(null),13200)
    const fail=()=>{text(voiceStatus,'No llegó audio de Deepgram. Revisa la configuración de voz.')}
    function complete(response){
      if(finished)return
      finished=true
      clearTimeout(timer);bus.port1.close()
      if(generation!==voiceRequest)return
      voicePending=false
      if(!canOperate()||(preview?!dialog.open:!director.getState().active||pausedByOperator))return
      if(!response?.ok||!(response.audio instanceof ArrayBuffer)||response.audio.byteLength===0||typeof response.mime!=='string'){
        if(preview)fail()
        else {caption.dataset.voice='unavailable';caption.title='Deepgram no disponible · mostrando subtítulos'}
        return
      }
      stopClip()
      voiceObjectUrl=URL.createObjectURL(new Blob([response.audio],{type:response.mime}))
      const clip=voiceAudio=new Audio(voiceObjectUrl)
      const context=audioContext()
      if(context?.state==='running'){
        try {
          const source=context.createMediaElementSource(clip),compressor=context.createDynamicsCompressor(),gain=context.createGain(),limiter=context.createDynamicsCompressor()
          compressor.threshold.value=-24;compressor.knee.value=18;compressor.ratio.value=3
          limiter.threshold.value=-7;limiter.knee.value=6;limiter.ratio.value=16
          gain.gain.value=1.5*tournamentGain(levels,'voice')
          source.connect(compressor).connect(gain).connect(limiter).connect(context.destination)
          narrationNodes={context,gain,nodes:[source,compressor,gain,limiter]}
        }catch{/* Fallback to the element volume without Web Audio. */}
      }
      refreshMixer()
      clip.onended=()=>{if(voiceAudio===clip)stopClip()}
      const failedPlayback=()=>{
        if(voiceAudio!==clip)return
        stopClip()
        if(generation===voiceRequest&&preview)text(voiceStatus,'Llegó audio de Deepgram, pero este navegador no lo pudo reproducir.')
      }
      clip.onerror=failedPlayback
      void clip.play().then(()=>{
        if(generation!==voiceRequest)return
        caption.dataset.voice=response.source==='gemini'?'gemini':'script'
        caption.title=voiceSourceLabel(response)
        if(!preview&&!caption.hidden&&response.spoken)text(captionLine,plain(response.spoken,180))
        if(preview)text(voiceStatus,'Reproduciendo '+voiceName(who)+' · '+voiceSourceLabel(response))
      }).catch(failedPlayback)
    }
    const control=voiceControls[who]
    bus.port1.onmessage=event=>complete(event.data)
    window.parent.postMessage({type:'TUNKAY_TOURNAMENT_VOICE',facts:{
      speaker:control.part,voice:selectedVoice(control).id,cue:facts.cue,
      fighter:fighterId(facts.fighter),opponent:fighterId(facts.opponent),
      hp:Number.isFinite(facts.hp)?Math.round(facts.hp):undefined,
      session:preview?undefined:narrationSession,
      eventId:(!preview&&narrationSession)?crypto.randomUUID():undefined,
    }},location.origin,[bus.port2])
  }
  narration.addEventListener('change',()=>{stopVoice();syncVoiceSettings()})
  dialog.addEventListener('close',()=>{if(!director.getState().active)stopVoice()})
  voiceControls.forEach(({button,select},who)=>{
    button.onclick=()=>{
      if(!canOperate()||!dialog.open||narration.value!=='concert')return
      previewAudio()
      stopVoice()
      text(voiceStatus,'Preparando una muestra de '+voiceName(who)+'…')
      concertVoice({cue:'sample'},who,{preview:true})
    }
    select.addEventListener('change',()=>{stopVoice();syncVoiceSettings()})
  })
  syncVoiceSettings()
  function say(message,{priority=false,quiet=false,...facts}={}){
    if(!message||!canOperate())return
    const time=performance.now()
    if(!priority&&time-spokenAt<6900)return
    if(!priority&&(voiceAudio||voicePending))return
    if(priority)stopVoice()
    const who=speaker++%2
    spokenAt=time
    clearTimeout(captionTimer)
    text(captionSpeaker,voiceName(who));text(captionLine,message)
    caption.hidden=false
    captionTimer=setTimeout(()=>{caption.hidden=true},Math.max(4300,message.length*52))
    if(!quiet&&!roundVoiceHeld&&voiceMode==='concert')concertVoice(facts,who)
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
  function showStory(){
    const fighter=lineup.map(value=>String(value).toLowerCase()).find(id=>Object.hasOwn(fighterStories,id))
    if(!fighter){unveil('transition','Siguiente combate','Los luchadores vuelven a sus posiciones.');return}
    unveil('transition','La Flama Blanca · '+fighter.toUpperCase(),fighterStories[fighter])
    say(fighterStories[fighter],{priority:true,cue:'retrato',fighter})
  }
  function onEvent(event){
    document.dispatchEvent(new CustomEvent('tunkay-tournament-cue',{detail:event}))
    switch(event.type){
      case 'intro':
        if(publicIntro)unveil('intro','Fuego','La arena despierta. Aún no conoces a todos los que cruzarán sus puertas.')
        else unveil('intro','Fuego','El combate está por comenzar.')
        controls.hidden=false
        say('Algo se mueve al otro lado de la arena. Bienvenidos al torneo Fuego.',{priority:true,cue:'intro'})
        break
      case 'countdown':
        if(event.phase==='transition'&&clockPhase!=='transition'){
          pauseFight()
          showStory()
        }
        if(clockPhase===event.phase)text(countdown,String(event.seconds??''))
        break
      case 'fight-start':
        hidePlayer();overlay.hidden=true;skip.hidden=true;clockPhase=''
        lineup=getMatchNames()
        text(badge,'FUEGO · COMBATE '+event.number)
        controls.hidden=false
        beginFight(event)
        say('En la arena: '+lineup.join(' contra ')+'.',{priority:true,quiet:true,cue:'fight',fighter:lineup[0],opponent:lineup[1]})
        break
      case 'lead': {
        const lead=lineup[event.fighter]
        if(typeof lead==='string')say(lead+' toma la ventaja, pero todavía queda pelea.',{cue:'lead',fighter:lead,opponent:lineup[1-event.fighter],hp:event.hp?.[event.fighter]})
        break
      }
      case 'damage': {
        const subject=typeof event.fighter==='number'?lineup[event.fighter]:event.name??event.fighter
        const hp=event.hp?.[event.fighter]
        if(typeof subject==='string'&&hp>0&&hp<=35)say(subject+' está en peligro. Le queda poca vida.',{cue:'hurt',fighter:subject,hp})
        break
      }
      case 'favorite':
        if(lineup[event.fighter])say(lineup[event.fighter]+', el favorito elegido para esta pelea, se mantiene al frente.',{cue:'lead',fighter:lineup[event.fighter],opponent:lineup[1-event.fighter]})
        break
      case 'round-end':
        if(event.winner==='draw')say('Ronda en empate.',{cue:'draw',quiet:true})
        else if(Number.isInteger(event.winner)&&lineup[event.winner])say(lineup[event.winner]+' se lleva la ronda.',{cue:'round-win',quiet:true,fighter:lineup[event.winner]})
        break
      case 'match-end':
        if(autoFacebook&&event.adPending&&(!director.getState().settings.maxMatches||director.getState().completedMatches<director.getState().settings.maxMatches))
          pendingConcertAd=concertAdRequest({action:'reserve'})
        say(event.winner==='draw'?'Este combate termina en empate.':
          name(lineup[event.winner],'El marcador')+(event.winner===0||event.winner===1?' gana este combate.':' cierra el combate.'),{priority:true,quiet:true,cue:event.winner==='draw'?'draw':'win',fighter:lineup[event.winner]})
        break
      case 'ad-start': {
        pauseFight()
        const played=mediaFor(event.url??event.adUrl??director.getState().settings.adUrl)
        const usingConcert=autoFacebook&&!played
        waitingForFacebook=usingConcert
        activeAd=event.adId??null
        unveil('ad',(played||usingConcert)?'Pausa publicitaria':'Volvemos enseguida',(played||usingConcert)?'El torneo continúa al regresar.':'El siguiente combate se está preparando.')
        skip.hidden=false
        say((played||usingConcert)?'Hacemos una pausa publicitaria. Enseguida continúa el torneo.':'Una pausa breve. Enseguida volvemos a la arena.',
          {priority:true,cue:'ads'})
        if(usingConcert){
          const id=activeAd
          const pending=pendingConcertAd??concertAdRequest({action:'reserve'})
          pendingConcertAd=null
          const latest=performance.now()+4500
          const start=data=>{
            if(activeAd!==id||director.getState().phase!=='ad')return
            if(!data?.ok||!Array.isArray(data.clips)||!data.clips.length){waitingForFacebook=false;text(title,'Volvemos enseguida');text(line,'No se pudieron cargar videos de Facebook. La siguiente pelea sigue al terminar la pausa.');return}
            if(!pausedByOperator&&(voiceAudio||voicePending)&&performance.now()<latest){
              adStartTimer=setTimeout(()=>start(data),100);return
            }
            stopVoice()
            queue.pause(pausedByOperator)
            queue.start(data.clips)
          }
          const delay=Math.min(1200,Math.max(0,(event.seconds??30)*1000-1400))
          adStartTimer=setTimeout(()=>void pending.then(start),delay)
        }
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
          showStory()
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
        setGameGain(1)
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
    if(!document.hidden&&!pausedByOperator&&!(director.getState().phase==='ad'&&waitingForFacebook))director.advance(dt)
    const state=director.getState()
    if(state.phase==='ad'&&ad.hidden)text(countdown,waitingForFacebook?'':String(Math.ceil(state.remaining)))
    if(state.active)raf=requestAnimationFrame(pulse)
  }
  function menu(){
    if(!selected||!canOperate())return
    syncVoiceSettings()
    lineup=getMatchNames()
    text($('tournament-matchup'),lineup.join(' vs. '))
    form.elements.namedItem('rounds').value=String(getRounds())
    dialog.showModal()
  }
  form.addEventListener('submit',event=>{
    event.preventDefault()
    if(!selected||!canOperate()||director.getState().active)return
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
    autoFacebook=liveAd&&!file&&!url&&form.elements.namedItem('concertFacebookAds').checked
    voiceMode=form.elements.namedItem('voice').value
    narrationSession=typeof crypto.randomUUID==='function'?crypto.randomUUID():undefined
    speaker=0;spokenAt=-Infinity;publicIntro=form.elements.namedItem('openingStyle').checked
    pausedByOperator=false
    roundVoiceHeld=false
    text($('tournament-pause'),'Pausar')
    const chosenFavorite=form.elements.namedItem('favorite').value
    favorite=chosenFavorite===''?undefined:Number(chosenFavorite)
    const settings={
      introSeconds:uiNumber(form,'intro'),roundSeconds:uiNumber(form,'seconds'),rounds:uiNumber(form,'rounds'),
      adEveryMatches:mode==='time'?0:mode==='off'?0:uiNumber(form,'adMatches'),
      adEveryMinutes:mode==='matches'?0:mode==='off'?0:uiNumber(form,'adMinutes'),
      adSeconds:uiNumber(form,'adSeconds'),adUrl:liveAd?objectUrl||mediaFor(url):'',
      transitionSeconds:10,maxMatches:uiNumber(form,'matches'),
    }
    stopVoice()
    dialog.close()
    prime()
    director.start(settings)
    refreshMixer()
    if(!raf){last=0;raf=requestAnimationFrame(pulse)}
  })
  $('tournament-cancel').onclick=()=>dialog.close()
  $('tournament-stop').onclick=()=>director.stop()
  $('tournament-pause').onclick=()=>{
    if(!director.getState().active)return
    pausedByOperator=!pausedByOperator
    const control=$('tournament-pause')
    text(control,pausedByOperator?'Continuar':'Pausar')
    queue.pause(pausedByOperator)
    if(pausedByOperator){ad.pause();stopVoice()}
    else if(activeAd&&!ad.hidden&&!autoFacebook)void ad.play().catch(()=>{})
    pauseFight(pausedByOperator||director.getState().phase!=='fight')
  }
  skip.onclick=nextPhase
  start.onclick=menu
  function presentComment(displayName,message){
    if(!director.getState().active||!canOperate())return false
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
    holdRoundVoice(held){roundVoiceHeld=Boolean(held);if(roundVoiceHeld)stopVoice()},
    presentComment,
  }
}
