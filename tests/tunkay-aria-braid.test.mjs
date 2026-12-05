import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ariaBraidRoot, ariaBraidCurve, drawAriaBraid} from '../public/tunkay/aria-braid.mjs'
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
