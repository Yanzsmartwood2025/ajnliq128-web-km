import {drawFightSpray,drawFightWear} from './fight-wear.mjs?v=liquid-hud-1'
import {fighterWearOverlay} from './fighter-wear.mjs'
import {koContactFrame} from './ko-motion.mjs'
import {naylaSheet,warmNayla,drawNayla,drawNaylaShot} from './nayla-fighter.mjs'
import { FLOOR, WORLD_WIDTH, DOUBLE_JUMP_IMPULSE, ARIA_SHOT_WINDUP, ARIA_SHOT_REACH, ARIA_SHOT_HEIGHT, deckOffset } from './combat.mjs'
import { SPRITE_CELL, fighterSpriteScale, fighterStandingHeight } from './fighter-scale.mjs'
import {frameFightCamera} from './fight-camera.mjs'
import {JUMP_PREP_TIME, firstJumpSomersault, jumpFacing, jumpPhase} from './jump-motion.mjs'
import {loreAtlas, loreMovementAtlas, warmLoreDetail, drawLore} from './lore-fighter.mjs'
import {isTimedNormal,strikeContactFrame} from './strike-motion.mjs'

const LOW_SPIN_CELL = 384

function lowSpinSheet(fighter){
  const key=(fighter==='black'?'joziel':fighter)+'-low-spin'
  if(!sprites.has(key))sprites.set(key,picture('./sprites/'+key+'.webp'))
  return sprites.get(key)
}

const tracks = {
  'walk':{stem:'walk',frames:[0, 1, 2, 3],fps:8},
  'run-stop':{stem:'runstop',frames:[0, 1, 2, 3],fps:12,once:true},
  'backdash':{stem:'backdash',frames:[0, 1, 2, 3],fps:12,once:true},
  'crouch':{stem:'crouch',frames:[0,1,2,3,4],fps:20,once:true},
  'crouch-rise':{stem:'crouch',frames:[5,6,7],fps:20,once:true},
  'jump-prep':{stem:'crouch',frames:[1,2],fps:2/JUMP_PREP_TIME,once:true},
  'short-hop':{stem:'hop',frames:[0, 1, 2, 3],fps:12,once:true},
  'landing':{stem:'landing',frames:[0,1,2,3],fps:20,once:true},
  'melee-crouch-jab':{stem:'crouch-jab',frames:[0, 1, 2, 3],fps:15,once:true},
  'melee-sweep':{stem:'sweep',frames:[0, 1, 2, 3],fps:10,once:true},
  'melee-low-spin':{stem:'sweep',frames:[0, 1, 2, 3],fps:8,once:true},
  'melee-spin':{stem:'spin',frames:[0, 1, 2, 3],fps:8,once:true},
  'melee-air-kick':{stem:'airkick',frames:[0, 0, 1, 2, 3],fps:11,once:true},
  'melee-air-punch':{stem:'airpunch',frames:[0, 0, 1, 2, 3],fps:15,once:true},
  'melee-uppercut':{stem:'uppercut',frames:[0, 1, 2, 3],fps:12,once:true},
  'melee-combo':{stem:'combo',frames:[0, 1, 2, 3, 4, 5],fps:10,once:true},
  'roll-forward':{stem:'forwardroll',frames:[0, 1, 2, 3],fps:12,once:true},
  'roll-back':{stem:'backroll',frames:[0, 1, 2, 3],fps:12,once:true},
  'dodge':{stem:'dodge',frames:[0, 1, 2, 3],fps:12,once:true},
  'melee-counter':{stem:'counter',frames:[0, 1, 2, 3],fps:14,once:true},
  'melee-throw':{stem:'throw',frames:[0, 1, 2, 3],fps:10,once:true},
  'idle-hair':{stem:'hair',frames:[0, 1, 2, 3],fps:5,once:true},

  'idle-flame':{stem:'flame-idle',frames:[0,0,2,2],fps:3,once:true},
  intro:{stem:'intro',frames:[0,1,2,3],fps:4,once:true},
  ready:{stem:'ready',frames:[0,1,2,3],fps:8,once:true},
  victory:{stem:'victory',frames:[0,1,2,3],fps:5,once:true},
  idle: { stem:'idle-gesture', frames:[0,1,2,3,2,1], fps:2.5 },
  backstep: {stem:'backstep',frames:[0,1,2,3],fps:9},
  run: { stem:'run', cols:8, rows:2, frames:[5,6,7,8,9,10], rightFrames:[3,4,5,6,7,8], fps:12 },
  melee: { stem:'melee', cols:8, rows:1, frames:[0,1,2,3,4,5,6,7] },
  'melee-jab': {stem:'jab',frames:[0,1,2],fps:8,once:true},
  'melee-heavy-punch': {stem:'heavy-punch',frames:[0,1,2],fps:5,once:true},
  'melee-light-kick': {stem:'light-kick',frames:[0,1,2],fps:6,once:true},
  'melee-heavy-kick': {stem:'heavy-kick',frames:[0,1,2],fps:4.3,once:true},
  'hurt-body': {stem:'hurt-body',frames:[0,1,2],fps:10,once:true},
  'hurt-face': {stem:'hurt-face',frames:[0,1,2],fps:10,once:true},
  charge: { stem:'charge', frames:[0] },
  'charge-release': { stem:'charge', frames:[0] },
  hurt: { stem:'hurt-front', cols:9, rows:1, frames:[1,2,3], once:true },
  'front-fall': { stem:'hurt-front', frames:[1,2,3,4], once:true },
  'front-down': { stem:'hurt-front', frames:[5] },
  'front-rise': { stem:'hurt-front', frames:[6,7,8], once:true },
  'back-air': { stem:'hurt-back', frames:[1,2,3,4], once:true },
  'back-down': { stem:'hurt-back', frames:[5] },
  'back-rise': { stem:'hurt-back', frames:[6,7,8,9], once:true },
  'guard-low': { stem:'guard-low', frames:[0,1,2,3] },
  'guard-high': { stem:'guard-high', frames:[0,1,2,3] },
  'idle-gesture': { stem:'idle-gesture', frames:[0,1,2,3,4,5,5,6,7], fps:7.5, once:true },
  'double-jump': { stem:'double-jump', frames:[0,1,2,3,4,5,6,7], once:true },
  crawl: { stem:'crawl', frames:[0,1,2,3,4,5,6,7,8] },
  slide: { stem:'slide', frames:[5,6,7,7,8,9,10,11,12,13], once:true },
  shoot: { stem:'shoot', frames:[0,1,2,3,4,5], rightFrames:[0,1,2,3,4,5,6,7], once:true },
  'air-hit':{stem:'airhit',frames:[0,1,2,3],fps:14,once:true},
  'ko-fall':{stem:'ko',frames:[0,1,2,3],fps:10,once:true},
  'ko-down':{stem:'ko',frames:[3],once:true},
  ko:{stem:'ko',frames:[3],once:true}
}
function picture(url) {
  const img = new Image()
  img.src = url
  return img
}
let ray,batFrames,chargeAuraSprite,bridgeBackdrop,cloudBackdrop,studioBackdrop
// Foreground rope and timber uprights, aligned to the 1160 × 653 bridge photo.
const foregroundRope = new Path2D(
  'M198 312 Q234 325 274 337 L271 332 L280 333 L284 340 Q354 351 424 356 L425 351 L434 352 L437 358 Q491 362 538 364 L538 356 L548 356 L551 364 Q618 364 701 360 L703 352 L713 351 L717 360 Q764 357 808 351 L809 345 L820 345 L824 349 Q877 341 914 328 L917 320 L926 319 L929 324 Q968 310 1007 284 L1012 291 Q977 314 925 334 L923 378 L915 379 L914 338 Q868 350 823 358 L820 401 L811 405 L810 359 Q761 366 714 368 L711 407 L702 407 L702 369 Q628 373 549 374 L550 408 L539 409 L538 373 Q483 372 434 367 L430 402 L423 403 L424 365 Q346 360 280 347 L279 382 L272 384 L271 346 Q232 337 195 320 Z'
)
foregroundRope.addPath(new Path2D(
  'M161 189 L172 185 L189 187 L204 193 L203 221 L210 225 L216 247 L222 264 L217 279 L211 282 L204 269 L201 302 L209 313 L207 331 L201 337 L201 363 L199 383 L204 407 L203 443 L197 447 L193 434 L193 397 L185 379 L177 388 L168 385 L164 350 L158 349 L156 333 L150 328 L149 307 L152 298 L153 271 L149 254 L152 240 L152 226 L161 218 Z ' +
  'M1006 210 L1017 204 L1031 202 L1047 208 L1051 218 L1050 237 L1056 244 L1055 263 L1050 273 L1054 291 L1053 318 L1050 337 L1053 352 L1050 368 L1046 388 L1043 404 L1045 428 L1041 443 L1035 447 L1032 430 L1034 402 L1030 386 L1028 364 L1023 355 L1013 367 L1007 394 L1003 398 L1001 385 L1005 354 L1004 337 L1008 325 L1003 300 L1004 270 L997 263 L999 248 L1006 233 Z'
))
const sprites=new Map()
const darkFrames=new Map()
const previewRequests=new WeakMap()
export function fighterToneFilter(tone){
  const amount=tone/100
  return amount===0?'none':
    'brightness('+(1-.24*amount)+') sepia('+(.45*amount)+') hue-rotate('+(-120*amount)+'deg)'
}

