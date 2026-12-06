import {createTournamentMemory} from '../providers/tournament-memory.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {TOURNAMENT_VOICES} from '../../../../../public/tunkay/tournament-voices.mjs'
import {makeTournamentVoiceHandler} from './service.mjs'
import {checkDeepgramSignal,requestDirectDeepgram} from './deepgram-direct.mjs'
import {CONCERT_ORIGIN,CONCERT_VOICES,resolveSpokenCue} from './contract.mjs'

const token='abcdefgh.ijklmnop.qrstuvwx'
const base={speaker:'maia',cue:'ads'}
const mk=(body=base,auth='Bearer '+token,headers={})=>new Request('https://example.org/api/tunkay/torneo/locucion',{
  method:'POST',headers:{Authorization:auth,'Content-Type':'application/json',...headers},body:JSON.stringify(body)
})
const bytes=new Uint8Array([82,73,70,70])
const rendered=()=>new Response(bytes,{headers:{'Content-Type':'audio/wav','X-arIA-Voice-Provider':'deepgram'}})
const fixtures=(overrides={})=>makeTournamentVoiceHandler({
  settings:()=>({enabled:true,operatorUid:'test-owner'}),
  verifyToken:async()=>({uid:'test-owner'}),
  fetchAudio:async()=>rendered(),
  ...overrides,
})

test('Maia and Noa use the actual concert IDs and a fixed close-ended script',()=>{
  assert.deepEqual(CONCERT_VOICES,{maia:'aura-2-celeste-es',noa:'aura-2-estrella-es'})
  for(const speaker of Object.keys(CONCERT_VOICES)){
    for(const cue of ['intro','fight','hurt','lead','win','draw','ads','return','next','end','round-win','sample']){
      const value=resolveSpokenCue({speaker,cue,fighter:'aria',opponent:'joziel',hp:24})
      assert.ok(value?.text.length>10)
      assert.equal(value.provider,'deepgram')
      assert.equal(value.language,'es')
      assert.equal(value.voice,CONCERT_VOICES[speaker])
    }
  }
  for(const body of [{...base,text:'freeform'},{...base,model:'custom'},{...base,location:'https://test.org'},{...base,fighter:'<script>'},{...base,opponent:'JoZiEl'},{...base,cue:'hurt',fighter:'aria',hp:100},{...base,cue:'win'},{...base,hp:5.6},{...base,speaker:'__proto__'},{...base,cue:'__proto__'}])assert.equal(resolveSpokenCue(body),null)
})

test('provider disabled, invalid, revoked, nonoperator and malformed requests never hit upstream',async()=>{
  let calls=0
  const fetchAudio=async()=>{calls++;return rendered()}
  assert.equal((await fixtures({settings:()=>({enabled:false,operatorUid:'test-owner'}),fetchAudio})(mk())).status,503)
  assert.equal((await fixtures({settings:()=>({enabled:true}),fetchAudio})(mk())).status,503)
  assert.equal((await fixtures({fetchAudio})(mk(base,''))).status,401)
  assert.equal((await fixtures({verifyToken:async()=>{throw Error('revoked')},fetchAudio})(mk())).status,401)
  assert.equal((await fixtures({verifyToken:async()=>({uid:'someone'}),fetchAudio})(mk())).status,403)
  assert.equal((await fixtures({fetchAudio})(mk({...base,text:'anything'}))).status,400)
  assert.equal((await fixtures({fetchAudio})(mk({...base,cue:'z'.repeat(500)}))).status,413)
  assert.equal((await fixtures({fetchAudio})(mk(base,'Bearer '+token,{'Content-Type':'text/plain'}))).status,415)
  assert.equal(calls,0)
})

test('verified operator gets only Deepgram audio from the pinned concert route, never through redirects',async()=>{
  let calls=0
  const handler=fixtures({verifyToken:async value=>{assert.equal(value,token);return{uid:'test-owner'}},fetchAudio:async(url,init)=>{
    calls++
    assert.equal(url,CONCERT_ORIGIN+'/api/voice/speak')
    assert.equal(init.redirect,'error')
    assert.equal(init.headers.Authorization,'Bearer '+token)
    assert.deepEqual(JSON.parse(init.body),resolveSpokenCue({speaker:'noa',cue:'return'}))
    return rendered()
  }})
  const body={speaker:'noa',cue:'return'}
  const batch=await Promise.all([handler(mk(body)),handler(mk(body)),handler(mk(body))])
  for(const r of batch){
    assert.equal(r.status,200)
    assert.equal(r.headers.get('cache-control'),'private, no-store')
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes)
  }
  assert.equal(calls,1)
  assert.equal((await handler(mk(body))).status,200)
  assert.equal(calls,1)
})

