import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,tick,deckOffset} from '../public/tunkay/combat.mjs'
import {drawJozielOverloadFx,overloadOriginalCharge} from '../public/tunkay/joziel-overload-fx.mjs'
function renderProbe(){
 const dataset={}, ops=[]
 const ctx=new Proxy({canvas:{dataset},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
   get(o,k){return o[k]??((...v)=>{ops.push([k,...v])})},
 })
 return {ctx,dataset,ops}
}
for(const arena of ['bridge','studio'])test(arena+' normal real power draws three archived spheres at confirmed packets, tracked to the rival',()=>{
 for(const dir of [-1,1]){
  const match=createMatch(60,arena,true,3), [a,b]=match.players
  match.fighters=['joziel','aria'];match.livePowers=true;match.jozielPower='overload'
  a.x=600-dir*29;b.x=600+dir*29;a.facing=dir;b.facing=-dir;a.energy=100
  const frozen=[], count=new Set(), rendered=[], seen=new Map(), fired=[]
  const deck=match.flatArena?null:deckOffset
  let expel=null, xRelease=null
  for(let i=0;i<1200;i++){
   if(match.hitStop>0){match.hitStop=Math.max(0,match.hitStop-1/60);continue}
   tick(match,[{move:0,power:i===0,powerVariant:'charged'},{move:0}],1/60)
   for(const e of match.powerEvents){
    if(e.cue.startsWith('overload-energy-')){
      assert(e.hit&&e.contact?.kind==='hit')
      frozen.push(e.hitStop)
    }
    if(e.cue==='overload-expel'){
      expel=e; xRelease=b.x
    }
   }
   const s=match.powerSequence,f=overloadOriginalCharge(s,a,b,deck)
   if(expel&&s&&f?.step===4){
     assert.equal(f.x,xRelease);fired.push((b.x-xRelease)*dir)
   }
   if(s?.overloadWrap?.count&&f?.step<=3){
     count.add(f.step)
     seen.set(f.step,(seen.get(f.step)??0)+1)
     if(f.step===3){
       assert.equal(f.x,b.x);assert.equal(f.feet,b.y+(deck?.(b.x)??0))
       assert(f.scale*85>=115);assert(f.strength>=.85)
     }
   }
   if(f?.step&&f.strength>.1&&!rendered.some(p=>p.f.step===f.step)){
    const {ctx,dataset,ops}=renderProbe(),calls=[]
    for(const pass of ['back','front'])drawJozielOverloadFx(ctx,match,{pass,compact:true,reducedMotion:true,
      feetOffset:deck,drawCharge:(_ctx,...args)=>calls.push(args)})
    assert.equal(calls.length,2)
    assert(ops.some(([op])=>op==='ellipse'),'archived core painter is used')
    assert.equal(dataset.overloadOrb.split(':')[0],String(f.step))
    rendered.push({f,dataset})
   }
   if(match.powerEvents.some(e=>e.kind==='power-end'))break
  }
  assert.deepEqual([...count],[1,2,3])
  assert.deepEqual(frozen,[.077,.098,.127])
  assert(seen.get(1)>25&&seen.get(2)>29&&seen.get(3)>87)
  assert(rendered[0].f.scale<rendered[1].f.scale&&rendered[1].f.scale<rendered[2].f.scale)
  assert(expel?.hit&&expel.hitStop===.135)
  assert(fired.some(dx=>dx<-70),'victim goes away from final shell along original expulsion')
 }
})
test('non-overload combat does not draw an aura or modify canvas',()=>{
 const {ctx,dataset,ops}=renderProbe()
 drawJozielOverloadFx(ctx,createMatch())
 assert.deepEqual(ops,[]);assert.deepEqual(dataset,{})
})
