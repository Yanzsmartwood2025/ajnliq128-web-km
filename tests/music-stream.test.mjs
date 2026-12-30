import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import {approvedSource,serveListeningCopy,isListeningRequest,bodegaPreviewHeaders} from '../lib/music/stream-policy.mjs'
import {avoidMusicMediaCache} from '../lib/music/cache-policy.mjs'
const source=new URL('https://audio.example.invalid/clip.mp3')
const sample=new Uint8Array([10,20,30,40,50])
const sha256=createHash('sha256').update(sample).digest('hex')
const version={state:'ready',kind:'preview',sourceRightsVerified:true,publicationApproved:true,exactVersionVerified:true,sha256,bytes:5,durationSeconds:59.9}
const request=(headers={},method='GET')=>new Request('https://ajnliq128.com/api/music/play/aria/test/es',{headers,method})
const fetcher=async()=>new Response(sample,{headers:{'Content-Type':'audio/mpeg','Content-Length':'5'}})
test('only configured origin and exact allowlisted MP3 source; no arbitrary URLs',()=>{
 const m=k=>JSON.stringify({x:k})
 assert.equal(approvedSource(source.origin,m(source.href),'x').href,source.href)
 for(const bad of ['http://audio.example.invalid/x.mp3','https://else.example.invalid/x.mp3','https://audio.example.invalid/x.wav','https://audio.example.invalid/x.mp3?token=secret','https://user:pass@audio.example.invalid/x.mp3'])assert.equal(approvedSource(source.origin,m(bad),'x'),null)
 assert.equal(approvedSource(source.origin,m(source.href),'missing'),null)
})
test('external embedding and document download navigation blocked',async()=>{
 for(const headers of [{'sec-fetch-site':'cross-site','sec-fetch-dest':'audio'},{'sec-fetch-site':'none','sec-fetch-dest':'document'},{'sec-fetch-site':'same-origin','sec-fetch-dest':'document'}]){
  assert.equal(isListeningRequest(request(headers)),false)
  const r=await serveListeningCopy(request(headers),{version,source,fetcher:()=>{throw Error('must not call')}})
  assert.equal(r.status,403)
 }
 assert.ok(isListeningRequest(request({'sec-fetch-site':'same-origin','sec-fetch-dest':'audio'})))
})
test('unapproved versions and over-limit recordings are never delivered',async()=>{
 for(const v of [{...version,kind:'master'},{...version,durationSeconds:60.01},{...version,publicationApproved:false},{...version,bytes:2_000_001}]) {
  const r=await serveListeningCopy(request(),{version:v,source,fetcher:()=>{throw Error('unexpected')}})
  assert.equal(r.status,503)
 }
 assert.equal((await serveListeningCopy(request(),{version,source:null,fetcher})).status,503)
})
test('verified playback supports seeking, inline response, and private no-cache',async()=>{
 const r=await serveListeningCopy(request({range:'bytes=1-3'}),{version,source,fetcher})
 assert.equal(r.status,206);assert.equal(r.headers.get('Content-Range'),'bytes 1-3/5')
 assert.equal(r.headers.get('Content-Disposition'),'inline')
 assert.match(r.headers.get('Cache-Control'),/no-store/)
 assert.deepEqual(Array.from(new Uint8Array(await r.arrayBuffer())),[20,30,40])
 const tail=await serveListeningCopy(request({range:'bytes=-2'}),{version,source,fetcher})
 assert.deepEqual(Array.from(new Uint8Array(await tail.arrayBuffer())),[40,50])
 const full=await serveListeningCopy(request(),{version,source,fetcher});assert.equal(full.status,200)
 assert.equal(full.headers.get('accept-ranges'),'bytes')
 const head=await serveListeningCopy(request({},'HEAD'),{version,source,fetcher})
 assert.equal((await head.arrayBuffer()).byteLength,0)
 for(const range of ['bytes=8-','bytes=0-1,3-4','bytes=-0'])assert.equal((await serveListeningCopy(request({range}),{version,source,fetcher})).status,416)
})
test('hash and bytes must match before ANY bytes reach the client',async()=>{
 for(const body of [[10,20,30,40,99],[1,2],[1,2,3,4,5,6]]){
  const r=await serveListeningCopy(request({range:'bytes=0-0'}),{version,source,fetcher:async()=>new Response(Uint8Array.from(body),{headers:{'Content-Type':'audio/mpeg'}})})
  assert.equal(r.status,502);assert.equal((await r.arrayBuffer()).byteLength,0)
 }
})
test('player has no download control and stream responses are not saved in PWA',()=>{
 const ui=fs.readFileSync(new URL('../components/music/music-player.tsx',import.meta.url),'utf8')
 assert.match(ui,/controlsList="nodownload"/);assert.match(ui,/onContextMenu=/)
 assert.ok(avoidMusicMediaCache('/api/music/play/aria/test/es'))
})

test('dedicated Bodega service identity can only target an exact sample, never dashboard or full master',()=>{
 const base='https://bodega.ajnliq128.com'
 const good=new URL(base+'/media/projects/eorliq128-aria-code-of-light/muestras-60s/01-digital-signal-muestra.mp3')
 const good2=new URL(base+'/media/projects/eorliq128-joziel-hosts/muestras-60s/01-my-tempo-muestra.mp3')
 for(const item of [good,good2])assert.deepEqual(bodegaPreviewHeaders(item,'test-id','test-secret'),{'CF-Access-Client-Id':'test-id','CF-Access-Client-Secret':'test-secret'})
 for(const bad of ['/','/api/projects','/media/projects/eorliq128-aria-code-of-light/album-privado/01-digital-signal.mp3','/media/projects/other/muestras-60s/01-test-muestra.mp3'])assert.equal(bodegaPreviewHeaders(new URL(base+bad),'test-id','test-secret'),null)
 assert.equal(bodegaPreviewHeaders(good,'test-id',''),null)
 assert.equal(bodegaPreviewHeaders(new URL('https://example.invalid'+good.pathname),'test-id','test-secret'),null)
})

test('R2 proxy permits only a sample, fixed Worker origin and a server secret',()=>{
 const route=fs.readFileSync(new URL('../app/api/music/play/[artist]/[track]/[locale]/route.ts',import.meta.url),'utf8')
 assert.match(route,/publicPlayback\(track,locale\)\?\.kind!==['"]preview['"]/)
 assert.match(route,/EORLIQ_R2_SAMPLE_READER_SECRET/)
 assert.match(route,/https:\/\/eorliq128-sample-reader\.jusntrader38\.workers\.dev/)
 assert.match(route,/Authorization:'Bearer '\+secret/)
 assert.doesNotMatch(route,/NEXT_PUBLIC|album-privado|master/)
})
