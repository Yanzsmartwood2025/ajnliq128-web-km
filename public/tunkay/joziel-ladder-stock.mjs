import {risingHookPose,JOZIEL_HOOK_ATLAS} from './joziel-rising-hook.mjs?v=3'
import {fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
const stock=new Map()
function sheet(fighter,stem,side){
 const id=fighter+'-'+stem+'-'+side
 if(!stock.has(id)){
  const im=new Image();im.src=(stem===JOZIEL_HOOK_ATLAS?'./preview-art/':'./sprites/')+id+'.webp';stock.set(id,im)
 }
 return stock.get(id)
}
function cell(ctx,p,feet,fighter,stem,key,side){
 const im=sheet(fighter,stem,side)
 if(!im.complete||im.naturalWidth<(key+1)*192)return false
 const sc=fighterSpriteScale(fighter,stem,side)
 // Same atlas pixels and standing-scale profile as the published game.
 ctx.drawImage(im,key*192,0,192,192,p.x-96*sc.x,feet-192*sc.y,192*sc.x,192*sc.y)
 return true
}
export function drawStockLadderKick(ctx,p,feet,sequence){
 const side=p.facing<0?'left':'right'
 let pose
 if(!sequence&&p.state==='melee-spin'){
   const i=p.frame<.105?0:p.frame<.207?1:2
   pose=['spin',i]
 }else if(p.state==='ladder-roundhouse')pose=['spin',p.frame<.079?2:3]
 else if(sequence&&p.state==='melee-uppercut'){const h=risingHookPose(p.frame);pose=[h.stem,h.cell]}
 else if(p.state==='ladder-axe-lift')pose=['airkick',p.frame<.067?0:1]
 else if(p.state==='ladder-axe-drop')pose=['airkick',p.frame<.079?(side==='left'?1:2):3]
 if(!pose||!cell(ctx,p,feet,'joziel',pose[0],pose[1],side))return false
 if(ctx.canvas?.dataset)ctx.canvas.dataset.ladderKick=side+':'+pose.join(':')
 return true
}
export function drawStockLadderReaction(ctx,p,feet,sequence){
 if(p.y>=380||p.state!=='air-hit')return false
 const side=p.facing<0?'left':'right'
 const age=p.frame,v=p.vy
 const capture=sequence.ladder.capture
 const held=capture?sequence.time-capture.start:0
 // Four original recoil poses, changing with the direction of travel.
 const i=capture?(held<.042?1:held<.102?2:held<.15?0:3):
   age<.040?1:v<-125?(age<.13?0:2):v<45?2:3
 if(!cell(ctx,p,feet,'aria','airhit',i,side))return false
 if(ctx.canvas?.dataset)ctx.canvas.dataset.ladderReaction=side+':'+i
 return true
}
