import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
const read = file => fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
test('all artists use shared menu; Nayla has no fabricated scene controls or links', () => {
  assert.match(read('app/nayla/page.tsx'), /<CharacterMenu character="nayla"\s*\/>/)
  assert.match(read('components/character-hub.tsx'), /<CharacterMenu/)
  assert.match(read('components/character-hub.tsx'), /<SocialDock/)
  assert.match(read('app/nayla/page.tsx'), /<SocialDock character="nayla"/)
  const menu = read('components/character-menu.tsx')
  assert.doesNotMatch(menu, /<SocialDock/)
  assert.match(menu, /character !== 'nayla' && sceneSettings && onSceneSettingsChange/)
  assert.match(menu, /aria-modal="true"/)
})
test('language picker uses accessible in-page listbox, not native select', () => {
  const picker=read('components/i18n-provider.tsx')
  assert.doesNotMatch(picker, /<select\b/)
  for (const needle of ['role="listbox"','role="option"','aria-selected','aria-haspopup="listbox"',"event.key === 'Escape'","event.key === 'ArrowDown'","event.key === 'Tab'"]) assert.ok(picker.includes(needle), needle)
})
test('only official account handles linked, no guessed Facebook page or unused social placeholders', () => {
  const source=read('components/social-dock.tsx')
  const urls=[...source.matchAll(/href: '(https:\/\/[^']+)'/g)].map(m=>m[1])
  assert.deepEqual(urls,['https://www.tiktok.com/@aria_.381','https://www.youtube.com/@aria38000','https://www.tiktok.com/@joziel_official'])
  assert.match(source,/rel="noopener noreferrer"/)
  assert.match(source,/role="img".*className="social-dock-item social-dock-pending"/)
  assert.match(source,/t\('comingSoon'\)/)
})

test('Nayla pearl-white assets correspond to three reviewed versions', () => {
  const manifest=JSON.parse(read('public/assets/characters/manifest.json')).characters.nayla.socialIcons
  assert.equal(manifest.length,3)
  assert.deepEqual(manifest.map(x=>x.platform),['tiktok','facebook','youtube'])
  for(const item of manifest) {
    const data=fs.readFileSync(new URL('../'+item.file,import.meta.url))
    assert.equal(createHash('sha256').update(data).digest('hex'),item.sha256)
    assert.ok(data.length<40000)
    assert.ok(read('components/social-dock.tsx').includes(item.file.replace(/^public/,'')))
  }
})
