import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'

async function route(decoded, { allowedEmail='operator@example.test', failStorage=false }={}) {
  const checked=[], writes=[]
  const tsFile=await readFile(new URL('../app/api/lumenfall/session/route.ts',import.meta.url),'utf8')
  const code=ts.transpileModule(tsFile,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
  const exports={}
  const deps={
    'next/server': {NextResponse:{json:(body,{status,headers})=>({body,status,headers})}},
    'crypto': {randomInt:()=>123456},
    '@/lib/firebase-admin':{adminAuth:{verifyIdToken:async (_token,revoked)=>{
      checked.push(revoked);return decoded
    }}},
    '@/lib/supabase-admin':{supabaseAdminRest:async (path,options)=>{
      if(failStorage)throw Error('mock provider error')
      if(options)writes.push(JSON.parse(options.body))
      return [{display_name:'Account name',game_code:'123456'}]
    }},
  }
  vm.runInNewContext(code,{exports,require:key=>deps[key],URL,console:{error(){}},process:{env:{LUMENFALL_LIVE_EMAIL:allowedEmail}}})
  const call=mode=>exports.POST(new Request('https://example.test/session'+(mode?'?mode=live':''),{
    method:'POST',headers:{Authorization:'Bearer mock'},
  }))
  return {call,checked,writes}
}

test('verified operator keeps Joziel label in play and live; live never writes user data',async()=>{
  const {call,checked,writes}=await route({uid:'owner',email:'OPERATOR@example.test',email_verified:true,name:'Account name',picture:'https://example.test/avatar.png'})
  const normal=await call(false)
  assert.equal(normal.body.user.displayName,'Joziel')
  assert.equal(normal.body.user.photoURL,null)
  assert.equal(writes[0].display_name,'Account name')
  const live=await call(true)
  assert.equal(live.body.user.displayName,'Joziel')
  assert.equal(live.body.user.email,undefined)
  assert.equal(live.headers['Cache-Control'],'no-store')
  assert.equal(writes.length,1)
  assert.deepEqual(checked,[false,true])
})

test('regular accounts keep normal play, but only the configured verified account is the live operator',async()=>{
  for(const [email,email_verified,allowedEmail] of [
    ['other@example.test',true,'operator@example.test'],
    ['operator@example.test',false,'operator@example.test'],
    ['operator@example.test',true,''],
  ]){
    const {call}=await route({uid:'player',email,email_verified,name:'Regular player'},{allowedEmail})
    assert.equal((await call(false)).body.user.displayName,'Regular player')
    assert.equal((await call(true)).status,403)
  }
})

test('internal provider failures are not included in the response',async()=>{
  const {call}=await route({uid:'player'},{failStorage:true})
  const response=await call(false)
  assert.equal(response.status,500)
  assert.equal(response.body.details,undefined)
})
