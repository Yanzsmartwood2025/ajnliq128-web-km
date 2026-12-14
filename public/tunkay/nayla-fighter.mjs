import {roundRiseNaylaArt} from './round-rise.mjs'
import {gaitFrame} from './gait-visual.mjs?v=1'
import {naylaThrowFrame,naylaThrownStickPoint} from './nayla-throw.mjs?v=flama-20261212-r2'
import {gestureFrame} from './gesture-art.mjs?v=fuego-pisada-1'
import {naylaDrumSticks} from './limb-light.mjs?v=flama-20261212-r2'
import {fighterWearOverlay} from './fighter-wear.mjs'
import {koContactFrame} from './ko-motion.mjs?v=flama-20261212-r2'
import {victoryPoseIndex} from './victory-motion.mjs?v=flama-20261212-r2'
import {drawNaylaEyes} from './nayla-eyes.mjs'
import {drawBaquetaFlourish,drawStowedBaquetas,loadFlyingBaqueta,drawFlyingStick,grippingStickCenter,NAYLA_STICK_WORLD_LENGTH} from './nayla-baquetas.mjs?v=flama-20261212-r2'
import {SPRITE_CELL,fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
import {JUMP_PREP_TIME, jumpFacing, landingKey} from './jump-motion.mjs?v=flama-20261212-r2'
import {directionalContactFrame,isTimedDirectional,isTimedNormal,strikeContactFrame} from './strike-motion.mjs?v=flama-20261212-r2'

const tracks={
  walk:'walk',run:'run','run-stop':'brake',backstep:'backwalk',backdash:'backdash',
  crouch:'crouch','crouch-rise':'crouch',crawl:'crouch','guard-high':'standing-guard','guard-low':'crouch-guard',
  'jump-prep':'crouch',jump:'jump','short-hop':'short-hop','double-jump':'double-jump',landing:'landing',
  'melee-jab':'jab','melee-heavy-punch':'heavy-punch','melee-light-kick':'light-kick',
  'melee-heavy-kick':'heavy-kick','melee-crouch-jab':'crouch-punch','melee-sweep':'sweep',
  'melee-spin':'spinning-kick','melee-low-spin':'sweep','melee-air-kick':'air-kick','melee-air-punch':'air-punch',
  slide:'slide-attack','melee-uppercut':'uppercut','melee-combo':'combo','melee-counter':'counter',
  'melee-throw':'throw','roll-forward':'forward-roll','roll-back':'backward-roll',dodge:'dodge',
  hurt:'hurt-body','hurt-body':'hurt-body','hurt-face':'hurt-face','air-hit':'air-hit',
  'front-fall':'front-knockdown','front-down':'front-knockdown','front-rise':'front-recovery',
  'back-air':'air-hit','back-fall':'back-knockdown','back-down':'back-knockdown','back-rise':'back-recovery',
  intro:'intro',ready:'combat-ready',victory:'victory',
  charge:'energy-charge','charge-release':'energy-charge','eye-flash':'energy-charge',shoot:'drumstick-throw',
  'idle-stick':'stick-trick','idle-hair':'hair-adjustment','power-drum-roll':'drumroll'
}
const loops={idle:5,walk:9,run:13,backwalk:10,drumroll:24}
const sheets=new Map()
const spriteScale=fighterSpriteScale('nayla')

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

// The approved combat art has separate left and right rows and Nayla's
// shoulder-length hair. Keep the two entry gestures but draw those same rows
// instead of the longer-haired concept portraits from the gesture atlas.
export function naylaCanonicalOpening(player){
  const beat=gestureFrame('nayla',player)
  if(beat?.kind!=='entrada')return null
  const gesture=beat.variant===0?'stick-trick':'hair-adjustment'
  if(beat.col===0)return {...beat,stem:'combat-ready',frame:1}
  if(player.presentationEntry.progress>=.91)return {...beat,stem:'combat-ready',frame:3}
  return {...beat,stem:gesture,frame:beat.col}
}

export function drawNayla(ctx,p,feetY,tone,filteredFrame,rotation=0,wear=null,celebration=null,aerial=null){
  const presentation=naylaCanonicalOpening(p)
  const isKO=p.state==='ko'||p.state.startsWith('ko-')
  const riseArt=roundRiseNaylaArt(p)
  let move=riseArt?.move??aerial?.stem??(isKO ? (p.fall==='back'?'back-knockdown':'front-knockdown') : tracks[p.state]??'idle')
  let image=naylaSheet(move)
  let frame=gaitFrame(p,'nayla',4,p.state==='front-rise'?16:(loops[move]??11))
  frame=loops[move]?frame%4:Math.min(3,frame)
  if(isTimedNormal(p.state))frame=strikeContactFrame(p.state.slice(6),p.frame)
  if(isTimedDirectional(p.state))frame=directionalContactFrame('nayla',p.state,p.frame,p.facing)
  if(p.state==='melee-uppercut')frame=strikeContactFrame('uppercut',p.frame)
  if(p.state==='melee-low-spin')frame=strikeContactFrame('low-spin',p.frame)
  if(p.state==='guard-high'||p.state==='guard-low'){
    frame=p.block>.09?2:p.block>0?3:p.frame<.055?0:1
  }
  if(p.state==='victory'){
    const alt=celebration&&naylaSheet(celebration.stem)
    if(alt?.complete&&alt.naturalWidth){move=celebration.stem;image=alt;frame=celebration.cell}
    else frame=victoryPoseIndex('nayla',p.frame,p.victoryVariant)
  }
  if(isKO)frame=koContactFrame(p.state,p.frame,p.koLandedFromAir)
  else if(p.state.endsWith('-down'))frame=3
  if(p.state==='crouch')frame=Math.min(frame,2)
  if(p.state==='crouch-rise')frame=[3,1,0][Math.min(2,Math.floor(p.frame*20))]
  if(p.state==='jump-prep')frame=p.frame<JUMP_PREP_TIME/2?1:2
  if(p.state==='landing')frame=landingKey(p.frame,'nayla')
  if(p.state==='charge-release')frame=Math.round((p.chargePose??0)/2)
  if(p.state==='charge'&&p.frame>.6)frame=2+Math.floor(p.frame*8)%2
  if(p.state==='shoot')frame=naylaThrowFrame(p.frame)
  if(aerial)frame=aerial.frame
  if(riseArt)frame=riseArt.cell
  if(presentation){
    move=presentation.stem
    image=naylaSheet(move)
    frame=presentation.frame
    rotation=0
  }
  const left=presentation?presentation.side==='left':jumpFacing(p)<0
  const flipRow=left?SPRITE_CELL:0
  const renderedPresentation=presentation&&image.complete&&image.naturalWidth
  if(!image.complete||!image.naturalWidth){
    image=naylaSheet('idle')
    if(!image.complete||!image.naturalWidth)return
    frame=0
    rotation=0
  }
  const charge=p.state==='charge'?Math.min(1,.22+p.frame*2.6):
    p.state==='charge-release'?Math.max(0,1-p.frame/.33)*(p.releasePose??0)/6:0
  if(charge>0)drawWhiteChargeAura(ctx,p.x,feetY,charge,p.frame,false)
  const tile=filteredFrame(image,frame+(left?4:0),frame*SPRITE_CELL,flipRow,tone,SPRITE_CELL,'nayla')
  const center=SPRITE_CELL/2
  ctx.save()
  ctx.translate(p.x,feetY-(spriteScale.soleRow-center)*spriteScale.y)
  if(rotation){
    const planted=p.state==='jump-prep'||p.state==='landing'
    const base=(spriteScale.soleRow-center)*spriteScale.y
    const pivot=planted?base:aerial?.impact?base-166*spriteScale.y*aerial.pivot:0
    ctx.translate(0,pivot)
    ctx.rotate(rotation)
    ctx.translate(0,-pivot)
  }
  ctx.scale(spriteScale.x,spriteScale.y)
  ctx.translate(-center,-center)
  const sx=tile?0:frame*SPRITE_CELL,sy=tile?0:flipRow
  ctx.drawImage(tile??image,sx,sy,SPRITE_CELL,SPRITE_CELL,0,0,SPRITE_CELL,SPRITE_CELL)
  const marks=fighterWearOverlay(image,frame*SPRITE_CELL,flipRow,SPRITE_CELL,wear,'nayla',left?-1:1,!aerial?.roll&&p.state!=='double-jump')
  if(marks)ctx.drawImage(marks,0,0,SPRITE_CELL,SPRITE_CELL)
  if(move==='drumroll'&&image===naylaSheet(move)){
    for(const stick of naylaDrumSticks(celebration?(frame+.01)/24:p.frame,left))drawFlyingStick(ctx,stick.x,stick.y,stick.angle,stick.length)
  }else drawStowedBaquetas(ctx,move,frame,left)
  if(move==='stick-trick'){
    const time=renderedPresentation
      ?.19+p.presentationEntry.progress*.98
      :celebration?.cues.flourish??p.frame
    drawBaquetaFlourish(ctx,time*1000,left,frame)
  }
  if(move==='energy-charge')drawNaylaEyes(ctx,frame,left,p.frame*1000,p.state==='eye-flash')
  ctx.restore()
  if(charge>0)drawWhiteChargeAura(ctx,p.x,feetY,charge,p.frame,true)
  const trace=ctx.canvas?.dataset
  if(trace&&(isKO||p.state.endsWith('-down'))&&image===naylaSheet(move))
    trace.groundedFallPose=['nayla',p.state,move,frame,left?'left':'right'].join(':')
  if(trace&&aerial&&image===naylaSheet(move))trace.aerialFrames=((trace.aerialFrames??'')+' '+[
    'nayla',aerial.phase,move,frame,left?'left':'right'].join(':')).trim()
  if(renderedPresentation&&trace){
    trace.presentationFrames=((trace.presentationFrames??'')+' '+['nayla','entrada',presentation.side,presentation.variant,presentation.col].join(':')).trim()
    trace.naylaEntrySource=presentation.stem+':'+presentation.frame+':'+presentation.side
  }
}

function drawWhiteChargeAura(ctx,x,feet,strength,time,front){
  const pulse=1+Math.sin(time*8)*.027
  ctx.save()
  ctx.translate(x,feet-92)
  ctx.scale(69*pulse,94*pulse)
  ctx.globalAlpha=strength
  if(!front){
    const halo=ctx.createRadialGradient(0,0,.35,0,0,1.12)
    halo.addColorStop(0,'#edf5ff13')
    halo.addColorStop(.84,'#e6f0ff35')
    halo.addColorStop(1,'#f5f9ff00')
    ctx.fillStyle=halo
    ctx.fillRect(-1.12,-1.12,2.24,2.24)
  }else{
    ctx.strokeStyle='#f8fcffc9'
    ctx.lineWidth=.022
    ctx.beginPath()
    ctx.ellipse(0,0,1,1,0,0,2*Math.PI)
    ctx.stroke()
    ctx.strokeStyle='#cfe3ff76'
    ctx.lineWidth=.052
    ctx.beginPath()
    ctx.ellipse(0,0,1.04,1.035,0,0,2*Math.PI)
    ctx.stroke()
  }
  ctx.restore()
}

export function drawNaylaShot(ctx,shot){
  const pos=naylaThrownStickPoint(shot)
  const grounded=shot.drop?.rest>0
  const direction=shot.returning?-shot.direction:shot.direction
  ctx.save()
  if(!grounded){
    const glow=ctx.createLinearGradient(pos.x-44*direction,pos.y,pos.x,pos.y)
    glow.addColorStop(0,'#d9edff00')
    glow.addColorStop(1,'#f5fbffde')
    ctx.beginPath()
    ctx.moveTo(pos.x-44*direction,pos.y)
    ctx.lineTo(pos.x,pos.y)
    ctx.strokeStyle=glow
    ctx.lineWidth=5
    ctx.stroke()
    ctx.shadowColor='#ffffff'
    ctx.shadowBlur=12
  }
  const age=Math.max(0,shot.age??0)
  const angle=grounded?0:(direction<0?Math.PI:0)+age*22*direction
  // The first visible point is Nayla's grip; rotation moves to the center
  // after release without modifying the projectile physics or hit corridor.
  const gripBlend=shot.drop||shot.returning?0:Math.max(0,1-age/.11)
  const center=grippingStickCenter(pos.x,pos.y,angle,NAYLA_STICK_WORLD_LENGTH,.5-.23*gripBlend)
  drawFlyingStick(ctx,center.x,center.y,angle,NAYLA_STICK_WORLD_LENGTH)
  ctx.restore()
}
