import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fighterSpriteScale,fighterStandingHeight,SPRITE_CELL} from '../public/tunkay/fighter-scale.mjs'

test('Aria slide and low-spin fit their original silhouettes with a uniform scale',()=>{
  const idle=fighterSpriteScale('aria','idle')
  assert.equal(fighterStandingHeight('aria'),175*.94)
  for(const [sheet,ratio,sole] of [['slide',.90,191],['low-spin',.88,190]]){
    const scale=fighterSpriteScale('aria',sheet)
    assert.ok(Math.abs(scale.x/idle.x-ratio)<1e-8)
    assert.ok(Math.abs(scale.y/idle.y-ratio)<1e-8)
    for(const feetY of [333,380]){
      const y=feetY-scale.soleRow*scale.y
      assert.ok(Math.abs(y+sole/SPRITE_CELL*(SPRITE_CELL*scale.y)-feetY)<1e-8)
    }
  }
  assert.deepEqual(fighterSpriteScale('aria','sweep'),idle)
  for(const id of ['joziel','black','nayla','lore']){
    assert.deepEqual(fighterSpriteScale(id,'low-spin'),fighterSpriteScale(id))
    assert.deepEqual(fighterSpriteScale(id,'slide'),fighterSpriteScale(id))
  }
})
