import {drawNaylaEyes} from './nayla-eyes.mjs'
import {drawBaquetaFlourish,drawStowedBaquetas,loadFlyingBaqueta,drawFlyingStick} from './nayla-baquetas.mjs'

const tracks={
  walk:'walk',run:'run','run-stop':'brake',backstep:'backwalk',backdash:'backdash',
  crouch:'crouch','crouch-rise':'crouch',crawl:'crouch','guard-high':'standing-guard','guard-low':'crouch-guard',
  jump:'jump','short-hop':'short-hop','double-jump':'double-jump',landing:'landing',
  'melee-jab':'jab','melee-heavy-punch':'heavy-punch','melee-light-kick':'light-kick',
  'melee-heavy-kick':'heavy-kick','melee-crouch-jab':'crouch-punch','melee-sweep':'sweep',
  'melee-spin':'spinning-kick','melee-air-kick':'air-kick','melee-air-punch':'air-punch',
  slide:'slide-attack','melee-uppercut':'uppercut','melee-combo':'combo','melee-counter':'counter',
  'melee-throw':'throw','roll-forward':'forward-roll','roll-back':'backward-roll',dodge:'dodge',
  hurt:'hurt-body','hurt-body':'hurt-body','hurt-face':'hurt-face','air-hit':'air-hit',
  'front-fall':'front-knockdown','front-down':'front-knockdown','front-rise':'front-recovery',
  'back-air':'air-hit','back-fall':'back-knockdown','back-down':'back-knockdown','back-rise':'back-recovery',
  'ko-fall':'ko','ko-down':'ko',ko:'ko',intro:'intro',ready:'combat-ready',victory:'victory',
  charge:'energy-charge','charge-release':'energy-charge','eye-flash':'energy-charge',shoot:'drumstick-throw',
  'idle-stick':'stick-trick','idle-hair':'hair-adjustment'
}
const loops={idle:5,walk:9,run:13,backwalk:10}
const sheets=new Map()

export function naylaSheet(move){
  if(!sheets.has(move)){
    const image=new Image()
    image.src='./sprites/nayla-preview/'+move+'.webp'
    sheets.set(move,image)
  }
  return sheets.get(move)
}
export function warmNayla(){
  for(const move of new Set(['idle',...Object.values(tracks)]))naylaSheet(move)
  void loadFlyingBaqueta().catch(()=>{})
}

export function drawNayla(ctx,p,feetY,tone,filteredFrame){
  const move=tracks[p.state]??'idle'
  let image=naylaSheet(move)
  let frame=Math.floor(p.frame*(loops[move]??11))
  frame=loops[move]?frame%4:Math.min(3,frame)
  if(p.state.endsWith('-down')||p.state==='ko')frame=3
  if(p.state==='crouch')frame=Math.min(frame,2)
  if(p.state==='crouch-rise')frame=Math.max(0,2-frame)
  if(p.state==='charge-release')frame=Math.round((p.chargePose??0)/2)
  if(p.state==='charge'&&p.frame>.6)frame=2+Math.floor(p.frame*8)%2
  if(p.state==='shoot')frame=p.frame<.09?0:p.frame<.20?1:p.frame<.38?2:3
  const left=p.facing<0
  const flipRow=left?192:0
  if(!image.complete||!image.naturalWidth){
    image=naylaSheet('idle')
    if(!image.complete||!image.naturalWidth)return
    frame=0
  }
  const tile=filteredFrame(image,frame+(left?4:0),frame*192,flipRow,tone)
  ctx.save()
  ctx.translate(p.x-100,feetY-184)
  const sx=tile?0:frame*192,sy=tile?0:flipRow
  ctx.drawImage(tile??image,sx,sy,192,192,0,0,200,192)
  ctx.scale(200/192,1)
  drawStowedBaquetas(ctx,move,frame,left)
  if(move==='stick-trick')drawBaquetaFlourish(ctx,p.frame*1000,left)
  if(move==='energy-charge')drawNaylaEyes(ctx,frame,left,p.frame*1000,p.state==='eye-flash')
  ctx.restore()
}
export function drawNaylaShot(ctx,shot){
  drawFlyingStick(ctx,shot.x,shot.y,shot.age*22*shot.direction,38)
}
