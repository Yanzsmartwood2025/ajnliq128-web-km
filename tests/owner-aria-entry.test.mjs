import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {makeOwnerDemoHandlers,OWNER_EMAIL} from '../lib/owner-demo/service.mjs'
import {ARIA_V30_SAVE_PIN,enabledAriaV30} from '../lib/owner-demo/game-save-spec.mjs'
import {ARIA_V30_SHELL_PARTS} from '../lib/owner-demo/part-spec.mjs'
import {selectPinnedParts} from '../lib/owner-demo/part-reader.mjs'
import {isolateDemoDocument} from '../lib/owner-demo/document.mjs'
import worker from '../infra/owner-demo/reader.mjs'
const have=!!process.env.AJN_ARIA_V30_FILE,shell=have?fs.readFileSync(process.env.AJN_ARIA_V30_FILE):Buffer.alloc(ARIA_V30_SAVE_PIN.bytes),secret='a'.repeat(64),token='abcdefghi.jklmnopq.rstuvwxyz'
const sha=b=>createHash('sha256').update(b).digest('hex')
const id={uid:'test-only',email:OWNER_EMAIL,email_verified:true},owner={uid:id.uid,email:OWNER_EMAIL,emailVerified:true,disabled:false}
const request=(headers={authorization:'Bearer '+token})=>new Request('https://ajnliq128.com/api/owner-demo/aria',{headers})
let reads=0
const opts={verifyToken:async()=>id,getUser:async()=>owner,readerSecret:()=>secret,entries:{aria:ARIA_V30_SAVE_PIN},fetcher:async u=>{reads++;const p=ARIA_V30_SHELL_PARTS.parts.find(x=>x.path===u.pathname);assert.ok(p);const b=shell.subarray(p.offset,p.offset+p.bytes);return new Response(b,{headers:{'content-type':'application/octet-stream','content-length':String(b.length),'cache-control':'private,no-store'}})}}
test('strict shell authorization and all capabilities exact only',async()=>{
 assert.ok(enabledAriaV30(ARIA_V30_SAVE_PIN));if(have)assert.equal(sha(shell),ARIA_V30_SAVE_PIN.sha256)
 assert.equal((await makeOwnerDemoHandlers(opts).artifact(request({}),'aria')).status,401)
 assert.equal((await makeOwnerDemoHandlers({...opts,getUser:async()=>({...owner,email:'else@test.example'})}).artifact(request(),'aria')).status,403)
 assert.equal((await makeOwnerDemoHandlers({...opts,entries:{aria:{...ARIA_V30_SAVE_PIN,sha256:'0'.repeat(64)}}}).artifact(request(),'aria')).status,404)
 assert.equal(reads,0)
 if(!have)return
 const r=await makeOwnerDemoHandlers(opts).artifact(request(),'aria');assert.equal(r.status,200);assert.equal(sha(Buffer.from(await r.arrayBuffer())),ARIA_V30_SAVE_PIN.sha256)
 for(const [key,value] of Object.entries({'X-AJN-Game-Save':'v1','X-AJN-Aria-Cinematic':'aria-first-portal-v25','X-AJN-Aria-Combat-Media':'aria-combat-media-v2','X-AJN-Aria-Prologue':'aria-prologue-v4-480p','X-AJN-Aria-Entry':'v1'}))assert.equal(r.headers.get(key),value)
 assert.equal(reads,4);assert.equal(r.headers.get('X-AJN-Aria-Master'),null);assert.match(r.headers.get('cache-control'),/no-store/)
})
test('partial or arbitrary storage requests forbidden; opaque document nonce unique',async()=>{
 assert.equal(selectPinnedParts(ARIA_V30_SHELL_PARTS,0,1000000),null)
 assert.equal(selectPinnedParts(ARIA_V30_SHELL_PARTS,0,shell.length).length,4)
 const raw=have?shell.toString():'<!doctype html><html><head></head><body></body></html>';const d=isolateDemoDocument(raw,undefined,undefined,'a'.repeat(24),'b'.repeat(48),'c'.repeat(24),'d'.repeat(48))
 assert.ok(d.includes('name="ajn-aria-entry-nonce" content="'+ 'd'.repeat(48)+'"'));assert.match(d,/connect-src 'none'/)
 assert.throws(()=>isolateDemoDocument(raw,undefined,undefined,undefined,'b'.repeat(48),undefined,'d'.repeat(48)))
 let read=0;const env={DEMO_READER_SECRET:secret,DEMO_BUCKET:{get:async key=>{read++;const p=ARIA_V30_SHELL_PARTS.parts.find(x=>x.path.slice(1)===key);return p?{size:p.bytes,body:new Response(shell.subarray(p.offset,p.offset+p.bytes)).body}:null}}}
 for(const p of ARIA_V30_SHELL_PARTS.parts){assert.equal((await worker.fetch(new Request('https://reader.test'+p.path),env)).status,401);assert.equal((await worker.fetch(new Request('https://reader.test'+p.path,{headers:{authorization:'Bearer '+secret}}),env)).status,200)}
 assert.equal(read,4);assert.equal((await worker.fetch(new Request('https://reader.test/v1/aria/v30.html',{headers:{authorization:'Bearer '+secret}}),env)).status,404)
})
