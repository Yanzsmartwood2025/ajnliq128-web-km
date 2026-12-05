import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ARIA_BRAID_SEGMENTS, ariaBraidCurve, ariaBraidJointOffsets, ariaBraidRoot, drawAriaBraid} from '../public/tunkay/aria-braid.mjs'
import {fighterHeightCm, fighterSpriteScale, fighterStandingHeight} from '../public/tunkay/fighter-scale.mjs'

test('Aria uses a directional atlas attachment for one anatomical right temple', () => {
  const scale = fighterSpriteScale('aria', 'spin')
  const right = ariaBraidRoot('spin', 1, 'right', 120, 40, scale)
  const left = ariaBraidRoot('spin', 1, 'left', 120, 40, scale)
  assert.deepEqual(right, {x: 120 + 97 * scale.x, y: 40 + 49 * scale.y, front: true})
  assert.deepEqual(left, {x: 120 + 88 * scale.x, y: 40 + 48 * scale.y, front: false})
  assert.notEqual(97 + 88, 192, 'The left anchor is measured, not mirrored')
  assert.notEqual(ariaBraidRoot('airhit', 0, 'right', 120, 40, scale).x,
    ariaBraidRoot('airhit', 3, 'right', 120, 40, scale).x)
  for(const [root,dir] of [[right,1],[left,-1]]){
    const points=ariaBraidCurve(root,dir,.15)
    assert.deepEqual(points[0], {x: root.x, y: root.y})
    assert.ok((points.at(-1).x-root.x)*dir > 150, 'extension still reaches at the hit time')
    assert.ok(points.some(p=>p.y>root.y+3))
    assert.ok(Math.abs(ariaBraidCurve(root,dir,.43).at(-1).x-root.x)<8)
    assert.deepEqual(ariaBraidCurve(root,dir,.21,{x: 220,y: 20,time: .21}).at(-1),{x:220,y:20})
  }
})

test('the power braid stays narrow and uses exactly four turquoise ornaments', () => {
  const widths = [], beads = []
  const ctx = {
    globalAlpha: 1,
    save(){}, restore(){}, beginPath(){}, moveTo(){}, lineTo(){},
    arc(...args){beads.push(args)}, fill(){}, stroke(){widths.push(this.lineWidth)},
  }
  drawAriaBraid(ctx,{x:80,y:40},1,.15)
  assert.equal(beads.length,4)
  assert.ok(Math.max(...widths)<3.6)
})

test('official reference heights and planted soles are consistent; Beat is reference-only', () => {
  assert.deepEqual(['aria','nayla','joziel','black','lore','beat'].map(fighterHeightCm),[175,178,150,150,170,190])
  assert.equal(fighterStandingHeight('aria'),175*.94)
  assert.equal(fighterStandingHeight('nayla'),178*.94)
  const idle=fighterSpriteScale('aria','idle')
  const walk=fighterSpriteScale('aria','walk')
  assert.ok(Math.abs(idle.y*156 - walk.y*152) < 1e-9)
  assert.ok(Math.abs(idle.x/idle.y - walk.x/walk.y)<1e-9)
  assert.equal(fighterSpriteScale('joziel','idle-gesture').soleRow,191)
  assert.equal(fighterSpriteScale('black','idle').soleRow,192)
  assert.deepEqual(fighterSpriteScale('beat'),fighterSpriteScale('joziel'),'no fabricated Beat combat art profile')
})

test('braid motion ripples from the attached end through 12 delayed, damped links', () => {
  assert.equal(ARIA_BRAID_SEGMENTS, 12)
  const near = 2, mid = 6, far = 10
  const samples = Array.from({length: 101}, (_, i) => ariaBraidJointOffsets(i / 100, 165))
  assert.ok(samples[0].every(n => n === 0) && samples.at(-1).every(n => n === 0))
  assert.ok(samples.every(joints => joints.length === 13 && joints[0] === 0 && joints.at(-1) === 0))
  const peaks = [near, mid, far].map(joint => {
    let peak = 0
    for (let i = 1; i < 47; i++) if (samples[i][joint] > samples[peak][joint]) peak = i
    assert.ok(samples[peak][joint] > 1)
    return peak
  })
  assert.ok(peaks[0] < peaks[1] && peaks[1] < peaks[2])
  assert.ok(samples[24][near] > 0 && samples[24][far] === 0, 'the tip does not snap when near links move')
})

test('the delayed curves preserve their resting shape and mirror motion without mirroring source anchors', () => {
  const root = {x: 80, y: 55}
  const right = ariaBraidCurve(root, 1, .15)
  const left = ariaBraidCurve(root, -1, .15)
  right.forEach((point, i) => {
    assert.ok(Math.abs(point.x + left[i].x - 2 * root.x) < 1e-8)
    assert.ok(Math.abs(point.y - left[i].y) < 1e-8)
  })
  assert.deepEqual(ariaBraidCurve(root, 1, 0).at(-1), {x: root.x - 3, y: root.y + 37})
  const pinned = {x: 44, y: 9, time: .26}
  assert.deepEqual(ariaBraidCurve(root, -1, .26, pinned).at(-1), {x:44,y:9})
})


test('the braid swing travels continuously under its tether, and lands on the other side', async()=>{
  const {ariaPortalArc}=await import('../public/tunkay/aria-braid.mjs')
  for(const direction of [-1,1]){
    const portal={fromX:450-direction*120,fromY:410,toX:450+direction*120}
    const points=Array.from({length:65},(_,i)=>ariaPortalArc({...portal,time:i/100},500))
    assert.deepEqual(points[0],{x:portal.fromX,y:410})
    assert.deepEqual(points.at(-1),{x:portal.toX,y:500})
    assert.equal(points[32].x,450)
    assert.ok(points.every((v,i)=>v.y<=500&&(!i||direction*(v.x-points[i-1].x)>=0&&Math.abs(v.x-points[i-1].x)<10)))
    assert.ok(points[32].y>points[18].y+10)
  }
})
