import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,tick,deckOffset,FLOOR,POWER_COST,canStartPower,availableBreaker} from '../public/tunkay/combat.mjs'
import {doubleImpactCel,DOUBLE_IMPACT_FIT,DOUBLE_IMPACT_FIRST_BEAT,DOUBLE_IMPACT_SECOND_BEAT,JOZIEL_DOUBLE_IMPACT} from '../public/tunkay/joziel-double-impact.mjs'
import {makeCamera} from '../public/tunkay/fight-camera.mjs'
import {renderFrame,warmBattleArt} from '../public/tunkay/scene.mjs'
const frame=1/120,hold={move:0}
function trial(direction,plan='hit',arena='studio'){
 const m=createMatch(60,arena,false,3,false);m.fighters=['joziel','aria'];m.jozielPower='double-impact';m.livePowers=true
 const [a,b]=m.players;a.x=612-direction*34;b.x=a.x+direction*(plan==='miss'?144:68);a.facing=direction;b.facing=-direction;a.energy=100;b.energy=45
 if(plan==='wrong')m.fighters[1]='lore'
 if(plan==='palette')m.costumes=[100,0]
 if(plan==='lowhp')b.hp=1
 const phases=[],events=[],impacts=[],defenses=[];let first=null,last=null,previous=false,landed=false,spentAt=-1,exit=null
 for(let i=0;i<600;i++){
   const ready=availableBreaker(b,a)==='breaker'
   const defend=plan==='block'?{move:0,down:true}:plan==='breaker'&&ready?{move:direction,breaker:true}:hold
   tick(m,[i===0?{move:0,power:true,powerVariant:'charged'}:hold,defend],frame)
   phases.push([a.state,b.state,m.result]);events.push(...m.powerEvents);impacts.push(...m.impactAudioEvents);defenses.push(...m.defenseEvents)
   if(m.powerSequence){
     const t=m.powerSequence.time
     const pose=doubleImpactCel(t,direction)
     assert.ok(pose)
     first??=pose;last=pose
   }
   if(a.energy<100&&spentAt<0)spentAt=i
   if(previous&&!m.powerSequence){exit={x:b.x,y:b.y,vy:b.vy,fall:b.fall};}
   previous=Boolean(m.powerSequence)
   if(exit&&b.y===FLOOR)landed=true
   if(landed)break
 }
 return {m,events,impacts,defenses,first,last,exit,landed,spentAt}
}
test('real two-hit sequence uses one confirmed grab, both canonical facing cels and normal flight',()=>{
 for(const arena of ['studio','bridge','cloud'])for(const d of [1,-1]){
   const r=trial(d,'hit',arena)
   assert.equal(r.events.filter(x=>x.kind==='power-start').length,1)
   assert.equal(r.events.find(x=>x.kind==='power-start').damage,0)
   const hits=r.impacts.filter(x=>x.hit&&x.contact?.kind==='hit')
   assert.deepEqual(hits.map(x=>x.cue),['double-impact-palm-1','double-impact-palm-2'])
   assert.deepEqual(hits.map(x=>x.damage),[12,18])
   assert.equal(r.m.players[1].hp,70)
   assert.ok(r.spentAt>0)
   assert.equal(r.first.first,true)
   assert.equal(r.last.first,false)
   assert.equal(r.first.right,d>0)
   assert.notEqual(r.first.sheet,r.last.sheet)
   assert.ok(r.exit.vy<0&&r.exit.y<FLOOR&&r.landed)
 }
 assert.equal(doubleImpactCel(DOUBLE_IMPACT_FIRST_BEAT,1).frame,3)
 assert.equal(doubleImpactCel(DOUBLE_IMPACT_SECOND_BEAT,-1).frame,4)
 assert.equal(doubleImpactCel(JOZIEL_DOUBLE_IMPACT.total,-1),null)
})
test('blocked, missed, broken, unsupported rival, and custom palette never spend MAX or stage the pair',()=>{
 for(const name of ['block','miss','breaker','wrong','palette']){
  const r=trial(1,name)
  assert.equal(r.events.some(x=>x.kind==='power-start'),false,name)
  assert.equal(r.m.players[0].energy,POWER_COST,name)
  assert.equal(r.m.players[1].hp,100,name)
  if(name==='block')assert.ok(r.impacts.some(x=>x.blocked),name)
  if(name==='breaker')assert.ok(r.defenses.some(x=>x.type==='breaker'),name)
 }
})
test('on 1HP the normal victory/KO system is triggered only on the second impact',()=>{
 const r=trial(-1,'lowhp')
 assert.equal(r.events.find(x=>x.cue==='double-impact-palm-1').damage,0)
 assert.equal(r.events.find(x=>x.cue==='double-impact-palm-2').damage,1)
 assert.ok(r.impacts.find(x=>x.cue==='double-impact-palm-2').knockout)
})

test('actual renderer draws original paired cels in both facings and anchors them on bridge and flat stages',()=>{
 const OldImage=globalThis.Image,oldDocument=globalThis.document
 globalThis.Image=class{
   constructor(){this.complete=true}
   set src(s){this.asset=s;this.naturalWidth=s.includes('Primer-jal')?1024:s.includes('Joziel-Aria-mira')?1536:800;this.naturalHeight=s.includes('doble-impacto')?640:500}
 }
 try{
  const gradient={addColorStop(){}}
  const draws=[]
  const ctx=new Proxy({canvas:{dataset:{}},drawImage(img,...args){if(img.asset?.includes('doble-impacto'))draws.push({s:img.asset,args})},createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  for(const arena of ['studio','bridge'])for(const facing of [-1,1]){
    const m=createMatch(60,arena,false)
    m.fighters=['joziel','aria'];m.livePowers=true;m.jozielPower='double-impact';m.costumes=[0,0]
    const [a,b]=m.players;a.x=480;b.x=a.x+facing*65;a.facing=facing;b.facing=-facing;a.energy=100
    const camera=makeCamera({stablePortrait:true}),phases=new Set()
    warmBattleArt(arena,m.fighters,{doubleImpact:true})
    for(let i=0;i<400;i++){
      tick(m,[i===0?{move:0,power:true,powerVariant:'charged'}:hold,hold],frame)
      if(!m.powerSequence&&phases.size===0)continue
      renderFrame(ctx,390,720,camera,m,i*frame,frame,'on',0,false,true)
      if(!m.powerSequence){assert.equal(ctx.canvas.dataset.doubleImpact,undefined);break}
      assert.ok(ctx.canvas.dataset.doubleImpact)
      const {s,args}=draws.at(-1)
      assert.ok(s.includes(facing>0?'derecha':'izquierda'))
      phases.add(s.includes('Primer-jal')?'first':'second')
      const y=FLOOR+(arena==='bridge'?deckOffset(a.x):0)-DOUBLE_IMPACT_FIT.sole*DOUBLE_IMPACT_FIT.scale
      assert.ok(Math.abs(args[5]-y)<.001)
      assert.ok(Math.abs(args[6]/args[7]-1.6)<.001)
    }
    assert.deepEqual([...phases],['first','second'])
  }
 }finally{globalThis.Image=OldImage;globalThis.document=oldDocument}
})
