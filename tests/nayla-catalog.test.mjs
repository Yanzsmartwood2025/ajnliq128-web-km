import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import vm from 'node:vm'
import ts from 'typescript'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { jsx, jsxs } from 'react/jsx-runtime'
import sharp from 'sharp'

async function evaluateTs(path, modules = {}) {
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  })
  assert.equal(compiled.diagnostics?.length, 0)
  const exports = {}
  vm.runInNewContext(compiled.outputText, {
    exports,
    require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs }
      if (name.endsWith('nayla.module.css')) return { default: new Proxy({}, { get: (_, key) => key }) }
      if (!(name in modules)) throw new Error('Unexpected import: ' + name)
      return modules[name]
    },
  })
  return exports
}

const canonical = ["Nayla's Echo", 'Behind the Melody', 'Silver Notes', 'White Iris Diary', 'Behind the Beat', 'Beyond the Silence']
const manifest = await evaluateTs('lib/nayla-programs.ts')
const assetManifest = JSON.parse(await readFile(new URL('../public/assets/characters/manifest.json', import.meta.url), 'utf8')).characters.nayla
const links = html => [...html.matchAll(/<a\b[^>]* href="([^"]+)"/g)].map(match => match[1])
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const Link = ({ href, children, prefetch, ...props }) => jsx('a', { href, ...props, children })
const spanish = JSON.parse(await readFile(new URL('../lib/i18n/messages/es.json', import.meta.url), 'utf8'))
const translate = (key, values = {}) => spanish[key].replace(/\{([a-zA-Z0-9_]+)\}/g, (token, name) => values[name] ?? token)
const i18nStubs = { useI18n: () => ({t: translate}), T: ({id, values}) => translate(id, values), LanguageSelector: () => null }
const labelsStubs = await evaluateTs('lib/i18n/nayla.ts')
const hubStubs = data => ({
  '@/components/i18n-provider': i18nStubs,
  '@/components/character-menu': { CharacterMenu: ({character}) => jsx('button', { 'data-channel': character }) },
  '@/components/social-dock': { SocialDock: () => null },
  '@/lib/i18n/nayla': labelsStubs,
  '@/lib/nayla-programs': data,
  '@/components/SideRays': { default: () => null },
  '@/components/galaxy-background': { FlameMark: () => null, Wordmark: ({ name }) => jsx('span', { children: name }) },
  'next/link': { default: Link },
  '@/components/EditorRedirectButton': { EditorRedirectButton: () => jsx('button', { children: 'NAYLA EDITOR' }) },
})
const detailStubs = data => ({
  '@/components/i18n-provider': i18nStubs,
  '@/lib/i18n/nayla': labelsStubs,
  '@/lib/nayla-programs': data,
  'next/link': { default: Link },
  'next/navigation': { notFound() { throw new Error('NOT_FOUND') } },
})

