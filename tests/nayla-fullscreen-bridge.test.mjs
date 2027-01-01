import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createNaylaFullscreenChannel} from '../lib/owner-demo/client-nayla-fullscreen.mjs'
import {enabledNaylaFullscreen,NAYLA_FULLSCREEN_BASE,NAYLA_FULLSCREEN_CANDIDATE,NAYLA_FULLSCREEN_ORIGIN,NAYLA_FULLSCREEN_READY,NAYLA_FULLSCREEN_TOGGLE,NAYLA_FULLSCREEN_STATE,NAYLA_FULLSCREEN_HEADER} from '../lib/owner-demo/nayla-fullscreen-spec.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
import {makeOwnerDemoHandlers} from '../lib/owner-demo/service.mjs'
import manifest from '../lib/owner-demo/manifest.json' with {type:'json'}
const nonce='a'.repeat(48),model='model_nonce_1234567890123456789',save='b'.repeat(48)
function fixture(){
 const messages=[];const target={postMessage:(msg,where)=>messages.push({msg,where})}
 let current=true,origin=NAYLA_FULLSCREEN_ORIGIN,child=target,active=false,activation=true,calls=0,resolveToggle=null
 const options={nonce,getWindow:()=>child,isCurrent:()=>current,origin:()=>origin,hasActivation:()=>activation,readActive:()=>active,toggleRoot:()=>{calls++;active=!active;return Promise.resolve(true)}}
 const ctl=createNaylaFullscreenChannel(options)
 const event=(data,source=target,org='null')=>({data,source,origin:org})
 return {options,ctl,messages,event,target,active:()=>active,calls:()=>calls,changeCurrent:v=>current=v,changeOrigin:v=>origin=v,changeChild:v=>child=v,changeActive:v=>active=v,changeActivation:v=>activation=v}
}
const ready={type:NAYLA_FULLSCREEN_READY,nonce}
const toggle=seq=>({type:NAYLA_FULLSCREEN_TOGGLE,nonce,seq})
test('only exact opaque child with nonce/current apex/activation; no caller-supplied paths or data',async()=>{
 const f=fixture()
 for(const bad of [f.event(toggle(1),{}),f.event(toggle(1),f.target,NAYLA_FULLSCREEN_ORIGIN),f.event({...toggle(1),nonce:'x'.repeat(48)}),f.event({...toggle(1),path:'/' }),f.event({...toggle(1),seq:NaN})])assert.equal(await f.ctl.receive(bad),false)
 f.changeCurrent(false);assert.equal(await f.ctl.receive(f.event(toggle(1))),false)
 f.changeCurrent(true);f.changeOrigin('https://other.invalid');assert.equal(await f.ctl.receive(f.event(toggle(1))),false)
 f.changeOrigin(NAYLA_FULLSCREEN_ORIGIN);assert.equal(f.calls(),0);assert.equal(f.messages.length,0)
 assert.equal(await f.ctl.receive(f.event(ready)),true);assert.deepEqual(f.messages[0],{msg:{type:NAYLA_FULLSCREEN_STATE,nonce,seq:0,active:false,ok:true},where:'*'})
 f.changeActivation(false);assert.equal(await f.ctl.receive(f.event(toggle(1))),false);assert.equal(f.calls(),0)
 f.changeActivation(true);assert.equal(await f.ctl.receive(f.event(toggle(1))),false);assert.equal(f.calls(),0)
 assert.equal(await f.ctl.receive(f.event(toggle(2))),true);assert.equal(f.calls(),1);assert.equal(f.messages.at(-1).msg.active,true)
 f.changeActive(false);f.ctl.sync();assert.equal(f.messages.at(-1).msg.active,false);assert.equal(f.calls(),1)
 f.ctl.dispose();assert.equal(await f.ctl.receive(f.event(toggle(3))),false)
})
test('busy requests never toggle again; async stale result cannot reach replacement user/frame',async()=>{
 const f=fixture();let resolve
 const ctl=createNaylaFullscreenChannel({...f.options,toggleRoot:()=>new Promise(r=>resolve=r)})
 const p=ctl.receive(f.event(toggle(1)));assert.equal(await ctl.receive(f.event(toggle(2))),false)
 assert.equal(f.messages.at(-1).msg.ok,false);const count=f.messages.length
 f.changeCurrent(false);resolve(true);assert.equal(await p,false);assert.equal(f.messages.length,count)
 ctl.dispose()
})
test('exact V29 pin only, V27/V28 and future alias never enabled; new metadata allowed only in verified model/save shell',()=>{
 const next={version:'V29',path:'/v1/nayla/v29.html',...NAYLA_FULLSCREEN_CANDIDATE}
 assert.deepEqual(manifest.nayla,next);assert.equal(enabledNaylaFullscreen(manifest.nayla),true);assert.equal(enabledNaylaFullscreen({...next,version:"V30",path:"/v1/nayla/v30.html"}),false);assert.equal(enabledNaylaFullscreen({version:"V27",path:"/v1/nayla/v27.html",...NAYLA_FULLSCREEN_BASE}),false);assert.equal(enabledNaylaFullscreen({...next,version:'V28',path:'/v1/nayla/v28.html'}),false)
 assert.equal(enabledNaylaFullscreen(next),true);assert.equal(enabledNaylaFullscreen({...next,bytes:next.bytes+1}),false);assert.equal(enabledNaylaFullscreen({...next,sha256:NAYLA_FULLSCREEN_BASE.sha256}),false)
 const raw='<!doctype html><html><head></head><body>fixture</body></html>'
 const baseline=isolateDemoDocument(raw,model,NAYLA_FULLSCREEN_ORIGIN,undefined,save)
 const shell=isolateDemoDocument(raw,model,NAYLA_FULLSCREEN_ORIGIN,undefined,save,undefined,undefined,nonce)
 assert.equal(shell.replace('<meta name="ajn-nayla-fullscreen-nonce" content="'+nonce+'">',''),baseline)
 assert.throws(()=>isolateDemoDocument(raw,undefined,undefined,undefined,save,undefined,undefined,nonce))
 assert.throws(()=>isolateDemoDocument(raw,model,NAYLA_FULLSCREEN_ORIGIN,undefined,undefined,undefined,undefined,nonce))
 assert.throws(()=>isolateDemoDocument(raw.replace('</head>','<meta name="ajn-nayla-fullscreen-nonce"></head>'),model,NAYLA_FULLSCREEN_ORIGIN,undefined,save,undefined,undefined,nonce))
})
test('host bridge is gated by exact server capability; no sandbox changes; unauthorized zero bytes',async()=>{
 const handlers=makeOwnerDemoHandlers({verifyToken:async()=>({uid:'other',email:'other@example.test',email_verified:true}),getUser:async()=>null,readerSecret:()=>{throw Error('must not reach reader')},fetcher:async()=>{throw Error('no upstream')}})
 const denied=await handlers.artifact(new Request('https://ajnliq128.com/api/owner-demo/nayla',{headers:{Authorization:'Bearer synthetic.synthetic.synthetic'}}),'nayla')
 assert.equal(denied.status,403);assert.equal((await denied.arrayBuffer()).byteLength,0);assert.equal(denied.headers.has(NAYLA_FULLSCREEN_HEADER),false)
 const src=readFileSync(new URL('../components/owner-demo.tsx',import.meta.url),'utf8')
 assert.match(src,/naylaFullscreenHeader!==null&&\(artist!=='nayla'\|\|!outfits\|\|!saveNonce/)
 assert.match(src,/sandbox="allow-scripts" allow="fullscreen" allowFullScreen/)
 assert.match(src,/naylaFullscreenReady&&<iframe/)
 const server=readFileSync(new URL('../lib/owner-demo/service.mjs',import.meta.url),'utf8')
 assert.match(server,/enabledGameSave\(artist,entry\)&&enabledNaylaFullscreen\(entry\)/)
})
