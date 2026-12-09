import test from 'node:test'
import assert from 'node:assert/strict'
import {makeTournamentFacebookHandler} from '../app/api/tunkay/torneo/publicidad/service.mjs'
import {createConcertAdQueue} from '../public/tunkay/tournament-facebook.mjs'
const receipt='fe3985c6-a240-45ba-80ea-ea696b00c0ef'
const clip={id:'123456',channel:'Aria',receipt,url:'https://video.example.fbcdn.net/reel.mp4?temporary=1'}
const makeReq=(body)=>new Request('https://test.example/api/tunkay/torneo/publicidad',{method:'POST',headers:{Authorization:'Bearer private-test-operator-token','Content-Type':'application/json'},body:JSON.stringify(body)})
test('Facebook concert relay is operator-only, fixed HTTPS route and forwards no credentials',async()=>{
 const calls=[]
 let enabled=false
 const handler=makeTournamentFacebookHandler({authorizeOperator:async()=>enabled?{ok:true}:{ok:false,status:403},fetchConcert:async(url,options)=>{calls.push([url,options]);return options.method==='GET'?Response.json({clips:[clip,{...clip,url:'https://fbcdn.net.evil.example/123.mp4'}]}):new Response(null,{status:204})}})
 assert.equal((await handler(makeReq({action:'reserve'}))).status,403)
 assert.equal(calls.length,0)
 enabled=true
 assert.deepEqual(await(await handler(makeReq({action:'reserve',url:'https://ignore.example'}))).json(),{ok:true,clips:[clip]})
 assert.equal(calls[0][0],'https://aria-llm.vercel.app/api/stage/facebook-ads')
 assert.equal(calls[0][1].method,'GET');assert.equal(calls[0][1].headers,undefined)
 assert.equal((await handler(makeReq({action:'reserve'}))).status,429)
 assert.equal((await handler(makeReq({action:'outcome',receipt,outcome:'played'}))).status,200)
 assert.deepEqual(JSON.parse(calls[1][1].body),{receipt,outcome:'played'})
 assert.equal(calls[1][1].headers.Authorization,undefined)
})
test('queue plays both concert clips, ignores premature end, advances on broken clip and settles only once',()=>{
 const video={hidden:true,readyState:0,pause(){},play(){return Promise.resolve()},load(){},hasAttribute(k){return Boolean(this[k])},removeAttribute(k){delete this[k]}}
 const advanced=[],outcomes=[];let complete=0,unavailable=0
 const player=createConcertAdQueue({video,request:async x=>outcomes.push(x.outcome),onClip:x=>advanced.push(x.id),onComplete:()=>complete++,onUnavailable:()=>unavailable++,setTimer:()=>1,clearTimer:()=>{}})
 player.start([clip,{...clip,id:'765432',channel:'Joziel'}]);assert.equal(video.hidden,false)
 const staleEnd=video.onended;staleEnd();assert.deepEqual(advanced,['123456'])
 video.onplaying();video.onended();assert.deepEqual(advanced,['123456','765432'])
 staleEnd();video.onerror();assert.deepEqual(outcomes,['played','failed']);assert.equal(complete,1);assert.equal(unavailable,0);assert.equal(video.hidden,true)
 player.start([clip]);const late=video.onended;player.stop();late();assert.deepEqual(outcomes,['played','failed'])
})

test('native Facebook break does not use the manual countdown until the shared pair settles',async()=>{
 const {readFileSync}=await import('node:fs')
 const ui=readFileSync(new URL('../public/tunkay/tournament-console.mjs',import.meta.url),'utf8')
 assert.match(ui,/waitingForFacebook=usingConcert/)
 assert.ok(ui.includes("!(director.getState().phase==='ad'&&waitingForFacebook)"))
 assert.match(ui,/onComplete:\(\)=>\{waitingForFacebook=false;director.adEnded/)
 assert.match(ui,/onUnavailable:\(\)=>\{waitingForFacebook=false/)
})
test('stalled video fails, proceeds to next clip and resumes only after the last video',()=>{
 const video={hidden:true,currentTime:0,pause(){},play(){return Promise.resolve()},load(){},hasAttribute(k){return Boolean(this[k])},removeAttribute(k){delete this[k]}}
 let timer;const outcomes=[];let completed=0
 const player=createConcertAdQueue({video,request:async x=>outcomes.push(x.outcome),onComplete:()=>completed++,setTimer:fn=>{timer=fn;return 1},clearTimer:()=>{timer=null}})
 player.start([clip,{...clip,id:'765432',channel:'Joziel'}]);video.onplaying();timer();
 assert.deepEqual(outcomes,['failed']);assert.equal(completed,0)
 video.onplaying();video.onended();assert.deepEqual(outcomes,['failed','played']);assert.equal(completed,1)
})
