import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {makeOwnerLyricsHandler,parseOwnerLyrics} from '../lib/music/owner-lyrics-policy.mjs'
import {makePrivateLyricsSource} from '../lib/music/owner-lyrics-source.mjs'
import {parseLyricsReaderManifest} from '../lib/music/lyrics-private-manifest.mjs'
import {FULL_READER_ORIGIN,FULL_READER_PREVIEW_ORIGIN} from '../lib/music/full-stream-policy.mjs'
import {authorizeOwnerMusicPlayback,COOKIE_NAME} from '../lib/security/owner-music-session.mjs'
import worker from '../full-reader/worker.mjs'
const appOrigin='https://example.test',uid='only-owner',email='owner@example.test',session='session123.abcdefgh.abcdefgh',cookie=COOKIE_NAME+'='+session
const authConfig={appOrigin,ownerUid:uid,ownerEmail:email}
const identity={uid,email,email_verified:true,auth_time:1760000000,firebase:{sign_in_provider:'google.com'}}
const account={uid,email,emailVerified:true,disabled:false,providerData:[{providerId:'google.com'}]}
const params={artist:'aria',track:'song-test',locale:'en'},path='/api/music/owner/lyrics/aria/song-test/en'
const records=[{id:'aria/song-test/en',lines:['Original test line','<literal>'],sourceTitle:'Test track',provenance:'duration-matched'},{id:'aria/other/es',lines:['Do not reveal'],sourceTitle:'Other song',provenance:'documented-lyrics-only'}]
const pin=(data)=>{const raw=Buffer.from(JSON.stringify(data)),compressed=gzipSync(raw);return {gzipBase64:compressed.toString('base64'),sha256:createHash('sha256').update(raw).digest('hex'),compressed}}
const privateCatalog=pin(records)
const req=(overrides={},method='GET',url=path)=>new Request(appOrigin+url,{method,headers:{cookie,'sec-fetch-site':'same-origin','sec-fetch-dest':'empty',...overrides}})
function make({id=identity,current=account,revoked=false,data=privateCatalog,sourceError=false,config=authConfig}={}){
 const calls={verify:0,lookup:0,source:0}
 const authorize=request=>authorizeOwnerMusicPlayback(request,{settings:()=>config,verifySessionCookie:async (token,checkRevoked)=>{assert.equal(token,session);assert.equal(checkRevoked,true);calls.verify++;if(revoked)throw Error('revoked');return id},getUser:async u=>{assert.equal(u,uid);calls.lookup++;return current}})
 const handler=makeOwnerLyricsHandler({settings:()=>config,authorize,source:async artist=>{assert.equal(artist,'aria');calls.source++;if(sourceError)throw Error('unavailable');return data}})
 return {handler,calls}
}
test('owner requests only individual static lyric; status/provenance clear, no other records or Suno IDs, no cache',async()=>{
 const {handler,calls}=make();const r=await handler(req(),params);assert.equal(r.status,200);assert.deepEqual(await r.json(),{track:'song-test',language:'en',sourceTitle:'Test track',lines:['Original test line','<literal>'],provenance:'duration-matched',synchronized:false});assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(r.headers.get('access-control-allow-origin'),null);assert.deepEqual(calls,{verify:1,lookup:1,source:1})
})
test('owner-only lyric route denies anonymous, regular, admin claim, revoked, disabled and malformed before touching source',async()=>{
 for(const [opts,headers] of [[{},{cookie:''}],[{},{cookie:COOKIE_NAME+'=invalid'}],[{id:{...identity,uid:'other',role:'admin'}},{}],[{id:{...identity,email_verified:false}},{}],[{revoked:true},{}],[{current:{...account,disabled:true}},{}]]){const {handler,calls}=make(opts);const r=await handler(req(headers),params);assert.ok([401,403].includes(r.status));assert.equal(calls.source,0);assert.equal(await r.text(),'')}
})
test('lyric cross-site, same-site subdomain, document or audio embedding, and mutation deny before session',async()=>{
 for(const hdrs of [{origin:'https://wrong.test'},{'sec-fetch-site':'cross-site'},{'sec-fetch-site':'same-site'},{'sec-fetch-dest':'document'},{'sec-fetch-dest':'audio'}]){const {handler,calls}=make();assert.equal((await handler(req(hdrs),params)).status,403);assert.deepEqual(calls,{verify:0,lookup:0,source:0})}
 const {handler,calls}=make();assert.equal((await handler(req({},'POST'),params)).status,405);assert.deepEqual(calls,{verify:0,lookup:0,source:0})
})
test('no locale fallback, no artist/catalog endpoint or private source query; misconfiguration and source error fail closed',async()=>{
 const {handler}=make();assert.equal((await handler(req(),{...params,locale:'es'})).status,404);assert.equal((await handler(req(),{...params,locale:'fr'})).status,404);assert.equal((await handler(req({},'GET',path+'?clip=private'),params)).status,404);assert.equal((await handler(req(),{...params,track:'*'})).status,404)
 for(const opt of [{data:{}},{data:{...privateCatalog,sha256:'0'.repeat(64)}},{sourceError:true}]){const {handler}=make(opt);assert.ok([502,503].includes((await handler(req(),params)).status))}
})
test('parse pinned compressed text only, rejects duplicate, cross-artist, extra ID, malformed state, invalid text and gzip expansion',()=>{
 assert.equal(parseOwnerLyrics(privateCatalog.gzipBase64,privateCatalog.sha256,'aria').size,2)
 for(const d of [[records[0],records[0]],[{...records[0],id:'joziel/song-test/en'}],[{...records[0],sunoId:'private'}],[{...records[0],provenance:'synced' }],[{...records[0],lines:['x\0y']}],[{...records[0],lines:['x'.repeat(1025)]}],[{...records[0],lines:Array(400).fill('a'.repeat(500))}]]){const x=pin(d);assert.equal(parseOwnerLyrics(x.gzipBase64,x.sha256,'aria'),null)}
 assert.equal(parseOwnerLyrics('invalid',privateCatalog.sha256,'aria'),null)
})

