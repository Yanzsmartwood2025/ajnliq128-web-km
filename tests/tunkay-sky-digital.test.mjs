import test from 'node:test'
import assert from 'node:assert/strict'
import {cleanSkyGlyphs,drawDigitalSky,skyBit,skyBuild,skyCodeFrame} from '../public/tunkay/sky-digital.mjs'

test('the baked character track is cleaned without changing surrounding scenery or alpha',()=>{
  const w=1440,h=810,x=526,y=30
  const px=(x,y)=>(y*w+x)*4
  const rgba=new Uint8ClampedArray(w*h*4).fill(72)
  rgba.set([252,245,235,197],px(x,y))
  rgba.set([251,244,234,196],px(x+23,y))
  cleanSkyGlyphs(rgba,w,h)
  assert.deepEqual([...rgba.slice(px(x,y),px(x,y)+4)],[72,72,72,197])
  assert.deepEqual([...rgba.slice(px(x+23,y),px(x+23,y)+4)],[251,244,234,196])
})

test('digital packets switch actual bits while skyline assembly is gradual and staggered',()=>{
  const frame=(t,s=2)=>Array.from({length:10},(_,row)=>skyBit(s,row,skyCodeFrame(t,s))).join('')
  assert.match(frame(1),/^[01]{10}$/)
  assert.notEqual(frame(1),frame(1.25))
  assert.equal(frame(1.25),frame(1.25))
  assert.equal(skyBuild(0),0)
  assert(skyBuild(.85)>skyBuild(.85,4))
  assert.equal(skyBuild(4,4),1)
})

test('fallback draws a bounded number of live glyphs and a completely steady reduced-motion frame',()=>{
  const trace=(elapsed,reducedMotion)=>{
    const marks=[]
    const brush={save(){},restore(){},fillText(...args){marks.push(args)},fillRect(...args){marks.push(args)}}
    drawDigitalSky(brush,{width:430,height:932,anchorY:700,elapsed,compact:true,reducedMotion,cameraPan:0})
    return marks
  }
  const a=trace(.8,false),b=trace(2.1,false)
  assert.notDeepEqual(a,b)
  assert(a.length>=64&&a.length<=88)
  assert.equal(a[0][0]==='0'||a[0][0]==='1',true)
  assert.deepEqual(trace(.8,true),trace(2.1,true))
})
