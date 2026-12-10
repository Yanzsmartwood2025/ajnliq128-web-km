import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick} from '../../public/tunkay/combat.mjs'
import {prepareDuelShowcase,showcaseOpeningCommands} from '../../public/tunkay/duel-showcase.mjs'
import {modernContactSample} from '../../public/tunkay/signature-routing.mjs'
test('audio exhibition uses real light/strong exchanges and yields control without setting a result',()=>{
 const m=createMatch(60,'studio',true,1,true)
 m.fighters=['lore','nayla'];m.livePowers=true
 assert.equal(showcaseOpeningCommands(m),null)
 prepareDuelShowcase(m)
 assert.deepEqual(m.players.map(p=>p.hp),[100,100])
 const heard=[]
 let handedBack=false
 for(let f=0;f<240;f++){
   const dt=1/60
   m.hitBursts=m.hitBursts.filter(e=>(e.age+=dt)<e.duration)
   if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
   const command=showcaseOpeningCommands(m)
   if(!command){handedBack=true;break}
   tick(m,command,dt)
   heard.push(...m.hitBursts.filter(e=>e.age===0).map(e=>[e.defender,modernContactSample(e)]))
 }
 assert.deepEqual(heard,[['nayla','hit-light'],['lore','hit-light'],['lore','hit-heavy']])
 assert.deepEqual(m.players.map(p=>p.hp),[95,98])
 assert.equal(handedBack,true)
 assert.equal(m.result,null)
})
