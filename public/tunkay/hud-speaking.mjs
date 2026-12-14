import {mouthEnvelope} from './mouth-envelope.mjs'

export function mouthFrame(key,seconds){
  if(!Number.isFinite(seconds)||seconds<0)return 0
  return Number(mouthEnvelope[key]?.[Math.floor(seconds*25)]??0)
}
const assets={
  aria:['aria-hud-j1','aria-hud-j2'],
  joziel:['joziel-portrait','joziel-portrait']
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
    return {stack,portrait,layer,parts,index}
  })
  return function sync(match,voices,enabled){
    for(const {stack,portrait,layer,parts,index} of views){
      const asset=assets[stack.dataset.fighter]?.[index]
      if(asset&&asset!==layer.dataset.asset){
        layer.dataset.asset=asset
        parts.forEach(img=>img.src='./mouth-art/'+asset+'-'+img.dataset.pose+'.webp')
      }
      if(layer.style.filter!==portrait.style.filter)layer.style.filter=portrait.style.filter
      const sample=enabled&&asset?voices.playbackPosition(match,index):null
      const frame=sample?mouthFrame(sample.key,sample.seconds):0
      parts.forEach((img,j)=>{img.hidden=frame!==j+1})
    }
  }
}
