import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import { jsx, jsxs, Fragment } from 'react/jsx-runtime'
import { renderToStaticMarkup } from 'react-dom/server'

async function loadTs(path, modules = {}) {
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8')
  const { outputText, diagnostics } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  })
  assert.equal(diagnostics.length, 0)
  const exports = {}
  vm.runInNewContext(outputText, {
    exports,
    require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs, Fragment }
      if (!(name in modules)) throw new Error('Unexpected import: ' + name)
      return modules[name]
    },
    window: { setTimeout: callback => callback() },
  })
  return exports
}

const expected = {
  aria: ['arias-anthem', 'synthetic-soul', 'starlight-log', 'code-and-conscience', 'real-world-quests', 'lyrical-resonance', 'aria'],
  joziel: ['midnight-mantras', 'dark-siren', 'night-strategy', 'sonic-autopsy', 'shadow-files', 'joziels-grimoire', 'lumenfall'],
}
const flags = await loadTs('lib/module-flags.ts')
const assets = await loadTs('lib/character-assets.ts')
const { moduleFlags, isKnownProgram, isProgramEnabled, slugifyProgram, programLabels } = flags
const Link = ({ href, children, ...props }) => jsx('a', { href, children, ...props })
const i18n = { T: ({ id }) => id, useI18n: () => ({ t: id => id }) }
const { default: ProgramPage } = await loadTs('app/[character]/[program]/page.tsx', {
  'next/link': { default: Link },
  'next/navigation': { notFound: () => { throw new Error('NOT_FOUND') } },
  '@/components/i18n-provider': i18n,
  '@/lib/module-flags': flags,
})
const renderProgram = async (character, program) => renderToStaticMarkup(await ProgramPage({ params: Promise.resolve({ character, program }) }))

test('all 14 editorial slugs, card labels and flags remain canonical and enabled', async () => {
  for (const character of Object.keys(expected)) {
    assert.deepEqual(Object.keys(moduleFlags[character].programs), expected[character])
    assert.deepEqual(Array.from(assets.CHARACTER_PROGRAMS[character], slugifyProgram), expected[character])
    for (const slug of expected[character]) {
      assert.ok(isKnownProgram(character, slug))
      assert.ok(isProgramEnabled(character, slug))
      const html = await renderProgram(character, slug)
      assert.match(html, /frequencyPreparing/)
      assert.ok(html.includes('href="/' + character + '"'))
      assert.equal(!!programLabels[slug], true)
    }
  }
})

test('unknown, inherited and other-character slugs are disabled and return 404', async () => {
  for (const character of Object.keys(expected)) {
    const other = character === 'aria' ? 'joziel' : 'aria'
    for (const slug of ['does-not-exist', '__proto__', 'constructor', 'toString', ...expected[other]]) {
      assert.equal(isKnownProgram(character, slug), false)
      assert.equal(isProgramEnabled(character, slug), false)
      await assert.rejects(() => renderProgram(character, slug), /NOT_FOUND/)
    }
  }
  await assert.rejects(() => renderProgram('nayla', 'arias-anthem'), /NOT_FOUND/)
  await assert.rejects(() => renderProgram('fuego', 'lumenfall'), /NOT_FOUND/)
})

test('known disabled module retains the paused placeholder, not a 404', async () => {
  const programs = moduleFlags.aria.programs
  try {
    programs['arias-anthem'] = false
    assert.ok(isKnownProgram('aria', 'arias-anthem'))
    assert.equal(isProgramEnabled('aria', 'arias-anthem'), false)
    const html = await renderProgram('aria', 'arias-anthem')
    assert.match(html, /temporarilyUnavailable/)
    assert.match(html, /modulePaused/)
    assert.doesNotMatch(html, /frequencyPreparing/)
  } finally {
    programs['arias-anthem'] = true
  }
  try {
    moduleFlags.aria.enabled = false
    assert.ok(isKnownProgram('aria', 'arias-anthem'))
    assert.equal(isProgramEnabled('aria', 'arias-anthem'), false)
    assert.match(await renderProgram('aria', 'arias-anthem'), /modulePaused/)
  } finally {
    moduleFlags.aria.enabled = true
  }
})

test('launcher consumes shared guard; valid special destinations, show mode and disabled states stay unchanged', async () => {
  const redirects = []
  const { ProgramLauncher } = await loadTs('components/program-launcher.tsx', {
    react: { useState: initial => [initial, () => {}], useEffect: () => {} },
    'next/navigation': { useRouter: () => ({ push: url => redirects.push(url) }) },
    './i18n-provider': i18n,
    '@/lib/module-flags': flags,
  })
  const launch = (character, program, overrides = {}) => ProgramLauncher({ character, program, index: 0, ...overrides })
  const click = button => button.props.onClick({ currentTarget: {} })
  for (const [character, program, destination] of [
    ['aria', "Aria's Anthem", '/aria/arias-anthem'],
    ['aria', 'Starlight Log', '/aria/starlight-log'],
    ['aria', 'arIA', '/aria/aria'],
    ['joziel', 'Lumenfall', '/joziel/lumenfall'],
  ]) {
    const button = launch(character, program, { destination })
    assert.equal(button.props.disabled, false)
    click(button)
    assert.equal(redirects.at(-1), destination)
  }
  const count = redirects.length
  for (const button of [
    launch('aria', 'Lumenfall'),
    launch('joziel', 'arIA'),
    launch('aria', 'Unknown Program'),
    launch('aria', 'Starlight Log', { showMode: true }),
  ]) {
    assert.ok(button.props.disabled)
    click(button)
  }
  assert.equal(redirects.length, count)
  try {
    moduleFlags.joziel.programs['lumenfall'] = false
    const button = launch('joziel', 'Lumenfall', { destination: '/joziel/lumenfall' })
    assert.ok(button.props.disabled)
    click(button)
    assert.equal(redirects.length, count)
  } finally {
    moduleFlags.joziel.programs['lumenfall'] = true
  }
})

test('special static routes, Nayla and Fuego retain their independent entry files', async () => {
  for (const path of [
    'app/aria/aria/page.tsx', 'app/aria/starlight-log/page.tsx',
    'app/joziel/lumenfall/page.tsx', 'app/nayla/page.tsx', 'app/nayla/[program]/page.tsx',
    'app/juegos/fuego/page.tsx', 'app/juegos/tunkay/page.tsx',
  ]) await access(new URL('../' + path, import.meta.url))
  const alias = await readFile(new URL('../app/juegos/fuego/page.tsx', import.meta.url), 'utf8')
  assert.match(alias, /\.\.\/tunkay\/page/)
})