function costumeFrame(img,cell,sx,sy,tone,sourceCell){
  return tone>0?darkFrame(img,cell,sx,sy,tone,sourceCell):null
}

export async function previewCostume(canvas,fighter,tone){
  const request={}
  previewRequests.set(canvas,request)
  const sprite=fighter==='nayla'?naylaSheet('idle'):fighter==='lore'?loreMovementAtlas()
    :fighterSprite(fighter==='aria'?'idle':'idle-gesture','right',fighter==='aria'?'aria':'joziel')
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,canvas.width,canvas.height)
  try{await sprite.decode()}catch{return}
  if(previewRequests.get(canvas)!==request)return
  const tile=costumeFrame(sprite,0,0,0,tone)
  const scale=fighterSpriteScale(fighter)
  const width=SPRITE_CELL*scale.x
  const height=SPRITE_CELL*scale.y
  const left=(canvas.width-width)/2
  const top=canvas.height-8-scale.soleRow*scale.y
  ctx.drawImage(tile??sprite,0,0,SPRITE_CELL,SPRITE_CELL,left,top,width,height)
}
function fighterSprite(stem,side,fighter='joziel'){
  const key=fighter+'-'+stem+'-'+side
  if(!sprites.has(key))sprites.set(key,picture('./sprites/'+key+'.webp'))
  return sprites.get(key)
}
export function warmBattleArt(arena,fighters){
  for(const fighter of new Set(fighters??[]))lowSpinSheet(fighter)
  if(fighters?.includes('nayla'))warmNayla()
  if(fighters?.includes('lore')){
    loreAtlas()
    loreMovementAtlas()
    warmLoreDetail()
  }
  for(const side of ['left','right']){
    for(const stem of ['idle','idle-gesture','flame-idle','intro','ready','victory','run','backstep','shoot','charge',
      'hurt-front','hurt-back','ko','jab','heavy-punch','light-kick','heavy-kick','hurt-body','hurt-face','guard-high','guard-low',
      'crouch','jump','jump-keys','hop','double-jump','landing'])fighterSprite(stem,side)
    if(fighters?.includes('aria')){
      for(const stem of ['crouch','jump','jump-extended','hop','flip','landing','ko'])fighterSprite(stem,side,'aria')
    }
  }
  ray ??= picture('./vfx/projectile.webp')
  chargeAuraSprite ??= picture('./vfx/charge-aura.webp')
  if(arena==='cloud')cloudBackdrop ??=picture('./aria-cloud.webp')
  else if(arena==='studio')studioBackdrop ??=picture('./nayla-studio.webp')
  else bridgeBackdrop ??=picture('./arena.webp')
}

export function renderFrame(ctx, width, height, camera, match, elapsed, dt, effects, closing = 0, compact = false, reducedMotion = false, wear = null) {
  if(compact)warmMobileChargeFrame()
  const cloud=match.arena==='cloud'
  const studio=match.arena==='studio'
  const backdrop=cloud ? (cloudBackdrop ??= picture('./aria-cloud.webp')) :
    studio ? (studioBackdrop ??= picture('./nayla-studio.webp')) : (bridgeBackdrop ??= picture('./arena.webp'))
  const {scale,anchorY}=frameFightCamera(camera,match,width,height,dt,reducedMotion)
  const artFloor = cloud ? .66 : studio ? .73 : .615
  ctx.fillStyle=cloud?'#cedbeb':'#050b16'
  ctx.fillRect(0,0,width,height)
  const hasBackdrop = backdrop.complete && backdrop.naturalWidth
  const aspect = hasBackdrop ? backdrop.naturalWidth / backdrop.naturalHeight : 1
  const floorCover = Math.max(anchorY / artFloor, (height - anchorY) / (1 - artFloor))
  const w = Math.max(width, floorCover * aspect, scale * 1500 * (studio ? .84 : cloud ? .76 : 1))
  const h = w / aspect
  const cameraPan = (camera.x - WORLD_WIDTH / 2) * scale
  const backdropFollow = studio ? .46 : cloud ? .27 : 1
  const artX = Math.min(0, Math.max(width - w, (width - w) / 2 - cameraPan * backdropFollow))
  const artY = anchorY - h * artFloor
  if (hasBackdrop) {
    ctx.filter = !match.flatArena && effects === 'night' ? 'brightness(.68)' : 'none'
    ctx.drawImage(backdrop, artX, artY, w, h)
    ctx.filter = 'none'
  }
  const layers=arenaLayers[match.arena]??arenaLayers.bridge
  const frame={width,height,anchorY,cameraPan,elapsed,reducedMotion,effects,closing,
    backdrop,hasBackdrop,artX,artY,w,h,compact}
  drawArenaLayers(ctx,layers.behind,frame)
  ctx.save()
  const freshImpact=(match.hitBursts??[]).reduce((max,b)=>Math.max(max,b.age<.13?b.strength*(1-b.age/.13):0),0)
  const shake=reducedMotion?0:Math.min(3.5,height*.006)*freshImpact
  ctx.translate(width/2+Math.sin(elapsed*118)*shake,anchorY+Math.cos(elapsed*91)*shake*.55)
  ctx.scale(scale,scale)
  ctx.translate(-camera.x,-FLOOR)
  if(wear)drawFightWear(ctx,wear,match,compact,reducedMotion)
  for(const [i,p] of match.players.entries()){
    if(cloud&&closing>0){
      ctx.save()
      ctx.globalAlpha=1-closing
      drawFighter(ctx,p,(match.fighters??['joziel','black'])[i],match.flatArena,compact,match.costumes?.[i],match.round,wear?.fighters?.[i])
      ctx.restore()
      ctx.save()
      ctx.font='bold 14px monospace'
      ctx.fillStyle='#f1f9ff'
      ctx.shadowColor='#416486'
      ctx.shadowBlur=4
      ctx.globalAlpha=Math.sin(closing*Math.PI)
      for(let j=0;j<15;j++){
        const spread=(j%5-2)*12
        const x=p.x+spread*(1+closing)+(.5*WORLD_WIDTH-p.x)*closing*.6
        const y=p.y-25-Math.floor(j/5)*30-closing*(60+j*5)
        ctx.fillText(String(j%2),x,y)
      }
      ctx.restore()
    } else drawFighter(ctx,p,(match.fighters??['joziel','black'])[i],match.flatArena,compact,match.costumes?.[i],match.round,wear?.fighters?.[i])
  }
  if(wear)drawFightSpray(ctx,wear,compact,reducedMotion,cloud?1-closing:1)
  for(const p of match.players){
    if(!p.eyeStun)continue
    const x=p.x,y=p.y+(match.flatArena?0:deckOffset(p.x))-146
    ctx.save()
    ctx.globalAlpha=Math.min(.72,p.eyeStun*1.4)
    ctx.fillStyle='#fafaff'
    for(let i=0;i<3;i++){
      const angle=elapsed*7+i*Math.PI*2/3
      ctx.beginPath()
      ctx.arc(x+18*Math.cos(angle),y+6*Math.sin(angle),2,0,Math.PI*2)
      ctx.fill()
    }
    ctx.restore()
  }
  for (const shot of match.shots) {
    if(shot.baqueta){drawNaylaShot(ctx,shot);continue}
    if(shot.binary){drawBinaryOrb(ctx,shot.x,shot.y,elapsed,1);continue}
    ray ??= picture('./vfx/projectile.webp')
    drawProjectileSmoke(ctx,shot,elapsed)
    if (ray.complete && ray.naturalWidth) {
      ctx.save()
      ctx.translate(shot.x,shot.y)
      ctx.scale(shot.direction,1)
      const frame=Math.floor(elapsed*24)%12
      const w=ray.naturalWidth/6,h=ray.naturalHeight/2
      ctx.globalCompositeOperation='lighter'
      ctx.drawImage(ray,frame%6*w,Math.floor(frame/6)*h,w,h,-31,-39,62,78)
      ctx.restore()
      continue
    }
    ctx.fillStyle='#9bdcff'
    ctx.shadowColor='#469aff'
    ctx.shadowBlur=15
    ctx.beginPath()
    ctx.ellipse(shot.x, shot.y, 13, 5, 0, 0, Math.PI*2)
    ctx.fill()
    ctx.shadowBlur=0
  }
  for(const burst of match.binaryBursts??[])drawBinaryBurst(ctx,burst)
  for(const burst of match.hitBursts??[])drawContactSpark(ctx,burst,match,compact,reducedMotion)
  ctx.restore()
  drawArenaLayers(ctx,layers.front,frame)
  if(closing<.9)drawComboCounters(ctx,match,width,height,anchorY,camera.x,scale)
}

