// Visual budget only; never changes combat rules or simulation clock.
export function initialStageChoice(saved,interrupted){return interrupted?'auto':saved==='depth'||saved==='classic'?saved:'auto'}
export function wantsDepth(choice){return choice==='depth'}
export function createFightRenderBudget(){
 let level=0,slow=0,fast=0
 return {sample(drawMs,frameMs){
  if(!Number.isFinite(drawMs)||!Number.isFinite(frameMs)||frameMs<=0)return level
  if(drawMs>28||frameMs>75){slow++;fast=0}
  else{slow=Math.max(0,slow-1);if(drawMs<12&&frameMs<(level===2?65:45))fast++;else fast=0}
  if(slow>=12){level=Math.min(2,level+1);slow=0;fast=0}
  if(fast>=180){level=Math.max(0,level-1);fast=0}
  return level
 },get level(){return level}}
}
export function budgetFightResolution(width,height,level){
 const cap=level===2?360000:level===1?650000:1050000
 const factor=Math.min(1,Math.sqrt(cap/Math.max(1,width*height)))
 return {width:Math.max(1,Math.floor(width*factor)),height:Math.max(1,Math.floor(height*factor))}
}
export function fightRenderInterval(level,depth,compact){return 1000/(level===2?20:level===1||depth||compact?30:60)}
