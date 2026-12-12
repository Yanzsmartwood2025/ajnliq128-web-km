import {gaitFrame} from './gait-visual.mjs?v=1'
import {LORE_REVIEW_SHEETS,loreReviewPose} from './lore-review-pose.mjs?v=flama-20261212-r2'
import {fighterWearOverlay} from './fighter-wear.mjs'
import {koContactFrame} from './ko-motion.mjs?v=flama-20261212-r2'
import {victoryPoseIndex} from './victory-motion.mjs?v=flama-20261212-r2'
import {SPRITE_CELL, fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
import {JUMP_PREP_TIME, jumpFacing, jumpPhase, landingKey} from './jump-motion.mjs?v=flama-20261212-r2'
import {directionalContactFrame,isTimedDirectional,isTimedNormal,strikeContactFrame} from './strike-motion.mjs?v=flama-20261212-r2'

const ATLAS_COLUMNS = 4
const DETAIL_CELL = 384
const scale = fighterSpriteScale('lore')

const [
  guard, strideLeft, passing, strideRight, runLeft, runRight, crouch, victory,
  gather, takeoff, tuck, descend, roll, lean, highGuard, land,
  jab, cross, frontKick, highKick, sweep, spin, airKick, uppercut,
  recoil, airRecoil, fall, _reclinedModel, kneel, hair, phone, charge,
  lowJab, grapple, counter, airPunch, slideKick, lowGuard, backStep, cast,
  lightHit, heavyHit, fallForward, proneHurt, riseForward, riseReady, _proppedModel, brake
] = Array.from({length:48}, (_,index)=>index)

const walk = [strideLeft,passing,strideRight,passing]
const jump = [takeoff,takeoff,tuck,descend]
// The original sheet has two reclining fashion poses (27 and 46), but no
// grounded supine injury cell. Use its authored prone hurt and rise for
// either fall direction, retaining the distinct airborne recoil.
const hurtRise = [[proneHurt,riseForward,riseReady,guard],12]
const tracks = {
  intro: [walk,9,true],
  ready: [[hair,guard,highGuard],8],
  victory: [[guard,hair,victory],6],
  idle: [[guard]],
  'idle-hair': [[guard,hair,hair,guard],5],
  'idle-phone': [[guard,phone,phone,phone,guard],5],
  walk: [walk,8,true],
  backstep: [[strideRight,passing,strideLeft,passing],8,true],
  run: [[runLeft,takeoff,runRight,takeoff],13,true],
  'run-stop': [[runRight,brake,strideRight,guard],13],
  backdash: [[backStep,lean,land,guard],14],
  crouch: [[land,gather,crouch],17],
  'crouch-rise': [[crouch,land,guard],21],
  crawl: [[crouch,gather],8,true],
  'guard-high': [[highGuard]],
  'guard-low': [[lowGuard]],
  landing: [[land,gather,land,guard],21],
  'melee-jab': [[guard,jab,guard],8],
  'melee-heavy-punch': [[highGuard,cross,guard],5],
  'melee-light-kick': [[land,frontKick,guard],6],
  'melee-heavy-kick': [[gather,highKick,land,guard],4.4],
  'melee-crouch-jab': [[crouch,crouch,lowJab,crouch],15],
  'melee-sweep': [[crouch,gather,sweep,kneel],12],
  'melee-spin': [[guard,lean,spin,land],8],
  'melee-low-spin': [[crouch,gather,sweep,kneel],10],
  'melee-air-kick': [[tuck,tuck,airKick,descend],11],
  'melee-air-punch': [[takeoff,tuck,airPunch,descend],15],
  slide: [[land,slideKick,slideKick,kneel,guard],8],
  'melee-uppercut': [[crouch,gather,uppercut,guard],12],
  'melee-combo': [[guard,jab,cross,guard,highKick,land,guard],10],
  'melee-counter': [[highGuard,highGuard,counter,guard],14],
  'melee-throw': [[guard,grapple,grapple,cross,guard],10],
  'roll-forward': [[gather,roll,roll,kneel,guard],14],
  'roll-back': [[lean,roll,roll,kneel,guard],14],
  dodge: [[guard,lean,lean,guard],12],
  hurt: [[recoil,land]],
  'hurt-body': [[lightHit,gather,guard],11],
  'hurt-face': [[heavyHit,recoil,guard],11],
  'air-hit': [[airRecoil,airRecoil,descend],10],
  'front-fall': [[recoil,fallForward,proneHurt],11],
  'front-down': [[proneHurt]],
  'front-rise': hurtRise,
  'back-air': [[airRecoil,fall],9],
  'back-down': [[proneHurt]],
  'back-rise': hurtRise,
  charge: [[gather,guard,charge,charge],9],
  'charge-release': [[charge,gather,guard],10],
  shoot: [[cast,cast,highGuard,guard],10]
}

let atlas
let movementAtlas
const detailAtlases = {}
const detailFiles = {
  jump: 'lore-08-salto',
  'short-hop': 'lore-09-salto-corto',
  'double-jump': 'lore-10-doble-salto',
  landing: 'lore-11-aterrizaje',
  'guard-high': 'lore-24-guardia-de-pie',
  'guard-low': 'lore-25-guardia-agachada',
  'melee-jab': 'lore-12-puno-ligero',
  'melee-heavy-punch': 'lore-13-puno-fuerte',
  'melee-light-kick': 'lore-14-patada-ligera',
  'melee-heavy-kick': 'lore-15-patada-alta',
  'melee-crouch-jab': 'lore-16-puno-agachada',
  'melee-uppercut': 'lore-22-gancho',
  charge: 'lore-44-recarga',
  'hurt-face':'lore-hurt-directional',
  'hurt-body':'lore-hurt-directional',
  hurt:'lore-hurt-directional',
  'air-hit':'lore-hurt-directional',
  'back-air':'lore-hurt-directional',
  'charge-release': 'lore-44-recarga'
}
export function loreAtlas() {
  if (!atlas) {
    atlas = new Image()
    atlas.src = './sprites/lore-poses.webp'
  }
  return atlas
}

export function loreMovementAtlas() {
  if (!movementAtlas) {
    movementAtlas = new Image()
    movementAtlas.src = './sprites/lore-movimientos-01-07.webp'
  }
  return movementAtlas
}

function loreDetailAtlas(state) {
  if (!detailAtlases[state]) {
    const image = new Image()
    image.src = (state.startsWith('guard-')?'./recovery-art/':'./sprites/') + detailFiles[state] + '.webp'
    detailAtlases[state] = image
  }
  return detailAtlases[state]
}

const reviewAtlases=new Map()
const bridgeFallback={jab:'melee-jab',cross:'melee-heavy-punch',kick:'melee-heavy-kick'}
function reviewAtlas(sheet){
  if(typeof sheet==='string')return loreDetailAtlas(bridgeFallback[sheet])
  if(!reviewAtlases.has(sheet)){
    const image=new Image()
    image.src='./lore-review-art/lore-'+sheet+'.webp?v=1'
    reviewAtlases.set(sheet,image)
  }
  return reviewAtlases.get(sheet)
}
export function warmLoreDetail() {
  for (const state of Object.keys(detailFiles)) loreDetailAtlas(state)
  for (const id of [...LORE_REVIEW_SHEETS,138,139]) reviewAtlas(id)
}

const movementTracks = {
  intro: {band:3,fps:9,loop:true},
  walk: {band:3,fps:8,loop:true},
  backstep: {band:4,fps:8,loop:true},
  run: {band:5,fps:13,loop:true},
  'run-stop': {band:6,fps:13},
  backdash: {band:7,fps:14},
  crouch: {band:8,fps:17,frames:[0,1,2]},
  'crouch-rise': {band:8,fps:21,frames:[2,3,0]}
}

function movementCell(player,round) {
  const track=player.state==='idle' ? {band:(round-1)%3,fps:4,loop:true} : movementTracks[player.state]
  if(!track)return null
  const frames=track.frames??[0,1,2,3]
  const time=gaitFrame(player,'lore',frames.length,track.fps)
  const frame=frames[track.loop?time%frames.length:Math.min(frames.length-1,time)]
  const row=2*track.band+(jumpFacing(player)<0?1:0)
  return row*ATLAS_COLUMNS+frame
}

export function loreChargeCell(state,frame,chargePose=0){
  if(state==='charge-release')return Math.min(3,Math.max(0,Math.round(chargePose/2)))
  if(frame<.43)return Math.min(2,Math.floor(frame/.15))
  return 2+Math.floor((frame-.43)*7)%2
}

export function lorePose(player) {
  const {state,frame,vy} = player
  if(state==='jump-prep')return frame<JUMP_PREP_TIME/2?land:gather
  if(state==='jump'||state==='short-hop')return jump[jumpPhase(vy,state==='short-hop')]
  if(state==='double-jump')return frame<.055?takeoff:frame<.42?tuck:descend
  if(state==='ko'||state.startsWith('ko-')){
    return [recoil,lightHit,fallForward,proneHurt][koContactFrame(state,frame,player.koLandedFromAir)]
  }
  const [poses,fps=8,loop]=tracks[state]??tracks.idle
  if(state==='victory')return poses[victoryPoseIndex('lore',frame,player.victoryVariant)]
  if(isTimedNormal(state))return poses[strikeContactFrame(state.slice(6),frame,poses.length,1)]
  if(isTimedDirectional(state))return poses[directionalContactFrame('lore',state,frame,player.facing)]
  const step=Math.floor(frame*fps)
  return poses[loop?step%poses.length:Math.min(poses.length-1,step)]
}

export const loreReactionCell=state=>({'hurt-face':0,'hurt-body':1,hurt:2,'air-hit':3,'back-air':3})[state]??null
export function loreComboFrame(frame){
  if(frame<.10)return {stem:'melee-jab',frame:0}
  if(frame<.16)return {stem:'melee-jab',frame:1}
  if(frame<.21)return {stem:'melee-heavy-punch',frame:0}
  if(frame<.30)return {stem:'melee-heavy-punch',frame:1}
  if(frame<.42)return {stem:'melee-heavy-kick',frame:1}
  return {stem:'melee-heavy-kick',frame:frame<.53?2:3}
}

export function drawLore(ctx,player,feet,tone,filteredFrame,angle=0,round=1,wear=null,aerial=null){
  const {state,frame,vy,shortHop} = player
  const reviewPose=loreReviewPose(player,aerial)
  const reviewImage=reviewPose?reviewAtlas(reviewPose.sheet):null
  if(reviewImage?.complete&&reviewImage.naturalWidth===DETAIL_CELL*ATLAS_COLUMNS){
    const facing=jumpFacing(player),row=facing<0?1:0
    const pose=row*ATLAS_COLUMNS+reviewPose.column
    const sx=reviewPose.column*DETAIL_CELL,sy=row*DETAIL_CELL
    const tile=filteredFrame(reviewImage,pose,sx,sy,tone,DETAIL_CELL,'lore')
    const width=SPRITE_CELL*scale.x,height=SPRITE_CELL*scale.y
    const center=(scale.soleRow-SPRITE_CELL/2)*scale.y
    ctx.save()
    ctx.translate(player.x,feet-center)
    if(reviewPose.rotation)ctx.rotate(reviewPose.rotation)
    // The new reels include the pose tilt and roll; applying the legacy
    // aerial/power rotation again would turn them twice.
    ctx.drawImage(tile??reviewImage,tile?0:sx,tile?0:sy,DETAIL_CELL,DETAIL_CELL,-width/2,-height/2,width,height)
    const marks=fighterWearOverlay(reviewImage,sx,sy,DETAIL_CELL,wear,'lore',facing,false)
    if(marks)ctx.drawImage(marks,-width/2,-height/2,width,height)
    if(ctx.canvas?.dataset)ctx.canvas.dataset.loreReviewPose=[state,reviewPose.sheet,reviewPose.column,row].join(':')
    ctx.restore()
    return
  }
  const combo=state==='melee-combo'?loreComboFrame(frame):null
  const reaction=loreReactionCell(state)
  const detailState = combo?.stem??aerial?.stem??(state === 'jump-prep' ? (shortHop ? 'short-hop' : 'jump') : state)
  const detail = Object.hasOwn(detailFiles, detailState) ? loreDetailAtlas(detailState) : null
  const detailReady = detail?.complete && detail.naturalWidth
  const cell=movementCell(player,round)??(combo?(player.facing<0?1:0)*ATLAS_COLUMNS: null)
  const movement=cell===null?null:loreMovementAtlas()
  const directional=detailReady || (movement?.complete&&movement.naturalWidth)
  const image=detailReady?detail:directional?movement:loreAtlas()
  if(!image.complete||!image.naturalWidth)return
  let pose=directional?cell:lorePose(player)
  const rotation=aerial?.roll&&!detailReady?0:angle
  const lift=0
  if(detailReady){
    let column=0
    if(combo)column=combo.frame
    else if(aerial)column=aerial.frame
    else if(reaction!==null)column=reaction
    else if(state.startsWith('guard-'))column=player.block>.10?2:player.block>0?3:Math.min(1,Math.floor(frame*18))
    else if(state==='charge'||state==='charge-release'){
      column=loreChargeCell(state,frame,player.chargePose)
    }else if(state==='landing'){
      column=landingKey(frame,'lore')
    }else if(state==='melee-jab'||state==='melee-heavy-punch'){
      column=strikeContactFrame(state.slice(6),frame,4,1)
    }else if(state.startsWith('melee-')){
      column=strikeContactFrame(state.slice('melee-'.length),frame)
    }else if(state!=='jump-prep'){
      column=Math.max(1,jumpPhase(vy,state==='short-hop'))
    }
    pose=(jumpFacing(player)<0?ATLAS_COLUMNS:0)+column
  }
  const sourceCell=detailReady?DETAIL_CELL:SPRITE_CELL
  const sx=pose%ATLAS_COLUMNS*sourceCell
  const sy=Math.floor(pose/ATLAS_COLUMNS)*sourceCell
  const tile=filteredFrame(image,pose,sx,sy,tone,sourceCell,'lore')
  const width=SPRITE_CELL*scale.x
  const height=SPRITE_CELL*scale.y
  const center=(scale.soleRow-SPRITE_CELL/2)*scale.y
  ctx.save()
  ctx.translate(player.x,feet-center-lift*scale.y)
  if(rotation){
    const pivot=state==='jump-prep'||state==='landing'?center+lift*scale.y:aerial?.impact?center-154*scale.y*aerial.pivot:0
    ctx.translate(0,pivot)
    ctx.rotate(rotation)
    ctx.translate(0,-pivot)
  }
  // A brief planted recoil complements the directional guard frames.
  if(state.startsWith('guard-')&&player.block>0){
    ctx.translate(0,center)
    ctx.rotate(-player.facing*.055*Math.min(1,player.block/.14))
    ctx.translate(0,-center)
  }
  if(reaction!==null&&detailReady&&!aerial?.impact){
    const bend=(1-Math.min(1,frame/.31))**1.7
    const tilt=[.11,-.08,.045,.16][reaction]*player.facing*bend
    ctx.translate(0,center);ctx.rotate(tilt);ctx.translate(0,-center)
  }
  if(!directional)ctx.scale(jumpFacing(player),1)
  ctx.drawImage(tile??image,tile?0:sx,tile?0:sy,sourceCell,sourceCell,-width/2,-height/2,width,height)
  const marks=fighterWearOverlay(image,sx,sy,sourceCell,wear,'lore',directional?jumpFacing(player):1,!aerial?.roll&&state!=='double-jump')
  if(marks)ctx.drawImage(marks,-width/2,-height/2,width,height)
  const trace=ctx.canvas?.dataset
  if(trace&&aerial&&detailReady)trace.aerialFrames=((trace.aerialFrames??'')+' '+[
    'lore',aerial.phase,detailState,pose%ATLAS_COLUMNS,jumpFacing(player)<0?'left':'right'].join(':')).trim()
  ctx.restore()
}