// Small, localized silver-white contact effects; all fighters keep their original poses.
function drawContactSpark(ctx,b,match,compact,reducedMotion){
  const t=Math.min(1,b.age/b.duration)
  const fade=(1-t)**1.6
  const id=match.fighters?.[b.target]
  const h=fighterStandingHeight(id)
  const y=b.feet-h*(b.zone==='face'?.86:b.zone==='low'?.23:.56)
  const radius=b.blocked?9+b.strength*9:9+b.strength*13
  const upward=b.move==='uppercut'
  ctx.save()
  ctx.translate(b.x,y)
  ctx.globalCompositeOperation='lighter'
  const glow=ctx.createRadialGradient(0,0,0,0,0,radius*(1+t*.7))
  glow.addColorStop(0,'rgba(255,255,255,.82)')
  glow.addColorStop(.28,b.blocked?'rgba(141,189,239,.32)':'rgba(225,241,255,.38)')
  glow.addColorStop(1,'rgba(200,225,245,0)')
  ctx.globalAlpha=fade*(reducedMotion?.45:.85)
  ctx.fillStyle=glow
  ctx.fillRect(-radius*2,-radius*2,radius*4,radius*4)
  if(!reducedMotion){
    ctx.globalAlpha=fade*.7
    ctx.strokeStyle='#ecf5ff'
    ctx.lineWidth=1.1
    ctx.beginPath()
    ctx.ellipse(b.direction*t*8,upward?-t*14:0,radius*(.6+t*1.4),radius*(.42+t),upward?-.6*b.direction:0,0,Math.PI*2)
    ctx.stroke()
    const count=compact?5:9
    for(let i=0;i<count;i++){
      const angle=(i/count-.5)*2.5
      const dx=Math.cos(angle)*b.direction
      const dy=Math.sin(angle)-(upward?.9:0)
      const distance=radius*(.24+t*(1.1+(i%3)*.25))
      ctx.globalAlpha=fade*(.48+(i%3)*.14)
      ctx.strokeStyle=i%3===0?'#fff':'#c7dbe9'
      ctx.lineWidth=i%3===0?1.6:.9
      ctx.beginPath()
      ctx.moveTo(dx*distance,dy*distance)
      ctx.lineTo(dx*(distance+radius*.42*(1-t)),dy*(distance+radius*.42*(1-t)))
      ctx.stroke()
    }
  }
  ctx.restore()
}

const arenaLayers = {
  bridge: {behind:[drawBridgeWeather],front:[drawBridgeRope]},
  cloud: {
    behind:[
      (ctx,f)=>f.effects!=='off'&&drawCloudLayer(ctx,f.width,f.height,f.anchorY,f.cameraPan,f.reducedMotion?0:f.elapsed,0,f.compact),
      (ctx,f)=>f.effects!=='off'&&drawCloudLayer(ctx,f.width,f.height,f.anchorY,f.cameraPan,f.reducedMotion?0:f.elapsed,1,f.compact),
      (ctx,f)=>f.effects!=='off'&&drawCloudLights(ctx,f.width,f.height,f.cameraPan,f.reducedMotion?0:f.elapsed),
      (ctx,f)=>f.effects!=='off'&&!f.reducedMotion&&drawBinary(ctx,f.width,f.height,f.elapsed,0)
    ],
    front:[(ctx,f)=>f.effects!=='off'&&drawCloudLayer(ctx,f.width,f.height,f.anchorY,f.cameraPan,f.reducedMotion?0:f.elapsed,2,f.compact),drawCloudClosing]
  },
  studio: {behind:[drawStudioSmokeLayer,drawStudioLightLayer],front:[]}
}

function drawArenaLayers(ctx,layers,frame) {
  for(const layer of layers)layer(ctx,frame)
}

function drawCloudClosing(ctx,{width,height,elapsed,closing}) {
  if(closing>0)drawBinary(ctx,width,height,elapsed,closing)
}

function drawBridgeWeather(ctx,{width,height,anchorY,elapsed,reducedMotion,effects,hasBackdrop,artX,artY,w,h}) {
  if(!effects||effects==='off')return

  if (hasBackdrop) drawFalls(ctx, artX, artY, w, h, reducedMotion?0:elapsed)
  drawWeather(ctx, width, height, anchorY, reducedMotion?0:elapsed)
  if (reducedMotion) return
  const flash=elapsed%12
  if (flash>10.6 && flash<10.73) {
    ctx.fillStyle='rgba(150,188,255,.22)'
    ctx.fillRect(0,0,width,height)
  }
  batFrames ??= Array.from({length:6},(_,i)=>picture('https://lumen-fall-official.vercel.app/Lumenfall-juego/assets/textures/door-i/bat-profile-'+i+'.webp'))
  for(let i=0;i<4;i++){
    const bat=batFrames[Math.floor(elapsed*11+i*2)%batFrames.length]
    if(!bat.complete || !bat.naturalWidth)continue
    const direction=i%2 ? -1 : 1
    const x=((elapsed*(31+i*5)+i*117)%(width+140)-70)
    const y=height*(.25+i*.055)+Math.sin(elapsed*2+i)*10
    const size=38+i*5
    ctx.save()
    ctx.translate(direction>0?x:width-x,y)
    ctx.scale(direction,1)
    ctx.globalAlpha=.75
    ctx.drawImage(bat,-size/2,-size*.4,size,size*.8)
    ctx.restore()
  }
}

function drawBridgeRope(ctx,{hasBackdrop,artX,artY,w,h,effects,elapsed,reducedMotion,backdrop}) {
  if(!hasBackdrop)return

  ctx.save()
  ctx.translate(artX, artY)
  ctx.scale(w / 1160, h / 653)
  ctx.clip(foregroundRope)
  if (effects === 'night') ctx.filter = 'brightness(.68)'
  ctx.drawImage(backdrop, 0, 0, 1160, 653)
  const flash = elapsed % 12
  if (!reducedMotion && effects && effects !== 'off' && flash > 10.6 && flash < 10.73) {
    ctx.filter = 'none'
    ctx.fillStyle = 'rgba(150,188,255,.22)'
    ctx.fillRect(0, 0, 1160, 653)
  }
  ctx.restore()
}

function drawStudioSmokeLayer(ctx,f) {
  if(f.hasBackdrop&&f.effects!=='off')drawStudioAtmosphere(ctx,f.artX-Math.max(-f.w*.035,Math.min(f.w*.035,f.cameraPan*.12)),f.artY,f.w,f.h,f.reducedMotion?0:f.elapsed,'smoke',f.compact)
}

function drawStudioLightLayer(ctx,f) {
  if(f.hasBackdrop&&f.effects!=='off')drawStudioAtmosphere(ctx,f.artX,f.artY,f.w,f.h,f.reducedMotion?0:f.elapsed,'lights',f.compact)
}

