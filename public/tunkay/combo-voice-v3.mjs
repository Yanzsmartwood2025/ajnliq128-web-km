import { COMBO_V3_CATALOG } from './combo-voice-catalog-v3.mjs?v=fuego-voices-v3-1'

export const COMBO_V3_BASE='https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/fuego/audios/combate/v3/'
export const COMBO_V3_EVENTS=Object.freeze({
  aria:Object.freeze(['combo-binary-gather','combo-portal-finish']),
  joziel:Object.freeze(['combo-final-cry','combo-spiral-finish','combo-overload-expel','combo-blue-shot','combo-blue-inferno'])
})
export function comboVoiceKey(id,locale,event,catalog=COMBO_V3_CATALOG){
  if(!['es','en','ja'].includes(locale)||!COMBO_V3_EVENTS[id]?.includes(event))return null
  const key=id+'/'+locale+'/'+event+'.mp3'
  const ms=Object.hasOwn(catalog,key)?catalog[key]:null
  return Number.isFinite(ms)&&ms>=120&&ms<=2200 ? key : null
}
export function comboVoiceCue(e){
  if(!e||e.blocked||e.contact?.kind==='guard'||!['aria','joziel'].includes(e.character))return null
  const isHit=e.hit===true&&e.damage>0&&['power-start','power-beat'].includes(e.kind)
  if(e.character==='aria'){
    if(e.kind==='power-beat'&&e.variant==='charged'&&e.cue==='aria-binary-gather')return {line:'combo-binary-gather'}
    if(!isHit)return null
    if(e.cue==='aria-portal-burst'&&e.index===1)return {line:'combo-portal-finish',effort:.76}
    if(e.cue==='aria-jab'||e.cue==='aria-heavy-kick'||(e.cue==='aria-braid-aerial'&&e.index===0))return {effort:e.cue==='aria-jab'?.42:.78}
    return null
  }
  if(!isHit)return null
  if(e.cue==='blue-pillar')return {line:'combo-final-cry',effort:.76}
  if(e.cue==='spiral-air-first')return {line:'combo-spiral-finish',effort:.76}
  if(e.cue==='overload-energy-1')return {line:'combo-overload-expel',effort:.76}
  if(e.cue==='blue-inferno-rain'&&e.index===0)return {line:'combo-blue-inferno'}
  if(e.cue==='ladder-axe')return {effort:.73}
  if(e.cue==='ladder-hook'||e.cue==='uppercut')return {effort:.72,state:'melee-uppercut'}
  return null
}
export const comboVoiceDuration=(key,catalog=COMBO_V3_CATALOG)=>catalog[key]

export function createComboProjectileVoice(){
  const seen=new WeakSet()
  return function consume(shots,fighters){
    const out=[]
    for(const shot of shots??[]){
      if(!shot||typeof shot!=='object'||shot.drop||seen.has(shot))continue
      seen.add(shot)
      const i=shot.owner,id=fighters?.[i]
      if(id==='aria'&&shot.binary)out.push({i,cue:'shot'})
      if(id==='joziel'&&(shot.blueFire||shot.layered))out.push({i,line:'combo-blue-shot'})
    }
    return out
  }
}
