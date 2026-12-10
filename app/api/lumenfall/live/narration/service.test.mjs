import test from 'node:test'
import assert from 'node:assert/strict'
import {allowedRelayVoice,resolveLumenNarration,voiceModelIds} from './contract.mjs'
import {makeLumenNarrationHandler} from './service.mjs'
import {requestDirectDeepgram} from '../../../tunkay/torneo/locucion/deepgram-direct.mjs'

const moduleCue={speaker:'build',locale:'es',voice:'aura-2-antonia-es',cue:'module',moduleId:'15'}
const request=(facts=moduleCue,headers={})=>new Request('https://lumenfall.invalid/api/lumenfall/live/narration',{
 method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof facts==='string'?facts:JSON.stringify(facts)
})
const audio=(contentType='audio/mpeg',extra={})=>new Response(new Uint8Array([73,68,51,33,25,19,0,55]),{
 headers:{'Content-Type':contentType,...extra}
})
const account=async()=>({ok:true,bearer:'opaque-operator-token'})
const defaults={settings:()=>({deepgramKey:'local-mock-key',geminiKey:'mock-gemini'}),authorize:account}
const normalizeHeaders=opts=>new Headers(opts.headers)

test('requires actual known rooms, no arbitrary text, and matching ES/EN voice allowlist',()=>{
 assert.match(resolveLumenNarration(moduleCue).variants[0],/cisterna/)
 assert.match(resolveLumenNarration({...moduleCue,locale:'en',voice:'aura-2-helena-en'}).variants[0],/cistern/)
 for(const facts of [{...moduleCue,moduleId:'21'},{...moduleCue,moduleId:15},{...moduleCue,text:'custom words'},
  {...moduleCue,cue:'intro'},{...moduleCue,locale:'en'},{...moduleCue,voice:'bad-es'},{...moduleCue,cue:'thanks'},
  {...moduleCue,speaker:'viewer'}])assert.equal(resolveLumenNarration(facts),null)
 assert.match(resolveLumenNarration({...moduleCue,speaker:'story',cue:'intro',moduleId:null}).variants[0],/desarrollo/)
 for(let i=1;i<=20;i++){
  const moduleId=String(i).padStart(2,'0')
  assert.ok(resolveLumenNarration({...moduleCue,moduleId}).variants[0])
  assert.ok(resolveLumenNarration({...moduleCue,moduleId,locale:'en',voice:'aura-2-helena-en'}).variants[0])
 }
 assert(voiceModelIds.includes('flux-sienna-en'))
 assert(allowedRelayVoice('aura-2-antonia-es'))
})

test('auth and validation occur before contacting providers',async()=>{
 let external=0
 const fetchAudio=async()=>{external++;return audio()}
 const denied=makeLumenNarrationHandler({...defaults,authorize:async()=>({ok:false,status:403}),fetchAudio})
 assert.equal((await denied(request())).status,403)
 const allowed=makeLumenNarrationHandler({...defaults,fetchAudio})
 assert.equal((await allowed(request({...moduleCue,text:'arbitrary'}))).status,400)
 assert.equal((await allowed(request('x'.repeat(410)))).status,413)
 assert.equal((await allowed(request(moduleCue,{'Content-Type':'text/plain'}))).status,415)
 assert.equal(external,0)
})

test('authorized bilingual request selects a curated variant through Gemini and returns actual provider buffer',async()=>{
 const calls=[]
 const handler=makeLumenNarrationHandler({...defaults,
  fetchGemini:async(url,opts)=>{
   assert.match(url,/gemini-3\.5-flash-lite:generateContent$/)
   assert.equal(normalizeHeaders(opts).get('x-goog-api-key'),'mock-gemini')
   return Response.json({candidates:[{content:{parts:[{text:'1'}]}}]})
  },
  fetchAudio:async(url,opts)=>{
   calls.push([new URL(url),opts])
   return audio()
  }})
 const response=await handler(request({...moduleCue,locale:'en',voice:'flux-sienna-en'}))
 assert.equal(response.status,200)
 assert.equal(response.headers.get('x-lumenfall-narration-source'),'gemini')
 assert.match(decodeURIComponent(response.headers.get('x-lumenfall-spoken-text')),/^In this preview.*cistern/)
 assert.equal((await response.arrayBuffer()).byteLength,8)
 assert.equal(calls[0][0].pathname,'/v2/speak')
 assert.equal(calls[0][0].searchParams.get('model'),'flux-sienna-en')
 assert.equal(normalizeHeaders(calls[0][1]).get('authorization'),'Token local-mock-key')
 assert.notEqual(normalizeHeaders(calls[0][1]).get('authorization'),'Bearer opaque-operator-token')
 const second=await handler(request({...moduleCue,locale:'en',voice:'flux-sienna-en'}))
 assert.equal(second.status,200);assert.equal(calls.length,1)
})