const ariaIdle={stem:'idle',frames:[0,1,2,3],fps:3}
const ariaRun={stem:'run',frames:[0,1,2,3,4,5],fps:12}
const ariaHighGuard={stem:'guard',frames:[1,2],fps:12,once:true}
const ariaLowGuard={stem:'guard',frames:[3,4,5],fps:12,once:true}
const ariaTracks={
  'melee-braid':{stem:'spin',frames:[0,1,0,3],fps:10,once:true},
  'portal-swing':{stem:'airhit',frames:[0,3],fps:4,once:true},
  'air-hit':{stem:'airhit',frames:[1, 2, 3],fps:14,once:true},
  'front-fall':{stem:'frontfall',frames:[0, 1, 2, 3],fps:12,once:true},
  'front-down':{stem:'frontfall',frames:[3],fps:1,once:true},
  'back-air':{stem:'backfall',frames:[0, 1, 2],fps:7,once:true},
  'back-down':{stem:'backfall',frames:[3],fps:1,once:true},
  'front-rise':{stem:'frontrise',frames:[0, 1, 2, 3],fps:15,once:true},
  'back-rise':{stem:'backrise',frames:[0, 1, 2, 3],fps:15,once:true},
  'ko-fall':{stem:'ko',frames:[0,1,2,3],fps:10,once:true},
  'ko-down':{stem:'ko',frames:[3],fps:8,once:true},
  'ko':{stem:'ko',frames:[3],fps:8,once:true},
  'idle-phone':{stem:'phone',frames:[0, 1, 2, 2, 3, 1, 0],fps:6,once:true},
  'idle-hair':{stem:'hair',frames:[0, 1, 2, 2, 3],fps:5,once:true},
  'ready':{stem:'ready',frames:[0, 1, 2, 3],fps:8,once:true},
  'intro':{stem:'intro',frames:[0, 1, 2, 3],fps:4,once:true},
  'victory':{stem:'victory',frames:[0, 1, 2, 3],fps:5,once:true},
  'charge':{stem:'charge',frames:[0],fps:1,once:true},
  'charge-release':{stem:'charge',frames:[0],fps:1,once:true},

  'melee-uppercut':{stem:'uppercut',frames:[0,1,2,3],fps:12,once:true},
  'melee-combo':{stem:'combo',frames:[0,1,2,3,4,5],fps:10,once:true},
  'melee-counter':{stem:'counter',frames:[0,1,2,3],fps:14,once:true},
  'melee-throw':{stem:'throw',frames:[0,1,2,3],fps:10,once:true},
  'roll-forward':{stem:'forwardroll',frames:[0,1,2,3],fps:12,once:true},
  'roll-back':{stem:'backroll',frames:[0,1,2,3],fps:12,once:true},
  'dodge':{stem:'dodge',frames:[0,1,2,3],fps:12,once:true},
  'hurt-light':{stem:'hurtlight',frames:[0,2,3],fps:13,once:true},
  'hurt-heavy':{stem:'hurtheavy',frames:[0,2,3,1],fps:13,once:true},

  'short-hop':{stem:'hop',frames:[0,1,2,3],fps:12,once:true},
  'jump-prep':{stem:'crouch',frames:[1,2],fps:2/JUMP_PREP_TIME,once:true},
  'crouch-rise':{stem:'crouch',frames:[3,1,0],fps:20,once:true},
  'melee-heavy-punch':{stem:'heavy-punch',frames:[0,1,2,3],fps:9,once:true},
  'melee-light-kick':{stem:'light-kick',frames:[0,1,2,3],fps:12,once:true},
  'melee-heavy-kick':{stem:'heavy-kick',frames:[0,1,2,3],fps:8,once:true},
  'melee-crouch-jab':{stem:'crouch-jab',frames:[0,1,2,3],fps:15,once:true},
  'melee-sweep':{stem:'sweep',frames:[0,1,2,3],fps:10,once:true},
  'melee-low-spin':{stem:'sweep',frames:[0,1,2,3],fps:8,once:true},
  'melee-spin':{stem:'spin',frames:[0,1,2,3],fps:8,once:true},
  'melee-air-kick':{stem:'airkick',frames:[0,0,1,2,3],fps:11,once:true},
  'melee-air-punch':{stem:'airpunch',frames:[0,0,1,2,3],fps:15,once:true},

  walk:{stem:'walk',frames:[0,1,2,3,4,5],fps:8},
  run:ariaRun, backstep:{stem:'backwalk',frames:[0,1,2,3],fps:9},
  'run-stop':{stem:'runstop',frames:[0,1,2,3],fps:12,once:true},
  backdash:{stem:'backdash',frames:[0,1,2,3],fps:12,once:true},
  'double-jump':{stem:'flip',frames:[0,1,2,3],fps:11,once:true},
  landing:{stem:'landing',frames:[1,2,3],fps:18,once:true},
  'melee-jab':{stem:'jab',frames:[0,1,2,3],fps:15,once:true},
  'guard-high':ariaHighGuard, 'guard-low':ariaLowGuard, crouch:{stem:'crouch',frames:[0,1,2],fps:14,once:true},
  crawl:ariaLowGuard, slide:{stem:'slide',frames:[0,1,2,3],fps:5.5,once:true},
  shoot:{stem:'cast',frames:[0,1,2,3],once:true}
}
const jozielJump=[
  {stem:'jump-keys',frames:[0]},
  {stem:'double-jump',frames:[0]},
  {stem:'jump-keys',frames:[1]},
  {stem:'jump',frames:[5]}
]
const ariaJump=[
  {stem:'jump-extended',frames:[1]},
  {stem:'jump',frames:[3]},
  {stem:'jump',frames:[2]},
  {stem:'jump',frames:[3]}
]
function drawFighter(ctx,p,fighter,flatArena,compact,costume=fighter==='black'?100:0,round=1,wear=null) {
  if(p.state==='melee-low-spin'){
    const image=lowSpinSheet(fighter)
    if(image.complete&&image.naturalWidth){
      const frame=strikeContactFrame('low-spin',p.frame)
      const left=p.facing<0
      const sx=frame*LOW_SPIN_CELL,sy=left?LOW_SPIN_CELL:0
      const tile=costumeFrame(image,frame+(left?4:0),sx,sy,costume,LOW_SPIN_CELL)
      const scale=fighterSpriteScale(fighter)
      const w=SPRITE_CELL*scale.x,h=SPRITE_CELL*scale.y
      const offset=flatArena?0:deckOffset(p.x)
      ctx.fillStyle='rgba(0,0,0,.35)'
      ctx.beginPath()
      ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
      ctx.fill()
      const leftX=p.x-w/2, topY=p.y+offset-scale.soleRow*scale.y
      ctx.drawImage(tile??image,tile?0:sx,tile?0:sy,LOW_SPIN_CELL,LOW_SPIN_CELL,leftX,topY,w,h)
      const marks=fighterWearOverlay(image,sx,sy,LOW_SPIN_CELL,wear,fighter,p.facing,false)
      if(marks)ctx.drawImage(marks,leftX,topY,w,h)
      return
    }
  }
  const turn=Math.max(0,Math.min(1,(p.frame-.055)/.365))
  const forwardFlip=firstJumpSomersault(p,fighter)
  const rotation=forwardFlip?.rotation??(p.state==='double-jump' && (fighter==='aria'||fighter==='nayla'||fighter==='lore') && turn<1
    ? (p.jumpSpinDirection??p.facing)*2*Math.PI*(turn*turn*(3-2*turn))
    : 0)
  if(fighter==='nayla'){
    drawNayla(ctx,p,p.y+(flatArena?0:deckOffset(p.x)),costume,costumeFrame,rotation,wear)
    return
  }
  const offset = flatArena ? 0 : deckOffset(p.x)
  const feetY = p.y + offset
  const aura=p.state==='charge'?Math.min(1,.16+p.frame*5):p.state==='charge-release'?Math.max(0,1-p.frame/.33)*((p.releasePose??0)/6):0
  if(fighter==='lore'){
    ctx.fillStyle='rgba(0,0,0,.35)'
    ctx.beginPath()
    ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
    ctx.fill()
    if(aura>0)drawFighterCharge(ctx,p.x,feetY,p.frame,aura,false,compact)
    drawLore(ctx,p,feetY,costume,costumeFrame,rotation,round,wear)
    if(aura>0)drawFighterCharge(ctx,p.x,feetY,p.frame,aura,true,compact)
    return
  }
  const isAria=fighter==='aria'

  const phase=jumpPhase(p.vy,p.state==='short-hop')
  const track=forwardFlip ? {stem:forwardFlip.stem,frames:[forwardFlip.frame]}
    : p.state==='jump' ? (isAria ? ariaJump : jozielJump)[phase]
    : isAria ? (ariaTracks[p.state]??ariaIdle) : tracks[p.state]
  const frames=p.facing > 0 && track.rightFrames || track.frames
  const side=jumpFacing(p)<0?'left':'right'
  const atlas=fighterSprite(track.stem,side,isAria?'aria':'joziel')
  const ready=atlas.complete&&atlas.naturalWidth
  const img=ready?atlas:fighterSprite('idle',side,isAria?'aria':'joziel')
  const step=Math.floor(p.frame*(track.fps??13))
  const guarding=p.state.startsWith('guard-')
  const guardFrame=p.block>.085?2:p.block>0?3:p.frame<.065?0:1
  let clipFrame=frames[track.once ? Math.min(step,frames.length-1) : step%frames.length]
  if(isAria&&guarding){
    const braced=frames[frames.length-1]
    clipFrame=p.block>.09?braced:p.state==='guard-low'&&p.frame>.06?frames[1]:frames[0]
  }
  if(p.state==='ko-fall')clipFrame=koContactFrame(p.state,p.frame,p.koLandedFromAir)
  if(isTimedNormal(p.state))clipFrame=frames[strikeContactFrame(p.state.slice(6),p.frame,frames.length,isAria?2:1)]
  if(p.state==='melee-uppercut')clipFrame=strikeContactFrame('uppercut',p.frame)
  if(p.state==='melee-low-spin')clipFrame=strikeContactFrame('low-spin',p.frame)
  if(p.state==='double-jump'){
    clipFrame=isAria?(p.frame<.055?0:p.frame<.42?1:3):Math.min(7,Math.floor(p.frame*19))
  }
  if(isAria&&p.state==='shoot')clipFrame=p.frame<.06?0:p.frame<.17?1:p.frame<.36?2:3
  if(p.state==='short-hop')clipFrame=phase===0?1:phase===3?3:2
  const frame=isAria ? (p.state.startsWith('charge') ? Math.round((p.chargePose??0)/2) : clipFrame) : guarding ? guardFrame : p.state.startsWith('charge') ? p.chargePose ?? 0 : clipFrame
  ctx.fillStyle='rgba(0,0,0,.35)'
  ctx.beginPath()
  ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
  ctx.fill()
  if(aura>0&&!isAria)drawFighterCharge(ctx,p.x,feetY,p.frame,aura,false,compact)
  if (p.state==='double-jump' && p.frame<.33) {
    const t=p.frame/.33
    const kickY=feetY+(.5*1350*p.frame-DOUBLE_JUMP_IMPULSE)*-p.frame
    ctx.save()
    ctx.globalAlpha=(1-t)*.9
    ctx.strokeStyle='#a9eaff'
    ctx.shadowColor='#45aaff'
    ctx.shadowBlur=14
    ctx.lineWidth=2+(1-t)*2
    ctx.beginPath()
    ctx.ellipse(p.x,kickY,12+t*33,4+t*8,0,0,Math.PI*2)
    ctx.stroke()
    ctx.restore()
  }
  if (p.state==='slide' && p.frame<.45) {
    ctx.save()
    ctx.globalAlpha=(1-p.frame/.45)*.75
    ctx.strokeStyle='#dfefff'
    ctx.shadowColor='#9cd4fa'
    ctx.shadowBlur=8
    ctx.beginPath()
    ctx.moveTo(p.x+16*p.facing,feetY-4)
    ctx.lineTo(p.x-53*p.facing,feetY-1)
    ctx.stroke()
    ctx.restore()
  }
  if (!img.complete || !img.naturalWidth) return
  const w=SPRITE_CELL,h=SPRITE_CELL,cols=img.width/w
  const validFrame=ready && frame>=0 && frame<cols*(img.height/h)
  const cell=validFrame?frame:0
  const sx=cell%cols*w,sy=Math.floor(cell/cols)*h
  const scale=fighterSpriteScale(fighter,ready?track.stem:'idle')
  const bodyWidth=SPRITE_CELL*scale.x
  const bodyHeight=SPRITE_CELL*scale.y
  const left=p.x-bodyWidth/2
  const top=feetY-scale.soleRow*scale.y
  const recolored=costumeFrame(img,cell,sx,sy,costume)
  const chargeTile=ready && p.state.startsWith('charge') && frame===(isAria?3:6)
    ? animatedChargeHair(img,recolored,sx,sy,fighter,costume,side,p)
    : null
  if(rotation && ready){
    const pivotY=top+bodyHeight/2
    ctx.save()
    ctx.translate(p.x,pivotY)
    ctx.rotate(rotation)
    ctx.translate(-p.x,-pivotY)
  }
  if(chargeTile || recolored)ctx.drawImage(chargeTile??recolored,left,top,bodyWidth,bodyHeight)
  else ctx.drawImage(img,sx,sy,w,h,left,top,bodyWidth,bodyHeight)
  const marks=fighterWearOverlay(img,sx,sy,w,wear,fighter,side==='left'?-1:1,!forwardFlip&&p.state!=='double-jump')
  if(marks)ctx.drawImage(marks,left,top,bodyWidth,bodyHeight)
  if(rotation && ready)ctx.restore()
  if(p.state==='idle-flame' && ready)drawIdleFlame(ctx,p,feetY)
  if(isAria){
    const handX=p.x+38*p.facing,handY=feetY-73
    if(aura>0){
      drawBinaryField(ctx,p.x,feetY,p.frame,aura,compact)
      drawBinaryOrb(ctx,handX,handY,p.frame,aura*.78)
    }
    if(p.state==='shoot'&&p.binaryShot){
      const extended=clipFrame===2
      drawBinaryOrb(ctx,p.x+(extended?ARIA_SHOT_REACH:14)*p.facing,
        feetY-(extended?ARIA_SHOT_HEIGHT:91),p.frame,Math.min(1,.26+p.frame/ARIA_SHOT_WINDUP))
    }
    if(p.state==='melee-braid')drawBraid(ctx,p.x,p.y+offset,p.facing,p.frame)
    if(p.portal)drawBraid(ctx,p.x,feetY,p.facing,p.frame,p.portal)
  }else if(aura>0)drawFighterCharge(ctx,p.x,feetY,p.frame,aura,true,compact)
  if (p.state.startsWith('hurt') && p.frame<.14 && !p.meleeImpact) {
    ctx.save()
    ctx.globalAlpha=(1-p.frame/.14)*.65
    ctx.strokeStyle='#e0f3ff'
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.arc(p.x-p.facing*26,feetY-82,12+p.frame*85,0,Math.PI*2)
    ctx.stroke()
    ctx.restore()
  }
  if (guarding && p.block>0) {
    ctx.save()
    ctx.globalAlpha=Math.max(.35,Math.min(1,p.block*8))
    ctx.strokeStyle='#a4e1ff'
    ctx.lineWidth=2
    ctx.beginPath()
    const angle=p.facing > 0 ? 0 : Math.PI
    ctx.arc(p.x,feetY-(p.state==='guard-low'?36:65),41,angle-.7,angle+.7)
    ctx.stroke()
    ctx.restore()
  }
}

