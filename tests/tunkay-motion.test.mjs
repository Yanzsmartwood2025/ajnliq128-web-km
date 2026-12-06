import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, tick, STRIKES, deckOffset, FLOOR } from '../public/tunkay/combat.mjs'
import { fighterStandingHeight } from '../public/tunkay/fighter-scale.mjs'
import { strikeContactFrame } from '../public/tunkay/strike-motion.mjs'
import { makeCamera, cueCameraImpact, frameFightCamera } from '../public/tunkay/fight-camera.mjs'

const idle = { move:0, down:false, jump:false, attack:false, charge:false, fire:false }

test('authored pose lines up with registered hits and blocks on both sides', () => {
  let cases = 0
  for (const fighter of ['joziel','black','aria','nayla','lore','beat'])
    for (const move of ['jab','heavy-punch','light-kick','heavy-kick'])
      for (const dt of [1/120, 1/60, 1/30])
        for (const direction of [-1,1])
          for (const blocked of [false,true]) {
            const match = createMatch(99,'studio')
            match.fighters = [fighter,'nayla']
            const [a,b] = match.players
            a.x = 600
            b.x = 600 + direction * 60
            a.facing = direction
            b.facing = -direction
            const defend = blocked ? { ...idle, move:direction, down:move==='light-kick' } : idle
            tick(match,[{...idle,attack:true,strike:move},defend],dt)
            for (let i=0;i<100&&!match.hitBursts.length;i++) tick(match,[idle,defend],dt)
            const threePoses = ['joziel','black','beat'].includes(fighter)
            const count = threePoses ? 3 : 4
            const contact = threePoses || (fighter==='lore' && move.endsWith('punch')) || (fighter==='lore' && move==='jab') ? 1 : 2
            const event = match.hitBursts.at(-1)
            assert.equal(event?.move,move)
            assert.equal(Boolean(event.blocked),blocked)
            assert.equal(b.hp<100,!blocked)
            assert.ok(match.hitStop>0)
            assert.equal(strikeContactFrame(move,0,count,contact),0)
            assert.equal(strikeContactFrame(move,a.frame,count,contact),contact)
            assert.equal(strikeContactFrame(move,STRIKES[move].duration,count,contact),count-1)
            cases++
          }
  assert.equal(cases,288)
})

test('camera frames both fighters in portrait, landscape and ultrawide', () => {
  for (const [w,h] of [[390,680],[844,390],[1280,720],[1920,540]]) {
    const match = createMatch(99,'bridge')
    const camera = makeCamera()
    match.fighters = ['aria','lore']
    for (let i=0;i<1000;i++) {
      const [a,b]=match.players
      a.x=180+Math.sin(i/140)*95+i%213
      b.x=470+Math.sin(i/233)*325+i%141
      a.y=FLOOR-Math.pow(Math.sin(i/41),2)*155
      b.y=FLOOR-Math.pow(Math.cos(i/39),2)*130
      match.flatArena=i%109<53
      const reduced=i%17===0
      cueCameraImpact(camera,2)
      const {scale,anchorY}=frameFightCamera(camera,match,w,h,i%11===0?.1:1/60,reduced)
      assert.ok(scale>0)
      if (reduced) assert.equal(camera.impact,0)
      for (const [index,p] of match.players.entries()) {
        const x=w/2+(p.x-camera.x)*scale
        const feet=p.y-FLOOR+(match.flatArena?0:deckOffset(p.x))
        const top=anchorY+(feet-fighterStandingHeight(match.fighters[index]))*scale
        const bottom=anchorY+feet*scale
        assert.ok(x>=0 && x<=w)
        assert.ok(top>=h*.14-.001)
        assert.ok(bottom<=h*.86+.001)
      }
    }
  }
})

