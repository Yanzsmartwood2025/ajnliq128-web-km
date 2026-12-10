import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLOOR, deckOffset } from '../public/tunkay/combat.mjs'
import { createFightWear, updateFightWear, drawFightWear, drawFightSpray } from '../public/tunkay/fight-wear.mjs'

const fighter = fields => ({ x: 275, y: FLOOR, hp: 100, state: 'idle', frame: 0, vy: 0, downed: false, recovery: 0, ...fields })
const step = (wear, prior, next, hitBursts = [], dt = 1 / 60) => {
  const match = { players: [next, fighter()], hitBursts }
  updateFightWear(wear, match, [prior, fighter()], dt)
  return match
}
function canvasMock() {
  const calls = []
  const stack = []
  const ctx = { globalAlpha: 1, calls }
  ctx.save = () => stack.push(ctx.globalAlpha)
  ctx.restore = () => {
    assert.ok(stack.length)
    ctx.globalAlpha = stack.pop()
  }
  for (const m of ['translate', 'rotate', 'beginPath', 'ellipse', 'fill', 'moveTo', 'quadraticCurveTo']) {
    ctx[m] = (...args) => calls.push([m, ...args])
  }
  return ctx
}

test('blocked contacts do not accumulate wear, while a strong face hit adds bounded marks', () => {
  const wear = createFightWear()
  const p = fighter()
  step(wear, p, p, [{ x: p.x, target: 0, age: 0, zone: 'face', strength: .8, blocked: true }])
  assert.deepEqual(wear.fighters[0], { face: 0, body: 0, dust: 0 })
  assert.equal(wear.marks.length, 0)
  const hurt = fighter({ hp: 81 })
  step(wear, p, hurt, [{ x: p.x + 5, target: 0, age: 0, zone: 'face', strength: .8 }])
  assert.ok(wear.fighters[0].face > 0 && wear.fighters[0].body > 0)
  assert.equal(wear.marks.length, 0, 'liquid should not appear on the floor before impact')
  assert.equal(wear.drops.length, 6)
  const initial = wear.drops.map(({x,y})=>({x,y}))
  step(wear, hurt, fighter({ hp: 64 }))
  assert.equal(wear.drops.length, 6, 'closely spaced hits do not fill the air with extra drops')
  assert.ok(wear.drops.every((drop, i) => drop.x > initial[i].x && drop.y < initial[i].y))
  step(wear, hurt, hurt, [], .9)
  assert.ok(wear.marks.length > 0 && wear.marks.every(mark => mark.type === 'stain'))
  assert.equal(wear.drops.length, 0)
})

test('one hard landing per fall, dust expires and floor marks persist', () => {
  const wear = createFightWear()
  const prior = fighter({ y: FLOOR - 9, downed: true, state: 'back-air', vy: 210 })
  const next = fighter({ downed: true, state: 'ko-fall' })
  const settled = fighter({ downed: true, state: 'ko-down', recovery: .20 })
  step(wear, prior, next)
  step(wear, next, settled)
  assert.deepEqual(wear.marks.map(mark => mark.type), ['scuff'])
  assert.equal(wear.dust.length, 1)
  assert.ok(wear.fighters[0].dust > 0)
  step(wear, settled, settled, [], .35)
  assert.equal(wear.dust.length, 0)
  assert.equal(wear.marks.length, 1)
  step(wear, settled, fighter())
  step(wear, fighter({ downed: true, state: 'front-fall', recovery: .14 }),
    fighter({ downed: true, state: 'front-fall', recovery: .17 }))
  assert.equal(wear.marks.length, 2, 'a separate grounded fall can scuff the arena again')
})

test('stains, dust emitter count and accumulated fighter wear stay capped', () => {
  const wear = createFightWear()
  for (let i = 0; i < 50; i++) {
    step(wear, fighter(), fighter({ state: 'slide' }), [], .41)
  }
  assert.equal(wear.marks.length, 30)
  assert.ok(wear.dust.length <= 7)
  for(let i=0;i<50;i++) step(wear, fighter(), fighter({ hp: 20, state: 'hurt-face' }), [], 1)
  assert.equal(wear.marks.length, 30)
  assert.ok(wear.fighters[0].face <= .62 && wear.fighters[0].body <= .62)
  const rapid = createFightWear()
  for(let i=0;i<11;i++){
    step(rapid, fighter({ y: FLOOR - 3, vy: 180 }), fighter())
  }
  assert.equal(rapid.dust.length, 7)
})