function drawFalls(ctx,x,y,w,h,time) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w/1160,h/653)
  ctx.beginPath()
  ctx.moveTo(548,252)
  ctx.lineTo(575,252)
  ctx.lineTo(586,363)
  ctx.lineTo(552,363)
  ctx.closePath()
  ctx.moveTo(421,437)
  ctx.lineTo(482,437)
  ctx.lineTo(502,568)
  ctx.lineTo(420,568)
  ctx.closePath()
  ctx.clip()
  ctx.fillStyle='#9cd2f51d'
  for(let i=0;i<26;i++){
    const visibleY=(time*(55+i%5*7)+i*33)%335
    ctx.fillRect(423+i*6.1,251+visibleY,1+i%3,13+i%5*5)
  }
  ctx.restore()
}

function drawWeather(ctx,width,height,anchor,time) {
  ctx.save()
  ctx.strokeStyle='#aaccf137'
  ctx.beginPath()
  const wind=33+Math.sin(time*.8)*19
  for(let i=0;i<52;i++){
    const x=(i*131+time*wind)%(width+40)-20
    const y=(i*89+time*(260+i%7*25))%(height+28)-14
    ctx.moveTo(x,y)
    ctx.lineTo(x+3+i%4,y+10+i%9)
  }
  ctx.stroke()
  for(let i=0;i<3;i++){
    const x=((time*(12+i*4)+i*width*.43)%(width*1.5))-width*.25
    const y=anchor+height*(.15+i*.066)
    const radius=width*.34
    const mist=ctx.createRadialGradient(x,y,0,x,y,radius)
    mist.addColorStop(0,'#aacbea20')
    mist.addColorStop(1,'#aacbea00')
    ctx.save()
    ctx.translate(0,y)
    ctx.scale(1,.19)
    ctx.translate(0,-y)
    ctx.fillStyle=mist
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2)
    ctx.restore()
  }
  ctx.restore()
}

