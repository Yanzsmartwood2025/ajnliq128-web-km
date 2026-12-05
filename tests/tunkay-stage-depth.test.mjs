import assert from 'node:assert/strict'
import test from 'node:test'
import { stageFrame, createStageDepth } from '../public/tunkay/stage-depth.mjs'

test('render budget downscales the view, floor and scale consistently, preserving world camera center',()=>{
  for(const [w,h] of [[390,844],[844,390],[2160,3840],[3840,2160]]){
    const f=stageFrame(w,h,1.2,610,h*.75,21,true)
    assert.ok(f.width<=1050 && f.height<=1050 && f.width*f.height<=561000)
    assert.ok(Math.abs(f.scale/1.2 - f.floor/(h*.75))<1e-8)
    assert.equal(f.center,610)
    assert.equal(f.reducedMotion,true)
  }
})

test('one same-origin stage at a time; absent, mismatched and lost stages fall back without touching combat',()=>{
  const nodes=[]
  const doc={
    documentElement:{dataset:{}},
    body:{appendChild(el){nodes.push(el)}},
    createElement(){return {style:{},setAttribute(){},addEventListener(){},contentWindow:{},remove(){this.removed=true}}},
  }
  const ctx={canvas:{width:390,height:844},drawImage(img,x,y,w,h){this.drawn=[img,x,y,w,h]}}
  const d=createStageDepth(doc)
  const f=stageFrame(390,844,1,600,700,10)
  assert.equal(d.draw(ctx,'untrusted',f),false)
  assert.equal(nodes.length,0)
  assert.equal(d.draw(ctx,'bridge',f),false)
  const bridge=nodes[0]
  assert.equal(bridge.src,'/juegos/tunkay/escena-3d?arena=bridge&v=sky-start-1')
  const sprite={width:390,height:844}
  bridge.contentWindow.__tunkayStageHost={arena:'bridge',draw(frame,pass){return pass==='back'?sprite:null}}
  assert.equal(d.draw(ctx,'bridge',f),true)
  assert.deepEqual(ctx.drawn,[sprite,0,0,390,844])
  assert.equal(d.draw(ctx,'bridge',f,'front'),false)
  assert.equal(d.active(),true)
  assert.equal(d.draw(ctx,'studio',f),false)
  assert.equal(bridge.removed,true)
  nodes[1].contentWindow.__tunkayStageHost={arena:'studio',draw(){throw Error('lost WebGL')}}
  assert.equal(d.draw(ctx,'studio',f),false)
  assert.equal(d.active(),false)
  d.setEnabled(false)
  assert.equal(nodes[1].removed,true)
  assert.equal(d.draw(ctx,'cloud',f),false)
  d.setEnabled(true)
  assert.equal(d.draw(ctx,'cloud',f),false)
  assert.equal(nodes[2].src,'/juegos/tunkay/escena-3d?arena=cloud&v=sky-start-1')
  d.dispose()
  assert.equal(nodes.length,3)
})

test('only the active bridge iframe can report a thunder cue',()=>{
  const frames=[]
  let cues=0
  const doc={
    documentElement:{dataset:{}},
    body:{appendChild(el){frames.push(el)}},
    createElement(){
      const listeners={}, stageListeners={}
      return {
        listeners,stageListeners,style:{},setAttribute(){},remove(){},
        addEventListener(kind,fn){listeners[kind]=fn},
        contentDocument:{addEventListener(kind,fn){stageListeners[kind]=fn}},
      }
    },
  }
  const depth=createStageDepth(doc,{onBridgeLightning:()=>cues++})
  depth.select('bridge')
  const frame=frames[0]
  frame.listeners.load()
  const emit=frame.stageListeners['tunkay-bridge-weather']
  emit({detail:{kind:'gust'}})
  emit({detail:{kind:'lightning'}})
  assert.equal(cues,1)
  depth.select('cloud')
  frames[1].listeners.load()
  assert.deepEqual(frames[1].stageListeners,{})
  emit({detail:{kind:'lightning'}})
  assert.equal(cues,1)
})


test('a stage that misses Fight never replaces the classic backdrop mid-round; the next round may promote it',()=>{
  const nodes=[]
  const doc={
    documentElement:{dataset:{}},
    body:{appendChild(el){nodes.push(el)}},
    createElement(){return {style:{},setAttribute(){},addEventListener(){},contentWindow:{},remove(){}}}
  }
  const ctx={canvas:{width:390,height:844},drawImage(){this.copies=(this.copies??0)+1}}
  const d=createStageDepth(doc)
  const frame=stageFrame(390,844,1,600,700,10)
  d.select('cloud')
  d.beginRound()
  assert.equal(d.draw(ctx,'cloud',frame),false)
  d.sealRound()
  nodes[0].contentWindow.__tunkayStageHost={arena:'cloud',draw:()=>({width:390,height:844})}
  assert.equal(d.draw(ctx,'cloud',frame),false)
  assert.equal(ctx.copies,undefined)
  d.beginRound()
  assert.equal(d.draw(ctx,'cloud',frame),true)
  d.sealRound()
  assert.equal(d.draw(ctx,'cloud',frame),true)
  assert.equal(ctx.copies,2)
  d.setEnabled(false)
  assert.equal(d.active(),false)
  d.setEnabled(true)
  assert.equal(d.draw(ctx,'cloud',frame),false)
  nodes[1].contentWindow.__tunkayStageHost={arena:'cloud',draw:()=>({width:390,height:844})}
  assert.equal(d.draw(ctx,'cloud',frame),true)
  d.dispose()
})

test('retry replaces a failed renderer without changing the arena or the selected mode',()=>{
  const nodes=[]
  const doc={
    documentElement:{dataset:{}},
    body:{appendChild(el){nodes.push(el)}},
    createElement(){return {style:{},setAttribute(){},addEventListener(){},contentWindow:{},remove(){this.removed=true}}}
  }
  const d=createStageDepth(doc)
  d.select('studio')
  d.retry('studio')
  assert.equal(nodes.length,2)
  assert.equal(nodes[0].removed,true)
  assert.equal(nodes[1].src,'/juegos/tunkay/escena-3d?arena=studio&v=sky-start-1')
  const ctx={canvas:{width:390,height:844},drawImage(){}}
  nodes[1].contentWindow.__tunkayStageHost={arena:'studio',draw:()=>({width:390,height:844})}
  assert.equal(d.draw(ctx,'studio',stageFrame(390,844,1,600,700,0)),true)
  assert.equal(d.active(),true)
})
