import {readFile} from 'node:fs/promises'
import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import sharp from 'sharp'
import ts from 'typescript'
import {canonicalVisionPng,readVisionBody,VISION_BODY_BYTES} from '../lib/vision-image.mjs'

async function loadRoute(path,deps) {
  const src=await readFile(new URL('../'+path,import.meta.url),'utf8')
  const code=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
  const exports={}
  vm.runInNewContext(code,{
    exports,require:name=>name==='next/server'
      ?{NextResponse:{json:(data,{status=200,headers={}}={})=>({data,status,headers})}}
      :deps[name],process:{env:{}},console:{error(){},warn(){}},
  })
  return exports
}

test('vision keeps ordinary PNG pixels, drops metadata, and bounds dimensions',async()=>{
  const png=await sharp({create:{width:1600,height:200,channels:3,background:'#307090'}})
    .withMetadata({density:110}).png().toBuffer()
  const result=await canonicalVisionPng('data:image/png;base64,'+png.toString('base64'))
  assert.ok(result)
  const meta=await sharp(Buffer.from(result,'base64')).metadata()
  assert.equal(meta.format,'png')
  assert.equal(meta.width,1400)
  assert.equal(meta.height,175)
  assert.equal(meta.exif,undefined)
  assert.equal(await canonicalVisionPng(null),null)
})

test('vision body reader has a bounded request size',async()=>{
  const ordinary=JSON.stringify({image:'sample'})
  assert.equal(await readVisionBody(new Request('https://test.local',{method:'POST',body:ordinary})),ordinary)
  const oversized=' '.repeat(VISION_BODY_BYTES+1)
  assert.equal(await readVisionBody(new Request('https://test.local',{method:'POST',body:oversized})),null)
})

test('vision does not read a drawing before checking the account',async()=>{
  let processing=0
  const route=await loadRoute('app/api/vision/route.ts',{
    '@/lib/firebase-admin':{adminAuth:{verifyIdToken:async()=>{throw Error('mock authorization declined')}}},
    '@/lib/vision-image.mjs':{readVisionBody:async()=>{processing++;return ''},canonicalVisionPng:async()=>null},
  })
  const r=await route.POST(new Request('https://test.local',{method:'POST',body:'{}'}))
  assert.equal(r.status,401)
  assert.equal(processing,0)
  assert.equal(r.headers['Cache-Control'],'no-store')
})

test('an ordinary retry returns the saved conversation message without rewriting it',async()=>{
  const saved={id:'stored-message',contenido:'Texto ya guardado'}
  const calls=[]
  const route=await loadRoute('app/api/aria/data/route.ts',{
    '@/lib/firebase-admin':{adminAuth:{verifyIdToken:async()=>({uid:'verified-owner'})}},
    '@/lib/supabase-admin':{supabaseAdminRest:async(path,init)=>{
      calls.push([path,init])
      if(calls.length===1)return [{id:'conversation-one'}]
      if(calls.length===2)return []
      if(calls.length===3)return [saved]
      throw Error('Mock received an unexpected operation')
    }},
  })
  const r=await route.POST(new Request('https://test.local',{method:'POST',headers:{Authorization:'Bearer mock'},
    body:JSON.stringify({action:'save_message',conversationId:'conversation-one',role:'user',content:'Texto ya guardado',clientMessageId:'client-retry'})}))
  assert.equal(r.status,200)
  assert.equal(r.data.data,saved)
  assert.equal(calls.length,3)
  assert.match(calls[1][1].headers.Prefer,/ignore-duplicates/)
  assert.match(calls[2][0],/conversacion_id=eq\.conversation-one/)
  assert.match(calls[2][0],/client_message_id=eq\.client-retry/)
})