function drawBinary(ctx,width,height,time,closing){
  ctx.save()
  const size=Math.max(12,Math.floor(width/70))
  ctx.font='600 '+size+'px monospace'
  ctx.textAlign='center'
  if(closing){
    ctx.fillStyle='rgba(230,241,251,'+Math.min(.95,closing*.95)+')'
    ctx.fillRect(0,0,width,height)
  }
  const columns=Math.ceil(width/(size*(closing?1.1:2.3)))
  for(let col=0;col<columns;col++){
    const y=(time*(25+col%7*11)+col*83)%(height+170)-100
    const origin=(col+.5)*width/columns
    const x=closing?origin+(width*.5-origin)*closing*.83:origin+Math.sin(time*.35+col)*14
    for(let row=0;row<(closing?10:5);row++){
      const digit=(Math.floor(time*4)+col*7+row*3)%2
      ctx.fillStyle=closing?'rgba(45,92,135,'+((1-row*.07)*.68)+')':'rgba(255,255,255,'+(.32-row*.045)+')'
      ctx.fillText(String(digit),x,y-row*(size+6))
    }
  }
  ctx.restore()
}

function drawStudioAtmosphere(ctx,x,y,width,height,time,layer,compact) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(width/1440,height/810)
  ctx.beginPath()
  ctx.rect(0,0,1440,581)
  ctx.clip()
  ctx.globalCompositeOperation='screen'

  if(layer==='smoke') for(let i=0;i<4;i++){
    const drift=(time*(15+i*3)+i*430)%1800-180
    const baseY=220+i*48+Math.sin(time*.27+i)*25
    for(let j=0;j<3;j++){
      const centerX=drift+(j-1)*69+Math.sin(time*.42+j*1.7+i)*19
      const centerY=baseY+Math.sin(time*.57+j*1.3+i)*32
      const radius=118+j*15
      ctx.save()
      ctx.translate(centerX,centerY)
      ctx.scale(1,.30+Math.sin(j+i)*.09)
      const fog=ctx.createRadialGradient(0,0,0,0,0,radius)
      fog.addColorStop(0,'#b6cfdf38')
      fog.addColorStop(.45,'#9ab9ce20')
      fog.addColorStop(1,'#83a9c000')
      ctx.fillStyle=fog
      ctx.fillRect(-radius,-radius,radius*2,radius*2)
      ctx.restore()
    }
  }

  if(layer==='lights') for(const [i,source] of [226,710,1214].entries()){
    const target=[435,735,1050][i]+Math.sin(time*.48+i*2.2)*190
    const beam=ctx.createLinearGradient(source,0,target,570)
    beam.addColorStop(0,['#b4d8fc85','#f6d7a66d','#ead5f377'][i])
    beam.addColorStop(.43,['#a7caff4b','#f2c79144','#e1c5ed48'][i])
    beam.addColorStop(1,'#b5cdf100')
    ctx.save()
    if(!compact)ctx.filter='blur(9px)'
    ctx.fillStyle=beam
    ctx.beginPath()
    ctx.moveTo(source-5,9)
    ctx.lineTo(source+5,9)
    ctx.lineTo(target+105,572)
    ctx.lineTo(target-105,572)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    ctx.save()
    ctx.translate(target,540)
    ctx.scale(1,.23)
    const spill=ctx.createRadialGradient(0,0,0,0,0,125)
    spill.addColorStop(0,['#a8d5ff45','#ffd9a33f','#e2bdff45'][i])
    spill.addColorStop(1,'#a6bdff00')
    ctx.fillStyle=spill
    ctx.fillRect(-125,-125,250,250)
    ctx.restore()
  }
  ctx.restore()
}

const cloudDepths = [
  {count:5, speed:8,  follow:.07, width:.40, altitude:-.30, alpha:.36, tone:'#c9deee'},
  {count:5, speed:17, follow:.18, width:.48, altitude:-.12, alpha:.44, tone:'#e9f3fb'},
  {count:4, speed:31, follow:.36, width:.58, altitude:.065, alpha:.48, tone:'#e4eef7'}
]
let cloudStamps

function makeCloudStamp(seed,tone) {
  const sprite=document.createElement('canvas')
  sprite.width=440
  sprite.height=150
  const brush=sprite.getContext('2d')
  for(let i=0;i<16;i++){
    const x=30+i*25
    const profile=Math.sin(i/15*Math.PI)
    const y=91-profile*(29+(i*19+seed*17)%35)
    const rx=34+(i*13+seed*7)%31
    const ry=(17+(i*7+seed*11)%20)*(.61+.39*profile)
    brush.save()
    brush.translate(x,y)
    brush.scale(rx,ry)
    const fog=brush.createRadialGradient(0,-.14,.08,0,0,1)
    fog.addColorStop(0,tone+'dc')
    fog.addColorStop(.43,tone+'9e')
    fog.addColorStop(.75,tone+'42')
    fog.addColorStop(1,tone+'00')
    brush.fillStyle=fog
    brush.fillRect(-1,-1,2,2)
    brush.restore()
  }
  return sprite
}

function drawCloudLayer(ctx,width,height,floor,cameraPan,time,depth,compact=false) {
  cloudStamps ??= cloudDepths.map((layer,i)=>[0,1,2].map(seed=>makeCloudStamp(seed+i*3,layer.tone)))
  const layer=cloudDepths[depth]
  const size=width*layer.width
  const span=width+size*2
  const count=compact ? Math.max(2, layer.count - 1) : layer.count
  const pan=Math.max(-width*.27,Math.min(width*.27,cameraPan*layer.follow))
  ctx.save()
  ctx.globalAlpha=layer.alpha
  for(let i=0;i<count;i++){
    const motion=time*layer.speed*(1+i*.05)+(i+.21*depth)*span/count-pan
    const x=(motion%span+span)%span-size
    const y=floor+height*layer.altitude+Math.sin(i*1.8+time*.24)*height*.031
    ctx.drawImage(cloudStamps[depth][i%3],x,y,size,size*.34)
  }
  ctx.restore()
}

