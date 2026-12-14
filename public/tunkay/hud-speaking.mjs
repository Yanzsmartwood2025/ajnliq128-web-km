import {mouthEnvelope} from './mouth-envelope.mjs?v=fuego-voz-visible-1'

export function mouthFrame(key,seconds){
  if(!Number.isFinite(seconds)||seconds<0)return 0
  return Number(mouthEnvelope[key]?.[Math.floor(seconds*25)]??0)
}
const assets={
  aria:['aria-hud-j1','aria-hud-j2'],
  joziel:['joziel-portrait','joziel-portrait']
}
const featuredCues=new Set(['entry','ko','victory','combo','cross','portal','recovery','ladder','laugh','danger'])
const focusOrigin={'aria-hud-j1':'58% 48%','aria-hud-j2':'44% 49%','joziel-portrait':'56% 28%'}

function createFocus(hud,index){
  const el=document.createElement('span')
  el.className='hud-speech-focus'
  el.dataset.side=index?'right':'left'
  el.setAttribute('aria-hidden','true')
  el.hidden=true
  const photo=document.createElement('span')
  photo.className='hud-speech-photo'
  const imgs=['closed','soft','open'].map(pose=>{
    const img=document.createElement('img')
    img.alt=''
    img.dataset.pose=pose
    photo.append(img)
    return img
  })
  el.append(photo)
  hud.append(el)
  return {el,photo,imgs}
}

export function createHudSpeaking(hud){
  const views=Array.from(hud.querySelectorAll('.hud-portrait-stack'),(stack,index)=>{
    const portrait=stack.querySelector('.fighter-portrait')
    const layer=document.createElement('span')
    layer.className='hud-speaking'
    layer.setAttribute('aria-hidden','true')
    const parts=['soft','open'].map(pose=>{
      const el=document.createElement('img')
      el.alt='';el.hidden=true;el.dataset.pose=pose
      layer.append(el)
      return el
    })
    stack.insertBefore(layer,stack.querySelector('.hud-portrait-hit'))
    return {stack,portrait,layer,parts,index,focus:createFocus(hud,index)}
  })
  return function sync(match,voices,enabled,animated=true){
    for(const {stack,portrait,layer,parts,index,focus} of views){
      const asset=assets[stack.dataset.fighter]?.[index]
      if(asset&&asset!==layer.dataset.asset){
        layer.dataset.asset=asset
        parts.forEach(img=>img.src='./mouth-art/'+asset+'-'+img.dataset.pose+'.webp')
        focus.el.dataset.fighter=stack.dataset.fighter
        focus.photo.style.setProperty('--speech-origin',focusOrigin[asset])
        focus.imgs[0].src='./brand/'+asset+'.webp'
        focus.imgs[1].src=parts[0].src
        focus.imgs[2].src=parts[1].src
      }
      if(layer.style.filter!==portrait.style.filter)layer.style.filter=portrait.style.filter
      const sample=enabled&&asset?voices.playbackPosition(match,index):null
      const frame=sample&&animated?mouthFrame(sample.key,sample.seconds):0
      parts.forEach((img,j)=>{img.hidden=frame!==j+1})
      const cue=sample?voices.speakingCue(match,index):null
      const visible=Boolean(sample&&featuredCues.has(cue))
      focus.el.hidden=!visible
      if(visible){
        focus.el.dataset.cue=cue
        focus.el.dataset.mouth=String(frame)
        if(focus.photo.style.filter!==portrait.style.filter)focus.photo.style.filter=portrait.style.filter
        focus.imgs[1].hidden=frame!==1
        focus.imgs[2].hidden=frame!==2
      }
    }
  }
}
