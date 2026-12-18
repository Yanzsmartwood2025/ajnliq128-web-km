import assert from 'node:assert/strict'
import test from 'node:test'
import { roomAction } from '../lib/aria-room-actions.mjs'
import { makeAriaRoom, validRoomWav } from '../app/api/tunkay/aria-sala/service.mjs'

function wave(seconds=1){
  const wav=Buffer.alloc(44+32000*seconds)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28)
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  return wav
}
const request=(body,type='application/json')=>new Request('https://example.test/api/tunkay/aria-sala',{
  method:'POST',headers:{'Content-Type':type},body:type==='application/json'?JSON.stringify(body):body
})
const setup=(opts={})=>{
  const calls=[]
  const fetcher=async (url,options)=>{
    calls.push({url,options})
    if(url.includes('/listen'))return Response.json({results:{channels:[{alternatives:[{transcript:'Aria, salta.'}]}]}})
    if(url.includes('/speak'))return new Response(new Uint8Array([255,251,20]),{headers:{'Content-Type':'audio/mpeg'}})
    if(url.includes('groq.com'))return Response.json({choices:[{message:{content:JSON.stringify({reply:'Claro, aquí voy.',action:'hacer-cualquier-cosa'})}}]})
    return Response.json({candidates:[{content:{parts:[{text:'{"reply":"Hola, Juan.","action":null}'}]}}]})
  }
  return {calls,...makeAriaRoom({
    settings:()=>({deepgram:'dg-test',groq:'groq-test'}),
    authorize:async()=>({ok:true,identity:{uid:'sandbox'}}),
    fetcher,...opts
  })}
}

test('interpreta órdenes españolas directas, sin disparar negaciones',()=>{
  assert.equal(roomAction('Aria, salta.'),'saltar')
  assert.equal(roomAction('¿Puedes caminar un poco, por favor?'),'caminar')
  assert.equal(roomAction('Aria, mira hacia la derecha'),'mirar-derecha')
  assert.equal(roomAction('Por favor, pestañea'),'parpadear')
  assert.equal(roomAction('no saltes'),null)
})
test('WAV mono 16 kHz exacto, rechaza alteraciones y duración excesiva',()=>{
  assert.equal(validRoomWav(wave(8)),true)
  assert.equal(validRoomWav(wave(9)),false)
  const wrong=wave();wrong.writeUInt16LE(2,22);assert.equal(validRoomWav(wrong),false)
})
test('sin operador o sin proveedores no hay tráfico externo',async()=>{
  const denied=setup({authorize:async()=>({ok:false,status:401})})
  assert.equal((await denied.POST(request({text:'salta'}))).status,401)
  assert.equal(denied.calls.length,0)
  const disabled=setup({settings:()=>({deepgram:'dg-only'})})
  assert.equal((await disabled.POST(request({text:'salta'}))).status,503)
  assert.equal(disabled.calls.length,0)
})
test('audio español → STT → Groq → voz española, prioriza orden útil sobre respuesta no permitida',async()=>{
  const svc=setup()
  const response=await svc.POST(request(wave(),'audio/wav'))
  assert.equal(response.status,200)
  assert.deepEqual(await response.json(),{transcript:'Aria, salta.',reply:'Claro, aquí voy.',action:'saltar',provider:'Groq',audio:'//sU',voice:'Deepgram'})
  assert.match(svc.calls[0].url,/language=es/)
  assert.match(svc.calls[2].url,/aura-2-celeste-es/)
  assert.equal(response.headers.get('Cache-Control'),'no-store')
})
test('texto usa Gemini cuando Groq no existe, con respuesta real etiquetada',async()=>{
  const svc=setup({settings:()=>({deepgram:'dg-test',gemini:'gemini-test'})})
  const answer=await (await svc.POST(request({text:'¿Cómo estás?'}))).json()
  assert.equal(answer.provider,'Gemini');assert.equal(answer.reply,'Hola, Juan.')
  assert.equal(svc.calls.length,2)
})
test('bloquea acciones no permitidas, no envía audio excesivo y limita uso',async()=>{
  const svc=setup()
  const out=await (await svc.POST(request({text:'Haz cualquier acción extraña.'}))).json()
  assert.equal(out.action,null)
  assert.equal((await svc.POST(request(wave(9),'audio/wav'))).status,413)
  for(let i=0;i<6;i++)assert.equal((await svc.POST(request({text:'camina'}))).status,200)
  assert.equal((await svc.POST(request({text:'camina'}))).status,429)
})