function drawCloudLights(ctx,width,height,cameraPan,time) {
  ctx.save()
  ctx.globalCompositeOperation='screen'
  for(let i=0;i<2;i++){
    const x=width*(i===0?.27:.76)-Math.max(-width*.15,Math.min(width*.15,cameraPan*.13))+Math.sin(time*.43+i*2)*width*.085
    const y=height*(.17+i*.12)+Math.cos(time*.31+i)*height*.062
    const radius=width*(.18+i*.04)
    const light=ctx.createRadialGradient(x,y,0,x,y,radius)
    light.addColorStop(0,i===0?'#edf7ff64':'#c9e5ff55')
    light.addColorStop(1,'#d8ecff00')
    ctx.fillStyle=light
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  ctx.restore()
}

function drawChargeAura(ctx,x,feet,time,strength,front) {
  const y=feet-78
  const pulse=1+Math.sin(time*10)*.045
  const rx=62*pulse, ry=85*pulse
  ctx.save()
  ctx.globalAlpha*=strength
  ctx.globalCompositeOperation='lighter'
  if(!front){
    const glow=ctx.createRadialGradient(x,y,19,x,y,93)
    glow.addColorStop(0,'#3d9af234')
    glow.addColorStop(.64,'#2d88f795')
    glow.addColorStop(1,'#4eb9ff00')
    ctx.fillStyle=glow
    ctx.fillRect(x-93,y-93,186,186)
  }
  if(front)chargeAuraSprite ??= picture('./vfx/charge-aura.webp')
  if(front&&chargeAuraSprite.complete&&chargeAuraSprite.naturalWidth){
    const f=Math.floor(time*12)%12
    const w=chargeAuraSprite.naturalWidth/6, h=chargeAuraSprite.naturalHeight/2
    ctx.save()
    ctx.globalAlpha*=.72
    ctx.drawImage(chargeAuraSprite,f%6*w,Math.floor(f/6)*h,w,h,x-72,y-92,144,179)
    ctx.restore()
  }
  ctx.strokeStyle=front?'#7acfffbb':'#5fafff66'
  ctx.lineWidth=front?2.2:1.5
  ctx.shadowColor='#499eff'
  ctx.shadowBlur=front?12:6
  ctx.beginPath()
  ctx.ellipse(x,y,rx,ry,0,front?-.74:-Math.PI,front?2.38:0)
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(x,y+53,rx*.88,16,0,front?0:Math.PI,front?Math.PI:Math.PI*2)
  ctx.stroke()
  ctx.restore()
}

function drawComboCounters(ctx,match,width,height,floor,cameraX,scale) {
  const size=Math.max(18,Math.min(41,height*.085,width*.072))
  for(const [index,p] of match.players.entries()){
    const {hits,damage,age}=p.combo
    if(hits<2 || age>=1.55)continue
    const other=match.players[1-index]
    const side=p.x<=other.x?-1:1
    const playerX=width/2+(p.x-cameraX)*scale
    const x=Math.max(size*2.7,Math.min(width-size*2.7,playerX+side*Math.max(size*1.55,76*scale)))
    const feet=floor+(p.y+(match.flatArena?0:deckOffset(p.x))-FLOOR)*scale
    const y=Math.max(height*.23,feet-119*scale-Math.min(1,age)*14)
    const bounce=1+.32*Math.exp(-age*15)*Math.cos(age*18)
    const color=(match.fighters??['joziel','black'])[index]==='black'?'#dbc2ff':'#a9e9ff'
    ctx.save()
    ctx.globalAlpha=Math.min(1,(1.55-age)/.38)
    ctx.translate(x,y)
    ctx.scale(bounce,bounce)
    ctx.textAlign='center'
    ctx.lineJoin='round'
    ctx.strokeStyle='#091424'
    ctx.lineWidth=4
    ctx.fillStyle=color
    ctx.font='italic 900 '+size+'px system-ui,sans-serif'
    const label=hits+' GOLPES'
    ctx.strokeText(label,0,0)
    ctx.fillText(label,0,0)
    ctx.font='700 '+Math.max(12,Math.round(size*.47))+'px system-ui,sans-serif'
    ctx.fillStyle='#f1f6ff'
    ctx.strokeText(damage+' DE DAÑO',0,size*.62)
    ctx.fillText(damage+' DE DAÑO',0,size*.62)
    ctx.restore()
  }
}

function darkFrame(img,cell,sx,sy,tone,sourceCell=SPRITE_CELL){
  const key=img.src+':'+cell+':'+tone
  let frame=darkFrames.get(key)
  if(frame)return frame
  frame=document.createElement('canvas')
  frame.width=frame.height=sourceCell
  const brush=frame.getContext('2d')
  brush.filter=fighterToneFilter(tone)
  brush.drawImage(img,sx,sy,sourceCell,sourceCell,0,0,sourceCell,sourceCell)
  if(darkFrames.size>=24)darkFrames.delete(darkFrames.keys().next().value)
  darkFrames.set(key,frame)
  return frame
}

let smokeStamp
function smokePuff(ctx,x,y,radius,alpha) {
  if(!smokeStamp){
    smokeStamp=document.createElement('canvas')
    smokeStamp.width=smokeStamp.height=64
    const brush=smokeStamp.getContext('2d')
    const shade=brush.createRadialGradient(32,32,3,32,32,32)
    shade.addColorStop(0,'#06080f')
    shade.addColorStop(.46,'#0b10199e')
    shade.addColorStop(1,'#0b101900')
    brush.fillStyle=shade
    brush.fillRect(0,0,64,64)
  }
  const originalAlpha=ctx.globalAlpha
  ctx.globalAlpha=originalAlpha*alpha
  ctx.drawImage(smokeStamp,x-radius,y-radius,radius*2,radius*2)
  ctx.globalAlpha=originalAlpha
}

function drawChargeSmoke(ctx,x,feet,time,strength) {
  for(let i=0;i<7;i++){
    const phase=(time*.52+i/7)%1
    const angle=time*1.8+i*2.399
    const dx=Math.cos(angle)*(31+phase*31)
    const dy=feet-30-phase*115+Math.sin(angle)*12
    smokePuff(ctx,x+dx,dy,25+phase*15,Math.sin(Math.PI*phase)*strength*.58)
  }
}

function drawChargeSparks(ctx,x,feet,time,strength) {
  const pulse=Math.floor(time*17)
  ctx.save()
  ctx.globalAlpha*=strength*.75
  ctx.globalCompositeOperation='lighter'
  ctx.strokeStyle='#7ad2ff'
  ctx.shadowColor='#379aff'
  ctx.shadowBlur=9
  ctx.lineWidth=1.4
  for(let i=0;i<4;i++){
    const angle=i*1.57+pulse*1.07
    const px=x+Math.cos(angle)*61
    const py=feet-78+Math.sin(angle)*75
    const dx=Math.cos(angle+1.4)*15
    const dy=Math.sin(angle+1.4)*15
    ctx.beginPath()
    ctx.moveTo(px-dx,py-dy)
    ctx.lineTo(px+dy*.4,py-dx*.4)
    ctx.lineTo(px-dy*.3+dx*.6,py+dx*.3+dy*.6)
    ctx.lineTo(px+dx,py+dy)
    ctx.stroke()
  }
  ctx.restore()
}

function drawProjectileSmoke(ctx,shot,time) {
  for(let i=5;i>=0;i--){
    const phase=(time*5+i*.18)%1
    const distance=10+i*10+phase*8
    const sway=Math.sin(time*14+i*1.3)*(.8+i*1.15)
    smokePuff(ctx,shot.x-shot.direction*distance,shot.y+sway,8+i*2.9,.54-i*.044)
  }
}

const mobileChargeFrames=[]
let mobileChargeHasAtlas=false

function warmMobileChargeFrame() {
  const hasAtlas=Boolean(chargeAuraSprite?.complete&&chargeAuraSprite.naturalWidth)
  if(hasAtlas!==mobileChargeHasAtlas){
    mobileChargeFrames.length=0
    mobileChargeHasAtlas=hasAtlas
  }
  if(mobileChargeFrames.length>=12)return
  const time=mobileChargeFrames.length/12
  const paint=front=>{
    const tile=document.createElement('canvas')
    tile.width=204
    tile.height=202
    const brush=tile.getContext('2d')
    if(!front)drawChargeSmoke(brush,102,182,time,1)
    drawChargeAura(brush,102,182,time,1,front)
    if(front)drawChargeSparks(brush,102,182,time,1)
    return tile
  }
  mobileChargeFrames.push([paint(false),paint(true)])
}

function drawFighterCharge(ctx,x,feet,time,strength,front,compact) {
  if(compact){
    const count=mobileChargeFrames.length
    if(!count)return
    const tile=mobileChargeFrames[Math.floor(time*12)%count][front?1:0]
    ctx.save()
    ctx.globalAlpha*=strength
    if(front)ctx.globalCompositeOperation='lighter'
    ctx.drawImage(tile,x-102,feet-182)
    ctx.restore()
    return
  }
  if(!front)drawChargeSmoke(ctx,x,feet,time,strength)
  drawChargeAura(ctx,x,feet,time,strength,front)
  if(front)drawChargeSparks(ctx,x,feet,time,strength)
}


function drawBinaryOrb(ctx,x,y,time,growth){
  const r=5+growth*13
  ctx.save()
  ctx.translate(x,y)
  const glow=ctx.createRadialGradient(0,0,0,0,0,r*1.65)
  glow.addColorStop(0,'#fff')
  glow.addColorStop(.38,'#e5faff')
  glow.addColorStop(.65,'#8deaff90')
  glow.addColorStop(1,'#b9efff00')
  ctx.fillStyle=glow
  ctx.fillRect(-r*2,-r*2,r*4,r*4)
  ctx.font='bold 9px monospace'
  ctx.textAlign='center'
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5+time*7
    ctx.fillStyle=i%2?'#fff':'#79dfff'
    ctx.fillText(i%2,Math.cos(a)*r,Math.sin(a)*r+3)
  }
  ctx.restore()
}

function drawBinaryField(ctx,x,feet,time,aura,compact){
  ctx.save()
  ctx.translate(x,feet-72)
  ctx.globalAlpha=aura*.76
  const glow=ctx.createRadialGradient(0,0,8,0,0,80)
  glow.addColorStop(0,'#ffffff4d')
  glow.addColorStop(.79,'#ffffff38')
  glow.addColorStop(1,'#eeffff00')
  ctx.fillStyle=glow
  ctx.fillRect(-80,-80,160,160)
  ctx.strokeStyle='#ffffffcc'
  ctx.beginPath()
  ctx.ellipse(0,0,52,72,0,0,Math.PI*2)
  ctx.stroke()
  ctx.font='bold 10px monospace'
  ctx.fillStyle='#fff'
  for(let i=0;i<(compact?10:18);i++){
    const y=((i*29-time*63)%126+126)%126-63
    ctx.fillText(i%2,Math.sin(i*2.43)*46,y)
  }
  ctx.restore()
}

