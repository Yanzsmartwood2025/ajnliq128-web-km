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
