import assert from 'node:assert/strict'
import {createHudWear,hudDamage,mapHudMouth,mouthMarkOpacity} from '../public/tunkay/hud-wear.mjs'

assert.equal(hudDamage({hp:100},{hp:100}),0,'No blocked / whiff flashes')
assert.equal(hudDamage({hp:50},{hp:100}),0,'No healing or round reset flashes')
assert.equal(hudDamage({hp:100},{hp:85}),15)
assert.equal(mouthMarkOpacity(0),0)
assert(mouthMarkOpacity(.45)>mouthMarkOpacity(.2))
assert(mouthMarkOpacity(100)<=.88)
assert.equal(mapHudMouth('beat',100,80,480,480),null,'no mouth blood on Beat')
for(const [id,w,h] of [['joziel',106,180],['black',106,180],['aria',480,480],['nayla',480,480],['lore',480,480]]){
  for(const [width,height] of [[76,63],[130,108],[60,50]]){
    const original=mapHudMouth(id,width,height,w,h)
    const mirrored=mapHudMouth(id,width,height,w,h,true)
    assert(original&&mirrored,id+' is visible within each HUD crop')
    assert(Math.abs(original.left+mirrored.left-width)<1e-8)
    assert.equal(original.top,mirrored.top)
  }
}

function slot(){
  const img={clientWidth:76,clientHeight:63,naturalWidth:106,naturalHeight:180,src:'https://example.test/brand/portrait.webp',addEventListener(){}}
  const mark={style:{}}
  const flashes=[]
  const tint={animate(values,options){
    const anim={values,options,canceled:false,cancel(){this.canceled=true}}
    flashes.push(anim);return anim
  }}
  return {mark,flashes,stack:{dataset:{},style:{setProperty(){}},querySelector(key){return ({img,'.hud-mouth-mark':mark,'.hud-portrait-hit':tint})[key]}}}
}
const left=slot(),right=slot(),hud={dataset:{},querySelectorAll(){return [left.stack,right.stack]}}
const controller=createHudWear(hud)
controller.setFighter(0,'joziel');controller.setFighter(1,'black')
assert(!left.mark.hidden);assert(!right.mark.hidden)
assert(Math.abs(parseFloat(left.mark.style.left)+parseFloat(right.mark.style.left)-76)<1e-8)
controller.setEnabled(true)
controller.sync({fighters:[{face:.3},{face:0}]},[{hp:100},{hp:100}],[{hp:85},{hp:100}])
assert.equal(left.flashes.length,1);assert.equal(right.flashes.length,0)
assert.equal(right.mark.style.opacity,'0');assert(Number(left.mark.style.opacity)>0)
controller.setEnabled(false)
assert.equal(hud.dataset.wear,'off')
assert.equal(left.flashes[0].canceled,false,'blood toggle does not affect damage feedback')
controller.sync({fighters:[{face:.3},{face:0}]},[{hp:85},{hp:100}],[{hp:85},{hp:100}])
assert.equal(left.flashes.length,1,'unchanged HP never restarts animation')
controller.sync({fighters:[{face:.4},{face:0}]},[{hp:85},{hp:100}],[{hp:84},{hp:100}],true)
assert.equal(left.flashes[0].canceled,true)
assert.equal(left.flashes[1].options.duration,135)
controller.reset()
assert.equal(left.flashes[1].canceled,true)
controller.sync({fighters:[{face:0},{face:0}]})
assert.equal(left.mark.style.opacity,'0')