test('The six canonical Nayla programs have distinct IDs and real links', async () => {
  const { NAYLA_PROGRAMS } = manifest
  assert.deepEqual(Array.from(NAYLA_PROGRAMS, program => program.title), canonical)
  assert.equal(new Set(Array.from(NAYLA_PROGRAMS, program => program.slug)).size, 6)
  const { default: Page } = await evaluateTs('app/nayla/page.tsx', hubStubs(manifest))
  const html = renderToStaticMarkup(React.createElement(Page))
  const editorIndex = html.indexOf('id="nayla-editor-title"')
  assert.ok(editorIndex > 0)
  assert.match(html.slice(editorIndex), /<button>NAYLA EDITOR<\/button>/)
  assert.equal((html.match(/<article /g) || []).length, 6)
  for (const program of NAYLA_PROGRAMS) {
    assert.ok(html.includes(`id="nayla-${program.slug}"`), program.slug)
    assert.ok(html.includes(`src="${program.cover.src}"`), program.slug)
    assert.ok(html.includes(`href="/nayla/${program.slug}"`), program.slug)
  }
  assert.match(html, /data-channel="nayla"/);
  assert.deepEqual(links(html), [...Array.from(NAYLA_PROGRAMS, program => '/nayla/' + program.slug)])
  assert.match(html, /episodios todavía no están disponibles/)
  assert.doesNotMatch(html, /Portada en preparación/)
  assert.equal((html.match(/aria-label="Abrir /g) || []).length, 6)
})

test('Each Nayla detail is an actual provisional route with a disabled content button and only a genuine return link', async () => {
  const module = await evaluateTs('app/nayla/[program]/page.tsx', detailStubs(manifest))
  assert.deepEqual(Array.from(module.generateStaticParams(), item => item.program), Array.from(manifest.NAYLA_PROGRAMS, p => p.slug))
  for (const program of manifest.NAYLA_PROGRAMS) {
    const element = await module.default({ params: Promise.resolve({ program: program.slug }) })
    const html = renderToStaticMarkup(element)
    assert.deepEqual(links(html), ['/nayla'])
    assert.match(html, /<button[^>]* disabled=""/)
    assert.match(html, /Contenido en preparación/)
    assert.match(html, /Los episodios todavía no están disponibles/)
    assert.ok(html.includes(`src="${program.logo.src}"`))
    assert.ok(html.includes('id="nayla-detail-title"'))
    assert.doesNotMatch(html, /NAYLA EDITOR/)
    if (program.gallery?.length) {
      assert.match(html, /Galería de fotografías/)
      for (const photo of program.gallery) assert.ok(html.includes(`src="${photo.src}"`))
    } else {
      assert.doesNotMatch(html, /Galería de fotografías/)
    }
  }
  await assert.rejects(module.default({ params: Promise.resolve({ program: 'missing-program' }) }), /NOT_FOUND/)
})

test('Optional artwork fallback still leaves a real accessible program link, and gallery assets remain optional', async () => {
  const data = {
    NAYLA_PROGRAMS: manifest.NAYLA_PROGRAMS.map(program => program.slug === 'naylas-echo' ? { ...program, cover: undefined } : program.slug !== 'silver-notes' ? program : {
      ...program,
      logo: undefined,
      gallery: [{ src: '/approved/photo.webp', alt: 'Nayla al piano' }],
    }),
  }
  const { default: Page } = await evaluateTs('app/nayla/page.tsx', hubStubs(data))
  const html = renderToStaticMarkup(React.createElement(Page))
  assert.match(html, /Portada en preparación/)
  assert.match(html, /href="\/nayla\/naylas-echo"/)
  const detail = await evaluateTs('app/nayla/[program]/page.tsx', detailStubs(data))
  const detailHtml = renderToStaticMarkup(await detail.default({ params: Promise.resolve({ program: 'silver-notes' }) }))
  assert.match(detailHtml, /<h1 id="nayla-detail-title">Silver Notes<\/h1>/)
  assert.match(detailHtml, /src="\/approved\/photo.webp"/)
  assert.match(detailHtml, /alt="Nayla al piano"/)
})

test('Each versioned cover is compressed 9:16 WebP and each prior cover remains unchanged', async () => {
  assert.equal(assetManifest.cardRevisions.length, 6)
  assert.equal(assetManifest.cards.length, 6)
  for (const program of manifest.NAYLA_PROGRAMS) {
    const source = assetManifest.cardRevisions.find(entry => entry.program === program.slug)
    const original = assetManifest.cards.find(entry => entry.program === program.slug)
    assert.equal(program.cover.src, `/assets/characters/nayla/cards/${program.slug}-cover-v3.webp`)
    assert.equal(source.file, 'public' + program.cover.src)
    assert.match(program.cover.alt, /pupilentes blancos/)
    const bytes = await readFile(new URL('../' + source.file, import.meta.url))
    const old = await readFile(new URL('../' + original.file, import.meta.url))
    assert.equal(digest(bytes), source.sha256)
    assert.equal(digest(old), original.sha256)
    assert.notDeepEqual(bytes, old)
    assert.ok(bytes.length <= 120_000, `${program.slug}: ${bytes.length} bytes`)
    const metadata = await sharp(bytes).metadata()
    assert.equal(metadata.format, 'webp')
    assert.equal(metadata.width, 720)
    assert.equal(metadata.height, 1280)
  }
})

test('Every program has a distinct verified vector master and standalone transparent PNG', async () => {
  assert.equal(assetManifest.logoRevisions.length, 6)
  const fingerprints = new Set()
  for (const program of manifest.NAYLA_PROGRAMS) {
    const logo = assetManifest.logoRevisions.find(entry => entry.program === program.slug)
    assert.equal(program.logo.src, `/assets/characters/nayla/logos/${program.slug}-logo-v1.png`)
    assert.equal(program.logo.alt, program.title)
    assert.equal('public' + program.logo.src, logo.file)
    const png = await readFile(new URL('../' + logo.file, import.meta.url))
    const svg = await readFile(new URL('../' + logo.svgFile, import.meta.url))
    assert.equal(digest(png), logo.sha256)
    assert.equal(digest(svg), logo.svgSha256)
    assert.ok(svg.toString('utf8').includes(`<title>${program.title}</title>`))
    assert.ok(svg.toString('utf8').includes('<path '))
    assert.doesNotMatch(svg.toString('utf8'), /<text\b/)
    const metadata = await sharp(png).metadata()
    assert.equal(metadata.format, 'png')
    assert.equal(metadata.width, 1200)
    assert.equal(metadata.height, 420)
    assert.equal(metadata.hasAlpha, true)
    const stats = await sharp(png).stats()
    assert.equal(stats.channels[3].min, 0)
    assert.equal(stats.channels[3].max, 255)
    fingerprints.add(digest(png))
  }
  assert.equal(fingerprints.size, 6)
})

test('Three distinct gallery photos remain real compressed assets, never duplicates of posters', async () => {
  const photos = manifest.NAYLA_PROGRAMS.flatMap(program => (program.gallery ?? []).map(photo => ({ program, photo })))
  assert.deepEqual(Array.from(photos, ({ program }) => program.slug), ['white-iris-diary', 'behind-the-beat', 'beyond-the-silence'])
  assert.equal(new Set(Array.from(photos, ({ photo }) => photo.src)).size, photos.length)
  for (const { program, photo } of photos) {
    assert.ok(photo.src.startsWith(`/assets/characters/nayla/gallery/${program.slug}/`))
    assert.notEqual(photo.src, program.cover.src)
    assert.ok(photo.alt.length > 0)
    const bytes = await readFile(new URL('../public' + photo.src, import.meta.url))
    const coverBytes = await readFile(new URL('../public' + program.cover.src, import.meta.url))
    assert.notDeepEqual(bytes, coverBytes)
    const entry = assetManifest.galleries.find(item => item.file === 'public' + photo.src)
    assert.equal(digest(bytes), entry.sha256)
    assert.ok(bytes.length <= 120_000)
    const metadata = await sharp(bytes).metadata()
    assert.equal(metadata.format, 'webp')
    assert.ok(metadata.width <= 720 && metadata.height <= 1280)
  }
})
