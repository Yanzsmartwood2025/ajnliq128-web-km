// Each vocal belongs to one fighter. The neutral arena foley is not a voice bank.
const jozielLegacyRoot='https://lumen-fall-official.vercel.app/Lumenfall-juego/assets/audio/characters/joziel/'
// 3 light + 2 medium + 2 strong + 1 fall + 1 KO + 3 efforts.
export const VOICE_CATALOG_FIGHTERS=Object.freeze(['aria','joziel','lore','nayla','beat'])
const authored=(id)=>Object.freeze(Object.fromEntries(Object.entries({
  light:['hurt-'+id,'hurt-'+id+'-light-2','hurt-'+id+'-light-3'],
  medium:['hurt-'+id+'-medium','hurt-'+id+'-medium-2'],
  strong:['hurt-'+id+'-strong','hurt-'+id+'-strong-2'],
  fall:['voice-'+id+'-fall'],
  ko:['voice-'+id+'-ko'],
  attack:[1,2,3].map(n=>'voice-'+id+'-attack-'+n)
}).map(([cue,ids])=>[cue,Object.freeze(ids)])))
export const FIGHTER_VOICE_CATALOGS=Object.freeze(Object.fromEntries(VOICE_CATALOG_FIGHTERS.map(id=>[id,authored(id)])))
export const CATALOG_VOICE_IDS=Object.freeze(Object.values(FIGHTER_VOICE_CATALOGS).flatMap(bank=>Object.values(bank).flat()))
const own=(normal,strong=null,options={})=>Object.freeze({
  normal,strong,hold:options.hold??.55,repeat:options.repeat??1.10,
  actions:Object.freeze(options.actions??{})
})
export const FIGHTER_VOICE_BANKS=Object.freeze({
  aria:own('hurt-aria','hurt-aria-strong',{hold:.61,repeat:1.21}),
  lore:own('hurt-lore','hurt-lore-strong',{hold:.67,repeat:1.34}),
  nayla:own('hurt-nayla','hurt-nayla-strong',{hold:.72,repeat:1.34}),
  joziel:own('hurt-joziel',null,{actions:{
    attack:jozielLegacyRoot+'attack_voice.mp3',
    jump:jozielLegacyRoot+'jump.mp3',
    startCharge:'./audio/charge-voice-held.mp3',
    release:'./audio/charge-voice-release.mp3'
  }}),
  black:own('hurt-black'),
  beat:own('hurt-beat')
})
export const voiceBank=fighter=>Object.hasOwn(FIGHTER_VOICE_BANKS,fighter)?FIGHTER_VOICE_BANKS[fighter]:null
export function fighterVoiceUrl(fighter,cue){
  const actions=voiceBank(fighter)?.actions
  return actions&&Object.hasOwn(actions,cue)?actions[cue]:null
}
export function fighterHurtId(fighter,strength){
  const bank=voiceBank(fighter)
  return bank?(strength>=.67&&bank.strong?bank.strong:bank.normal):null
}
// A low-status filler hurt never borrows somebody else's file. Even the
// optional fallback for a missing heavy clip comes from the same bank.
export function playableHurtIds(fighter,strength){
  const bank=voiceBank(fighter)
  const primary=fighterHurtId(fighter,strength)
  return !primary?[]:primary===bank.normal?[primary]:[primary,bank.normal]
}

export function fighterCuePool(fighter, cue, strength=.5){
  const bank=voiceBank(fighter)
  const catalog=Object.hasOwn(FIGHTER_VOICE_CATALOGS,fighter)?FIGHTER_VOICE_CATALOGS[fighter]:null
  if(!bank)return []
  if(cue==='attack'||cue==='fall')return catalog?.[cue]?[catalog[cue]]:[]
  if(!catalog)return cue==='ko'?[[bank.normal]]:playableHurtIds(fighter,strength).map(id=>[id])
  if(cue==='ko')return [catalog.ko,catalog.strong,catalog.medium,catalog.light]
  if(strength>=.67)return [catalog.strong,catalog.medium,catalog.light]
  if(strength>=.55)return [catalog.medium,catalog.light]
  return [catalog.light]
}

export const COMMON_NONVOCAL_ACTIONS=Object.freeze({
  jump:'spinShort', fire:'spinShort', steps:'landing', impact:'hit-heavy', hit:'hit-light'
})
export const JOZIEL_ONLY_NONVOCAL_ACTIONS=Object.freeze({
  fire:jozielLegacyRoot+'fireball_cast.mp3',
  steps:jozielLegacyRoot+'pasos-joziel.mp3'
})
