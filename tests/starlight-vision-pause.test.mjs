import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'
import { jsx, jsxs, Fragment } from 'react/jsx-runtime'

async function loadTs(path, globals = {}, modules = {}) {
  const source = await readFile(new URL('../' + path, import.meta.url), 'utf8')
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  })
  assert.equal(compiled.diagnostics.length, 0)
  const exports = {}
  vm.runInNewContext(compiled.outputText, {
    exports, Response, ...globals,
    require: name => {
      if (name === 'react/jsx-runtime') return { jsx, jsxs, Fragment }
      if (!(name in modules)) throw new Error('Unexpected dependency: ' + name)
      return modules[name]
    }
  })
  return exports
}

test('vision POST fails closed, no body read, no auth or provider calls even with credentials and feature flags', async () => {
  let accesses = 0
  const forbidden = () => { accesses++; throw new Error('Unexpected external access') }
  const env = new Proxy({}, { get: forbidden })
  const request = new Proxy({}, { get: forbidden })
  const { POST } = await loadTs('app/api/vision/route.ts', {
    process: { env }, fetch: forbidden,
  })
  const response = await POST(request)
  assert.equal(response.status, 503)
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  const body = await response.json()
  assert.deepEqual(body, { error: 'Vision temporarily unavailable', code: 'VISION_PAUSED' })
  assert.equal(accesses, 0)
})

test('Starlight drawing adds the unchanged data URL locally and an honest notice, with no provider calls', async () => {
  let stateIndex = 0
  let conversation = []
  let drawingClosed = false
  const forbidden = () => { throw new Error('Drawing must not call a network provider') }
  function DrawCanvas() {}
  const react = {
    useState(initial) {
      const index = stateIndex++
      if (index === 0) { conversation = initial; return [initial, updater => { conversation = updater(conversation) }] }
      if (index === 3) return [true, value => { drawingClosed = !value }]
      return [initial, () => {}]
    },
    useRef: () => ({ current: null }),
    useEffect: () => {},
  }
  const icon = () => null
  const { ChatPage } = await loadTs('components/chat-page.tsx', { fetch: forbidden }, {
    react,
    'lucide-react': { Plus: icon, Send: icon, Image: icon, Palette: icon },
    './draw-canvas': { DrawCanvas },
  })
  const find = (node, type) => {
    if (!node || typeof node !== 'object') return null
    if (node.type === type) return node
    for (const child of [node.props?.children].flat(Infinity)) {
      const result = find(child, type)
      if (result) return result
    }
    return null
  }
  const canvas = find(ChatPage(), DrawCanvas)
  assert.ok(canvas, 'local drawing canvas remains reachable')
  const image = 'data:image/png;base64,local-test-fixture'
  await canvas.props.onSend(image)
  assert.equal(drawingClosed, true)
  assert.equal(conversation.at(-2).role, 'user')
  assert.equal(conversation.at(-2).content, image)
  assert.equal(conversation.at(-1).role, 'system')
  assert.match(conversation.at(-1).content, /temporalmente en preparación/)
})