test('upstream errors/HTML/oversized audio become fallback, no leaking logs or provider status',async()=>{
  for(const response of [new Response('login page',{headers:{'Content-Type':'text/html'}}),new Response('provider quota',{status:429}),new Response(bytes,{headers:{'Content-Type':'audio/mpeg','Content-Length':1_500_001,'X-arIA-Voice-Provider':'deepgram'}}),new Response(bytes,{headers:{'Content-Type':'audio/mpeg','X-arIA-Voice-Provider':'cartesia'}}),new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}})]){
    const r=await fixtures({fetchAudio:async()=>response})(mk())
    assert.equal(r.status,503)
    assert.deepEqual(await r.json(),{error:'No se pudo recuperar la voz del concierto.'})
  }
  const redirected=await fixtures({fetchAudio:async()=>{throw Error('refused redirect')}})(mk())
  assert.equal(redirected.status,503)
})

test('bounded calls on distinct uncached event text recover next minute',async()=>{
  let calls=0,time=1
  const h=fixtures({now:()=>time,fetchAudio:async()=>{calls++;return rendered()}})
  const requests=[]
  for(const speaker of ['maia','noa'])for(const cue of ['intro','ads','return','end','draw','next','hurt'])
    requests.push({speaker,cue,fighter:'joziel',hp:28})
  for(const body of requests.slice(0,12))assert.equal((await h(mk(body))).status,200)
  const limited=await h(mk(requests[12]))
  assert.equal(limited.status,429)
  assert.equal(limited.headers.get('retry-after'),'60')
  assert.equal(calls,12)
  time=61_001
  assert.equal((await h(mk(requests[12]))).status,200)
  assert.equal(calls,13)
})

test('all 36 concert voices in Spanish work in either slot and arbitrary model IDs are refused',()=>{
  assert.equal(TOURNAMENT_VOICES.length,36)
  assert.equal(new Set(TOURNAMENT_VOICES.map(v=>v.id)).size,36)
  assert.ok(TOURNAMENT_VOICES.some(v=>v.group==='male'&&v.id.startsWith('flux-')))
  for(const speaker of ['maia','noa'])for(const {id} of TOURNAMENT_VOICES)
    assert.equal(resolveSpokenCue({speaker,cue:'sample',voice:id}).voice,id)
  for(const voice of [null,'id-no-autorizado',{},'aura-2-nova-en','aura-2-nestór-es'])
    assert.equal(resolveSpokenCue({speaker:'maia',cue:'sample',voice}),null)
})

test('new operator boundary ignores untrusted client identities and preview caches per approved voice',async()=>{
  let calls=0
  const h=fixtures({settings:()=>({enabled:true}),
    authorizeOperator:async(bearer,req)=>{
      assert.equal(bearer,token)
      const marker=req.headers.get('x-test-access')
      return marker==='verified'?true:marker==='revoked'?401:false
    },
    fetchAudio:async(url,init)=>{calls++;assert.equal(JSON.parse(init.body).provider,'deepgram');return rendered()}
  })
  const preview={speaker:'noa',cue:'sample',voice:'flux-alfredo-es'}
  const testCall=(access,body=preview)=>h(mk(body,'Bearer '+token,{'x-test-access':access}))
  assert.equal((await testCall('unverified')).status,403)
  assert.equal((await testCall('revoked')).status,401)
  assert.equal(calls,0)
  assert.equal((await testCall('verified')).status,200)
  assert.equal((await testCall('verified')).status,200)
  assert.equal(calls,1)
  assert.equal((await testCall('verified',{...preview,voice:'aura-2-javier-es'})).status,200)
  assert.equal(calls,2)
})

