import test from 'node:test'
import assert from 'node:assert/strict'
import {correctFallMatte,hasJozielFallMatte} from '../public/tunkay/fall-matte.mjs'
test('fall edge correction preserves dark pixels, saturated hair, opaque skin and all alpha',()=>{
 const w=7,h=7,data=new Uint8ClampedArray(w*h*4)
 const p=(x,y)=>(x+y*w)*4
 const put=(x,y,px)=>data.set(px,p(x,y))
 for(let y=2;y<=4;y++)for(let x=2;x<=4;x++)put(x,y,[19,23,31,255])
 put(5,3,[164,160,164,164]) // pale edge adjoining dark leather
 put(1,3,[55,35,143,140]) // legitimate saturated hair fringe
 put(3,2,[220,195,190,255]) // opaque face detail
 put(3,5,[43,39,45,121]) // correctly dark RGB at the edge
 const baseline=data.slice()
 assert.equal(correctFallMatte(data,w,h),1)
 assert(data[p(5,3)]<65)
 for(let j=0;j<data.length;j++)if(j<p(5,3)||j>=p(5,3)+3)assert.equal(data[j],baseline[j])
})
test('only approved Joziel falling atlas cels are eligible, not other art, fighters, or later wake-up cels',()=>{
 const dir='https://localhost/tunkay/sprites/'
 for(const side of ['left','right']){
  assert(hasJozielFallMatte('joziel',dir+'joziel-ko-supine-'+side+'.webp',0))
  assert(hasJozielFallMatte('joziel',dir+'joziel-ko-'+side+'.webp',3))
  assert(hasJozielFallMatte('joziel',dir+'joziel-hurt-front-'+side+'.webp',5))
  assert(hasJozielFallMatte('joziel',dir+'joziel-hurt-back-'+side+'.webp',5))
  assert(!hasJozielFallMatte('joziel',dir+'joziel-hurt-back-'+side+'.webp',8))
  assert(!hasJozielFallMatte('black',dir+'joziel-hurt-back-'+side+'.webp',4))
  assert(!hasJozielFallMatte('joziel',dir+'joziel-idle-'+side+'.webp',0))
 }
})
