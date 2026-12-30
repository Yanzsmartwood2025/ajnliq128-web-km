import test from 'node:test'
import assert from 'node:assert/strict'
import { makeOwnerMusicSessionHandlers,authorizeOwnerMusicPlayback,COOKIE_NAME,COOKIE_PATH,SESSION_AGE_MS,readSessionCookie } from '../lib/security/owner-music-session.mjs'
import { makeFullPlaybackHandler,FULL_READER_ORIGIN,FULL_READER_PREVIEW_ORIGIN,fullByteRange } from '../lib/music/full-stream-policy.mjs'
import { verifyFullManifest,sha256Hex } from '../lib/music/full-manifest.mjs'
import worker from '../full-reader/worker.mjs'

const appOrigin='https://example.test', ownerEmail='owner@example.test',ownerUid='unique-owner'
const config={ownerEmail,ownerUid,appOrigin}
const authTime=1760000000, now=()=> (authTime+60)*1000
const identity={uid:ownerUid,email:ownerEmail,email_verified:true,auth_time:authTime,firebase:{sign_in_provider:'google.com'}}
const account={uid:ownerUid,email:ownerEmail,emailVerified:true,disabled:false,providerData:[{providerId:'google.com'}],tokensValidAfterTime:new Date((authTime-1)*1000).toUTCString()}
const idToken='idtoken123.abcdefgh.abcdefgh',sessionToken='cookietoken.abcdefgh.abcdefgh'
const cookie=COOKIE_NAME+'='+sessionToken
const request=(method,path='/api/music/owner/session',headers={})=>new Request(appOrigin+path,{method,headers})
function sessionMock({cfg=config,id=identity,current=account,authError=false,createError=false,invalidCookie=false,clock=now}={}){
  const calls={verify:0,lookup:0,mint:0}
  const handlers=makeOwnerMusicSessionHandlers({settings:()=>cfg,verifyToken:async(token,revoked)=>{assert.equal(token,idToken);assert.equal(revoked,true);calls.verify++;if(authError)throw Error('revoked');return id},getUser:async uid=>{assert.equal(uid,ownerUid);calls.lookup++;return current},createSessionCookie:async(token,options)=>{assert.equal(token,idToken);assert.equal(options.expiresIn,SESSION_AGE_MS);calls.mint++;if(createError)throw Error('firebase unavailable');return invalidCookie?'bad':sessionToken},now:clock})
  return {handlers,calls}
}
const mutationHeaders={origin:appOrigin,'sec-fetch-site':'same-origin',authorization:'Bearer '+idToken}