test('dedicated key takes precedence and maps every approved voice to pinned Deepgram REST MP3',async()=>{
  const fakeKey='unit-only'
  for(const {id} of TOURNAMENT_VOICES){
    let calls=0
    const h=fixtures({
      settings:()=>({enabled:true,operatorUid:'test-owner',deepgramKey:fakeKey}),
      fetchAudio:async(url,init)=>{
        calls++
        const route=new URL(url)
        assert.equal(route.origin,'https://api.deepgram.com')
        assert.equal(route.pathname,id.startsWith('flux-')?'/v2/speak':'/v1/speak')
        assert.equal(route.searchParams.get('model'),id)
        assert.equal(route.searchParams.get('encoding'),'mp3')
        assert.equal(init.headers.Authorization,'Token '+fakeKey)
        assert.equal(init.redirect,'error')
        assert.deepEqual(JSON.parse(init.body),{text:resolveSpokenCue({speaker:'maia',cue:'sample',voice:id}).text})
        assert.ok(!JSON.stringify(init).includes(token))
        return new Response(bytes,{headers:{'Content-Type':'audio/mpeg'}})
      },
    })
    assert.equal((await h(mk({speaker:'maia',cue:'sample',voice:id}))).status,200)
    assert.equal((await h(mk({speaker:'maia',cue:'sample',voice:id}))).status,200)
    assert.equal(calls,1)
  }
})

test('dedicated credential is never used on behalf of unauthenticated requests and no relay on provider failure',async()=>{
  const calls=[]
  const h=fixtures({
    settings:()=>({enabled:true,operatorUid:'test-owner',deepgramKey:'unit-only'}),
    fetchAudio:async url=>{calls.push(url);return new Response('internal error details',{status:403})},
  })
  assert.equal((await h(mk(base,''))).status,401)
  assert.equal((await h(mk({...base,text:'untrusted text'}))).status,400)
  const error=await h(mk())
  assert.equal(error.status,503)
  assert.deepEqual(await error.json(),{error:'No llegó audio de Deepgram.'})
  assert.equal(calls.length,1)
  assert.ok(calls[0].startsWith('https://api.deepgram.com/'))
  assert.throws(()=>requestDirectDeepgram('unit-only',{voice:'https://example.com',text:'malformed'}),/NOT_ALLOWED/)
})

test('Deepgram signal requires nonempty MP3, bounds response, and reveals only sanitized status',async()=>{
  const mock=async(url,init)=>{
    assert.equal(new URL(url).hostname,'api.deepgram.com')
    assert.deepEqual(JSON.parse(init.body),{text:'Fuego listo.'})
    return new Response(Uint8Array.of(0x49,0x44,0x33,...new Uint8Array(64)),{headers:{'Content-Type':'audio/mpeg'}})
  }
  assert.deepEqual(await checkDeepgramSignal(' unit-only ',mock),{state:'ok',http:200})
  assert.deepEqual(await checkDeepgramSignal('',()=>{assert.fail('no call on missing key')}),{state:'missing'})
  assert.deepEqual(await checkDeepgramSignal('unit-only',async()=>new Response('provider secrets',{status:401})),{state:'rejected',http:401})
  assert.deepEqual(await checkDeepgramSignal('unit-only',async()=>new Response('provider limits',{status:429})),{state:'unavailable',http:429})
  assert.deepEqual(await checkDeepgramSignal('unit-only',async()=>new Response('not audio',{headers:{'Content-Type':'audio/mpeg'}})),{state:'unavailable',http:200})
  assert.deepEqual(await checkDeepgramSignal('unit-only',async()=>new Response('too large',{headers:{'Content-Type':'audio/mpeg','Content-Length':1_500_001}})),{state:'unavailable',http:200})
  assert.deepEqual(await checkDeepgramSignal('unit-only',async()=>{throw new Error('private provider response')}),{state:'unavailable'})
})

test('direct configuration never serves a cached arIA clip',async()=>{
  let deepgramKey
  const hosts=[]
  const h=fixtures({
    settings:()=>({enabled:true,operatorUid:'test-owner',deepgramKey}),
    fetchAudio:async url=>{
      hosts.push(new URL(url).host)
      return hosts.length===1?rendered():new Response('rejected',{status:403})
    },
  })
  assert.equal((await h(mk())).status,200)
  deepgramKey='unit-only'
  assert.equal((await h(mk())).status,503)
  assert.deepEqual(hosts,['aria-llm.vercel.app','api.deepgram.com'])
})

