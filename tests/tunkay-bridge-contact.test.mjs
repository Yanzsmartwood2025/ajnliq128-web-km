import test from 'node:test'
import assert from 'node:assert/strict'
import {bridgeContact,createBridgeMotion} from '../public/tunkay/bridge-contact.mjs'
import {createMatch,tick,FLOOR,WORLD_WIDTH} from '../public/tunkay/combat.mjs'
import {createStageDepth,stageFrame} from '../public/tunkay/stage-depth.mjs'

const dt=1/60
test('running x motion and actual combat landing send normalized events both ways',()=>{
  for(const [fighter,direction] of [['aria',1],['joziel',-1],['nayla',1],['lore',-1]]){
    const match=createMatch(60,'bridge')
    match.fighters=[fighter,'black']
    const p=match.players[0]
    p.x=direction>0?370:830
    match.players[1].x=direction>0?1030:170
    const events=[]
    for(let i=0;i<105;i++){
      const before={...p}
      tick(match,[{move:i<38?direction:0,jump:i===40},{move:0}],dt)
      const e=bridgeContact(before,p,fighter,dt)
      if(e)events.push(e)
    }
    assert.ok(events.filter(e=>e.kind==='step').length>=2, fighter)
    const land=events.filter(e=>e.kind==='landing')
    assert.equal(land.length,1, fighter)
    assert.ok(land[0].amount>=.7 && land[0].amount<=1)
    assert.ok(events.every(e=>e.x>=0&&e.x<=1))
  }
})
test('blocked walking, stationary pose resets and fighter still airborne never register a step',()=>{
  const run={state:'run',frame:.05,x:WORLD_WIDTH-46,y:FLOOR}
  assert.equal(bridgeContact(run,{...run,frame:.09},'aria',dt),null)
  assert.equal(bridgeContact(run,{...run,state:'idle',x:run.x-30,frame:0},'aria',dt),null)
  assert.equal(bridgeContact({...run,state:'jump',y:FLOOR-12,vy:230},{...run,y:FLOOR-2},'aria',dt),null)
  assert.equal(bridgeContact({...run,y:FLOOR-20,vy:-100},run,'aria',dt),null)
  assert.equal(bridgeContact({...run,y:FLOOR-20,vy:370},run,'aria',dt)?.kind,'landing')
})
test('localized envelopes decay and only bridge non-reduced frames forward a copy to the host',()=>{
  const motion=createBridgeMotion()
  motion.add([{x:.13,amount:.25},{x:.91,amount:.75}])
  const first=motion.read()
  assert.equal(first.amount,1)
  assert.ok(Math.abs(first.x-.715)<1e-9)
  motion.advance(.2)
  assert.ok(motion.read().amount<.25)
  const frames=[]
  const doc={documentElement:{dataset:{}},body:{appendChild(){}},createElement(){
    const host={draw(input){frames.push(input);return {width:2,height:2}},get arena(){return new URL(element.src,'https://example.test').searchParams.get('arena')}}
    const element={title:'',style:{},remove(){},setAttribute(){},addEventListener(){},contentWindow:{__tunkayStageHost:host}}
    return element
  }}
  const scene=createStageDepth(doc,{bridgeMotion:motion.read})
  const ctx={canvas:{width:120,height:120},drawImage(){}}
  const base=stageFrame(120,120,1,600,80,0)
  assert.equal(scene.draw(ctx,'bridge',base),true)
  assert.deepEqual(frames.at(-1).bridgeMotion,motion.read())
  assert.equal(base.bridgeMotion,undefined)
  scene.draw(ctx,'bridge',{...base,reducedMotion:true})
  assert.equal(frames.at(-1).bridgeMotion,undefined)
  scene.draw(ctx,'studio',base)
  assert.equal(frames.at(-1).bridgeMotion,undefined)
  motion.advance(2)
  assert.equal(motion.read(),null)
})