test('POST mints only verified fresh Google owner, cookie secure, host-only, short, path-restricted, no token in body',async()=>{
  const {handlers,calls}=sessionMock()
  const response=await handlers.POST(request('POST',undefined,mutationHeaders))
  assert.equal(response.status,200);assert.deepEqual(await response.json(),{session:true})
  const value=response.headers.get('set-cookie');assert.equal(value,`${COOKIE_NAME}=${sessionToken}; Path=${COOKIE_PATH}; HttpOnly; Secure; SameSite=Strict; Max-Age=1200`)
  assert.doesNotMatch(value,/Domain=/i);assert.match(response.headers.get('cache-control'),/no-store/)
  assert.equal(response.headers.get('access-control-allow-origin'),null)
  assert.deepEqual(calls,{verify:1,lookup:1,mint:1})
})
test('cross-origin or missing Origin POST/DELETE denies before reading token or changing cookies',async()=>{
  for(const hdrs of [{authorization:'Bearer '+idToken},{...mutationHeaders,origin:'https://untrusted.test'},{...mutationHeaders,'sec-fetch-site':'same-site'}]){
    const {handlers,calls}=sessionMock()
    for(const method of ['POST','DELETE']){
      const result=await handlers[method](request(method,undefined,hdrs));assert.equal(result.status,403);assert.equal(result.headers.get('set-cookie'),null)
    }
    assert.deepEqual(calls,{verify:0,lookup:0,mint:0})
  }
})
test('regular, forged role, revoked, disabled, malformed and missing config deny issuance',async()=>{
  for(const opt of [{id:{...identity,uid:'other',role:'admin'}},{id:{...identity,email:'other@example.test'}},{id:{...identity,email_verified:false}},{id:{...identity,firebase:{sign_in_provider:'password'}}},{authError:true},{current:{...account,disabled:true}},{cfg:{...config,ownerUid:undefined}},{cfg:{...config,appOrigin:'http://example.test'}}]){
    const {handlers,calls}=sessionMock(opt);const response=await handlers.POST(request('POST',undefined,mutationHeaders));assert.ok([401,403,503].includes(response.status));assert.equal(calls.mint,0)
  }
  const {handlers,calls}=sessionMock();const response=await handlers.POST(request('POST',undefined,{...mutationHeaders,authorization:'Bearer bad'}));assert.equal(response.status,401);assert.deepEqual(calls,{verify:0,lookup:0,mint:0})
})
test('stale owner needs reauthentication, never receives a cookie',async()=>{
  const {handlers,calls}=sessionMock({clock:()=> (authTime+301)*1000})
  const response=await handlers.POST(request('POST',undefined,mutationHeaders));assert.equal(response.status,401);assert.deepEqual(await response.json(),{session:false,recentSignInRequired:true});assert.match(response.headers.get('set-cookie'),/Max-Age=0/);assert.equal(calls.mint,0)
})
test('cookie mint failure or malformed response fails closed',async()=>{
  for(const opt of [{createError:true},{invalidCookie:true}]){const {handlers}=sessionMock(opt);const response=await handlers.POST(request('POST',undefined,mutationHeaders));assert.equal(response.status,503);assert.match(response.headers.get('set-cookie'),/Max-Age=0/)}
})
test('DELETE clears existing cookie without bearer but checks Origin',async()=>{
  const {handlers,calls}=sessionMock();const response=await handlers.DELETE(request('DELETE',undefined,{origin:appOrigin,'sec-fetch-site':'same-origin',cookie}));assert.equal(response.status,200);assert.equal(response.headers.get('set-cookie'),`${COOKIE_NAME}=; Path=${COOKIE_PATH}; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);assert.deepEqual(calls,{verify:0,lookup:0,mint:0})
})
test('session cookie parser rejects malformed, duplicate, injection and oversized cookies',()=>{
  assert.equal(readSessionCookie(request('GET',undefined,{cookie:'other=x; '+cookie})),sessionToken)
  for(const value of ['',COOKIE_NAME+'=bad',cookie+'; '+COOKIE_NAME+'=bad',COOKIE_NAME+'='+sessionToken+'%00','x='.padEnd(17000,'x')+'; '+cookie])assert.equal(readSessionCookie(request('GET',undefined,{cookie:value})),null)
})

const demo=new Uint8Array([1,4,3,9,5,8,7,6,2,0,12,13])
const id='aria/example/en', key='v1/aria/01-example.mp3', expectedHash=await sha256Hex(demo),secret='a'.repeat(64)
const entry={id,key,bytes:demo.length,sha256:expectedHash,durationSeconds:180}
const manifest=JSON.stringify([entry]),manifestSha256=await sha256Hex(new TextEncoder().encode(manifest))
const fullConfig={...config,readerOrigin:FULL_READER_ORIGIN,readerEnvironment:'production',readerSecret:secret,manifest,manifestSha256}
const params={artist:'aria',track:'example',locale:'en'},playPath='/api/music/owner/play/aria/example/en'
const listenHeaders={'sec-fetch-site':'same-origin','sec-fetch-dest':'audio',cookie}
function fullMock({cfg=fullConfig,id=identity,current=account,verifyError=false,lookupError=false,upstream}={}){
  const calls={verify:0,lookup:0,fetch:0}
  const authorize=req=>authorizeOwnerMusicPlayback(req,{settings:()=>cfg,verifySessionCookie:async(token,revoked)=>{assert.equal(token,sessionToken);assert.equal(revoked,true);calls.verify++;if(verifyError)throw Error('expired/revoked');return id},getUser:async uid=>{assert.equal(uid,ownerUid);calls.lookup++;if(lookupError)throw Error('not available');return current}})
  const handler=makeFullPlaybackHandler({settings:()=>cfg,authorize,fetcher:async(url,options)=>{calls.fetch++;assert.equal(url.href,FULL_READER_ORIGIN+'/'+key);assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.cache,'no-store');assert.deepEqual(options.headers,{Authorization:'Bearer '+secret});assert.ok(options.signal);return upstream?upstream():new Response(demo,{headers:{'content-type':'audio/mpeg','content-length':String(demo.length)}})}})
  return {handler,calls}
}
const play=(handler,method='GET',headers={},p=params,path=playPath)=>handler(request(method,path,{...listenHeaders,...headers}),p)

test('each full GET and HEAD rechecks Firebase session revocation/current owner, no credentials forwarded, exact bytes',async()=>{
  const {handler,calls}=fullMock()
  let result=await play(handler);assert.equal(result.status,200);assert.deepEqual(new Uint8Array(await result.arrayBuffer()),demo);assert.equal(result.headers.get('content-length'),String(demo.length));assert.equal(result.headers.get('content-disposition'),'inline');assert.match(result.headers.get('cache-control'),/no-store/);assert.equal(result.headers.get('location'),null);assert.equal(result.headers.get('access-control-allow-origin'),null)
  result=await play(handler,'HEAD');assert.equal(result.status,200);assert.equal((await result.arrayBuffer()).byteLength,0);assert.equal(result.headers.get('content-length'),String(demo.length))
  assert.deepEqual(calls,{verify:2,lookup:2,fetch:2})
})
test('full playback anonymous/malformed/revoked/current account lookup failure/non-owner never touches reader',async()=>{
  for(const {opts,headers} of [{opts:{},headers:{cookie:''}},{opts:{},headers:{cookie:COOKIE_NAME+'=bad'}},{opts:{},headers:{cookie:cookie+'; '+cookie}},{opts:{verifyError:true}},{opts:{id:{...identity,uid:'other',role:'admin'}}},{opts:{id:{...identity,email:'other@example.test'}}},{opts:{id:{...identity,email_verified:false}}},{opts:{id:{...identity,firebase:{sign_in_provider:'password'}}}},{opts:{current:{...account,disabled:true}}},{opts:{lookupError:true}}]){
    const {handler,calls}=fullMock(opts);const result=await play(handler,'GET',headers);assert.ok([401,403,503].includes(result.status));assert.equal(calls.fetch,0);assert.equal((await result.arrayBuffer()).byteLength,0)
  }
})
test('cross-site, same-site subdomain, direct document and foreign origin denied without reading cookie',async()=>{
  for(const headers of [{'sec-fetch-site':'cross-site'},{'sec-fetch-site':'same-site'},{'sec-fetch-dest':'document'},{origin:'https://evil.test'}]){
    const {handler,calls}=fullMock();assert.equal((await play(handler,'GET',headers)).status,403);assert.deepEqual(calls,{verify:0,lookup:0,fetch:0})
  }
})
test('single byte ranges, suffix/open ranges, HEAD ranges, invalid lengths and 416',async()=>{
  const {handler,calls}=fullMock()
  for(const [range,first,last] of [['bytes=2-5',2,5],['bytes=8-',8,11],['bytes=-3',9,11],['bytes=8-99',8,11],['bytes=-99',0,11]]){
    const response=await play(handler,'GET',{range});assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),`bytes ${first}-${last}/12`);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),demo.slice(first,last+1))
  }
  const head=await play(handler,'HEAD',{range:'bytes=1-2'});assert.equal(head.status,206);assert.equal(head.headers.get('content-length'),'2');assert.equal((await head.arrayBuffer()).byteLength,0)
  for(const range of ['', 'bytes=','bytes=0-1,3-4','bytes=12-','bytes=-0','bytes=6-3','bytes=1-9007199254740999','bytes=abc-2','bytes=-9007199254740994']){
    const response=await play(handler,'GET',{range});assert.equal(response.status,416,range);assert.equal(response.headers.get('content-range'),'bytes */12');assert.equal((await response.arrayBuffer()).byteLength,0)
  }
  assert.equal(calls.fetch,6)
})
test('missing/unpinned manifest, missing secret or wrong source origin denies; unknown track/query/path denied',async()=>{
  for(const cfg of [{...fullConfig,manifest:undefined},{...fullConfig,manifestSha256:undefined},{...fullConfig,manifestSha256:'0'.repeat(64)},{...fullConfig,readerSecret:undefined},{...fullConfig,readerSecret:'not-64'},{...fullConfig,readerOrigin:'https://eorliq128-sample-reader.jusntrader38.workers.dev'},{...fullConfig,readerEnvironment:'preview'},{...fullConfig,readerOrigin:FULL_READER_PREVIEW_ORIGIN},{...fullConfig,readerEnvironment:undefined},{...fullConfig,appOrigin:undefined}]){
    const {handler,calls}=fullMock({cfg});assert.equal((await play(handler)).status,503);assert.equal(calls.fetch,0)
  }
  const {handler,calls}=fullMock();for(const p of [{...params,track:'pending'},{...params,locale:'fr'},{...params,track:'../example'},{...params,artist:'lore'}])assert.equal((await play(handler,'GET',{},p)).status,404)
  assert.equal((await play(handler,'GET',{},params,playPath+'?source=unsafe')).status,404);assert.equal(calls.fetch,0)
})
test('corrupt/truncated/overlong/wrong content or ranged/redirected upstream never releases bytes (including Range and HEAD)',async()=>{
  const make=(bytes,headers={'content-type':'audio/mpeg','content-length':'12'},status=200)=>()=>new Response(bytes,{headers,status})
  for(const upstream of [make(Uint8Array.from([99,...demo.slice(1)])),make(demo.slice(1)),make(Uint8Array.from([...demo,8])),make(demo,{'content-type':'text/html','content-length':'12'}),make(demo,{'content-type':'audio/mpeg'}),make(demo,{'content-type':'audio/mpeg','content-length':'12','content-encoding':'gzip'}),make(demo,{'content-type':'audio/mpeg','content-length':'12','content-range':'bytes 0-11/12'},206),make(null,{location:'https://evil.test'},302),()=>{throw Error('timeout')}]){
    const {handler}=fullMock({upstream});for(const method of ['GET','HEAD']){const response=await play(handler,method,{range:'bytes=1-2'});assert.equal(response.status,502);assert.equal((await response.arrayBuffer()).byteLength,0);assert.equal(response.headers.get('location'),null)}
  }
})
test('pin manifest and reject sample, duplicate, missing or extraneous metadata, bad hash, path or algorithm',async()=>{
  const valid=await verifyFullManifest(manifest,manifestSha256);assert.equal(valid.size,1);assert.equal(valid.get(id).key,key)
  for(const records of [[entry,entry],[{...entry,key:'v1/aria/01-example-muestra.mp3'}],[{...entry,key:'v1/joziel/01-example.mp3'}],[{...entry,durationSeconds:60}],[{...entry,bytes:16000001}],[{...entry,sha256:'abc'}],[{...entry,path:'private'}],[{...entry,id:'aria/example?source=en'}]]){const raw=JSON.stringify(records);assert.equal(await verifyFullManifest(raw,await sha256Hex(new TextEncoder().encode(raw))),null)}
})
test('full Worker only accepts scoped Bearer exact allowlisted key, never exposes unauthorized or corrupt bytes',async()=>{
  let calls=0;const encodedManifest=new TextEncoder().encode(manifest);let manifestCalls=0;const manifestObject={size:encodedManifest.length,arrayBuffer:async()=>encodedManifest.buffer};const env={EORLIQ_FULL_READER_SECRET:secret,EORLIQ_FULL_MANIFEST_SHA256:manifestSha256,FULL_MASTERS:{get:async objectKey=>{if(objectKey==='manifests/full-v1.json'){manifestCalls++;return manifestObject};assert.equal(objectKey,key);calls++;return {size:demo.length,arrayBuffer:async()=>demo.buffer}}}}
  const req=(path,headers={},method='GET')=>new Request(FULL_READER_ORIGIN+path,{headers,method})
  const bearer={authorization:'Bearer '+secret}
  assert.equal((await worker.fetch(req('/'+key),env)).status,403);assert.equal((await worker.fetch(req('/'+key,{authorization:'Bearer '+'b'.repeat(64)}),env)).status,403);assert.equal((await worker.fetch(req('/bad',bearer),env)).status,404);assert.equal((await worker.fetch(req('/'+key+'?download=1',bearer),env)).status,404);assert.equal((await worker.fetch(req('/'+key,{...bearer,range:'bytes=1-2'}),env)).status,405);assert.equal((await worker.fetch(req('/'+key,bearer,'PUT'),env)).status,405);assert.equal(calls,0);assert.equal(manifestCalls,0)
  const r=await worker.fetch(req('/'+key,bearer),env);assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),demo);assert.equal(r.headers.get('content-length'),'12');assert.match(r.headers.get('cache-control'),/no-store/);assert.equal(calls,1);assert.equal(manifestCalls,1)
  const corrupt={...env,FULL_MASTERS:{get:async k=>k==='manifests/full-v1.json'?manifestObject:({size:12,arrayBuffer:async()=>Uint8Array.from([99,...demo.slice(1)]).buffer})}};assert.equal((await worker.fetch(req('/'+key,bearer),corrupt)).status,502)
  assert.equal((await worker.fetch(req('/'+key,bearer),{...env,EORLIQ_FULL_MANIFEST_SHA256:'b'.repeat(64)})).status,503)
})

test('full payload exceeds non-streamed 4.5 MB limit yet emits bounded ReadableStream chunks only after verification',async()=>{
  const large=new Uint8Array(5_200_000);large[0]=7;large[large.length-1]=13
  const record={...entry,bytes:large.length,sha256:await sha256Hex(large)}
  const manifest=JSON.stringify([record]);const manifestSha256=await sha256Hex(new TextEncoder().encode(manifest))
  const handler=makeFullPlaybackHandler({settings:()=>({...fullConfig,manifest,manifestSha256}),authorize:async()=>({ok:true}),fetcher:async()=>new Response(large,{headers:{'content-type':'audio/mpeg','content-length':String(large.length)}})})
  const response=await play(handler);assert.equal(response.status,200);assert.equal(response.headers.get('content-length'),String(large.length));let offset=0,count=0;const reader=response.body.getReader()
  for(;;){const {done,value}=await reader.read();if(done)break;assert.ok(value.length<=131072);assert.deepEqual(value,large.subarray(offset,offset+value.length));offset+=value.length;count++}
  assert.equal(offset,large.length);assert.ok(count>1)
})

test('preview reader must be a different pinned origin, never production full or sample reader',async()=>{
  let fetched=false;const handler=makeFullPlaybackHandler({settings:()=>({...fullConfig,readerEnvironment:'preview',readerOrigin:FULL_READER_PREVIEW_ORIGIN}),authorize:async()=>({ok:true}),fetcher:async url=>{assert.equal(url.href,FULL_READER_PREVIEW_ORIGIN+'/'+key);fetched=true;return new Response(demo,{headers:{'content-type':'audio/mpeg','content-length':'12'}})}})
  const response=await play(handler);assert.equal(response.status,200);assert.equal(fetched,true)
})

test('Worker reads fixed bounded R2 manifest only after auth; refuses missing, malformed, oversized or unpinned data',async()=>{
 const encoded=new TextEncoder().encode(manifest),valid={size:encoded.length,arrayBuffer:async()=>encoded.buffer},bad=new TextEncoder().encode('{no json}'),badHash=await sha256Hex(bad),auth={authorization:'Bearer '+secret}
 const make=(object,digest=manifestSha256)=>{const calls=[];return {calls,env:{EORLIQ_FULL_READER_SECRET:secret,EORLIQ_FULL_MANIFEST_SHA256:digest,FULL_MASTERS:{get:async k=>{calls.push(k);if(k==='manifests/full-v1.json')return object;throw Error('asset must not be reached')}}}}}
 const req=(path,headers=auth)=>new Request(FULL_READER_ORIGIN+path,{headers})
 for(const [object,digest] of [[null,manifestSha256],[{size:64001,arrayBuffer:async()=>assert.fail('oversized')},manifestSha256],[{size:encoded.length+1,arrayBuffer:async()=>encoded.buffer},manifestSha256],[{size:2,arrayBuffer:async()=>Uint8Array.from([0xff,0xfe]).buffer},manifestSha256],[{size:bad.length,arrayBuffer:async()=>bad.buffer},badHash],[valid,'b'.repeat(64)]]){const {env,calls}=make(object,digest);assert.equal((await worker.fetch(req('/'+key),env)).status,503);assert.deepEqual(calls,['manifests/full-v1.json'])}
 const {env,calls}=make(valid);for(const [request,status] of [[req('/'+key,{}),403],[req('/manifests/full-v1.json'),404],[req('/'+key+'?key=manifests/full-v1.json'),404],[req('/v1/aria/%2e%2e%2fmanifests/full-v1.json'),404]])assert.equal((await worker.fetch(request,env)).status,status)
 assert.deepEqual(calls,[]);assert.equal((await worker.fetch(req('/v1/aria/unknown.mp3'),env)).status,404);assert.deepEqual(calls,['manifests/full-v1.json'])
})
