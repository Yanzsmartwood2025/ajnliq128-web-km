import {SPRITE_CELL, fighterSpriteScale} from './fighter-scale.mjs'
import {JUMP_PREP_TIME, jumpFacing, jumpPhase} from './jump-motion.mjs'

const ATLAS_COLUMNS = 4
const scale = fighterSpriteScale('lore')

const [
  guard, strideLeft, passing, strideRight, runLeft, runRight, crouch, victory,
  gather, takeoff, tuck, descend, roll, lean, highGuard, land,
  jab, cross, frontKick, highKick, sweep, spin, airKick, uppercut,
  recoil, airRecoil, fall, down, kneel, hair, phone, charge,
  lowJab, grapple, counter, airPunch, slideKick, lowGuard, backStep, cast,
  lightHit, heavyHit, fallForward, downForward, riseForward, riseReady, knockout, brake
] = Array.from({length:48}, (_,index)=>index)

const walk = [strideLeft,passing,strideRight,passing]
const jump = [takeoff,takeoff,tuck,descend]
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
  'melee-air-kick': [[tuck,tuck,airKick,descend],11],
  'melee-air-punch': [[takeoff,airPunch,airPunch,descend],15],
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
  'front-fall': [[recoil,fallForward,downForward],11],
  'front-down': [[downForward]],
  'front-rise': [[downForward,riseForward,riseReady,guard],12],
  'back-air': [[airRecoil,fall],9],
  'back-down': [[down]],
  'back-rise': [[down,kneel,land,guard],12],
  'ko-fall': [[recoil,airRecoil,fall,knockout],11],
  'ko-down': [[knockout]],
  ko: [[knockout]],
  charge: [[gather,guard,charge,charge],9],
  'charge-release': [[charge,gather,guard],10],
  shoot: [[cast,cast,highGuard,guard],10]
}

let atlas
let movementAtlas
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
  const time=Math.floor(player.frame*track.fps)
  const frame=frames[track.loop?time%frames.length:Math.min(frames.length-1,time)]
  const row=2*track.band+(jumpFacing(player)<0?1:0)
  return row*ATLAS_COLUMNS+frame
}

export function lorePose(player) {
  const {state,frame,vy} = player
  if(state==='jump-prep')return frame<JUMP_PREP_TIME/2?land:gather
  if(state==='jump'||state==='short-hop')return jump[jumpPhase(vy,state==='short-hop')]
  if(state==='double-jump')return frame<.055?takeoff:frame<.42?tuck:descend
  const [poses,fps=8,loop]=tracks[state]??tracks.idle
  const step=Math.floor(frame*fps)
  return poses[loop?step%poses.length:Math.min(poses.length-1,step)]
}

export function drawLore(ctx,player,feet,tone,filteredFrame,angle=0,round=1){
  const cell=movementCell(player,round)
  const movement=cell===null?null:loreMovementAtlas()
  const directional=movement?.complete&&movement.naturalWidth
  const image=directional?movement:loreAtlas()
  if(!image.complete||!image.naturalWidth)return
  const pose=directional?cell:lorePose(player)
  const sx=pose%ATLAS_COLUMNS*SPRITE_CELL
  const sy=Math.floor(pose/ATLAS_COLUMNS)*SPRITE_CELL
  const tile=filteredFrame(image,pose,sx,sy,tone)
  const width=SPRITE_CELL*scale.x
  const height=SPRITE_CELL*scale.y
  const center=(scale.soleRow-SPRITE_CELL/2)*scale.y
  ctx.save()
  ctx.translate(player.x,feet-center)
  if(angle)ctx.rotate(angle)
  if(!directional)ctx.scale(jumpFacing(player),1)
  ctx.drawImage(tile??image,tile?0:sx,tile?0:sy,SPRITE_CELL,SPRITE_CELL,-width/2,-height/2,width,height)
  ctx.restore()
}
