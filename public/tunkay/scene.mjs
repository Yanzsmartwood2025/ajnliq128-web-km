import {drawGestureMouth,warmGestureMouth} from './gesture-mouth.mjs'
import {frameOpeningDialogue} from './dialogue-framing.mjs'
import {drawStockLadderKick,drawStockLadderReaction} from './joziel-ladder-stock.mjs'
import {drawJozielOverloadFx} from './joziel-overload-fx.mjs'
import {drawLadderCast,drawLadderFlight,drawLadderAftermath,drawLadderCapture,drawStockKickFire,drawSharedFlameVolume,drawSharedPalmFlame} from './joziel-ladder-art.mjs'
import {drawJozielComboArt,warmJozielComboArt} from './joziel-combo-art.mjs?v=fuego-knee-1'
import {selectDirectionalTrack} from './fighter-tracks.mjs?v=flama-cal-r1'
import {drawApprovedAerial,warmApprovedAerial} from './aerial-approved.mjs?v=fuego-escala-fija-2'
import {gaitFrame} from './gait-visual.mjs?v=1'
import {drawRecovery,warmRecoveryArt} from './recovery-art.mjs?v=fuego-escala-fija-2'
import {paletteChoice} from './fuego-dials.mjs?v=1'
import { drawDigitalSky, skyCleanBackdrop } from './sky-digital.mjs?v=fuego-cloud-1'
import {drawSignatureImpact} from './signature-impact.mjs?v=flame-2'
import {drawReviewGrabFire} from './double-impact-fire.mjs'
import {DOUBLE_IMPACT_ID,DOUBLE_IMPACT_FIT,DOUBLE_IMPACT_SHEETS,doubleImpactCel} from './joziel-double-impact.mjs'
import {drawPowerCue} from './power-cue.mjs?v=cue-1'
import {drawLoreBodyLight} from './lore-light.mjs?v=flama-20261212-r2';
import {risingHookPose,JOZIEL_HOOK_ATLAS} from './joziel-rising-hook.mjs?v=3'
import {receiverImpacts,drawDigitalHitSprite,drawReceiverImpact,receiverFxActive} from './receiver-impact.mjs?v=fuego-fx-combate-1'
import {drawBlueStrikeFire,drawBlueStrikeImpact,drawHookFlameWake} from './joziel-strike-fire.mjs?v=flama-20261212-r2'
import {blueShotPose} from './joziel-shot-pose.mjs?v=flama-20261212-r2'
import {drawBlueShotCharge,drawBlueShotFlight,drawBlueShotAftermath} from './joziel-shot.mjs?v=flama-20261212-r2'
import {drawBlueProjectile,drawBlueInferno} from './blue-flame.mjs?v=flama-20261212-r2'
import {ARIA_AERIAL_LASH_START,ARIA_AERIAL_LASH_INTERVAL,ARIA_AERIAL_LASH_ZONES,ARIA_AERIAL_LASH_BANDS} from './aria-power-recipe.mjs'
import { stageFrame } from './stage-depth.mjs?v=3'
import {drawAriaStageLight,drawPairedContact,drawPowerVfx} from './power-vfx.mjs?v=fuego-doble-real-1'
import {ariaCastCell} from './limb-light.mjs?v=flama-20261212-r2'
import {strikeSparkPoint} from './contact-visual.mjs?v=flama-20261212-r2'
import {refineSpritePixels} from './fighter-clarity.mjs'
import {ariaBraidRoot,drawAriaBraid} from './aria-braid.mjs?v=aria-lash-read-1'
import {drawFightSpray,drawFightWear} from './fight-wear.mjs?v=flama-20261212-r2'
import {fighterWearOverlay} from './fighter-wear.mjs'
import {groundedFallArt} from './grounded-fall-art.mjs?v=flama-integral-r4'
import {koBackFrame,koContactFrame} from './ko-motion.mjs?v=flama-20261212-r2'
import {victoryMotion,drawVictoryAccent} from './victory-motion.mjs?v=flama-20261212-r2'
import {gestureArt,warmGestureArt} from './gesture-art.mjs?v=fuego-escala-fija-2'
import {naylaSheet,warmNayla,drawNayla,drawNaylaShot} from './nayla-fighter.mjs?v=fuego-ronda-knee-1'
import { FLOOR, WORLD_WIDTH, DOUBLE_JUMP_IMPULSE, ARIA_SHOT_WINDUP, ARIA_SHOT_REACH, ARIA_SHOT_HEIGHT, deckOffset, isFightFinished } from './combat.mjs?v=fuego-fx-combate-1'
import { SPRITE_CELL, fighterSpriteScale, fighterStandingHeight } from './fighter-scale.mjs?v=flama-20261212-r2'
import {frameFightCamera} from './fight-camera.mjs?v=fuego-escala-fija-2'
import {aerialPresentation, presentAttackLanding, jumpFacing, jumpFollowThrough, landingKey} from './jump-motion.mjs?v=flama-20261212-r2'
import {loreAtlas, loreMovementAtlas, warmLoreDetail, drawLore} from './lore-fighter.mjs?v=lore-caidas-r3'
import {directionalContactFrame,isTimedDirectional,isTimedNormal,strikeContactFrame} from './strike-motion.mjs?v=flama-20261212-r2'

const LOW_SPIN_CELL = 384
const fighterKick=p=>p.state==='melee-heavy-kick'

function lowSpinSheet(fighter){
  const key=(fighter==='black'?'joziel':fighter)+'-low-spin'
  if(!sprites.has(key))sprites.set(key,picture('./sprites/'+key+'.webp'))
  return sprites.get(key)
}


function picture(url) {
  const img = new Image()
  img.src = url
  return img
}
let ray,batFrames,chargeAuraSprite,bridgeBackdrop,cloudBackdrop,studioBackdrop
// This lossless cutout is registered pixel-for-pixel to arena.webp. It
// contains the near rope and its woodwork, not any blue gaps or planks.
let bridgeForeground
const bridgeForegroundFlashes = new Map()
const sprites=new Map()
const gradedFrames=new Map()
const SPRITE_TILE_BUDGET=48*SPRITE_CELL*SPRITE_CELL
let tilePixels=0
const previewRequests=new WeakMap()
export function fighterToneFilter(tone=0){
  if(tone>100)return paletteChoice(tone).filter??'none'
  const amount=tone/100
  return amount===0?'none':
    'brightness('+(1-.24*amount)+') sepia('+(.45*amount)+') hue-rotate('+(-120*amount)+'deg)'
}

