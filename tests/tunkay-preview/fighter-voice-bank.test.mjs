import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {FIGHTER_VOICE_BANKS, FIGHTER_VOICE_CATALOGS, CATALOG_VOICE_IDS, fighterCuePool, fighterHurtId, fighterVoiceUrl, playableHurtIds, COMMON_NONVOCAL_ACTIONS} from '../../public/tunkay/fighter-voice-bank.mjs'
import {createPowerVoice} from '../../public/tunkay/power-voice.mjs'

test('every named fighter owns explicit and distinct reaction files',()=>{
 const hashes=new Set()
 for(const [fighter,bank] of Object.entries(FIGHTER_VOICE_BANKS)){
  for(const sample of playableHurtIds(fighter,.9)){
   assert.match(sample,new RegExp('^hurt-'+fighter+'(?:-strong)?$'))
   const bytes=readFileSync(new URL('../../public/tunkay/audio/signature-modern/'+sample+'.mp3',import.meta.url))
   const sha=createHash('sha256').update(bytes).digest('hex')
   assert.equal(hashes.has(sha),false)
   hashes.add(sha)
  }
  if(fighter!=='joziel')for(const cue of ['jump','attack','release','startCharge'])
    assert.equal(fighterVoiceUrl(fighter,cue),null)
  assert.equal(fighterHurtId(fighter,.3),bank.normal)
 }
 assert.equal(hashes.size,9)
 assert.equal(COMMON_NONVOCAL_ACTIONS.jump,'spinShort')
 assert.equal(fighterHurtId('unknown',.8),null)
 assert.deepEqual(playableHurtIds('constructor',.9),[])
})

test('approved Lore short and new strong recordings preserved byte-for-byte',()=>{
 const hash=sample=>createHash('sha256').update(readFileSync(new URL('../../public/tunkay/audio/signature-modern/'+sample+'.mp3',import.meta.url))).digest('hex')
 assert.equal(hash('hurt-lore'),'81b7d52c4594fee042aa4c607ad13ce1e30481f1f996288b9a2d8647399fe305')
 assert.equal(hash('hurt-lore-strong'),'d72b909b425cf6a3116a1be515d6a1a812505d147e14f19bb7acba2f36f11f35')
})

test('Joziel shared-super mechanics do not grant another fighter her sustained voice',()=>{
 let requests=0
 const voices=createPowerVoice({context:()=>{requests++;return null},buffer:()=>null,destination:()=>null})
 for(const character of ['aria','lore','nayla','black','beat'])assert.equal(voices.sync({character}),false)
 assert.equal(requests,0)
 assert.equal(voices.sync({character:'joziel'}),false)
 assert.equal(requests,1)
})

test('12 production slots per active fighter and prepared Beat, none added for Black',()=>{
 assert.deepEqual(Object.keys(FIGHTER_VOICE_CATALOGS),['aria','joziel','lore','nayla','beat'])
 assert.equal(new Set(CATALOG_VOICE_IDS).size,60)
 for(const [who,bank] of Object.entries(FIGHTER_VOICE_CATALOGS)){
  assert.deepEqual(Object.values(bank).map(a=>a.length),[3,2,2,1,1,3])
  for(const name of Object.values(bank).flat())assert.match(name,new RegExp('^(hurt|voice)-'+who+'(?:-|$)'))
 }
 assert.deepEqual(fighterCuePool('black','fall'),[])
 assert.deepEqual(fighterCuePool('black','attack'),[])
 assert.deepEqual(fighterCuePool('black','ko'),[['hurt-black']])
 assert.deepEqual(fighterCuePool('lore','hurt',.6),[FIGHTER_VOICE_CATALOGS.lore.medium,FIGHTER_VOICE_CATALOGS.lore.light])
 assert.deepEqual(fighterCuePool('lore','fall'),[['voice-lore-fall']])
 assert.deepEqual(fighterCuePool('lore','ko')[0],['voice-lore-ko'])
})
