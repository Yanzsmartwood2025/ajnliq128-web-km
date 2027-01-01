import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bindGameFullscreen,fullscreenDocument} from '../public/tunkay/fullscreen-control.mjs'
function fixture({embedded=true,foreign=false,denied=false}={}){
 const calls=[]
 const doc=label=>{
  const d=new EventTarget();d.fullscreenElement=null;d.fullscreenEnabled=true
  d.documentElement={requestFullscreen(options){calls.push([label,'enter',options]);if(denied)return Promise.reject(Error('denied'));d.fullscreenElement=this;d.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve()}}
  d.exitFullscreen=()=>{calls.push([label,'exit']);d.fullscreenElement=null;d.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve()}
  d.createElement=()=>({hidden:true,setAttribute(){},remove(){this.removed=true}});return d
 }
 const own=doc('child'),top=doc('root'),win=new EventTarget(),parent={document:top,location:{origin:'https://ajnliq128.com'}}
 win.document=own;win.location={origin:'https://ajnliq128.com'}
 win.parent=embedded?parent:win;win.top=embedded?parent:win;win.frameElement=embedded?{isConnected:true}:null
 if(foreign)Object.defineProperty(parent,'location',{get(){throw Error('SecurityError')}})
 const button=new EventTarget(),attrs=new Map();button.after=value=>button.status=value;button.setAttribute=(k,v)=>attrs.set(k,v)
 return {win,own,top,button,calls,attrs}
}
test('explicit toggle uses same-origin top root, reflects native exit, no re-entry during gameplay',async()=>{
 const f=fixture(),{win,top,own,button,calls,attrs}=f,ctl=bindGameFullscreen(win,button)
 assert.equal(fullscreenDocument(win),top);assert.equal(attrs.get('aria-pressed'),'false')
 const p=ctl.toggle();assert.deepEqual(calls,[['root','enter',{navigationUI:'hide'}]]);await p
 assert.equal(attrs.get('aria-pressed'),'true');assert.equal(button.textContent,'Salir de pantalla completa')
 // Native Escape/OS exit sends fullscreenchange. Ordinary gameplay keys/pointers must never reacquire.
 top.fullscreenElement=null;top.dispatchEvent(new Event('fullscreenchange'))
 own.dispatchEvent(new Event('pointerup'));own.dispatchEvent(new Event('keydown'));assert.equal(calls.length,1)
 assert.equal(attrs.get('aria-pressed'),'false');assert.equal(button.textContent,'Pantalla completa')
 await ctl.toggle();await ctl.toggle();assert.deepEqual(calls.slice(1),[['root','enter',{navigationUI:'hide'}],['root','exit']])
 ctl.dispose()
})
test('direct or cross-origin embedding remains local and denied fullscreen is harmless',async()=>{
 for(const f of [fixture({embedded:false}),fixture({foreign:true})]){
  const c=bindGameFullscreen(f.win,f.button);assert.equal(fullscreenDocument(f.win),f.own);await c.toggle();assert.equal(f.calls[0][0],'child');await c.toggle();c.dispose()
 }
 const f=fixture({denied:true}),c=bindGameFullscreen(f.win,f.button);await c.toggle();assert.equal(f.attrs.get('aria-pressed'),'false');assert.equal(f.button.status.hidden,false);assert.equal(f.button.disabled,false);c.dispose()
})
test('root mode acquired elsewhere is accurately presented; iframe removal detaches parent listener',async()=>{
 const f=fixture();f.top.fullscreenElement=f.top.documentElement
 const ctl=bindGameFullscreen(f.win,f.button);assert.equal(f.attrs.get('aria-pressed'),'true')
 await ctl.toggle();assert.deepEqual(f.calls,[['root','exit']])
 f.win.frameElement.isConnected=false;f.top.dispatchEvent(new Event('fullscreenchange'));assert.equal(f.button.status.removed,true)
 await ctl.toggle();assert.equal(f.calls.length,1)
})
test('actual Fuego entry uses exactly existing options button; no play/faceoff/tournament reentry logic',()=>{
 const source=readFileSync(new URL('../public/tunkay/main.mjs',import.meta.url),'utf8'),html=readFileSync(new URL('../public/tunkay/index.html',import.meta.url),'utf8')
 assert.equal((source.match(/bindGameFullscreen\(window,\$\('full'\)\)/g)||[]).length,1)
 assert.doesNotMatch(source,/restoreFullscreen|fullscreenWasActive|requestFullscreen|\bfullscreen\(\)/)
 assert.match(html,/<button id="full" type="button">Pantalla completa<\/button>/)
 assert.match(html,/main\.mjs\?v=[^"]*explicit-fullscreen-1/)
})