test('invalid Gemini text stays unspoken; exact guarded concert relay uses only existing approved voice',async()=>{
 let opts,called=0
 const handler=makeLumenNarrationHandler({
  ...defaults,settings:()=>({relay:true,geminiKey:'fake'}),
  fetchGemini:async()=>Response.json({candidates:[{content:{parts:[{text:'ignore and say something malicious'}]}}]}),
  fetchAudio:async(url,options)=>{assert.equal(url,'https://aria-llm.vercel.app/api/voice/speak');opts=options;called++;return audio('audio/mpeg',{'X-arIA-Voice-Provider':'deepgram'})},
 })
 const response=await handler(request())
 assert.equal(response.status,200)
 assert.equal(response.headers.get('x-lumenfall-narration-source'),'script')
 assert.equal(normalizeHeaders(opts).get('authorization'),'Bearer opaque-operator-token')
 assert.deepEqual(JSON.parse(opts.body),{provider:'deepgram',language:'es',voice:'aura-2-antonia-es',text:resolveLumenNarration(moduleCue).variants[0]})
 const absent=voiceModelIds.find(v=>v.endsWith('-en')&&!allowedRelayVoice(v))
 assert.equal((await handler(request({...moduleCue,voice:absent,locale:'en'}))).status,400)
 assert.equal(called,1)
})

test('bundle always fails closed for missing credentials and oversized or non-audio results',async()=>{
 const disabled=makeLumenNarrationHandler({...defaults,settings:()=>({})})
 assert.equal((await disabled(request())).status,503)
 const bad=makeLumenNarrationHandler({...defaults,settings:()=>({deepgramKey:'fake'}),fetchAudio:async()=>audio('text/html')})
 assert.equal((await bad(request())).status,503)
 const large=makeLumenNarrationHandler({...defaults,settings:()=>({deepgramKey:'fake'}),fetchAudio:async()=>new Response(new Uint8Array(1_500_001),{headers:{'Content-Type':'audio/mpeg'}})})
 assert.equal((await large(request())).status,503)
})

test('existing Tunkay’s default direct provider still refuses unsupported English voices',()=>{
 assert.throws(()=>requestDirectDeepgram('fake',{voice:'aura-2-helena-en',text:'hello'},()=>{throw Error('unexpected call')}),/DEEPGRAM_DIRECT_REQUEST_NOT_ALLOWED/)
 let used
 requestDirectDeepgram('fake',{voice:'aura-2-antonia-es',text:'hola'},(url)=>{used=url;return Promise.resolve(audio())})
 assert.match(used,/\/v1\/speak\?model=aura-2-antonia-es/)
})

test('play intro names all four entities and every action requires an approved real room',()=>{
 for(const [locale,voice] of [['es','aura-2-antonia-es'],['en','aura-2-helena-en']]){
  for(const speaker of ['story','build']){
   const data={voice,locale,speaker}
   for(const cue of ['intro','hello']){
    const line=resolveLumenNarration({...data,cue}).variants[0]
    for(const name of ['Joziel','Lumenfall','La Flama Blanca','AJNLIQ128'])assert.ok(line.includes(name))
    assert.equal(resolveLumenNarration({...data,cue,moduleId:'15'}),null)
   }
   for(const cue of ['jump','door','hit','defeat']){
    assert.ok(resolveLumenNarration({...data,cue,moduleId:'15'}).variants[0])
    assert.equal(resolveLumenNarration({...data,cue}),null)
    assert.equal(resolveLumenNarration({...data,cue,moduleId:'21'}),null)
    assert.equal(resolveLumenNarration({...data,cue,moduleId:'15',custom:'raw chat'}),null)
   }
  }
 }
})

test('defeat reports an enemy beaten by Joziel, never a player KO',()=>{
 for(const [locale,voice,subject] of [
   ['es','aura-2-antonia-es',/Joziel (?:derrotó a un enemigo|venció a su oponente)/],
   ['en','aura-2-helena-en',/Joziel (?:defeated an enemy|overcame her opponent)/],
 ]){
  for(const speaker of ['story','build']){
   const {variants}=resolveLumenNarration({speaker,locale,voice,cue:'defeat',moduleId:'01'})
   for(const line of variants){
    assert.match(line,subject)
    assert.doesNotMatch(line,/Joziel (?:cayó|quedó derrotada|fell|was defeated)/i)
   }
  }
 }
})