test('authorized combined narration sends real model text to the dedicated Deepgram adapter, not to the relay',async()=>{
  const written='¡Todo listo para la primera pelea de La Flama Blanca!'
  let calls=0
  const handler=fixtures({settings:()=>({enabled:true,operatorUid:'test-owner',deepgramKey:'voice-secret',geminiKey:'text-secret'}),
    fetchGemini:async(url,init)=>{
      calls++;assert.match(url,/gemini-3\.5-flash-lite:generateContent$/)
      assert.equal(init.headers['x-goog-api-key'],'text-secret')
      assert.ok(!JSON.stringify(init.headers).includes('voice-secret')&&!JSON.stringify(init.headers).includes(token))
      return Response.json({candidates:[{content:{parts:[{text:written}]}}]})
    },
    fetchAudio:async(url,init)=>{
      assert.equal(new URL(url).hostname,'api.deepgram.com')
      assert.equal(init.headers.Authorization,'Token voice-secret')
      assert.equal(JSON.parse(init.body).text,written)
      return rendered()
    },
  })
  const invalid=await handler(mk({speaker:'maia',cue:'intro',text:'user text'}))
  assert.equal(invalid.status,400)
  const denied=await handler(mk({speaker:'maia',cue:'intro'},''))
  assert.equal(denied.status,401)
  assert.equal(calls,0)
  const r=await handler(mk({speaker:'maia',cue:'intro'}))
  assert.equal(r.status,200);assert.equal(calls,1)
  assert.equal(r.headers.get('X-Tunkay-Narration-Source'),'gemini')
  assert.equal(decodeURIComponent(r.headers.get('X-Tunkay-Spoken-Text')),written)
})
test('Gemini quota uses written lines without trying any other key',async()=>{
  let google=0,time=1000
  const uttered=[]
  const handler=fixtures({now:()=>time,settings:()=>({enabled:true,operatorUid:'test-owner',deepgramKey:'voice-secret',geminiKey:'text-secret'}),
    fetchGemini:async()=>{google++;return new Response(null,{status:429})},
    fetchAudio:async(_url,init)=>{uttered.push(JSON.parse(init.body).text);return rendered()},
  })
  const sample={speaker:'maia',cue:'sample'}
  const other={speaker:'noa',cue:'intro'}
  const r=await handler(mk(sample));time+=30_000
  assert.equal((await handler(mk(other))).status,200)
  assert.equal(r.headers.get('X-Tunkay-Narration-Source'),'script')
  assert.deepEqual(uttered,[resolveSpokenCue(sample).text,resolveSpokenCue(other).text])
  assert.equal(google,1)
})

test('new events do not replay old voice clips; verified session context rejects exact repeats',async()=>{
  const memory=createTournamentMemory({env:{}})
  const calls=[]
  let time=1000,uid='operator-one'
  const h=fixtures({memory,now:()=>time,authorizeOperator:async()=>uid,
    settings:()=>({enabled:true,deepgramKey:'voice-secret',geminiKey:'text-secret'}),
    fetchGemini:async(_url,init)=>{
      calls.push(JSON.parse(JSON.parse(init.body).contents[0].parts[0].text))
      return Response.json({candidates:[{content:{parts:[{text:'¡Enciendan las luces! La Flama Blanca comienza bajo un cielo inquieto.'}]}}]})
    },fetchAudio:async()=>rendered(),
  })
  const session='11111111-1111-4111-8111-111111111111'
  const facts=(n)=>({speaker:'maia',cue:'intro',session,eventId:'22222222-2222-4222-8222-'+String(n).padStart(12,'0')})
  const first=await h(mk(facts(1)))
  assert.equal(first.headers.get('X-Tunkay-Narration-Source'),'gemini')
  assert.equal(first.headers.get('X-Tunkay-Narration-Memory'),'local')
  assert.equal((await h(mk(facts(1)))).headers.get('X-Tunkay-Narration-Source'),'gemini')
  assert.equal(calls.length,1)
  time+=2200
  const rest=await h(mk(facts(2)))
  assert.equal(rest.headers.get('X-Tunkay-Narration-Reason'),'repeat')
  assert.equal(calls[1].notasRecientes.length,1)
  uid='operator-two'
  time+=2200
  await h(mk(facts(3)))
  assert.equal(calls[2].notasRecientes.length,0)
})