test('Aria rehearsal only tightens framing on a confirmed charged grab, then returns to the fight frame', () => {
  for(const [w,h] of [[366,654],[820,270],[1280,720]]) {
    const match=createMatch(99,'studio')
    match.fighters=['aria','joziel']
    match.flatArena=true
    const [a,b]=match.players
    a.x=575;b.x=631
    const camera=makeCamera({ariaCinematic:true}), ordinary=makeCamera(), quiet=makeCamera({ariaCinematic:true})
    const frame=(lens,reduced=false)=>frameFightCamera(lens,match,w,h,1/60,reduced)
    const initial=frame(camera).scale
    a.state='aria-power-windup'
    assert.equal(frame(camera).scale,initial)
    match.powerSequence={character:'aria',variant:'simple',time:0}
    assert.equal(frame(camera).scale,initial)
    match.powerSequence.variant='charged'
    let tight
    for(let i=0;i<13;i++){
      match.powerSequence.time=i/60
      tight=frame(camera)
      const {scale,anchorY}=tight
      for(const [index,p] of match.players.entries()){
        const x=w/2+(p.x-camera.x)*scale
        const head=anchorY-fighterStandingHeight(match.fighters[index])*scale
        assert.ok(x>=w*.075&&x<=w*.925)
        assert.ok(head>=h*.08&&anchorY<=h*.94)
      }
      assert.equal(frame(ordinary).scale,initial)
      assert.equal(frame(quiet,true).scale,initial)
    }
    assert.ok(tight.scale>initial*1.12)
    match.powerSequence.time=.45
    for(let i=0;i<60;i++)tight=frame(camera)
    assert.ok(Math.abs(tight.scale-initial)<.001)
  }
})

test('real portrait keeps one sprite size through close fighting, jump, hit-stop and browser-bar resize',()=>{
  const match=createMatch(60,'studio',true)
  match.fighters=['joziel','aria']
  const [a,b]=match.players
  a.x=548;b.x=652
  const camera=makeCamera({stablePortrait:true})
  const normal=frameFightCamera(camera,match,390,844,1/60).scale
  const old=makeCamera()
  const oldSizes=new Set()
  for(let i=0;i<240;i++){
    a.x=548+40*Math.sin(i*.13)
    b.x=650+37*Math.cos(i*.20)
    a.y=FLOOR-106*Math.abs(Math.sin(i*.04))
    b.y=FLOOR-115*Math.abs(Math.sin(i*.05))
    cueCameraImpact(camera,1)
    const height=i%23<7?760:844
    const {scale}=frameFightCamera(camera,match,390,height,1/60)
    assert.ok(Math.abs(scale-normal)<1e-8)
    oldSizes.add(Math.round(frameFightCamera(old,match,390,height,1/60).scale*100))
  }
  assert.ok(oldSizes.size>30,'original camera visibly changed sprite sizes through the same close sequence')
})

test('real portrait backs off to frame wide action and eases in only after fighters close',()=>{
  for(const [width,height] of [[360,800],[390,844],[430,932]])for(const arena of ['bridge','studio','cloud']){
    const match=createMatch(60,arena,true)
    match.fighters=['joziel','aria']
    const [a,b]=match.players
    const camera=makeCamera({stablePortrait:true})
    a.x=552;b.x=650
    const {scale:close}=frameFightCamera(camera,match,width,height,1/60)
    a.x=130;b.x=1100;b.y=FLOOR-142
    const {scale:wide,anchorY}=frameFightCamera(camera,match,width,height,1/60)
    assert.ok(wide<close)
    for(const [i,p] of match.players.entries()){
      const x=width/2+(p.x-camera.x)*wide
      assert.ok(x>=width*.04&&x<=width*.96)
      const feet=p.y-FLOOR+(match.flatArena?0:deckOffset(p.x))
      assert.ok(anchorY+(feet-fighterStandingHeight(match.fighters[i]))*wide>=height*.14-.001)
      assert.ok(anchorY+feet*wide<=height*.86+.001)
    }
    a.x=550;b.x=650;b.y=FLOOR
    let last=wide
    for(let i=0;i<360;i++){
      const {scale}=frameFightCamera(camera,match,width,height,1/60)
      if(i<16)assert.ok(Math.abs(scale-wide)<1e-8)
      assert.ok(scale>=last-1e-8&&scale<=last*1.00302)
      last=scale
    }
    assert.ok(last>close*.95&&last<=close+1e-8)
  }
})

test('real landscape keeps the original dynamic framing and can rotate back to portrait',()=>{
  const match=createMatch(60,'studio',true)
  const [a,b]=match.players
  const classic=makeCamera(),current=makeCamera({stablePortrait:true})
  for(let i=0;i<150;i++){
    a.x=540+i;b.x=653+i*.5
    a.y=FLOOR-Math.sin(i*.12)**2*65
    cueCameraImpact(classic,.73);cueCameraImpact(current,.73)
    assert.deepEqual(frameFightCamera(current,match,844,390,1/60),frameFightCamera(classic,match,844,390,1/60))
  }
  const rotated=frameFightCamera(current,match,390,844,1/60)
  const fresh=frameFightCamera(makeCamera({stablePortrait:true}),match,390,844,1/60)
  assert.deepEqual(rotated,fresh)
})
