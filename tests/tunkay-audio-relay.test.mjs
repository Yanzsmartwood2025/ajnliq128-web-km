import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import {serve,trusted,parseRange} from '../infra/fuego-audio/worker.mjs'
const now=2000000000
const team='juan-s-projects-001ec0d9',issuer='https://oidc.vercel.com/'+team
const owner='team_PS4pTA3XpqLS6fxNT9hoyktN',project='prj_QWo756quPj9W1xluEwawmlgycMau'
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify'])
const jwk=await crypto.subtle.exportKey('jwk',kp.publicKey)
const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
async function jwt(change={},header={}){
 const body=encode({typ:'JWT',alg:'RS256',kid:'test',...header})+'.'+encode({iss:issuer,aud:'https://vercel.com/'+team,owner_id:owner,project_id:project,environment:'production',sub:'owner:'+team+':project:ajnliq128:environment:production',exp:now+500,iat:now-500,nbf:now-500,...change})
 return 'Bearer '+body+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,Buffer.from(body))).toString('base64url')
}
test('pinned project may authenticate but unrelated and expired claims cannot',async()=>{
 const get=(iss,kid)=>iss===issuer&&kid==='test'?jwk:null
 const ok=await jwt()
 assert.equal(await trusted(ok,now,get),true)
 for(const c of [{exp:now-1},{iat:now+500},{aud:'different'},{project_id:'different'},{owner_id:'different'},{sub:'different'},{environment:'development'},{iss:'https://elsewhere.example/'}])assert.equal(await trusted(await jwt(c),now,get),false)
 assert.equal(await trusted(await jwt({},{alg:'none'}),now,get),false)
 assert.equal(await trusted(ok.slice(0,ok.lastIndexOf('.')+1)+'madeup',now,get),false)
})
test('range parsing and allowlist block download directory and unauthorized keys',async()=>{
 const env={AUDIO:{head:async key=>({size:10,httpEtag:'"a"'}),get:async(key,opts)=>({size:10,httpEtag:'"a"',body:new Uint8Array(opts?.range?.length??10)})}}
 const req=(key,range,method='GET')=>new Request('https://origin.example/'+key,{method,headers:range?{range}:{}})
 let r=await serve(req('musica/menu.mp3','bytes=2-4'),env,async()=>true)
 assert.equal(r.status,206);assert.equal(r.headers.get('content-range'),'bytes 2-4/10');assert.equal((await r.arrayBuffer()).byteLength,3)
 assert.equal((await serve(req('musica/menu.mp3','bytes=8-4'),env,async()=>true)).status,416)
 assert.equal((await serve(req('musica/menu.mp3'),env,async()=>false)).status,401)
 assert.equal((await serve(req('manifest.json'),env,async()=>true)).status,404)
 assert.equal((await serve(req('musica/menu.mp3',null,'POST'),env,async()=>true)).status,405)
 assert.deepEqual(parseRange('bytes=-4',10),{offset:6,length:4})
})
test('Vercel rejects standalone loads and only relays in-game',async()=>{
 const source=await readFile(new URL('../app/api/tunkay/audio/[...clip]/route.js',import.meta.url),'utf8')
 const app=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'))
 const url='https://ajnliq128.vercel.app/api/tunkay/audio/musica/menu.mp3', ctx={params:Promise.resolve({clip:['musica','menu.mp3']})}
 assert.equal((await app.GET(new Request(url),ctx)).status,403)
 const fake=new Request(url,{headers:{referer:'https://other.example/tunkay/index.html','sec-fetch-site':'cross-site'}})
 assert.equal((await app.GET(fake,ctx)).status,403)
 const call=new Request(url,{headers:{referer:'https://ajnliq128.vercel.app/tunkay/index.html','sec-fetch-site':'same-origin','sec-fetch-dest':'audio'}})
 assert.equal((await app.GET(call,ctx)).status,503)
})
