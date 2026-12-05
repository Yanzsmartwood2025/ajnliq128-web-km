import assert from 'node:assert/strict'
import test from 'node:test'
import { createFuegoFightCommentary, fuegoMatchResult } from '../public/tunkay/broadcast/fuego-commentary.mjs'

const frame={serial:1,fighters:['joziel','aria'],hp:[100,100],active:true,finished:false}
test('real health delta can trigger dialogue, one cue per moment and spaced out',()=>{
  let t=0
  const c=createFuegoFightCommentary({now:()=>t})
  assert.deepEqual(c.observe(frame),[])
  t=500
  const hit=c.observe({...frame,hp:[81,100]})
  assert.deepEqual(hit.map(x=>x.presenter),['Maia','Noa'])
  assert.match(hit[0].text,/costó vida a Joziel/)
  t=700
  assert.deepEqual(c.observe({...frame,hp:[19,91]}),[])
  t=8000
  assert.match(c.observe({...frame,hp:[19,90]})[0].text,/Joziel está en apuros/)
  t=18000
  assert.match(c.observe({...frame,hp:[19,23]})[0].text,/Joziel recortó/)
  t=28000
  assert.deepEqual(c.observe({...frame,hp:[19,23]}),[])
})
test('live result interrupts cooldown and is reported once without predicting a winner',()=>{
  const c=createFuegoFightCommentary({now:()=>100})
  c.observe(frame)
  assert.deepEqual(c.observe({...frame,hp:[0,34],finished:false}),[])
  const final={...frame,hp:[0,34],finished:true,winner:'aria',score:'0 · 2'}
  assert.match(c.observe(final)[0].text,/Aria gana la pelea.*0 · 2/)
  assert.deepEqual(c.observe(final),[])
  assert.match(c.observe({...final,serial:2,winner:'draw',score:'1 · 1'})[0].text,/Empate.*1 · 1/)
  assert.deepEqual(fuegoMatchResult('director', '3 · 0'),[])
  assert.doesNotMatch(fuegoMatchResult('joziel','<script>')[0].text,/script/)
})