function drawBinaryBurst(ctx,burst){
  const t=burst.age/.38
  ctx.save()
  ctx.globalAlpha=1-t
  ctx.fillStyle='#e8fdff'
  ctx.font='bold 10px monospace'
  for(let i=0;i<16;i++){
    const angle=i*Math.PI/8
    const distance=5+t*(30+(i%4)*9)
    ctx.fillText(i%2,burst.x+Math.cos(angle)*distance,burst.y+Math.sin(angle)*distance+t*t*18)
  }
  ctx.restore()
}

// The root follows Aria; a traveling wave, gravity sag and delayed tip
// create a flexible rope rather than a rigid line. The portal tip stays pinned.
function braidCurve(x,feet,dir,time,portal){
  const clamp01=n=>Math.max(0,Math.min(1,n))
  const ease=n=>{const t=clamp01(n);return t*t*(3-2*t)}
  const t=clamp01(time/.43)
  const fromX=x-dir*9,fromY=feet-132
  const wind=ease(t/.20)
  const extend=ease((t-.12)/.24)
  const retract=ease((t-.48)/.52)
  const reach=extend*(1-retract)
  const windup=wind*(1-extend)
  const toX=portal?portal.x:fromX+dir*(-18*windup+155*reach-5*(1-reach))
  const toY=portal?portal.y:fromY+37-28*reach-14*windup+13*Math.sin(retract*Math.PI)
  const dx=toX-fromX,dy=toY-fromY
  const distance=Math.hypot(dx,dy)
  const nx=distance>1?-dy/distance:0,ny=distance>1?dx/distance:1
  const phase=portal?clamp01((portal.time??time)/.64):t
  const slack=portal?Math.min(35,7+distance*.14)*(1-.68*Math.sin(phase*Math.PI)):12+19*reach+11*Math.sin(retract*Math.PI)
  const points=[]
  for(let i=0;i<=36;i++){
    const u=i/36
    const envelope=Math.sin(Math.PI*u)
    const travel=Math.sin(u*2.8*Math.PI-phase*3.6*Math.PI)
    const wave=slack*envelope*(.58+u*.42)*travel
    const sag=(portal?Math.min(36,distance*.19):13+18*reach)*envelope*(1-.25*reach)
    const rootBend=-dir*(portal?10:12+10*windup)*Math.sin(Math.PI*u)*(1-u)**2
    const curl=portal?0:14*retract*Math.sin(Math.PI*retract)*Math.sin(Math.PI*u**3)
    points.push({x:fromX+dx*u+nx*wave+rootBend+dir*curl,y:fromY+dy*u+ny*wave+sag-curl*.52})
  }
  return points
}

function drawBraid(ctx,x,feet,dir,time,portal){
  const points=braidCurve(x,feet,dir,time,portal)
  const tip=points[points.length-1]
  ctx.save()
  ctx.lineCap='round'
  ctx.lineJoin='round'
  if(portal){
    ctx.lineWidth=2
    ctx.strokeStyle='#eaffff'
    ctx.fillStyle='#8feafe50'
    ctx.beginPath()
    ctx.ellipse(tip.x,tip.y,23,8,0,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
    ctx.font='bold 9px monospace'
    ctx.fillStyle='#fff'
    ctx.fillText('0101',tip.x-11,tip.y-10)
  }
  const phase=portal?Math.min(1,(portal.time??time)/.64):Math.min(1,time/.43)
  if(!portal)ctx.globalAlpha=Math.min(1,.5+phase*10,.25+(1-phase)*8)
  // Taper the rope toward its free end and shade it as braided hair.
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const u=i/(points.length-1)
    const width=6.8-3.7*u
    ctx.beginPath()
    ctx.moveTo(a.x,a.y)
    ctx.lineTo(b.x,b.y)
    ctx.lineWidth=width+1.6
    ctx.strokeStyle='#54264e'
    ctx.stroke()
    ctx.lineWidth=width
    ctx.strokeStyle=i%2?'#b9509e':'#cf76b8'
    ctx.stroke()
  }
  // Alternate small diagonal plaits along the actual curved centerline.
  let spacing=0,plait=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
    if(len<.001)continue
    spacing+=len
    if(spacing<5.4)continue
    spacing%=5.4
    const u=i/(points.length-1),w=(6.8-3.7*u)*.43
    const tx=dx/len,ty=dy/len,nx=-ty,ny=tx
    const side=plait++%2?1:-1
    ctx.beginPath()
    ctx.moveTo(b.x-nx*w*side-tx*2,b.y-ny*w*side-ty*2)
    ctx.quadraticCurveTo(b.x+tx,b.y+ty,b.x+nx*w*side+tx*2,b.y+ny*w*side+ty*2)
    ctx.lineWidth=1.05
    ctx.strokeStyle='#f7c6e8'
    ctx.stroke()
    if(plait%4===0){
      ctx.beginPath()
      ctx.moveTo(b.x-nx*w,b.y-ny*w)
      ctx.lineTo(b.x+nx*w,b.y+ny*w)
      ctx.lineWidth=1.5
      ctx.strokeStyle='#72edec'
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawIdleFlame(ctx,p,feet){
  const t=p.frame
  const transfer=Math.max(0,Math.min(1,(t-.46)/.43))
  const x=p.x+p.facing*(38-75*transfer)
  const y=feet-80-Math.sin(Math.PI*transfer)*22
  const opacity=Math.min(1,t*9,Math.max(0,(1.37-t)*7))
  const sway=Math.sin(t*32)*2
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha=opacity
  const halo=ctx.createRadialGradient(0,0,0,0,0,19)
  halo.addColorStop(0,'#4cdeffcc')
  halo.addColorStop(1,'#148dff00')
  ctx.fillStyle=halo
  ctx.fillRect(-20,-20,40,40)
  ctx.fillStyle='#29a8ff'
  ctx.beginPath()
  ctx.moveTo(0,7)
  ctx.bezierCurveTo(-10,5,-9,-4,sway-2,-14)
  ctx.bezierCurveTo(sway+2,-5,11,2,0,7)
  ctx.fill()
  ctx.fillStyle='#d1faff'
  ctx.beginPath()
  ctx.ellipse(0,1,3,6,-sway*.13,0,Math.PI*2)
  ctx.fill()
  ctx.restore()
}


const chargeHairTiles=new Map()

function animatedChargeHair(img,recolored,sx,sy,fighter,costume,side,p){
  const time=p.state==='charge'?p.frame:(p.chargeHoldTime??0)+p.frame
  const fade=p.state==='charge'?Math.min(1,Math.max(0,(time-.31)*5)):Math.max(0,1-p.frame/.17)
  const wave=Math.round(Math.sin((time-.35)*11)*fade*4)
  if(!wave)return null
  const key=img.src+':'+fighter+':'+costume+':'+wave
  if(chargeHairTiles.has(key))return chargeHairTiles.get(key)

  const tile=document.createElement('canvas')
  tile.width=tile.height=192
  const ctx=tile.getContext('2d')
  const source=recolored??img
  const sourceX=recolored?0:sx
  const sourceY=recolored?0:sy
  ctx.drawImage(source,sourceX,sourceY,192,192,0,0,192,192)
  // Each rectangle covers the hair behind the head in the peak charge frame.
  const aria=fighter==='aria'
  const right=side==='right'
  const edge=right?(aria?87:83):(aria?106:111)
  const x0=right?(aria?54:30):edge
  const x1=right?edge:(aria?141:159)
  const top=aria?43:39
  const middle=aria?65:80
  const bottom=aria?84:121
  ctx.clearRect(x0,top,x1-x0,bottom-top)
  for(let x=x0;x<x1;x++){
    const weight=Math.min(1,Math.abs(x-edge)/14)
    const hinge=middle+Math.round(wave*weight)
    ctx.drawImage(source,sourceX+x,sourceY+top,1,middle-top,x,top,1,hinge-top)
    ctx.drawImage(source,sourceX+x,sourceY+middle,1,bottom-middle,x,hinge,1,bottom-hinge)
  }
  if(chargeHairTiles.size>=42)chargeHairTiles.delete(chargeHairTiles.keys().next().value)
  chargeHairTiles.set(key,tile)
  return tile
}
