import test from 'node:test';
import assert from 'node:assert/strict';
import reader from './reader.mjs';
import { manifest } from './manifest.mjs';
const path=Object.keys(manifest)[0],size=manifest[path].bytes,secret='a'.repeat(64);let hits=0;
const env={SAMPLE_READER_SECRET:secret,SAMPLES:{get:async(key)=>{hits++;assert.equal(key,path.slice(1));return {size,body:new Uint8Array(size)}},head:async()=>({size})}};
const req=(url,method='GET',token=secret)=>new Request('https://reader.example'+url,{method,headers:token?{authorization:'Bearer '+token}:{}});
test('allowlist contains exactly 38 physical samples <=60s',()=>{assert.equal(Object.keys(manifest).length,38);for(const e of Object.values(manifest))assert.ok(e.seconds<=60&&e.bytes<=2000000)});
test('no auth, wrong auth, full paths, query and POST rejected before storage',async()=>{hits=0;for(const [u,m,t,status] of [[path,'GET','',403],[path,'GET','b'.repeat(64),403],['/album-privado/full.mp3','GET',secret,404],[path+'?mode=full','GET',secret,404],[path,'POST',secret,405]])assert.equal((await reader.fetch(req(u,m,t),env)).status,status);assert.equal(hits,0)});
test('approved GET and HEAD only',async()=>{const r=await reader.fetch(req(path),env);assert.equal(r.status,200);assert.equal(r.headers.get('content-length'),String(size));assert.equal((await r.arrayBuffer()).byteLength,size);assert.equal((await reader.fetch(req(path,'HEAD'),env)).status,200)});
test('wrong underlying size rejected',async()=>{const e={...env,SAMPLES:{get:async()=>({size:3,body:new Uint8Array(3)})}};assert.equal((await reader.fetch(req(path),e)).status,502)})
