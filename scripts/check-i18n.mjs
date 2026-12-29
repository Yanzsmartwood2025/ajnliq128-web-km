import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = fileURLToPath(new URL('..', import.meta.url))
export const locales = ['es','en','pt','fr','it','de','ru','ja','ko','zh']
const placeholderSet = value => [...String(value).matchAll(/\{([a-zA-Z][a-zA-Z0-9_]*)\}/g)].map(match=>match[1]).sort().join(',')
export function validateCatalogs(catalogs) {
  const errors = [], es = catalogs.es ?? {}
  const keys = Object.keys(es).sort()
  if (!keys.length) errors.push('Spanish source catalog is empty')
  for (const locale of locales) {
    const dict = catalogs[locale]
    if (!dict) {errors.push(`Missing locale: ${locale}`);continue}
    for (const key of keys) {
      if (typeof dict[key] !== 'string' || !dict[key].trim()) errors.push(`${locale}: missing/empty ${key}`)
      else if (placeholderSet(dict[key]) !== placeholderSet(es[key])) errors.push(`${locale}: placeholder mismatch ${key}`)
    }
    for (const key of Object.keys(dict)) if (!(key in es)) errors.push(`${locale}: unexpected key ${key}`)
  }
  for (const key of Object.keys(catalogs)) if (!locales.includes(key)) errors.push(`Unsupported locale: ${key}`)
  return errors
}

const intentionallyUntranslated = /^(?:AJNLIQ128(?:\s*[·/]\s*(?:FUEGO|ARIA|JOZIEL|NAYLA))?|ARIA|arIA|JOZIEL|NAYLA|Nayla Editor|NAYLA EDITOR|FUEGO|Fuego|AJ|Google|Facebook|Instagram|TikTok|X|YouTube|STARLIGHT LOG · ARIA)$/u
const clean = value => value.trim().replace(/\s+/g,' ').replace(/[·/\s]+$/,'')
const visible = value => /\p{L}/u.test(value) && !intentionallyUntranslated.test(clean(value))
const textAttrs = new Set(['aria-label','title','placeholder','alt','aria-description'])
function embeddedLiterals(expression) {
  if (!expression) return []
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) return [expression.text]
  if (ts.isTemplateExpression(expression)) return [expression.head.text + expression.templateSpans.map(s=>s.literal.text).join(' ')]
  if (ts.isConditionalExpression(expression)) return [...embeddedLiterals(expression.whenTrue),...embeddedLiterals(expression.whenFalse)]
  if (ts.isParenthesizedExpression(expression)) return embeddedLiterals(expression.expression)
  // Translations, props, constants and data values are not literal UI text.
  return []
}
export function findUntranslated(source, file = 'test.tsx') {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.jsx') ? ts.ScriptKind.JSX : ts.ScriptKind.TSX)
  const found = []
  const add = value => {const normalized=clean(value); if (visible(normalized)) found.push(normalized)}
  function visit(node) {
    if (ts.isJsxText(node)) add(node.getText(tree))
    if (ts.isJsxAttribute(node) && textAttrs.has(node.name.getText(tree))) {
      if (node.initializer && ts.isStringLiteral(node.initializer)) add(node.initializer.text)
      else if (node.initializer && ts.isJsxExpression(node.initializer)) embeddedLiterals(node.initializer.expression).forEach(add)
    }
    if (ts.isJsxExpression(node) && node.parent && (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))) embeddedLiterals(node.expression).forEach(add)
    ts.forEachChild(node,visit)
  }
  visit(tree)
  return found
}

const strict = new Set([
  'app/page.tsx','app/nayla/page.tsx','app/nayla/[program]/page.tsx','app/[character]/[program]/page.tsx',
  'components/fuego-home.tsx','components/home-welcome.tsx','components/home-welcome-flame.tsx','components/ambient-sound.tsx','components/home-account-options.tsx','components/privacy-consent.tsx','components/consented-youtube.tsx','app/cookies/page.tsx','components/character-menu.tsx','components/character-scene-settings.tsx',
  'components/BackgroundSettings.tsx','components/auth-form.tsx','components/program-launcher.tsx',
  'components/route-error-state.tsx','components/EditorRedirectButton.tsx','components/ui/dialog.tsx',
  'components/social-dock.tsx','components/PhysicsBubbles.tsx','components/BubbleWrapper.tsx','components/i18n-provider.tsx',
])
const excluded = /^(?:app\/(?:api|juegos|burbuja|aria\/aria|aria\/session|joziel\/lumenfall)(?:\/|$)|components\/(?:chat-page|draw-canvas)\.tsx$)/
function walk(dir) {
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry => {
    const name=dir+'/'+entry.name
    if (excluded.test(name)) return []
    return entry.isDirectory() ? walk(name) : /\.(tsx|jsx)$/.test(name) ? [name] : []
  })
}
function collectExisting() {
  const result={}
  for (const file of [...walk('app'),...walk('components')]) {
    const literals = findUntranslated(fs.readFileSync(path.join(root,file),'utf8'),file)
    if (!literals.length) continue
    result[file]=Object.fromEntries([...new Set(literals)].sort().map(value=>[value,literals.filter(x=>x===value).length]))
  }
  return result
}
export function compareUntranslated(actual, baseline) {
  const errors=[]
  for (const [file, occurrences] of Object.entries(actual)) {
    for (const [value,count] of Object.entries(occurrences)) {
      const allowed = strict.has(file) ? 0 : (baseline[file]?.[value] ?? 0)
      if (count>allowed) errors.push(`${file}: untranslated UI text [${value}]`)
    }
  }
  return errors
}
function check() {
  const dir = path.join(root,'lib/i18n/messages')
  const dictionaries = Object.fromEntries(fs.readdirSync(dir).filter(f=>f.endsWith('.json')).map(f=>[f.slice(0,-5),JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'))]))
  const baseline = JSON.parse(fs.readFileSync(path.join(root,'lib/i18n/existing-editorial-text.json'),'utf8'))
  const errors = [...validateCatalogs(dictionaries),...compareUntranslated(collectExisting(),baseline)]
  if (errors.length) {
    console.error('[i18n] Translation gate failed:\n'+errors.map(e=>' - '+e).join('\n'))
    process.exitCode=1
  } else {
    const bytes=Object.values(dictionaries).map(d=>Buffer.byteLength(JSON.stringify(d)))
    console.log(`[i18n] ${locales.length} languages, ${Object.keys(dictionaries.es).length} complete keys each. Raw compact catalog bytes (min/max): ${Math.min(...bytes)}/${Math.max(...bytes)}. No new hard-coded UI strings.`)
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) check()
