import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLOOR, deckOffset } from '../public/tunkay/combat.mjs'
import { createFightWear, updateFightWear, drawFightWear } from '../public/tunkay/fight-wear.mjs'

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
  for (const m of ['translate', 'rotate', 'beginPath', 'ellipse', 'fill', 'moveTo']) {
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
  assert.deepEqual(wear.marks.map(({ type, x }) => [type, x]), [['stain', p.x + 5]])
  step(wear, hurt, fighter({ hp: 64 }))
  assert.equal(wear.marks.length, 1, 'closely spaced hits do not cover the floor')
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
  assert.equal(wear.marks[0].type,'stain')
  assert.ok(wear.fighters[0].face>.22)
})