function costumeFrame(img,cell,sx,sy,tone,sourceCell,fighter){
  return gradedSpriteFrame(img,cell,sx,sy,tone??0,sourceCell,fighter)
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
  const tile=costumeFrame(sprite,0,0,0,tone,SPRITE_CELL,fighter)
  const scale=fighterSpriteScale(fighter, fighter==='joziel'||fighter==='black'?'idle-gesture':'idle')
  const width=SPRITE_CELL*scale.x
  const height=SPRITE_CELL*scale.y
  const left=(canvas.width-width)/2
  const top=canvas.height-8-scale.soleRow*scale.y
  ctx.drawImage(tile??sprite,0,0,SPRITE_CELL,SPRITE_CELL,left,top,width,height)
}
function fighterSprite(stem,side,fighter='joziel'){
  const key=fighter+'-'+stem+'-'+side
  if(!sprites.has(key))sprites.set(key,picture(stem===JOZIEL_HOOK_ATLAS?'./preview-art/'+key+'.webp?v=1':'./sprites/'+key+'.webp'))
  return sprites.get(key)
}
export function warmBattleArt(arena,fighters,{practiceBlueHook=false,doubleImpact=false}={}){
  if(doubleImpact)for(const sheet of Object.values(DOUBLE_IMPACT_SHEETS))doubleImpactSheet(sheet)
  warmGestureArt(fighters??[])
  warmGestureMouth(fighters??[])
  warmRecoveryArt(fighters??[])
  warmApprovedAerial(fighters??[])
  if(practiceBlueHook)void warmJozielComboArt()
  for(const fighter of new Set(fighters??[]))lowSpinSheet(fighter)
  if(fighters?.includes('nayla'))warmNayla()
  if(fighters?.includes('lore')){
    loreAtlas()
    loreMovementAtlas()
    warmLoreDetail()
  }
  for(const side of ['left','right']){
    if(practiceBlueHook)fighterSprite(JOZIEL_HOOK_ATLAS,side)
    if(fighters?.includes('joziel'))fighterSprite('ko-supine',side)
    for(const stem of ['idle','idle-gesture','flame-idle','walk','slide','intro','ready','victory','run','backstep','shoot','charge',
      'hurt-front','hurt-back','airhit','ko','jab','heavy-punch','light-kick','heavy-kick','hurt-body','hurt-face','guard-high','guard-low',
      'crouch','uppercut','jump','jump-keys','jump-full','hop','double-jump','landing'])fighterSprite(stem,side)
    if(fighters?.includes('aria')){
      for(const stem of ['idle','walk','backwalk','slide','spin','airhit','crouch','jump','jump-extended','hop','flip','landing','ko','victory','phone'])fighterSprite(stem,side,'aria')
    }
  }
  ray ??= picture('./vfx/projectile.webp')
  chargeAuraSprite ??= picture('./vfx/charge-aura.webp')
  if(arena==='cloud')cloudBackdrop ??=picture('./aria-cloud.webp')
  else if(arena==='studio')studioBackdrop ??=picture('./nayla-studio.webp')
  else {
    bridgeBackdrop ??=picture('./arena.webp')
    bridgeForeground ??=picture('./arena-foreground.webp')
  }
}

