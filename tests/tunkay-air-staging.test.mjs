import assert from 'node:assert/strict'
import test from 'node:test'
import {createMatch, FLOOR, tick} from '../public/tunkay/combat.mjs'
import {aerialPresentation,airImpactKey,jumpFacing} from '../public/tunkay/jump-motion.mjs'

const ids=['joziel','aria','nayla','lore']
const idle={move:0}, dt=1/120
const phase=(p,id)=>aerialPresentation(p,id,p.y<FLOOR-.25)
const worldAngle=k=>Math.atan2(Math.sin(k.rotation+k.artAngle),Math.cos(k.rotation+k.artAngle))

test('the second actual jump progresses through gather, rotation and extension in each facing',()=>{
  for(const f of ids)for(const direction of [-1,1]){
    const m=createMatch(99,'studio');m.fighters=[f,'aria']
    const [p,q]=m.players
    p.x=610;q.x=p.x+direction*480;p.facing=direction
    tick(m,[{move:0,jump:true},idle],dt)
    for(let i=0;i<25;i++)tick(m,[idle,idle],dt)
    assert(p.y<FLOOR)
    tick(m,[{move:0,jump:true},idle],dt)
    const phases=new Set(),art=new Set(),frames=new Set()
    let lastAngle=null
    for(let i=0;i<150;i++){
      const k=phase(p,f)
      if(p.state==='double-jump'){
        assert(k?.roll)
        phases.add(k.phase);art.add(k.stem);frames.add(k.stem+':'+k.frame)
        assert.equal(jumpFacing({...p,facing:-direction}),direction,'do not swap independent atlas while flipping past rival')
        const current=worldAngle(k)
        if(lastAngle!==null){
          const diff=Math.atan2(Math.sin(current-lastAngle),Math.cos(current-lastAngle))
          assert(Math.abs(diff)<.42,'painted 180° pose is visually compensated')
        }
        lastAngle=current
      }
      tick(m,[idle,idle],dt)
      if(p.state==='landing'){
        assert.equal(p.y,FLOOR)
        assert.equal(aerialPresentation(p,f,false),null)
        break
      }
    }
    assert.deepEqual([...phases],['launch','tuck','turn','open','extend'])
    assert(frames.size>=4)
    if(f==='aria'||f==='lore')assert(art.size>=2)
    if(f==='joziel')assert.deepEqual([...art],['double-jump'],'avoid swapping to older artwork when opening')
  }
})

test('real midair heavy kicks consume the directional impact route without waiting for landing',()=>{
  for(const victim of ids)for(const side of [-1,1]){
    const m=createMatch(50,'studio')
    m.fighters=['aria',victim]
    const [a,b]=m.players
    a.x=600-side*28;b.x=600+side*28
    for(const [p,d] of [[a,side],[b,-side]]){
      p.y=FLOOR-75;p.vy=-120;p.state='jump';p.facing=d
      p.takeoffFacing=d;p.groundFlipDirection=d
    }
    tick(m,[{...idle,attack:true,strike:'heavy-kick'},idle],dt)
    let hit=false
    const stages=new Set(),cells=new Set()
    for(let i=0;i<95;i++){
      if(m.hitStop>0){m.hitStop=Math.max(0,m.hitStop-dt);continue}
      tick(m,[idle,idle],dt)
      if(b.hp<100&&b.y<FLOOR-.25){
        const k=phase(b,victim)
        assert(k?.impact&&!k.roll)
        assert.equal(jumpFacing(b),-side)
        assert.equal(k.stem,victim==='lore'||victim==='nayla'?'air-hit':'airhit')
        stages.add(k.phase);cells.add(k.frame);hit=true
      }
    }
    assert(hit);assert(b.hp<100)
    assert(stages.has('recoil')&&stages.has('follow')&&stages.has('recover'))
    assert.equal(cells.size,victim==='lore'?1:3)
  }
})

test('intentional attacks, stuns on the floor and KO landings never borrow air motion',()=>{
  for(const f of ids){
    for(const state of ['melee-air-kick','melee-air-punch','landing','ko-fall','ko-down']){
      assert.equal(aerialPresentation({state,frame:.1,vy:50,facing:1},f,true),null)
    }
    assert.equal(airImpactKey({state:'hurt-face',frame:.1,vy:0,facing:1},f,false),null)
    assert.equal(airImpactKey({state:'air-hit',frame:.1,vy:0,facing:1},f,true,true).rotation,0)
  }
})

test('the first roll stays open on approach instead of snapping back to its tuck',()=>{
  for(const [fighter,stem,cell] of [['aria','jump-extended',3],['nayla','double-jump',3],['lore','landing',0]]){
    for(const side of [-1,1]){
      const sample=aerialPresentation({state:'jump',facing:side,takeoffFacing:side,groundFlipDirection:side,frame:.65,vy:350},fighter,true)
      assert.deepEqual([sample.stem,sample.frame,sample.phase],[stem,cell,'extend'])
    }
  }
})
