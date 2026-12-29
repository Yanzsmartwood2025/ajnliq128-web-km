import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { createHash } from 'node:crypto'
import vm from 'node:vm'
import ts from 'typescript'
import sharp from 'sharp'

const manifest = JSON.parse(await fs.readFile(new URL('../public/assets/characters/manifest.json', import.meta.url), 'utf8'))
const source = await fs.readFile(new URL('../lib/character-assets.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
const exports = {}
vm.runInNewContext(compiled, { exports })

const { CHARACTER_PROGRAMS, CHARACTER_CARD_IMAGES, CHARACTER_BACKGROUNDS, getCharacterFallbackPhoto, getCharacterBackgroundPosition, getCharacterBackgroundMobileFocus } = exports
const slug = program => program.toLowerCase().replace(/['’]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
const publicUrl = file => file.replace(/^public/, '')
const verify = async (item, expectedWidth, expectedHeight) => {
  const data = await fs.readFile(new URL('../' + item.file, import.meta.url))
  assert.equal(createHash('sha256').update(data).digest('hex'), item.sha256, item.file)
  const meta = await sharp(data).metadata()
  assert.equal(meta.format, 'webp', item.file)
  assert.equal(meta.width, expectedWidth, item.file)
  assert.equal(meta.height, expectedHeight, item.file)
  assert.ok(data.length < 275_000, 'draft web image is reasonably compressed: ' + item.file)
}
for (const [character, originalCount, fallback] of [
  ['aria', 9, '/assets/characters/aria/cards/aria-main.jpg'],
  ['joziel', 12, '/assets/characters/joziel/cards/lumenfall.jpg'],
]) {
  test(character + ' uses approved active cards without changing labels or routes', async () => {
    const { cards, cardRevisions } = manifest.characters[character]
    assert.equal(cardRevisions.length, character === 'joziel' ? 11 : 7)
    assert.equal(CHARACTER_PROGRAMS[character].length, 7)
    for (const program of CHARACTER_PROGRAMS[character]) {
      const key = slug(program)
      const corrected = character === 'joziel' && ['midnight-mantras', 'shadow-files', 'joziels-grimoire', 'lumenfall'].includes(key)
      const asset = cardRevisions.find(x => x.program === (key === 'aria' ? 'aria-main' : key) && x.revision === (corrected ? 'v3-approved' : 'v2-draft'))
      assert.ok(asset, program)
      assert.equal(CHARACTER_CARD_IMAGES[character][key], key === 'aria' ? fallback : publicUrl(asset.file))
      await verify(asset, 864, 1536)
    }
    for (const revision of cardRevisions) await verify(revision, 864, 1536)
    assert.equal(getCharacterFallbackPhoto(character), fallback)
    for (const original of cards) {
      const data = await fs.readFile(new URL('../' + original.file, import.meta.url))
      assert.equal(createHash('sha256').update(data).digest('hex'), original.sha256, original.file)
    }
  })
  test(character + ' rotates four distinct approved backgrounds while preserving archived originals', async () => {
    const entries = manifest.characters[character].carousel
    const urls = Array.from(CHARACTER_BACKGROUNDS[character])
    assert.equal(entries.length, originalCount + 3 + (character === 'aria' ? 1 : 4))
    const active = manifest.characters[character].activeCarousel
    assert.equal(active.length, 4)
    assert.equal(new Set(urls).size, 4)
    assert.deepEqual(urls, active.map(x => publicUrl(x.file)))
    for (const item of active) {
      assert.ok(entries.some(entry => entry.file === item.file), item.file)
      assert.equal(getCharacterBackgroundPosition(publicUrl(item.file)), 'center ' + item.focusY)
      assert.equal(getCharacterBackgroundMobileFocus(publicUrl(item.file)), item.mobileFocusY)
    }
    for (const item of entries) {
      if (item.revision === 'v2-draft' || item.revision === 'v3-background') await verify(item, 720, 1280)
      else {
        const data = await fs.readFile(new URL('../' + item.file, import.meta.url))
        assert.equal(createHash('sha256').update(data).digest('hex'), item.sha256, item.file)
      }
    }
  })
}
