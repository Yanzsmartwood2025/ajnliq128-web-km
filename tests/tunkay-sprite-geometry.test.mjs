import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import {atlasIdentity, checkTunkayGeometry, webpDimensions} from '../scripts/check-tunkay-geometry.mjs'
import {fighterGeometryProfile, fighterSpriteScale} from '../public/tunkay/fighter-scale.mjs'

const ledger = JSON.parse(await readFile(new URL('../docs/tunkay-sprite-geometry.json', import.meta.url),'utf8'))

test('all registered Tunkay art matches the geometry ledger and neutral roster profiles', async () => {
  const result = await checkTunkayGeometry()
  assert.deepEqual(result.errors,[])
  assert.equal(result.count,Object.keys(ledger.files).length)
  assert.equal(fighterGeometryProfile('beat'),null)
  assert.deepEqual(fighterGeometryProfile('black'),fighterGeometryProfile('joziel'))
})

test('calibrations are uniform per sheet and keep the fighter width ratio, even in a low pose', () => {
  for (const fighter of ['aria','nayla','joziel','black','lore']){
    const profile = fighterGeometryProfile(fighter)
    for(const sheet of ['idle','slide','low-spin','walk','run','jump','charge']){
      const drawing = fighterSpriteScale(fighter,sheet)
      assert.ok(Math.abs(drawing.x/drawing.y-profile.widthRatio)<1e-10)
    }
  }
  const low = fighterSpriteScale('aria','low-spin'), idle = fighterSpriteScale('aria','idle')
  assert.equal(low.y,idle.y*.88)
  assert.ok(Math.abs(low.x-idle.x*.88)<1e-10)
  assert.equal(low.soleRow,190)
  assert.equal(atlasIdentity('aria-low-spin.webp').cell,384)
  assert.equal(atlasIdentity('nayla-preview/baqueta.webp').format,'prop')
})

test('rejects new, replaced, mis-sized and unreviewed sheet calibration entries', async () => {
  const altered = structuredClone(ledger)
  delete altered.files['aria-airhit-right.webp']
  altered.files['aria-airhit-left.webp'][2]='0'.repeat(64)
  altered.files['aria-airkick-left.webp'][0]=769
  altered.calibration['aria/low-spin']=[null,.75,190]
  const {errors}=await checkTunkayGeometry({ledger:altered})
  assert.match(errors.join('\n'),/aria-airhit-right.*unregistered sprite/)
  assert.match(errors.join('\n'),/aria-airhit-left.*contents changed/)
  assert.match(errors.join('\n'),/aria-airkick-left.*dimensions do not match/)
  assert.match(errors.join('\n'),/aria-low-spin.*sheet scale or sole override/)
  assert.equal(webpDimensions(Buffer.from('not a WebP')),null)
})
