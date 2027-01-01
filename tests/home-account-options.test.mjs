import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const read = file => fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const source=read('components/home-account-options.tsx')
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText

function render(open,user=null,loading=false,entryMode=false) {
  const actions=[], states=[]
  const jsx=(type,props)=>({type,props})
  const exports={}
  vm.runInNewContext(compiled,{exports,require:name=>{
    if(name==='@/lib/music/routes')return {musicPath:'/eorliq128'}
    if(name==='./music/music-entry-link')return {MusicEntryLink:'music-entry-link'}
    if(name==='react')return {useState:()=>[open,value=>states.push(value)],useRef:()=>({current:{focus:()=>actions.push('focus')}}),useEffect:()=>{},useId:()=>'account-test'}
    if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'}
    if(name==='./portal-fullscreen-button')return {PortalFullscreenButton:'portal-fullscreen-button'}
    if(name==='./ambient-sound')return {AmbientSoundButton:'ambient-sound-button'}
    if(name==='./privacy-consent')return {PrivacyPreferencesButton:'privacy-preferences-button'}
    if(name==='./i18n-provider')return {LanguageSelector:'language-selector',useI18n:()=>({t:key=>key})}
    throw new Error(name)
  }})
  const tree=exports.HomeAccountOptions({user,loading,entryMode,onSignIn:()=>actions.push('login'),onSceneOptions:()=>actions.push('scene'),onSignOut:async()=>actions.push('logout')})
  const nodes=[]
  function walk(node){if(Array.isArray(node))node.forEach(walk);else if(node&&typeof node==='object'&&node.props){nodes.push(node);walk(node.props.children)}}
  walk(tree)
  return {nodes,states,actions}
}
test('central home renders one avatar; language selector is inside options only',()=>{
 const home=read('components/fuego-home.tsx')
 assert.match(home,/<HomeAccountOptions user=\{user\}/)
 assert.doesNotMatch(home,/<LanguageSelector\b|<LoginHeader\b/)
 const closed=render(false);assert.equal(closed.nodes.filter(n=>n.type==='button').length,1)
 assert.equal(closed.nodes.filter(n=>n.type==='language-selector').length,0)
 assert.equal(closed.nodes.filter(n=>n.type==='ambient-sound-button').length,0)
 const opened=render(true)
 assert.equal(opened.nodes.filter(n=>n.type==='language-selector').length,1)
 assert.equal(opened.nodes.filter(n=>n.type==='ambient-sound-button').length,1)
 assert.equal(opened.nodes.filter(n=>n.type==='portal-fullscreen-button').length,1)
 assert.equal(opened.nodes.find(n=>n.props['data-account-trigger']!==undefined).props['aria-expanded'],true)
 assert.ok(opened.nodes.some(n=>n.props.role==='dialog'))
 const login=opened.nodes.find(n=>n.props.children==='signIn');login.props.onClick()
 assert.deepEqual(opened.actions,['focus','login'])
})
test('signed-in options and signout remain; loading does not suppress language access',()=>{
 const user=render(true,{email:'test@example.invalid',photoURL:null})
 assert.ok(user.nodes.some(n=>n.props.children==='sessionActive'))
 assert.ok(!user.nodes.some(n=>n.props.children==='signIn'))
 user.nodes.find(n=>n.props.children==='options').props.onClick()
 user.nodes.find(n=>n.props.children==='signOut').props.onClick()
 assert.deepEqual(user.actions,['focus','scene','focus','logout'])
 const loading=render(true,null,true);assert.ok(loading.nodes.some(n=>n.props.children==='sessionChecking'))
 assert.ok(loading.nodes.some(n=>n.type==='language-selector'))
 assert.ok(!loading.nodes.some(n=>n.props.children==='signIn'))
})
test('Escape closes options and restores avatar, outside pointer handling retained',()=>{
 const r=render(true)
 const e={key:'Escape',defaultPrevented:false,preventDefault:()=>r.actions.push('prevent')}
 r.nodes[0].props.onKeyDown(e)
 assert.deepEqual(r.actions,['prevent','focus'])
 assert.ok(r.states.includes(false))
 assert.match(source,/document.addEventListener\('pointerdown', outside\)/)
 assert.match(source,/onBlur=/)
})

test('during the welcome, the avatar keeps sound preference but language appears only in the welcome panel',()=>{
 const opened=render(true,null,false,true)
 assert.equal(opened.nodes.filter(n=>n.type==='language-selector').length,0)
 assert.equal(opened.nodes.find(n=>n.type==='ambient-sound-button').props.entryMode,true)
 assert.match(read('components/home-welcome.tsx'), /<LanguageSelector className="home-welcome-language"/)
})