// Direction-specific paired cels, used only by the private review harness.
const reviewAtlases={}
const reviewHands={
  prime:{first:{right:[139,135],left:[277,127]},second:{right:[187,216],left:[320,219]}},
  impact:{first:{right:[161,239],left:[330,250]},second:{right:[185,269],left:[320,267]}}
}
function drawReviewPair(ctx,art){
  if(!art)return false
  const right=art.direction===1
  const key=right?'derecha':'izquierda'
  const mode=art.first?'primero':'segundo'
  const image=reviewAtlases[key+'-'+mode]??=(picture('./preview-art/doble-impacto/'+(art.first?'Primer-jalón-':'Joziel-Aria-mira-')+key+'.png'))
  if(!image.complete||image.naturalWidth!==(art.first?1024:1536)||image.naturalHeight!==640)return false
  const size=.58,offset=art.first?(right?78:426):(right?58:454)
  const cols=art.first?2:3
  ctx.drawImage(image,512*(art.frame%cols),320*Math.floor(art.frame/cols),512,320,art.x-offset*size,FLOOR-316*size,512*size,320*size)
  if(ctx.canvas?.dataset)ctx.canvas.dataset.reviewPair=key+':'+mode+':'+art.frame
  return true
}
const doubleImpactSheet=sheet=>reviewAtlases[sheet]??=picture('./preview-art/doble-impacto/'+sheet)
function drawDoubleImpactPair(ctx,cel,anchor){
  const img=doubleImpactSheet(cel.sheet)
  const {scale,width,height,sole}=DOUBLE_IMPACT_FIT
  if(!img.complete||img.naturalWidth!==cel.columns*width||img.naturalHeight!==2*height)return false
  ctx.drawImage(img,width*(cel.frame%cel.columns),height*Math.floor(cel.frame/cel.columns),width,height,
    anchor.x-cel.pad*scale,anchor.feet-sole*scale,width*scale,height*scale)
  if(ctx.canvas?.dataset)ctx.canvas.dataset.doubleImpact=cel.sheet+':'+cel.frame
  return true
}
export function renderFrame(ctx, width, height, camera, match, elapsed, dt, effects, closing = 0, compact = false, reducedMotion = false, wear = null, depth = null) {
  if(ctx.canvas?.dataset){
    delete ctx.canvas.dataset.presentationFrames
    delete ctx.canvas.dataset.spriteSpeaking
    delete ctx.canvas.dataset.aerialFrames
    delete ctx.canvas.dataset.naylaEntrySource
  }
  if(compact)warmMobileChargeFrame()
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='medium'
  const cloud=match.arena==='cloud'
  const studio=match.arena==='studio'
  const backdrop=cloud ? (cloudBackdrop ??= picture('./aria-cloud.webp')) :
    studio ? (studioBackdrop ??= picture('./nayla-studio.webp')) : (bridgeBackdrop ??= picture('./arena.webp'))
  const combatView=frameFightCamera(camera,match,width,height,dt,reducedMotion)
  const speech=match.players[match.entrySpeaker]
  const dialogue=speech?{
    x:speech.x,facing:speech.facing,
    headToFloor:FLOOR-speech.y-(match.flatArena?0:deckOffset(speech.x))+
      fighterStandingHeight(match.fighters[match.entrySpeaker])*.91
  }:null
  const {scale,anchorY,x:viewX}=frameOpeningDialogue(camera,{...combatView,x:camera.x},dialogue,width,height,dt,reducedMotion)
  const artFloor = cloud ? .66 : studio ? .73 : .615
  ctx.fillStyle=cloud?'#cedbeb':'#050b16'
  ctx.fillRect(0,0,width,height)
  const hasBackdrop = backdrop.complete && backdrop.naturalWidth
  const aspect = hasBackdrop ? backdrop.naturalWidth / backdrop.naturalHeight : 1
  const floorCover = Math.max(anchorY / artFloor, (height - anchorY) / (1 - artFloor))
  const w = Math.max(width, floorCover * aspect, scale * 1500 * (studio ? .84 : cloud ? .76 : 1))
  const h = w / aspect
  const cameraPan = (viewX - WORLD_WIDTH / 2) * scale
  const backdropFollow = studio ? .46 : cloud ? .27 : 1
  const artX = Math.min(0, Math.max(width - w, (width - w) / 2 - cameraPan * backdropFollow))
  const artY = anchorY - h * artFloor
  const arena3d=match.arena??'bridge'
  const stage=depth ? stageFrame(width,height,scale,viewX,anchorY,elapsed,reducedMotion) : null
  if(stage)stage.atmosphere=effects!=='off'
  const drawn3d=stage && depth.draw(ctx,arena3d,stage,'back')
  if (!drawn3d && hasBackdrop) {
    ctx.filter = !match.flatArena && effects === 'night' ? 'brightness(.68)' : 'none'
    const art=cloud ? (skyCleanBackdrop(backdrop) || backdrop) : backdrop
    ctx.drawImage(art, artX, artY, w, h)
    ctx.filter = 'none'
  }
  const layers=arenaLayers[match.arena]??arenaLayers.bridge
  const frame={width,height,anchorY,cameraPan,elapsed,reducedMotion,effects,closing,
    backdrop,hasBackdrop,artX,artY,w,h,compact}
  if (!drawn3d) drawArenaLayers(ctx,layers.behind,frame)
  drawAriaStageLight(ctx,match,width,height,anchorY,reducedMotion,{cameraX:viewX,scale,floor:FLOOR,feetOffset:match.flatArena?null:deckOffset})
  ctx.save()
  const freshImpact=(match.hitBursts??[]).reduce((max,b)=>Math.max(max,b.age<.13?b.strength*(1-b.age/.13):0),0)
  const shake=reducedMotion?0:Math.min(3.5,height*.006)*freshImpact
  ctx.translate(width/2+Math.sin(elapsed*118)*shake,anchorY+Math.cos(elapsed*91)*shake*.55)
  ctx.scale(scale,scale)
  ctx.translate(-viewX,-FLOOR)
  if(wear)drawFightWear(ctx,wear,match,compact,reducedMotion)
  drawPowerCue(ctx,match,{compact,reducedMotion,feetOffset:match.flatArena?null:deckOffset,effects})
  drawPowerVfx(ctx,match,{pass:'back',compact,reducedMotion,feetOffset:match.flatArena?null:deckOffset})
  drawJozielOverloadFx(ctx,match,{drawCharge:drawFighterCharge,pass:'back',compact,reducedMotion,feetOffset:match.flatArena?null:deckOffset})
  drawBlueInferno(ctx,match,{compact,reducedMotion,deck:match.flatArena?null:deckOffset})
  const sequence=match.powerSequence
  const lash=sequence?.character==='aria'&&sequence.recipe.poses[sequence.pose]?.lash
  const lashTarget=lash?match.players[sequence.target]:null
  const aerialLash=lash==='aerial'
  const swingBeat=aerialLash?(sequence.time-ARIA_AERIAL_LASH_START)/ARIA_AERIAL_LASH_INTERVAL:0
  // On a contact hold use the exact counted beat, not a phase rounded a
  // few milliseconds past it by the physics step.
  const lashImpact=lash?match.powerEffects?.findLast(fx=>fx.hit&&fx.contact&&
    (aerialLash?fx.cue==='aria-braid-aerial':fx.cue==='aria-braid-snap'||fx.cue==='aria-braid-recoil')):null
  const held=lashImpact&&match.hitStop>0
  const lastLash=ARIA_AERIAL_LASH_ZONES.length-1
  const clampLash=n=>Math.max(0,Math.min(lastLash,n))
  const index=held?lashImpact.index:clampLash(Math.round(swingBeat))
  const pulse=held?0:Math.max(-.5,Math.min(.5,swingBeat-index))
  const zone=ARIA_AERIAL_LASH_ZONES[index]
  const otherZone=ARIA_AERIAL_LASH_ZONES[clampLash(index+Math.sign(pulse))]
  const blend=Math.max(0,Math.min(.5,(Math.abs(pulse)-.12)/.72))
  const band=lash==='low'?.45:aerialLash?ARIA_AERIAL_LASH_BANDS[zone]*(1-blend)+ARIA_AERIAL_LASH_BANDS[otherZone]*blend:.67
  const reactions=receiverImpacts(match)
  const receiverActive=receiverFxActive(match)
  if(ctx.canvas?.dataset){delete ctx.canvas.dataset.reviewPair;delete ctx.canvas.dataset.doubleImpact;delete ctx.canvas.dataset.comboCel;delete ctx.canvas.dataset.ladderCel;delete ctx.canvas.dataset.ladderKick;delete ctx.canvas.dataset.ladderOrb;delete ctx.canvas.dataset.ladderRadius;delete ctx.canvas.dataset.ladderReaction;delete ctx.canvas.dataset.overloadShell}
  const impactSequence=sequence?.variant===DOUBLE_IMPACT_ID?sequence:null
  const impactActor=impactSequence?match.players[impactSequence.fighter]:null
  const impactBase=impactActor?{x:impactActor.x,
    feet:FLOOR+(match.flatArena?0:deckOffset(impactActor.x))}:null
  const impactCel=impactSequence?doubleImpactCel(impactSequence.time,impactSequence.direction):null
  const paired=(impactCel&&drawDoubleImpactPair(ctx,impactCel,impactBase))||drawReviewPair(ctx,match.reviewArt)
  const reviewPaired=Boolean(!impactSequence&&paired)
  drawLadderCapture(ctx,match,'back',reducedMotion)
  const actors=[...match.players.entries()]
  if(match.practiceFlameLadder&&(!sequence||sequence.time<.78))actors.reverse()
  if(!paired)for(const [i,p] of actors){
    const strike=p.blueStrike??(match.practiceFlameLadder&&fighterKick(p)&&i===0?'heavy-kick':match.practiceBlueStrike)
    const struck=(match.hitBursts??[]).findLast(b=>b.source===i&&b.blueFire&&b.move===strike&&b.contact?.kind==='hit')
    // Pass the flame to the receiver at the point of contact. The age advances
    // during hit-stop too, so no bright origin hangs at the stopped fist.
    const flameScale=p.blueStrikeContact?.move===strike?struck?
      Math.max(0,1-struck.age/.085)**1.5:0:1
    const whiteCharge=i===(sequence?.fighter??-1)&&sequence?.variant==='charged' ||
      p.state==='aria-power-windup'&&p.strike?.powerSpec?.chargeScreen===true
    const targetHeight=lashTarget?fighterStandingHeight(match.fighters[sequence.target]):0
    const braidAim=lashTarget&&i===sequence.fighter ? {
      x:held?lashImpact.contact.x:lashTarget.x-p.facing*(aerialLash?targetHeight*.145*.44:8),
      y:held?lashImpact.contact.y:lashTarget.y+(match.flatArena?0:deckOffset(lashTarget.x))-targetHeight*band,
      reducedMotion,aerial:aerialLash,pulse,zone,index} : null
    const reaction=aerialLash&&lashImpact?.target===i&&lashImpact?.age<.156 ?
      ariaLashReaction(lashImpact.contact.zone,lashImpact.age,p.facing,reducedMotion):null
    const fighter=(match.fighters??['joziel','black'])[i]
    const celebration=p.state==='victory'?victoryMotion(fighter,p.frame,p.victoryVariant,reducedMotion):null
    if(celebration&&!isFightFinished(match)){
      // A round gesture cannot make the fighter disappear before returning to position.
      celebration.opacity=1
      celebration.cues.fade=0
    }
    const feet=p.y+(match.flatArena?0:deckOffset(p.x)), body=fighterStandingHeight(fighter)
    const superSource=(match.practiceSpiralSuper||sequence?.spiral||p.state==='spiral-laugh'&&sequence?.recipe.overload)&&fighter==='joziel'&&(!sequence||sequence.fighter===i)
    const ladderHook=sequence?.ladder&&sequence.fighter===i&&p.state==='melee-uppercut'
    const isSuperDraw=(superSource||ladderHook)&&['melee-uppercut','melee-air-kick','spiral-laugh'].includes(p.state)
    const sourceArt=isSuperDraw?{...p,risingBlueHook:p.state==='melee-uppercut',comboKnee:p.state==='melee-air-kick'}:p
    const drawActor=()=>{
      if(celebration){
        drawVictoryAccent(ctx,celebration,p.x,feet,body,p.facing,'rear',reducedMotion)
        ctx.save()
        ctx.globalAlpha*=celebration.opacity
        ctx.translate(p.x+celebration.offsetX,feet+celebration.offsetY)
        ctx.rotate(celebration.tilt*p.facing)
        if(celebration.upperShear)ctx.transform(1,0,celebration.upperShear,1,0,0)
        ctx.translate(-p.x,-feet)
      }
      const ladderFighter=match.practiceFlameLadder&&fighter==='joziel'
      const didCast=sequence?.ladder&&sequence.fighter===i&&drawLadderCast(ctx,p,feet,sequence,reducedMotion)
      const didKick=ladderFighter&&drawStockLadderKick(ctx,p,feet,sequence)
      const didReact=sequence?.ladder&&sequence.target===i&&fighter==='aria'&&drawStockLadderReaction(ctx,p,feet,sequence)
      if(!didReact&&!didKick&&!didCast&&!((fighter==='joziel'&&(match.jozielComboLab||p.comboKnee)||isSuperDraw)&&drawJozielComboArt(ctx,sourceArt,feet,flameScale,reducedMotion,isSuperDraw)))
        drawFighter(ctx,p.state==='spiral-laugh'?{...p,state:'victory',frame:.65}:p.state==='ladder-cast'?{...p,state:p.frame<.06?'charge':'double-jump',chargePose:3,frame:p.frame<.06?.1:.18+p.frame}:p.state==='ladder-plant'?{...p,state:'crouch',frame:.055+p.frame*.75}:p.state.startsWith('ladder-')?{...p,state:'melee-heavy-kick',frame:.26}:sequence?.recipe.overload&&sequence.fighter===i?{...p,hideStockCharge:true}:p,fighter,match.flatArena,compact,match.costumes?.[i],match.round,wear?.fighters?.[i],reducedMotion,braidAim,whiteCharge,reaction,sequence?.variant==='blue-inferno'&&sequence.fighter===i,p.blueShotMode??match.practiceBlueShot,strike,reactions[i],flameScale,celebration)
      if(didKick)drawStockKickFire(ctx,p,feet,sequence,reducedMotion)
      if(celebration){
        ctx.restore()
        drawVictoryAccent(ctx,celebration,p.x,feet,body,p.facing,'front',reducedMotion)
      }
    }
    if(cloud&&closing>0){
      ctx.save()
      ctx.globalAlpha=1-closing
      drawActor()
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
    } else drawActor()
  }
  drawLadderFlight(ctx,sequence,reducedMotion)
  drawLadderCapture(ctx,match,'front',reducedMotion)
  for(const [i,p] of match.players.entries()){
    if(match.fighters?.[i]==='lore')drawLoreBodyLight(ctx,p,p.y+(match.flatArena?0:deckOffset(p.x)),elapsed,reducedMotion)
  }
  const liveImpact=(match.powerEffects??[]).findLast(fx=>fx.hit&&fx.contact&&
    fx.presentation===DOUBLE_IMPACT_ID&&fx.cue.startsWith('double-impact-palm-'))
  if(liveImpact&&effects!=='off'){
    const fxFeet=FLOOR+(match.flatArena?0:deckOffset(liveImpact.sourceX))
    drawReviewGrabFire(ctx,{x:liveImpact.contact.x,y:liveImpact.contact.y,ground:fxFeet,age:liveImpact.age,
      impact:liveImpact.index+1,direction:liveImpact.direction},reducedMotion)
  }
  const grabFX=reviewPaired&&match.reviewArt?.flame
  const exitFX=match.reviewExitFire
  const reviewFire=grabFX?{...grabFX,source:match.reviewArt}:exitFX?{...exitFX,source:exitFX}:null
  if(ctx.canvas?.dataset)delete ctx.canvas.dataset.reviewFire
  if(reviewFire){
    const {source}=reviewFire, direction=source.direction
    const side=direction>0?'right':'left'
    const first=source.first===true
    const anchor=(reviewFire.priming?reviewHands.prime:reviewHands.impact)[first?'first':'second'][side]
    const x=source.x+(anchor[0]-(first?(direction>0?78:426):(direction>0?58:454)))*.58
    const y=FLOOR+(anchor[1]-316)*.58
    if(reviewFire.priming)drawSharedPalmFlame(ctx,x,y,reviewFire.age,.88,direction,reducedMotion)
    else {
      const age=Math.max(0,reviewFire.age),power=Math.max(0,1-age/.36)**1.34
      drawSharedFlameVolume(ctx,{x,y:Math.min(y,FLOOR-19),r:reviewFire.impact===2?32:22,age,power,d:direction,back:true,captured:false},reducedMotion)
    }
    if(ctx.canvas?.dataset)ctx.canvas.dataset.reviewFire=reviewFire.priming?'hand':String(reviewFire.impact)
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
    if(shot.layered){drawBlueShotFlight(ctx,shot,reducedMotion);continue}
    if(shot.blueFire){drawBlueProjectile(ctx,shot,elapsed,compact,reducedMotion);continue}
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
  drawBlueInferno(ctx,match,{front:true,compact,reducedMotion,deck:match.flatArena?null:deckOffset})
  for(const fx of match.blueShotFx??[])if(fx.kind!=='impact'||!receiverActive)drawBlueShotAftermath(ctx,fx,reducedMotion)
  for(const fx of reactions)if(fx){
    drawReceiverImpact(ctx,fx,reducedMotion)
    if(ctx.canvas?.dataset){
      if(fx.material==='flame')ctx.canvas.dataset.lastFlameContact=fx.move??fx.cue??'projectile'
      if(['bits','digital'].includes(fx.material))ctx.canvas.dataset.lastBinaryContact=fx.move??fx.cue??'projectile'
    }
  }
  for(const burst of match.binaryBursts??[])drawBinaryBurst(ctx,burst)
  for(const burst of match.hitBursts??[]){
    const signature=drawSignatureImpact(ctx,burst,{compact,reducedMotion,effects})
    if(!signature&&(!reactions[burst.target]||burst.blocked))drawContactSpark(ctx,burst,match,compact,reducedMotion)
    if(!reactions[burst.target]&&(burst.blueFire||match.practiceBlueStrike===burst.move)&&burst.contact?.kind==='hit')
      drawBlueStrikeImpact(ctx,burst.contact,burst.age,reducedMotion)
  }
  for(const burst of match.breakerBursts??[])drawBreakerSpark(ctx,burst,reducedMotion)
  drawPowerVfx(ctx,match,{compact,reducedMotion,feetOffset:match.flatArena?null:deckOffset})
  drawJozielOverloadFx(ctx,match,{drawCharge:drawFighterCharge,compact,reducedMotion,feetOffset:match.flatArena?null:deckOffset})
  drawLadderAftermath(ctx,match,reducedMotion)
  for(const fx of match.powerEffects??[])drawSignatureImpact(ctx,fx,{compact,reducedMotion,effects,power:true,timeline:'combat'})
  ctx.restore()
  if (drawn3d) {
    depth.draw(ctx,arena3d,stage,'front')
    if (cloud && closing>0) drawCloudClosing(ctx,frame)
  } else drawArenaLayers(ctx,layers.front,frame)
}

// Short, localized feedback: keep the contacting hands and boots visible.
function drawContactSpark(ctx,b,match,compact,reducedMotion){
  drawPairedContact(ctx,b.contact,b.age,b.duration,{compact,reducedMotion})
  if(b.contact?.kind==='block')return
  const t=Math.min(1,b.age/b.duration)
  const fade=(1-t)**1.85
  const {x,y}=b.contact??strikeSparkPoint(b,match.fighters?.[b.target])
  const radius=(b.blocked?8:7)+b.strength*(b.blocked?6:10)
  const push=b.direction||1
  const upper=b.move==='uppercut'
  ctx.save()
  ctx.translate(x,y)
  ctx.globalCompositeOperation='lighter'
  const glow=ctx.createRadialGradient(0,0,0,0,0,radius*(1+t*.35))
  glow.addColorStop(0,b.blocked?'rgba(215,241,255,.71)':'rgba(255,245,224,.80)')
  glow.addColorStop(.28,b.blocked?'rgba(132,191,242,.36)':'rgba(246,197,148,.30)')
  glow.addColorStop(1,'rgba(215,230,245,0)')
  ctx.globalAlpha=fade*(reducedMotion?.38:.74)
  ctx.fillStyle=glow
  ctx.fillRect(-radius*2,-radius*2,radius*4,radius*4)
  // A visible pinpoint before the colored halo fades. No full-screen flash.
  if(t<.48){
    ctx.globalAlpha=fade*(reducedMotion?.52:.94)
    ctx.fillStyle=b.blocked?'#ceeaff':'#fff2dc'
    ctx.beginPath()
    ctx.ellipse(0,0,b.blocked?1.8:2.3,b.blocked?2.1:1.6,upper?-.7:.25*push,0,2*Math.PI)
    ctx.fill()
  }
  if(!reducedMotion){
    ctx.globalAlpha=fade*(b.blocked?.76:.56)
    ctx.strokeStyle=b.blocked?'#a8dcfa':'#ffe6c7'
    ctx.lineWidth=b.blocked?1.25:1.05
    ctx.beginPath()
    if(b.blocked){
      const facing=push<0?Math.PI:0
      ctx.arc(0,0,radius*(.58+.60*t),facing-1.09,facing+1.09)
    }else {
      const count=compact?4:6
      for(let i=0;i<count;i++){
        const angle=(i/(count-1)-.5)*2
        const dx=Math.cos(angle)*push,dy=Math.sin(angle)-(upper?.8:0)
        const inner=radius*(.19+t*.79),outer=inner+radius*(.25+(i%3)*.14)
        ctx.moveTo(dx*inner,dy*inner)
        ctx.lineTo(dx*outer,dy*outer)
      }
    }
    ctx.stroke()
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
      (ctx,f)=>f.effects!=='off'&&drawDigitalSky(ctx,f)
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

function drawBridgeRope(ctx,{hasBackdrop,artX,artY,w,h,effects,elapsed,reducedMotion}) {
  if(!hasBackdrop)return
  const layer=bridgeForeground ??= picture('./arena-foreground.webp')
  if(!layer.complete||!layer.naturalWidth)return
  const night=effects==='night'
  const phase=elapsed%12
  const flashes=!reducedMotion&&effects&&effects!=='off'&&phase>10.6&&phase<10.73
  ctx.save()
  if(flashes){
    // Keep the lightning tint inside the original alpha, including thin cords.
    let lit=bridgeForegroundFlashes.get(night)
    if(!lit){
      lit=document.createElement('canvas')
      lit.width=layer.naturalWidth
      lit.height=layer.naturalHeight
      const brush=lit.getContext('2d')
      brush.filter=night?'brightness(.68)':'none'
      brush.drawImage(layer,0,0)
      brush.filter='none'
      brush.globalCompositeOperation='source-atop'
      brush.fillStyle='rgba(150,188,255,.22)'
      brush.fillRect(0,0,lit.width,lit.height)
      bridgeForegroundFlashes.set(night,lit)
    }
    ctx.drawImage(lit,artX,artY,w,h)
  }else{
    if(night)ctx.filter='brightness(.68)'
    // Same destination rectangle as the original bridge background.
    ctx.drawImage(layer,artX,artY,w,h)
  }
  ctx.restore()
}

function drawStudioSmokeLayer(ctx,f) {
  if(f.hasBackdrop&&f.effects!=='off')drawStudioAtmosphere(ctx,f.artX-Math.max(-f.w*.035,Math.min(f.w*.035,f.cameraPan*.12)),f.artY,f.w,f.h,f.reducedMotion?0:f.elapsed,'smoke',f.compact)
}

function drawStudioLightLayer(ctx,f) {
  if(f.hasBackdrop&&f.effects!=='off')drawStudioAtmosphere(ctx,f.artX,f.artY,f.w,f.h,f.reducedMotion?0:f.elapsed,'lights',f.compact)
}


export function ariaLashReaction(zone,age,facing,reducedMotion=false){
  const q=Math.max(0,Math.min(1,age/.156))
  const recoil=(1-q)**1.4*(reducedMotion?0:-facing)
  if(zone==='face')return {stem:'hurt-face',frame:age<.092?1:2,rotation:.13*recoil,pivot:.54}
  if(zone==='low')return {stem:'airhit',frame:age<.097?0:3,rotation:-.27*recoil,pivot:.68}
  return {stem:'hurt-body',frame:age<.092?1:2,rotation:-.14*recoil,pivot:.38}
}

export function powerTumbleRotation(p,reducedMotion=false){
  return !reducedMotion&&p.y<FLOOR-1&&Number.isFinite(p.powerTumbleAngle)?p.powerTumbleAngle:0
}

export function crossDrawX(p,fighter){
  return p.x+(fighter==='aria'&&['roll-forward','idle','ready'].includes(p.state)&&Math.abs(p.crossDrawOffset??0)>.25?p.crossDrawOffset:0)
}

function drawFighter(ctx,p,fighter,flatArena,compact,costume=fighter==='black'?100:0,round=1,wear=null,reducedMotion=false,braidAim=null,whiteCharge=false,lashReaction=null,blueInferno=false,practiceBlueShot=false,practiceBlueStrike=null,receiver=null,flameScale=1,celebration=null) {
  const presentedX=crossDrawX(p,fighter)
  if(presentedX!==p.x)p={...p,x:presentedX}
  const landing=presentAttackLanding(p,FLOOR)
  if(landing!==p){if(ctx.canvas?.dataset)ctx.canvas.dataset.lastAttackLanding=fighter+':'+p.state;p=landing}
  if(reducedMotion&&wear?.surfaceFlow<1)wear={...wear,surfaceFlow:1}
  if(p.airRecovery||p.state==='air-recovery-guard'){
    const deck=flatArena?0:deckOffset(p.x)
    if(drawRecovery(ctx,p,fighter,p.y+deck,FLOOR+deck,{costume,wear,costumeFrame,wearFrame:fighterWearOverlay,reducedMotion}))return
  }
  if(p.state==='melee-low-spin'){
    const image=lowSpinSheet(fighter)
    if(image.complete&&image.naturalWidth){
      const frame=strikeContactFrame('low-spin',p.frame)
      const left=p.facing<0
      const sx=frame*LOW_SPIN_CELL,sy=left?LOW_SPIN_CELL:0
      const tile=costumeFrame(image,frame+(left?4:0),sx,sy,costume,LOW_SPIN_CELL,fighter)
      const scale=fighterSpriteScale(fighter,'low-spin')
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
  const presentation=gestureArt(fighter,p,fighterStandingHeight(fighter))
  if(presentation){
    const {image,sx,sy,left,sole,sourceCell,size}=presentation
    const offset=flatArena?0:deckOffset(p.x)
    const top=p.y+offset-sole
    ctx.fillStyle='rgba(0,0,0,.35)'
    ctx.beginPath()
    ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
    ctx.fill()
    ctx.save()
    ctx.filter=fighterToneFilter(costume)
    ctx.drawImage(image,sx,sy,sourceCell,sourceCell,left,top,size,size)
    if(p.entryMouth)drawGestureMouth(ctx,fighter,presentation,p.entryMouth,left,top)
    ctx.restore()
    const marks=fighterWearOverlay(image,sx,sy,sourceCell,wear,fighter,p.facing,false)
    if(marks)ctx.drawImage(marks,left,top,size,size)
    const trace=ctx.canvas?.dataset
    if(trace)trace.presentationFrames=((trace.presentationFrames??'')+' '+[fighter,presentation.kind,presentation.side,presentation.variant,presentation.col,presentation.row].join(':')).trim()
    return
  }
  const approvedOffset=flatArena?0:deckOffset(p.x)
  if(drawApprovedAerial(ctx,p,fighter,p.y+approvedOffset,FLOOR+approvedOffset,costume,'jump',costumeFrame,fighterWearOverlay,wear)){
    ctx.fillStyle='rgba(0,0,0,.24)'
    ctx.beginPath();ctx.ellipse(p.x,FLOOR+approvedOffset,24,5,0,0,Math.PI*2);ctx.fill()
    return
  }
  const aerial=aerialPresentation(p,fighter,p.y<FLOOR-.25,reducedMotion)
  const tumble=powerTumbleRotation(p,reducedMotion)
  const rotation=tumble||lashReaction?.rotation||(aerial?.rotation??jumpFollowThrough(p,false,reducedMotion))
  if(fighter==='nayla'){
    drawNayla(ctx,p,p.y+(flatArena?0:deckOffset(p.x)),costume,costumeFrame,rotation,wear,celebration,aerial)
    return
  }
  const offset = flatArena ? 0 : deckOffset(p.x)
  const feetY = p.y + offset
  const aura=whiteCharge&&p.state==='aria-power-windup'?Math.min(.96,p.frame*3.4):p.state==='charge'?Math.min(1,.16+p.frame*5):p.state==='charge-release'?Math.max(0,1-p.frame/.33)*((p.releasePose??0)/6):0
  const chargeStrength=p.hideStockCharge?0:blueInferno?Math.min(1,aura*1.32):aura
  const chargeTime=blueInferno&&reducedMotion?0:p.frame
  if(fighter==='lore'){
    ctx.fillStyle='rgba(0,0,0,.35)'
    ctx.beginPath()
    ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
    ctx.fill()
    drawLore(ctx,p,feetY,costume,costumeFrame,rotation,round,wear,aerial)
    return
  }
  const isAria=fighter==='aria'

  const authoredReaction=lashReaction&&!isAria?lashReaction:null
  const side=jumpFacing(p)<0?'left':'right'
  const hookFrame=fighter==='joziel'&&practiceBlueStrike==='uppercut'&&p.state==='melee-uppercut'?risingHookPose(p.frame):null
  const hookAtlas=hookFrame?.stem===JOZIEL_HOOK_ATLAS?fighterSprite(JOZIEL_HOOK_ATLAS,side):null
  const hookPose=hookAtlas&&!hookAtlas.naturalWidth?
    (p.vy||p.y<FLOOR?{stem:'uppercut',cell:Math.min(hookFrame.cell,2)}:{stem:'crouch',cell:4}):hookFrame
  const victoryAtlas=celebration&&celebration.stem!=='victory'?fighterSprite(celebration.stem,side,isAria?'aria':'joziel'):null
  const usesVictoryAtlas=Boolean(victoryAtlas?.complete&&victoryAtlas.naturalWidth)
  const backKO=(p.state==='ko'||p.state.startsWith('ko-'))&&p.fall==='back'
  const backCell=backKO?koBackFrame(fighter,p.state,p.frame,p.koLandedFromAir):null
  const supineArt=backCell===5&&fighter==='joziel'?fighterSprite('ko-supine',side):null
  const useSupine=supineArt?.complete&&supineArt.naturalWidth===SPRITE_CELL
  const downArt=!backKO&&groundedFallArt(fighter,p)
  const groundedArt=downArt&&fighterSprite(downArt.stem,side,isAria?'aria':'joziel')
  const useGrounded=Boolean(groundedArt?.complete&&groundedArt.naturalWidth)
  const track=selectDirectionalTrack(isAria?'aria':fighter==='black'?'black':'joziel',p.state,{
    grounded:useGrounded?downArt:null,
    backKO:backKO?{stem:useSupine?'ko-supine':isAria?'backfall':'hurt-back',cell:0}:null,
    victory:usesVictoryAtlas?celebration:null,
    hook:hookPose,
    reaction:authoredReaction?{stem:authoredReaction.stem,cell:authoredReaction.frame}:null,
    aerial:aerial?{stem:aerial.stem,cell:aerial.frame}:null
  })
  const frames=p.facing > 0 && track.rightFrames || track.frames
  const atlas=fighterSprite(track.stem,side,isAria?'aria':'joziel')
  const ready=atlas.complete&&atlas.naturalWidth
  const img=ready?atlas:fighterSprite('idle',side,isAria?'aria':'joziel')
  const step=gaitFrame(p,fighter,frames.length,track.fps??13)
  const guarding=p.state.startsWith('guard-')
  const guardFrame=p.block>.085?2:p.block>0?3:p.frame<.065?0:1
  let clipFrame=frames[track.once ? Math.min(step,frames.length-1) : step%frames.length]
  if(isAria&&guarding){
    const braced=frames[frames.length-1]
    clipFrame=p.block>.09?braced:p.state==='guard-low'&&p.frame>.06?frames[1]:frames[0]
  }
  if(celebration)clipFrame=usesVictoryAtlas?celebration.cell:frames[celebration.fallbackCell??0]
  if(backKO)clipFrame=useSupine?0:backCell
  else if(p.state==='ko-fall')clipFrame=koContactFrame(p.state,p.frame,p.koLandedFromAir)
  if(isTimedNormal(p.state))clipFrame=frames[strikeContactFrame(p.state.slice(6),p.frame,frames.length,isAria?2:1)]
  if(isTimedDirectional(p.state))clipFrame=directionalContactFrame(fighter,p.state,p.frame,p.facing)
  if(p.state==='melee-uppercut')clipFrame=hookPose?.cell??strikeContactFrame('uppercut',p.frame)
  if(p.state==='melee-low-spin')clipFrame=strikeContactFrame('low-spin',p.frame)
  if(isAria&&(p.state==='shoot'||p.state==='aria-portal-cast'))clipFrame=ariaCastCell(p.frame)
  const layeredShot=practiceBlueShot&&(fighter==='joziel'||fighter==='black')&&p.state==='shoot'
  if(layeredShot)clipFrame=blueShotPose(p,feetY).cell
  if(p.state==='landing')clipFrame=landingKey(p.frame,fighter)
  const frame=isAria ? ((p.state.startsWith('charge')||p.state==='aria-power-windup') ? Math.round((p.chargePose??0)/2) : clipFrame) : guarding ? guardFrame : p.state.startsWith('charge') ? p.chargePose ?? 0 : clipFrame
  ctx.fillStyle='rgba(0,0,0,.35)'
  ctx.beginPath()
  ctx.ellipse(p.x,FLOOR+offset,26,5,0,0,Math.PI*2)
  ctx.fill()
  if(chargeStrength>0&&!isAria)drawFighterCharge(ctx,p.x,feetY,chargeTime,chargeStrength,false,compact)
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
  if(validFrame&&aerial&&ctx.canvas?.dataset){
    const trace=ctx.canvas.dataset
    trace.aerialFrames=((trace.aerialFrames??'')+' '+[fighter,aerial.phase,track.stem,cell,side].join(':')).trim()
  }
  const sx=cell%cols*w,sy=Math.floor(cell/cols)*h
  if(validFrame&&ctx.canvas?.dataset&&(p.state==='ko'||p.state.startsWith('ko-')||p.state.endsWith('-down')||useGrounded)){
    ctx.canvas.dataset.groundedFallPose=[fighter,p.state,track.stem,cell,side].join(':')
  }
  const scale=fighterSpriteScale(fighter,ready?(hookPose?.stem===JOZIEL_HOOK_ATLAS?'hook-launch':track.stem):'idle',side)
  const bodyWidth=SPRITE_CELL*scale.x
  const bodyHeight=SPRITE_CELL*scale.y
  const left=p.x-bodyWidth/2
  const top=feetY-scale.soleRow*scale.y
  const recolored=costumeFrame(img,cell,sx,sy,costume,SPRITE_CELL,fighter)
  const chargeTile=ready && (p.state.startsWith('charge')||whiteCharge&&p.state==='aria-power-windup'&&!reducedMotion) && frame===(isAria?3:6)
    ? animatedChargeHair(img,recolored,sx,sy,fighter,costume,side,p)
    : null
  if(rotation && ready){
    const pivotY=tumble?feetY-fighterStandingHeight(fighter)*.54
      :lashReaction?feetY-fighterStandingHeight(fighter)*lashReaction.pivot
      :aerial?.impact?feetY-fighterStandingHeight(fighter)*aerial.pivot
      :p.state==='landing'||p.state==='jump-prep'?feetY:top+bodyHeight/2
    ctx.save()
    ctx.translate(p.x,pivotY)
    ctx.rotate(rotation)
    ctx.translate(-p.x,-pivotY)
  }
  const braid=(isAria&&(p.state==='melee-braid'||p.portal))
    ? ariaBraidRoot(validFrame?track.stem:'idle',cell,side,left,top,scale) : null
  const braidDirection=side==='right'?1:-1
  if(braid&&!braid.front)drawAriaBraid(ctx,braid,braidDirection,p.frame,p.portal,braidAim)
  if(validFrame&&hookPose?.stem===JOZIEL_HOOK_ATLAS)drawHookFlameWake(ctx,p,feetY,cell,reducedMotion,flameScale)
  const composed=chargeTile??recolored
  const phased=isAria&&!reducedMotion&&Number.isFinite(p.reboteVisibility)&&p.reboteVisibility<1
  if(phased){ctx.save();ctx.globalAlpha*=p.reboteVisibility}
  if(!drawDigitalHitSprite(ctx,composed??img,composed?0:sx,composed?0:sy,
    composed?composed.width:w,composed?composed.height:h,left,top,bodyWidth,bodyHeight,receiver,reducedMotion)){
    if(composed)ctx.drawImage(composed,left,top,bodyWidth,bodyHeight)
    else ctx.drawImage(img,sx,sy,w,h,left,top,bodyWidth,bodyHeight)
  }
  const marks=fighterWearOverlay(img,sx,sy,w,wear,fighter,side==='left'?-1:1,!aerial?.roll&&p.state!=='double-jump')
  if(marks)ctx.drawImage(marks,left,top,bodyWidth,bodyHeight)
  if(phased)ctx.restore()
  if(braid&&braid.front)drawAriaBraid(ctx,braid,braidDirection,p.frame,p.portal,braidAim)
  if(rotation && ready)ctx.restore()
  if(layeredShot&&ready)drawBlueShotCharge(ctx,p,feetY,reducedMotion,practiceBlueShot==='impulse')
  if(ready&&fighter==='joziel'&&practiceBlueStrike&&p.state==='melee-'+practiceBlueStrike&&hookPose?.stem!=='crouch')
    drawBlueStrikeFire(ctx,p,feetY,practiceBlueStrike,frame,reducedMotion,hookPose?.stem,flameScale)
  if(p.state==='idle-flame' && ready)drawIdleFlame(ctx,p,feetY)
  if(isAria){
    const handX=p.x+38*p.facing,handY=feetY-73
    if(aura>0){
      drawBinaryField(ctx,p.x,feetY,whiteCharge&&reducedMotion?0:p.frame,aura*(whiteCharge&&reducedMotion?.55:1),compact)
      if(!whiteCharge)drawBinaryOrb(ctx,handX,handY,p.frame,aura*.78)
    }
    if(p.state==='shoot'&&p.binaryShot){
      const extended=clipFrame===2
      drawBinaryOrb(ctx,p.x+(extended?ARIA_SHOT_REACH:14)*p.facing,
        feetY-(extended?ARIA_SHOT_HEIGHT:91),p.frame,Math.min(1,.26+p.frame/ARIA_SHOT_WINDUP))
    }
  }else if(chargeStrength>0)drawFighterCharge(ctx,p.x,feetY,chargeTime,chargeStrength,true,compact)
  if (p.state.startsWith('hurt') && p.frame<.14 && !p.meleeImpact && !receiver) {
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

// A contact fan at the push, rather than a flash over the whole screen.
function drawBreakerSpark(ctx,burst,reducedMotion){
  if(burst.type==='guard-cross'){
    const life=.19
    if(burst.age>=life)return
    const t=burst.age/life
    ctx.save()
    const x=burst.x+(reducedMotion?0:burst.direction*37*t)
    const y=burst.feet-43
    ctx.globalCompositeOperation='screen'
    ctx.globalAlpha=(1-t)*(reducedMotion?.42:.86)
    const glow=ctx.createRadialGradient(x,y,0,x,y,29)
    glow.addColorStop(0,'#e7fbff')
    glow.addColorStop(.48,'#4cbffa99')
    glow.addColorStop(1,'#4cbffa00')
    ctx.fillStyle=glow
    ctx.fillRect(x-29,y-29,58,58)
    ctx.restore()
    return
  }
  const t=Math.min(1,burst.age/.34)
  const d=Math.sign(burst.direction)||1
  const r=(reducedMotion?37:23+79*t)
  ctx.save()
  ctx.translate(burst.x,burst.feet-94)
  ctx.scale(d,1)
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha=(1-t)**1.5
  if(burst.type==='breaker'){
    // Rechazo is a short directional pulse from the extended hand, not a
    // second full-body combo-breaker flash. Keep low-motion art stationary.
    const travel=reducedMotion?8:5+46*t
    const length=reducedMotion?39:42+28*t
    const thrust=ctx.createLinearGradient(-22,0,travel+length,0)
    thrust.addColorStop(0,'#ffb96400')
    thrust.addColorStop(.22,'#ffdb8e92')
    thrust.addColorStop(.64,'#fff8cdec')
    thrust.addColorStop(1,'#ffc26000')
    ctx.strokeStyle=thrust
    ctx.lineCap='round'
    for(let i=-1;i<=1;i++){
      const y=i*(9+12*t)
      ctx.lineWidth=i===0?6:2.6
      ctx.beginPath()
      ctx.moveTo(-22+i*i*8,y*.32)
      ctx.quadraticCurveTo(travel,y*.58,travel+length-i*i*13,y)
      ctx.stroke()
    }
    const wake=ctx.createRadialGradient(travel*.55,0,1,travel*.55,0,reducedMotion?27:33+29*t)
    wake.addColorStop(0,'#fff8cb')
    wake.addColorStop(.26,'#ffd179ac')
    wake.addColorStop(1,'#ffba5300')
    ctx.fillStyle=wake
    ctx.fillRect(-58,-62,161,124)
    ctx.restore()
    return
  }
  const light=ctx.createRadialGradient(6,0,2,6,0,r)
  light.addColorStop(0,'#f6ffff')
  light.addColorStop(.28,'#8bf6ffc5')
  light.addColorStop(1,'#4d9dff00')
  ctx.fillStyle=light
  ctx.fillRect(6-r,-r,r*2,r*2)
  for(let i=0;i<3;i++){
    ctx.strokeStyle=i===0?'#e8ffff':'#89d9ff'
    ctx.lineWidth=3.7-i*.85
    ctx.beginPath()
    ctx.ellipse(12+r*(.25+i*.22),0,r*(.63-i*.06),r*(.72-i*.08),0,-1.10,1.10)
    ctx.stroke()
  }
  ctx.restore()
}

function gradedSpriteFrame(img,cell,sx,sy,tone,sourceCell=SPRITE_CELL,fighter){
  const key=img.src+':'+cell+':'+tone+':'+sourceCell+':'+fighter
  let frame=gradedFrames.get(key)
  if(frame){
    gradedFrames.delete(key)
    gradedFrames.set(key,frame)
    return frame
  }
  frame=document.createElement('canvas')
  frame.width=frame.height=sourceCell
  const brush=frame.getContext('2d',{willReadFrequently:true})
  brush.filter=fighterToneFilter(tone)
  brush.drawImage(img,sx,sy,sourceCell,sourceCell,0,0,sourceCell,sourceCell)
  // Keep costume tint, source alpha and all animation geometry. Wear is drawn later.
  try{
    const pixels=brush.getImageData(0,0,sourceCell,sourceCell)
    refineSpritePixels(pixels.data,sourceCell,sourceCell,fighter)
    brush.putImageData(pixels,0,0)
  }catch { /* If readback is blocked, the original tinted sprite still renders. */ }
  while(tilePixels+sourceCell*sourceCell>SPRITE_TILE_BUDGET&&gradedFrames.size){
    const [oldKey,oldFrame]=gradedFrames.entries().next().value
    tilePixels-=oldFrame.width*oldFrame.height
    gradedFrames.delete(oldKey)
  }
  tilePixels+=sourceCell*sourceCell
  gradedFrames.set(key,frame)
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