const bytes=privateCatalog.compressed, compressedSha=createHash('sha256').update(bytes).digest('hex'),secret='d'.repeat(64),fullSecret='a'.repeat(64)
const manifest=JSON.stringify([{artist:'aria',key:'lyrics/aria.json.gz',bytes:bytes.length,sha256:compressedSha,rawSha256:privateCatalog.sha256}]),manifestSha256=createHash('sha256').update(manifest).digest('hex')
const settings={readerEnvironment:'production',readerOrigin:FULL_READER_ORIGIN,readerSecret:secret,manifest,manifestSha256}
const readerResult=(content=bytes,headers={'Content-Type':'application/gzip','Content-Length':String(bytes.length)},status=200)=>new Response(content,{headers,status})
test('private source fetches exact scoped lyrics path and bearer only; validates compressed digest then JSON pin',async()=>{
 let calls=0;const source=makePrivateLyricsSource({settings:()=>settings,fetcher:async(url,options)=>{calls++;assert.equal(url.href,FULL_READER_ORIGIN+'/lyrics/v1/aria');assert.deepEqual(options.headers,{Authorization:'Bearer '+secret});assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');return readerResult()}});const data=await source('aria');assert.equal(parseOwnerLyrics(data.gzipBase64,data.sha256,'aria').size,2);assert.equal(calls,1);assert.deepEqual(await source('nayla'),{});assert.equal(calls,1)
})
test('private lyrics source missing/malformed config or cross-environment origin refuses fetch',async()=>{
 for(const overrides of [{readerSecret:undefined},{readerEnvironment:'preview'},{readerOrigin:FULL_READER_PREVIEW_ORIGIN},{readerOrigin:'https://eorliq128-sample-reader.jusntrader38.workers.dev'},{manifestSha256:'c'.repeat(64)}]){const source=makePrivateLyricsSource({settings:()=>({...settings,...overrides}),fetcher:async()=>assert.fail('unexpected request')});assert.deepEqual(await source('aria'),{})}
})
test('private lyrics source integrity failure rejects corrupted, wrong size or media type',async()=>{
 for(const result of [()=>readerResult(Buffer.concat([bytes,Buffer.from([9])])),()=>readerResult(Buffer.from(bytes.map((x,i)=>i===5?x^1:x))),()=>readerResult(bytes,{'Content-Type':'application/json','Content-Length':String(bytes.length)}),()=>readerResult(bytes,{'Content-Type':'application/gzip','Content-Length':String(bytes.length),'Content-Encoding':'gzip'})]){const source=makePrivateLyricsSource({settings:()=>settings,fetcher:async()=>result()});await assert.rejects(()=>source('aria'))}
})
test('same private full Worker serves only strictly separate lyrics prefix with distinct secret; no key traversal/list/client source',async()=>{
 let calls=0;const env={EORLIQ_FULL_READER_SECRET:fullSecret,EORLIQ_LYRICS_READER_SECRET:secret,EORLIQ_LYRICS_MANIFEST_JSON:manifest,EORLIQ_LYRICS_MANIFEST_SHA256:manifestSha256,FULL_MASTERS:{get:async key=>{assert.equal(key,'lyrics/aria.json.gz');calls++;return {size:bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer}}}}
 const r=(p,headers={},method='GET')=>new Request(FULL_READER_ORIGIN+p,{headers,method});const auth={authorization:'Bearer '+secret}
 for(const [request,status] of [[r('/lyrics/v1/aria'),403],[r('/lyrics/v1/aria',{authorization:'Bearer '+fullSecret}),403],[r('/v1/aria/some.mp3',auth),403],[r('/lyrics/v1/aria.json.gz',auth),404],[r('/lyrics/v1/aria?download=1',auth),404],[r('/lyrics/v1/nayla',auth),404],[r('/lyrics/v1/aria',auth,'PUT'),405],[r('/lyrics/v1/aria',{...auth,range:'bytes=0-2'}),405]])assert.equal((await worker.fetch(request,env)).status,status)
 assert.equal(calls,0);const response=await worker.fetch(r('/lyrics/v1/aria',auth),env);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'application/gzip');assert.equal(response.headers.get('content-encoding'),null);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);assert.equal(calls,1)
})