test('reduced motion keeps static marks with no dust drawing; bridge uses deck height', () => {
  const wear = createFightWear()
  const p = fighter({ y: FLOOR - 5, downed: true, vy: 190 })
  const next = fighter({ state: 'back-down', downed: true })
  const match = step(wear, p, next)
  const ctx = canvasMock()
  drawFightWear(ctx, wear, match, false, true)
  assert.equal(ctx.globalAlpha, 1)
  assert.deepEqual(ctx.calls.filter(([kind]) => kind === 'translate'), [['translate', p.x, FLOOR + 1.5 + deckOffset(p.x)]])
  assert.equal(ctx.calls.filter(([kind]) => kind === 'ellipse').length, 1)
  const full = canvasMock()
  const compact = canvasMock()
  drawFightWear(full, wear, match)
  drawFightWear(compact, wear, match, true)
  assert.equal(full.calls.filter(([kind]) => kind === 'ellipse').length, 7)
  assert.equal(compact.calls.filter(([kind]) => kind === 'ellipse').length, 4)
})

test('CPU exhibition hits still show heavy cosmetic impact with reduced game damage',()=>{
  const wear=createFightWear()
  const prior=fighter()
  const match={exhibition:true,players:[fighter({hp:97}),fighter()],hitBursts:[
    {target:0,x:prior.x,age:0,zone:'face',strength:.675,blocked:false}
  ]}
  updateFightWear(wear,match,[prior,fighter()],1/60)
  assert.ok(wear.drops.length > 0, 'the hit launches a visible spray before ground contact')
  assert.ok(wear.fighters[0].face>.22)
})

test('liquid shows directional motion and wet highlights, then dries without erasing the footprint', () => {
  const wear = createFightWear()
  const prior = fighter()
  const next = fighter({ hp: 76 })
  const match = step(wear, prior, next, [{ target: 0, x: prior.x, feet: FLOOR, age: 0, zone: 'face', direction: -1, strength: .82 }])
  const flying = canvasMock()
  drawFightSpray(flying, wear)
  assert.equal(flying.calls.filter(call => call[0] === 'translate').length, 6)
  assert.ok(wear.drops.every(drop => drop.vx < 0 && drop.vy < 0))
  const noMotion = canvasMock()
  drawFightSpray(noMotion, wear, false, true)
  assert.equal(noMotion.calls.length, 0)

  for (let i = 0; i < 60; i++) step(wear, next, next)
  const ground = wear.marks.filter(mark => mark.type === 'stain')
  assert.ok(ground.every(mark => mark.x < prior.x && mark.age < 2.4))
  assert.ok(ground.length > 0)
  const wet = canvasMock()
  drawFightWear(wet, wear, match)
  const staticOnly = canvasMock()
  drawFightWear(staticOnly, wear, match, false, true)
  assert.ok(wet.calls.length > staticOnly.calls.length, 'wet patches draw a transient sheen')
  step(wear, next, next, [], 3)
  const dry = canvasMock()
  drawFightWear(dry, wear, match)
  assert.equal(dry.calls.length, staticOnly.calls.length)
  assert.deepEqual(wear.marks.map(mark => mark.x), ground.map(mark => mark.x))
})

test('drops originate at the same calibrated contact as the spark',()=>{
  const wear=createFightWear(), p=fighter()
  step(wear,p,fighter({hp:81}),[{x:270,feet:380,contactX:296,contactY:251,
    target:0,age:0,zone:'face',strength:.83,direction:1}])
  assert.ok(wear.drops.length>0)
  assert.ok(wear.drops.every(drop=>drop.x>=296&&drop.x<=301&&Math.abs(drop.y-251)<=4))
})


test('the body wetness animation follows confirmed injury and dries without modifying combat or floor stamps',()=>{
  const wear=createFightWear(), p=fighter()
  step(wear,p,p,[{target:0,age:0,zone:'body',strength:.75,blocked:true}])
  assert.equal(wear.fighters[0].surfaceFlow,undefined)
  const next=fighter({hp:94})
  step(wear,p,next,[{target:0,age:0,zone:'body',strength:.45}])
  assert.equal(wear.fighters[0].surfaceFlow,0)
  assert.equal(wear.fighters[1].surfaceFlow,undefined)
  const pigment=wear.fighters[0].body
  step(wear,next,next,[],.24)
  assert.equal(wear.fighters[0].surfaceFlow,.5)
  step(wear,next,next,[],.24)
  assert.equal(wear.fighters[0].surfaceFlow,1)
  assert.equal(wear.fighters[0].body,pigment)
  assert.equal(next.hp,94)
  assert.equal(wear.marks.length,0)
  assert.equal(wear.drops.length,0)
})
