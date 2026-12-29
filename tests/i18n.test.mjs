import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { validateCatalogs, findUntranslated, compareUntranslated, locales } from '../scripts/check-i18n.mjs'
const catalogs=Object.fromEntries(locales.map(l=>[l,JSON.parse(fs.readFileSync(new URL(`../lib/i18n/messages/${l}.json`,import.meta.url),'utf8'))]))
test('all ten languages have identical complete keys and interpolation placeholders',()=>{
 assert.equal(locales.length,10);assert.ok(Object.keys(catalogs.es).length>=150);assert.deepEqual(validateCatalogs(catalogs),[])
})
test('build gate rejects missing keys, locale, and placeholder changes',()=>{
 const bad=structuredClone(catalogs); delete bad.fr.signIn; delete bad.ko; bad.ja.openProgram='番組を開く'
 const errors=validateCatalogs(bad); assert.ok(errors.some(e=>e.includes('fr: missing/empty signIn')));assert.ok(errors.includes('Missing locale: ko'));assert.ok(errors.some(e=>e.includes('ja: placeholder mismatch openProgram')))
})
test('new hard-coded navigation text is rejected, translated text and official names pass',()=>{
 const found=findUntranslated(`<nav><button aria-label="Nueva búsqueda">Buscar</button><button>{t('home')}</button><img alt="ARIA" /></nav>`)
 assert.deepEqual(found,['Nueva búsqueda','Buscar'])
 assert.equal(compareUntranslated({'components/new-menu.tsx': {'Buscar':1}},{}).length,1)
 assert.equal(compareUntranslated({'components/fuego-home.tsx': {'Buscar':1}},{'components/fuego-home.tsx': {'Buscar':1}}).length,1)
 assert.deepEqual(findUntranslated(`<button aria-label={t('home')}>{t('home')}</button>`),[])
})
test('catalog size stays small enough for lightweight per-language loading',()=>{
 for(const dict of Object.values(catalogs)) assert.ok(Buffer.byteLength(JSON.stringify(dict))<20000)
})

test('shared glass language selector is a text-only accessible button with no decorative chevron',()=>{
 const source=fs.readFileSync(new URL('../components/i18n-provider.tsx',import.meta.url),'utf8')
 const css=fs.readFileSync(new URL('../app/i18n.css',import.meta.url),'utf8')
 assert.doesNotMatch(source,/ajn-language-chevron/)
 assert.doesNotMatch(css,/ajn-language-chevron/)
 assert.match(source,/className="ajn-language-trigger" type="button"/)
 assert.match(source,/aria-expanded=\{open\}/)
 assert.match(source,/aria-haspopup="listbox"/)
 assert.match(source,/role="listbox"/)
 assert.match(source,/aria-selected=\{language.code === locale\}/)
 for(const path of ['home-account-options','character-menu','starlight-book']) {
  assert.match(fs.readFileSync(new URL(`../components/${path}.tsx`,import.meta.url),'utf8'),/<LanguageSelector\s*\/>/)
 }
})
