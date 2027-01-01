import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {portalFullscreenElement,togglePortalFullscreen,beginDemoFullscreen,ensureDemoFullscreenOnce} from '../lib/portal-fullscreen.ts'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
test('root-document request begins synchronously, exit remains explicit; never fullscreens a replaceable route node',async()=>{
 let calls=[];const doc={fullscreenElement:null,fullscreenEnabled:true,documentElement:{requestFullscreen(options){calls.push(options);doc.fullscreenElement=doc.documentElement;return Promise.resolve()}},exitFullscreen(){calls.push('exit');doc.fullscreenElement=null;return Promise.resolve()}}
 const pending=togglePortalFullscreen(doc);assert.deepEqual(calls,[{navigationUI:'hide'}]);assert.equal(await pending,true);assert.equal(portalFullscreenElement(doc),doc.documentElement);assert.equal(await togglePortalFullscreen(doc),true);assert.deepEqual(calls,[{navigationUI:'hide'},'exit']);assert.equal(portalFullscreenElement(doc),null)
})
test('unsupported, denied and legacy browsers return safe results without storage/retry',async()=>{
 const rejected={fullscreenElement:null,fullscreenEnabled:true,documentElement:{requestFullscreen(){throw Error('denied')}}}
 assert.equal(await togglePortalFullscreen(rejected),false);assert.equal(await togglePortalFullscreen({documentElement:{},fullscreenEnabled:false}),false)
 let calls=0;const legacy={fullscreenEnabled:false,documentElement:{webkitRequestFullscreen(){calls++;legacy.webkitFullscreenElement=legacy.documentElement}},webkitExitFullscreen(){calls++;legacy.webkitFullscreenElement=null}}
 assert.equal(await togglePortalFullscreen(legacy),true);assert.equal(await togglePortalFullscreen(legacy),true);assert.equal(calls,2)
})
test('only approved existing menus; PWA identity/scope explicit and existing fallback preserved',()=>{
 const manifest=JSON.parse(read('public/manifest.json'));assert.equal(manifest.id,'/');assert.equal(manifest.scope,'/');assert.equal(manifest.start_url,'/');assert.equal(manifest.display,'standalone');assert.equal(manifest.display_override,undefined)
 for(const file of ['components/home-account-options.tsx','components/character-menu.tsx','components/music/music-shell.tsx'])assert.match(read(file),/<PortalFullscreenButton\b/)
 const button=read('components/portal-fullscreen-button.tsx');assert.match(button,/onClick=\{toggle\}/);assert.match(button,/fullscreenchange/);assert.doesNotMatch(button,/localStorage|sessionStorage|setTimeout|setInterval|requestAnimationFrame/)
})

test('owner card gesture is one-shot; native exit and denied browser are not retried',async()=>{
 let calls=0;const doc={fullscreenEnabled:true,fullscreenElement:null,defaultView:{navigator:{userActivation:{isActive:true}}},documentElement:{requestFullscreen(){calls++;doc.fullscreenElement=doc.documentElement;return Promise.resolve()}}}
 assert.equal(await beginDemoFullscreen(doc),true);assert.equal(calls,1);assert.equal(await ensureDemoFullscreenOnce(doc),true);assert.equal(calls,1)
 doc.fullscreenElement=null;assert.equal(await ensureDemoFullscreenOnce(doc),false);assert.equal(calls,1)
 // A newly chosen card is another explicit user gesture.
 assert.equal(await beginDemoFullscreen(doc),true);assert.equal(calls,2)
 let denied=0;const rejected={fullscreenElement:null,defaultView:{navigator:{userActivation:{isActive:true}}},documentElement:{requestFullscreen(){denied++;throw Error('denied')}}}
 assert.equal(await beginDemoFullscreen(rejected),false);assert.equal(await ensureDemoFullscreenOnce(rejected),false);assert.equal(denied,1)
 assert.equal(await togglePortalFullscreen(rejected),false);assert.equal(denied,2)
})
test('direct demo opens fullscreen only on first actual activation, never automatic route load',async()=>{
 let calls=0;const activation={isActive:false};const doc={fullscreenElement:null,defaultView:{navigator:{userActivation:activation}},documentElement:{requestFullscreen(){calls++;doc.fullscreenElement=doc.documentElement;return Promise.resolve()}}}
 assert.equal(await ensureDemoFullscreenOnce(doc),false);assert.equal(calls,0)
 activation.isActive=true;assert.equal(await ensureDemoFullscreenOnce(doc),true);assert.equal(calls,1)
 doc.fullscreenElement=null;assert.equal(await ensureDemoFullscreenOnce(doc),false);assert.equal(calls,1)
})
test('both gated cards use same-origin SPA and explicit canonical foreign-origin migration; no async reentry',()=>{
 const owner=read('components/owner-demo.tsx'),nayla=read('app/nayla/page.tsx')
 assert.match(owner,/<Link href="\/aria\/demo"/);assert.match(owner,/ownerDemoCardEntry\(event,'aria'\)/);assert.match(nayla,/ownerDemoCardEntry\(event,'nayla'\)/)
 assert.match(owner,/event.defaultPrevented\|\|event.button!==0/);assert.match(owner,/canonicalProtectedDestination/)
 assert.match(owner,/window.location.assign\(destination.href\);return/);assert.match(owner,/void beginDemoFullscreen\(document\)/)
 assert.match(read('components/aria-entry-opening.tsx'),/toggle\?togglePortalFullscreen\(document\):ensureDemoFullscreenOnce\(document\)/)
})
