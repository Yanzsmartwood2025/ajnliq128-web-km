import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,tick} from '../public/tunkay/combat.mjs'
import {createOpponent} from '../public/tunkay/opponent.mjs'
import {drawJozielComboArt,warmJozielComboArt} from '../public/tunkay/joziel-combo-art.mjs'

const renders=[]
globalThis.Image=class {
  complete=true
  get naturalWidth(){ return this.src?.includes('rodilla')?384:768 }
  async decode(){renders.push(this.src)}
}
const delta=1/60
for(const side of [1,-1]){
  test(`live CPU rodillazo renders within budget and returns to combat (${side})`,async()=>{
    await warmJozielComboArt()
    assert(renders.some(src=>src.endsWith('rodilla-left.png')))
    assert(renders.some(src=>src.endsWith('rodilla-right.png')))
    const match=createMatch(60,'studio',true,2)
    match.fighters=['joziel','aria']; match.livePowers=true
    const [a,b]=match.players; a.x=600;b.x=600+side*56;a.facing=side;b.facing=-side
    const ai=createOpponent(()=>.35)
    let strokes=0,blurred=0,sheets=0,hits=0,afterAt=null
    const nop=()=>{},gradient={addColorStop:nop}
    const ctx=new Proxy({
      canvas:{dataset:{}},globalAlpha:1,shadowBlur:0,
      stroke(){strokes++;if(this.shadowBlur>0)blurred++},
      drawImage(image){if(image.src?.includes('rodilla'))sheets++},
      createRadialGradient:()=>gradient,
    },{get:(o,k)=>o[k]??nop})
    for(let i=0;i<145;i++){
      if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-delta);continue}
      const c=i===0?{move:0,attack:true,strike:'heavy-punch',down:true}:ai(b,a,delta,match.shots,0,'joziel',true,60,'aria',false,true,{})
      tick(match,[c,{move:0}],delta)
      hits+=match.impactAudioEvents.filter(x=>x.move==='air-kick'&&x.contact.kind==='hit').length
      if(a.comboKnee&&a.state==='melee-air-kick'){
        strokes=blurred=0
        drawJozielComboArt(ctx,a,a.y,1,false)
        assert.ok(strokes<=24,`too many knee strokes: ${strokes}`)
        assert.equal(blurred,0)
        if(hits)afterAt=match.time
      }
    }
    assert(hits>=1)
    assert(sheets>0)
    assert(afterAt!==null&&match.time<afterAt-.4)
    assert.notEqual(a.state,'melee-air-kick')
    assert(Number.isFinite(a.x)&&Number.isFinite(a.y))
  })
}
