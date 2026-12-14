import {ARIA_TRIPLE_REBOTE,tripleReboteRoom,initTripleRebote,steerTripleRebote,tripleReboteStrikeReady} from './aria-triple-rebote.mjs'
import {ROUND_RISE_DURATION,ROUND_RISE_READY,roundRiseFrame} from './round-rise.mjs'
import {JOZIEL_OVERLOAD,steerOverload,overloadProfile} from './joziel-overload.mjs?v=fuego-sobrecarga-fluida-1'
import {JOZIEL_FLAME_LADDER,initLadder,advanceLadder,captureLadderTarget,updateLadderCapture} from './joziel-ladder.mjs'
import {JOZIEL_SPIRAL_SUPER,startSpiralSuper,steerSpiralSuper} from './joziel-spiral-super.mjs'
import {startKnee,kneeTravel} from './joziel-combo.mjs'
import {DOUBLE_IMPACT_ID,JOZIEL_DOUBLE_IMPACT,doubleImpactEligible,doubleImpactContact} from './joziel-double-impact.mjs'
import {AIR_RECOVERY_WINDOW,AIR_RECOVERY_DURATION,canAirRecover} from './air-recovery.mjs'
export {canAirRecover} from './air-recovery.mjs'
import {VICTORY_BANNER_AT} from './victory-motion.mjs?v=flama-20261212-r2'
import {NAYLA_THROW_RELEASE,NAYLA_THROW_DURATION,naylaThrowHand} from './nayla-throw.mjs?v=flama-20261212-r2'
import {JOZIEL_HOOK_TAKEOFF,JOZIEL_HOOK_HIT,JOZIEL_HOOK_DURATION,JOZIEL_HOOK_LIFT,hookRushDistance} from './joziel-rising-hook.mjs?v=3'
import {BLUE_SHOT_RELEASE,blueShotPose} from './joziel-shot-pose.mjs?v=flama-20261212-r2'
import {buildImpactContact,poseSnapshot,powerImpactProfile} from './impact-contract.mjs?v=flama-20261212-r2'
import {ariaPortalArc} from './aria-braid.mjs'
import {ENERGY_PER_CAPSULE,POWER_COST,powerComboFor} from './power-combos.mjs'
export {ENERGY_CAPSULES,ENERGY_PER_CAPSULE,POWER_COST} from './power-combos.mjs'
import {KO_SETTLE_TIME} from './ko-motion.mjs?v=flama-20261212-r2'
import {authoredMeleeContact,authoredMeleeReach,meleeApproach,meleeOverlapsVertically} from './melee-contact.mjs?v=flama-20261212-r2'
import {JUMP_PREP_TIME, JUMP_IMPULSE, SHORT_HOP_IMPULSE, LANDING_TIME, LANDING_MOVING_TIME} from './jump-motion.mjs?v=fuego-duelo-completo-1'

export const ROUND_SECONDS = 99
export const WORLD_WIDTH = 1200
export const FLOOR = 380
export const NAYLA_FLASH_COST = 25
const PROJECTILE_COOLDOWN = .95
export const hasFreeProjectile = (fighter,shots,index) => !(fighter.projectileCooldown>0)&&!shots.some(shot=>shot.owner===index)
export const LORE_IMBUE_COST = ENERGY_PER_CAPSULE
export const LORE_IMBUE_TIME = 4.25
export const LORE_IMBUE_HITS = 2
export const LORE_IMBUE_DAMAGE = 3
const LORE_IMBUE_LIMBS = {
  jab:'hand','crouch-jab':'hand','heavy-punch':'hand',uppercut:'hand','air-punch':'hand',counter:'hand',
  'light-kick':'foot','heavy-kick':'foot',sweep:'foot','low-spin':'foot',spin:'foot','air-kick':'knee',
}
export const canStartLoreImbue = p => p.hp>0 && p.energy>=LORE_IMBUE_COST && p.y===FLOOR &&
  !(p.loreImbueTime>0) && !p.hurt && !p.block && !p.downed && !p.swing &&
  !p.guardCross && !(p.breakerAction>0) && !(p.breakerRecoil>0) && !(p.evadeTime>0) &&
  !(p.slide>0) && !p.portal && p.state!=='jump-prep'
export const BREAKER_COST = ENERGY_PER_CAPSULE
export const COMBO_BREAKER_COST = ENERGY_PER_CAPSULE
export const GUARD_CROSS_COST = ENERGY_PER_CAPSULE
const GUARD_CROSS_TIME = .17
const GUARD_CROSS_CLEARANCE = 56
const COMBO_BREAKER_COOLDOWN = 1.3
const COMBO_BREAKER_REACH = 145
const COMBO_BREAKER_INVULNERABILITY = .10
const BREAKER_REACH = 106
const BREAKER_RECOVERY = .36
const BREAKER_COOLDOWN = .90
const BREAKER_RECOIL = .26
const GUARD_PUSH_SPEED = 625
const COMBO_PUSH_SPEED = 460
const GUARD_THRUST_HOLD = .105
const ROLL_TIME = .36
const ROLL_RECOVERY = .10
const ROLL_COOLDOWN = .72
export const ARIA_SHOT_WINDUP = .23
export const ARIA_SHOT_REACH = 59
export const ARIA_SHOT_HEIGHT = 106
const COMBO_WINDOW = .85
const CHAIN_HIT_LIMIT = 4
const CHAIN_INPUT_TIME = .20
const CHAIN_CANCEL_TIME = .23
const PURSUIT_INPUT_TIME = .22
export const STRIKES={
  braid:{duration:.43,windup:.15,reach:166,damage:12,zone:'body'},
  uppercut:{duration:.42,windup:.17,reach:85,damage:15,zone:'face'},
  combo:{duration:.65,windup:.10,reach:118,damage:7,zone:'body',beats:[.10,.21,.42]},
  counter:{duration:.36,windup:.14,reach:95,damage:14,zone:'body'},
  throw:{duration:.52,windup:.30,reach:78,damage:16,zone:'body',throw:true},
  'crouch-jab':{duration:.35,windup:.14,reach:81,damage:8,zone:'low'},
  sweep:{duration:.48,windup:.20,reach:110,damage:10,zone:'low'},
  'low-spin':{duration:.60,windup:.26,reach:119,damage:14,zone:'low',knockdown:true,groundOnly:true},
  spin:{duration:.59,windup:.28,reach:117,damage:16,zone:'body'},
  'air-punch':{duration:.34,windup:.13,reach:84,damage:9,zone:'body'},
  'air-kick':{duration:.44,windup:.18,reach:112,damage:13,zone:'body'},
  jab:{duration:.36,windup:.13,reach:79,damage:9,zone:'body'},
  'heavy-punch':{duration:.5,windup:.22,reach:100,damage:15,zone:'face'},
  'light-kick':{duration:.42,windup:.17,reach:108,damage:10,zone:'low'},
  'heavy-kick':{duration:.57,windup:.25,reach:115,damage:17,zone:'face'}
}
// Routes use timed button presses and open only after an unblocked hit.
const CHAIN_ROUTES={
  jab:['light-kick','heavy-punch','heavy-kick','uppercut'],
  'light-kick':['jab','heavy-punch','heavy-kick','uppercut'],
  'heavy-punch':['jab','light-kick','heavy-kick','uppercut'],
  'heavy-kick':['jab','light-kick','heavy-punch','uppercut'],
  uppercut:[],
  'air-punch':['air-kick'],
  'air-kick':['air-punch']
}
const JUGGLE_LIMIT=3
const isJoziel = fighter => fighter === 'joziel' || fighter === 'black'
const liveBlueStrikes=new Set(['jab','uppercut','heavy-punch','heavy-kick'])
function armBlueStrike(match,p,index,move){
  const active=match.fighters?.[index]==='joziel'&&
    ((match.livePowers&&liveBlueStrikes.has(move))||match.practiceBlueStrike===move||(match.jozielComboLab&&['jab','heavy-punch'].includes(move)))
  p.comboKnee=false
  p.blueStrike=active?move:null
  p.risingBlueHook=p.blueStrike==='uppercut'
  p.blueStrikeContact=null
  return p.risingBlueHook?{...STRIKES[move],windup:JOZIEL_HOOK_HIT,duration:JOZIEL_HOOK_DURATION}:STRIKES[move]
}
function keepBluePose(p,state){
  if(p.blueStrike&&state!=='melee-'+p.blueStrike){
    p.blueStrike=null
    p.risingBlueHook=false
    p.blueStrikeContact=null
  }
  if(p.blueShotMode&&state!=='shoot')p.blueShotMode=null
}
export const hasFullFightKit = fighter => isJoziel(fighter)||fighter==='aria'||fighter==='nayla'||fighter==='lore'
export const canStartEvade = (fighter,character) => hasFullFightKit(character)&&fighter.y===FLOOR&&!(fighter.evadeCooldown>0)
const isAirStrike = move => move === 'air-punch' || move === 'air-kick'
const isJuggle = target => target.downed && (target.y < FLOOR || target.vy < 0)
const isComboRecoil = target => target.hurt > 0 || isJuggle(target)
// One shared legal-window query for controls, opponents and engine. A
// deliberate combo escape is not a generic reversal after a single hit.
export function availableBreaker(fighter, opponent){
  if(fighter.comboTrainingLock||fighter.hp<=0||opponent.hp<=0||fighter.portal||opponent.portal||
    fighter.breakerCooldown>0||fighter.breakerAction>0||fighter.breakerRecoil>0)return null
  const dx=opponent.x-fighter.x
  if(!fighter.comboBreakerUsed&&fighter.energy>=COMBO_BREAKER_COST
    && opponent.combo?.hits>=2&&opponent.combo.age<COMBO_WINDOW&&fighter.meleeImpact
    && (fighter.hurt>0||isJuggle(fighter))
    && !fighter.finalKO&&Math.abs(dx)<=COMBO_BREAKER_REACH&&Math.abs(opponent.y-fighter.y)<=110)return 'combo-breaker'
  if(fighter.energy>=BREAKER_COST&&!fighter.hurt&&!fighter.downed&&!opponent.downed
    &&fighter.y===FLOOR&&opponent.y===FLOOR&&dx*fighter.facing>0&&Math.abs(dx)<=BREAKER_REACH){
    if(fighter.block>0&&fighter.blockedMelee)return 'breaker'
    const strike=opponent.strike
    // Joziel's charged grab advertises an opening before its first active frame.
    if(strike?.powerSpec?.guardRejectBeforeContact&&strike.target===fighter&&!fighter.swing&&!fighter.guardCross&&
      !(fighter.evadeTime>0)&&opponent.frame>=.085&&
      opponent.swing>strike.stats.duration-strike.stats.windup)return 'breaker'
  }
  return null
}
// The paid cross is a guard cancel, not the free neutral roll. It needs a
// recent real melee block, room behind the rival and their attack recovery.
export function availableGuardCross(fighter,opponent,character){
  if(!canStartEvade(fighter,character)||fighter.energy<GUARD_CROSS_COST||fighter.hp<=0||
    opponent.hp<=0||fighter.hurt>0||fighter.downed||opponent.downed||fighter.portal||
    opponent.portal||fighter.breakerAction>0||fighter.breakerRecoil>0||fighter.guardCross||
    !(fighter.block>0)||!fighter.blockedMelee||opponent.y!==FLOOR||!(opponent.swing>0))return false
  const dx=(opponent.x-fighter.x)*fighter.facing
  const end=opponent.x+fighter.facing*GUARD_CROSS_CLEARANCE
  return dx>0&&dx<=BREAKER_REACH&&end>=WALK_EDGE&&end<=WORLD_WIDTH-WALK_EDGE
}
const airStrike = strike => strike?.endsWith('kick') ? 'air-kick' : 'air-punch'

function clearCancel(fighter) {
  fighter.cancelTime=0
  fighter.cancelFrom=null
  fighter.chainBufferTime=0
  fighter.jumpBufferTime=0
}

export function canPursue(attacker, target) {
  return attacker.cancelFrom==='uppercut' && attacker.cancelTime>0 &&
    !attacker.strike && attacker.y===FLOOR && isJuggle(target) &&
    (target.x-attacker.x)*attacker.facing>0 &&
    Math.abs(target.x-attacker.x) < STRIKES['air-kick'].reach
}

function canReachFollowup(attacker, target, move) {
  return isComboRecoil(target) &&
    (!isAirStrike(move) || attacker.y < FLOOR) &&
    (target.x - attacker.x) * attacker.facing > 0 &&
    Math.abs(target.x - attacker.x) < STRIKES[move].reach + 16 &&
    Math.abs(target.y - attacker.y) < 82 && (target.juggleHits ?? 0) < JUGGLE_LIMIT
}

// Uses the same opening for the physical input and the PC opponent.
export function canFlameKneeFollowup(p,other){
  const gap=(other.x-p.x)*p.facing
  return Boolean(p.risingBlueHook&&p.cancelFrom==='uppercut'&&p.cancelTime>0&&p.frame>=.42&&
    !p.strike&&!p.hurt&&!p.downed&&p.hp>0&&p.y<FLOOR&&other.hp>0&&
    isJuggle(other)&&!other.airRecovery&&gap>28&&gap<134)
}

export function availableFollowups(attacker, target) {
  if (!attacker.swing || attacker.strike || !(attacker.cancelTime > 0)) return []
  return (CHAIN_ROUTES[attacker.cancelFrom] ?? []).filter(move => canReachFollowup(attacker, target, move))
}

export function selectedStrike(command,airborne,fullKit){
  const basic=Object.hasOwn(STRIKES,command.strike)?command.strike:'jab'
  if(fullKit&&airborne)return basic.endsWith('kick')?'air-kick':'air-punch'
  if(fullKit&&command.charge&&basic==='heavy-punch')return 'throw'
  if(fullKit&&command.charge&&basic==='heavy-kick')return 'combo'
  if(command.down&&basic==='heavy-punch')return 'uppercut'
  if(fullKit&&command.down)return {'jab':'crouch-jab','light-kick':'sweep','heavy-kick':'low-spin'}[basic]??basic
  return basic
}

export const DOUBLE_JUMP_IMPULSE = 520
export const WALK_EDGE = 46
const PROJECTILE_HEIGHT = 73
const NAYLA_FLASH_WINDUP = .82
export const deckOffset = x => -47 * ((x-600)/490)**2
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const avoidingContact = fighter => fighter.evadeTime > (fighter.evadeChord?ROLL_RECOVERY:.08)
const crossing = fighter => fighter.guardCross || fighter.evadeChord && avoidingContact(fighter) && fighter.evadeMove===fighter.evadeFacing

function fighter(x, facing) {
  return { combo:{hits:0,damage:0,age:0}, x, y: FLOOR, vy: 0, facing, hp: 100, energy: 35, comboBreakerUsed: false, powerCooldown: 0, swing: 0, fireBuffer: 0, slideBuffer: 0, hurt: 0, recovery: 0, downed: false, knockback: 0, block: 0, wins: 0, state: 'idle', frame: 0 }
}

export const DEFAULT_MATCH_ROUNDS = 3
export const ROUND_RESET_GAP = 204
export const ROUND_RESET_WALK_SPEED = 102
export const ROUND_RESET_MARGIN = WALK_EDGE+132
const ROUND_WINNER_STEP = 48
const ROUND_RECOVERY_BEAT = .10
const ROUND_PLANT_BEAT = .14

export function createMatch(seconds = ROUND_SECONDS, arena = 'bridge', exhibition = false, roundLimit = DEFAULT_MATCH_ROUNDS, showcaseMeter = false) {
  const flatArena = arena !== 'bridge'
  const limit=Number.isInteger(roundLimit)?clamp(roundLimit,1,6):DEFAULT_MATCH_ROUNDS
  return { players: [fighter(420, 1), fighter(780, -1)], seconds, arena, flatArena, exhibition, showcaseMeter:exhibition&&showcaseMeter, roundLimit:limit, winsToFinish:Math.floor(limit/2)+1, time: seconds, round: 1, roundResults: [], result: null, ending: 0, intermission: 0, roundReady: false, resetPositions: null, resetWalkAt: 0, resetSettle: 0, impacts: 0, shots: [], binaryBursts: [], hitStop: 0, hitBursts: [] }
}

function decidedAfterRound(match, winner=null){
  const score=match.players.map((player,i)=>player.wins+Number(i===winner))
  if(match.roundLimit!==null && match.roundLimit!==undefined){
    const remaining=match.roundLimit-match.round
    return remaining<=0||Math.abs(score[0]-score[1])>remaining
  }
  return Math.max(...score)>=(match.winsToFinish??2)
}

export function isFightFinished(match) {
  return match.result!==null&&decidedAfterRound(match)
}

export function matchChampion(match){
  if(!isFightFinished(match))return null
  const [a,b]=match.players
  return a.wins===b.wins?'draw':Number(b.wins>a.wins)
}

export function nextRound(match) {
  const fresh = createMatch(match.seconds,match.arena,match.exhibition,match.roundLimit,match.showcaseMeter)
  fresh.fighters = match.fighters
  fresh.costumes = match.costumes
  if(match.livePowers)fresh.livePowers=true
  fresh.jozielPower=match.jozielPower
  fresh.jozielPowerTurn=match.jozielPowerTurn?.slice()
  if (isFightFinished(match)) return fresh
  fresh.round = match.round + 1
  fresh.roundResults = [...match.roundResults]
  fresh.players.forEach((p, i) => {
    p.wins = match.players[i].wins
    if (match.resetPositions) {
      p.x = match.resetPositions[i]
      p.facing = match.resetPositions[i] <= match.resetPositions[1-i] ? 1 : -1
    }
  })
  return fresh
}

// Preserve which side each fighter ended on. Give a winner a small backward
// walk, then share only the extra distance needed for a clean next-round start.
function roundRetreatPositions(players,result){
  const targets=players.map(p=>p.x)
  const left=targets[0]<=targets[1]?0:1
  const right=1-left
  if((result===0||result===1)&&targets[right]-targets[left]<550
    && targets[result]>=ROUND_RESET_MARGIN&&targets[result]<=WORLD_WIDTH-ROUND_RESET_MARGIN){
    targets[result]+=result===left?-ROUND_WINNER_STEP:ROUND_WINNER_STEP
  }
  // Clear the near-wall strip even if one fighter went down right at the edge.
  // Only shift to the central safe zone as much as the pair actually needs.
  const far= WORLD_WIDTH-ROUND_RESET_MARGIN
  targets[left]=clamp(targets[left],ROUND_RESET_MARGIN,far)
  targets[right]=clamp(targets[right],ROUND_RESET_MARGIN,far)
  if(targets[right]-targets[left]<ROUND_RESET_GAP){
    const half=ROUND_RESET_GAP/2
    const center=clamp((targets[left]+targets[right])/2,ROUND_RESET_MARGIN+half,far-half)
    targets[left]=center-half
    targets[right]=center+half
  }
  return targets
}

function victoryFighter(fighter){
  return fighter==='aria'||isJoziel(fighter)||fighter==='nayla'||fighter==='lore'
}

function advanceRoundIntermission(match,dt){
  match.intermission+=dt
  for(const [i,p] of match.players.entries()){
    if(!p.downed||match.intermission<.43)continue
    // Once grounded, the knockout voice can finish before the get-up starts.
    // Do not delay landing or use audio state to alter the physical fall.
    const hold=p.y===FLOOR&&p.vy>=0&&p.state.endsWith('-down')&&
      p.roundRiseElapsed===undefined&&i!==match.result&&match.canBeginRoundRise?.(i)===false
    if(!hold)advanceFall(p,dt,true,match.fighters?.[i])
  }
  const winner=match.players[match.result]
  if(winner&&victoryFighter(match.fighters?.[match.result])&&!match.resetPositions){
    if(winner.downed)return
    if(winner.y<FLOOR){advanceBreakerGravity(winner,dt);return}
    setPose(winner,'victory',dt)
    if(winner.frame<VICTORY_BANNER_AT)return
  }
  if(match.intermission<.55||match.players.some(p=>p.downed))return
  if(!match.resetPositions){
    match.resetPositions=roundRetreatPositions(match.players,match.result)
    for(const p of match.players)p.gaitDistance=0
    match.resetWalkAt=match.intermission+ROUND_RECOVERY_BEAT
  }
  if(match.intermission<match.resetWalkAt)return
  const move=ROUND_RESET_WALK_SPEED*dt
  const left=match.resetPositions[0]<=match.resetPositions[1]?0:1
  let stepped=false
  match.players.forEach((p,i)=>{
    const destination=match.resetPositions[i]
    const distance=destination-p.x
    const facing=i===left?1:-1
    const previousX=p.x, previousState=p.state, previousFacing=p.facing
    p.facing=facing
    if(Math.abs(distance)>1e-8&&move>0){
      p.x=Math.abs(distance)<=move?destination:p.x+Math.sign(distance)*move
      setPose(p,distance*facing>0?'walk':'backstep',dt)
      stepped=true
    }else{
      if(Math.abs(distance)<=1e-8)p.x=destination
      setPose(p,'idle',dt)
    }
    updateGroundGait(p,previousX,previousState,previousFacing)
  })
  // Use the moving cel through the final step. Settle only after both
  // fighters have switched to a planted idle, not while they still advance.
  if(!stepped&&match.players.every((p,i)=>p.x===match.resetPositions[i])){
    match.resetSettle+=dt
    match.roundReady=match.resetSettle>=ROUND_PLANT_BEAT
  }
}

// Preserve the cinematic rehearsal and full confirmed sequence. The live
// grab needs a shorter opening like Joziel's: .24 s charge + .09 s reach.
const LIVE_ARIA_GRAB={...powerComboFor('aria','charged'),windup:.24,grabContact:.09,grabDuration:.35}
const EXHIBITION_JOZIEL_POWERS=[JOZIEL_FLAME_LADDER,JOZIEL_SPIRAL_SUPER,JOZIEL_OVERLOAD]
const explicitPowerVariant=variant=>variant==='simple'||variant==='charged'?variant:undefined
function selectedPower(match,index,variant){
  const character=match.fighters?.[index]
  if(character==='joziel'&&match.practiceJozielOverload===true)return JOZIEL_OVERLOAD
  if(character==='joziel'&&match.practiceFlameLadder===true)return JOZIEL_FLAME_LADDER
  if(character==='joziel'&&match.practiceSpiralSuper===true)return JOZIEL_SPIRAL_SUPER
  const requested=match.livePowers?explicitPowerVariant(variant):undefined
  if(character==='joziel'&&match.livePowers&&requested!=='simple'){
    if(match.jozielPower===DOUBLE_IMPACT_ID)return doubleImpactEligible(match,index)?JOZIEL_DOUBLE_IMPACT:null
    if(match.exhibition&&match.jozielPower==='auto')return EXHIBITION_JOZIEL_POWERS[(match.jozielPowerTurn?.[index]??0)%EXHIBITION_JOZIEL_POWERS.length]
    const chosen={spiral:JOZIEL_SPIRAL_SUPER,ladder:JOZIEL_FLAME_LADDER,overload:JOZIEL_OVERLOAD}[match.jozielPower]
    if(chosen)return chosen
  }
  if(character==='aria'&&match.livePowers&&variant==='triple-rebote')return ARIA_TRIPLE_REBOTE
  const aria=match.practiceAriaVariant??requested
  const joziel=match.practiceJozielVariant??requested??(match.livePowers?'charged':undefined)
  if(match.livePowers&&character==='aria'&&aria==='charged'&&!match.practiceAriaVariant)return LIVE_ARIA_GRAB
  return powerComboFor(character,aria,joziel)
}
export function canStartPower(match,index,variant){
  const fighter=match.players?.[index], target=match.players?.[1-index]
  const recipe=selectedPower(match,index,variant)
  if(!recipe||!STRIKES[recipe.starter]||!fighter||!target||match.result!==null||match.ending>0||
    match.powerSequence||match.time<=0||fighter.energy<POWER_COST||fighter.powerCooldown>0||
    fighter.hp<=0||target.hp<=0||fighter.y!==FLOOR||target.y!==FLOOR||
    fighter.downed||target.downed||fighter.hurt>0||fighter.block>0||fighter.swing>0||
    fighter.evadeTime>0||fighter.guardCross||fighter.breakerRecoil>0||fighter.breakerAction>0||fighter.slide>0||
    fighter.portal||target.portal||fighter.state==='jump-prep')return false
  if(recipe===ARIA_TRIPLE_REBOTE&&!tripleReboteRoom(fighter,target,WALK_EDGE,WORLD_WIDTH))return false
  const distance=Math.abs(target.x-fighter.x)
  return distance>0&&distance<=recipe.reach
}

function clearForPower(p){
  p.strike=null
  p.swing=0
  p.powerTumble=null
  p.powerTumbleAngle=0
  p.hurt=0
  p.block=0
  p.downed=false
  p.recovery=0
  p.knockback=0
  p.fireBuffer=0
  p.bufferedBlueShot=null
  p.blueShotMode=null
  p.blueStrike=null
  p.risingBlueHook=false
  p.blueStrikeContact=null
  p.slide=0
  p.slideBuffer=0
  p.evadeTime=0
  p.breakerAction=0
  p.breakerRecoil=0
  p.binaryShot=false
  p.baquetaPending=false
  p.eyeFlashPending=false
  p.pursuitTime=0
  p.pursuitAttack=null
  p.portal=null
  p.juggleHits=0
  clearCancel(p)
}

function publishPower(match,sequence,kind,cue,damage,meta={}){
  const {fighter,target,character,direction}=sequence
  const a=match.players[fighter], b=match.players[target]
  const floorOffset=match.flatArena?0:deckOffset(b.x)
  const event={
    kind,character,fighter,target,cue,direction:meta.direction??direction,
    ...(character==='aria'||character==='joziel'?{variant:['charged','blue-inferno'].includes(sequence.variant)?'charged':'simple'}:{}),
    x:b.x,y:b.y+floorOffset-94,feet:b.y+floorOffset,
    sourceX:a.x,sourceY:a.y+(match.flatArena?0:deckOffset(a.x))-92,
    damage,hit:damage>0,blocked:false,beat:sequence.step,index:meta.index??sequence.step,
    contact:meta.contact??null,hitStop:meta.contact?.hitStop??0,
    duration:meta.duration??.34,
    ...(meta.portal?{portalX:meta.portal.x,portalY:meta.portal.y,descending:meta.descending}:{}),
  }
  if(sequence.recipe?.presentation)event.presentation=sequence.recipe.presentation
  if(sequence.recipe?.overload&&meta.audioContact?.kind==='hit')event.confirmedOverloadContact=true
  if(meta.portal&&meta.contact){event.x=meta.contact.x;event.y=meta.contact.y}
  match.powerEvents.push(event)
  if(meta.contact||meta.audioContact){
    const audioEvent=meta.contact?event:{...event,contact:meta.audioContact,hit:true,audioOnly:true}
    audioEvent.knockout=Boolean(meta.contact&&b.hp===0)
    ;(match.impactAudioEvents??=[]).push(audioEvent)
  }
  if(kind!=='power-end'){
    match.powerEffects.push({...event,age:0})
    if(match.powerEffects.length>12)match.powerEffects.shift()
  }
}

function powerDamage(match,sequence,amount,final=false){
  const [p,q]=[match.players[sequence.fighter],match.players[sequence.target]]
  if(!(amount>0))return 0
  const exhibitionScale=match.exhibition ? .34 : 1
  const scaled=Math.max(1,Math.round(amount*exhibitionScale))
  // If it was enough to KO, preserve just the last point until the authored
  // finisher connects: no defeated fighter gets hit after the result banner.
  const dealt=Math.max(0,Math.min(scaled,q.hp-(final?0:1)))
  q.hp-=dealt
  if(dealt>0){
    p.combo.hits++
    p.combo.damage+=dealt
    p.combo.age=0
  }
  return dealt
}

function confirmPower(match,attacker,target,recipe,direction,move,zone,calibrated){
  const fighter=match.players.indexOf(attacker), victim=1-fighter
  if(match.powerSequence||attacker.energy<POWER_COST||attacker.hp<=0||
    target.hp<=0||attacker.y!==FLOOR||target.y!==FLOOR||target.downed)return false
  const sequence=match.powerSequence={
    character:match.fighters[fighter],fighter,target:victim,direction,
    time:0,total:recipe.total,step:0,pose:0,push:0,recipe,
    ...(recipe.chargeScreen?{variant:'charged'}:recipe.presentation?{variant:recipe.presentation}:{})
  }
  const snapshot=poseSnapshot(attacker,target,FLOOR)
  clearForPower(attacker)
  clearForPower(target)
  attacker.energy-=POWER_COST
  if(sequence.character==='joziel'&&match.exhibition&&match.jozielPower==='auto'&&EXHIBITION_JOZIEL_POWERS.includes(recipe)){
    const turns=match.jozielPowerTurn??=[0,0];turns[fighter]++
  }
  attacker.powerCooldown=1.35
  attacker.combo={hits:0,damage:0,age:0}
  attacker.facing=direction
  target.facing=-direction
  attacker.vy=0
  target.vy=0
  target.meleeImpact=true
  target.impactPose=match.fighters[victim]==='aria'?'hurt-light':'hurt-body'
  match.shots=[]
  const pose=recipe.poses[0]
  setPose(attacker,pose.state)
  attacker.frame=pose.frame??0
  attacker.chargePose=pose.chargePose??0
  target.frame=0
  setPose(target,target.impactPose)
  if(recipe===ARIA_TRIPLE_REBOTE)initTripleRebote(sequence,attacker,target)
  if(recipe===JOZIEL_FLAME_LADDER)initLadder(sequence)
  if(recipe===JOZIEL_SPIRAL_SUPER)startSpiralSuper(sequence,attacker,target)
  const opening=recipe.opening??5
  const dealt=powerDamage(match,sequence,opening)
  const openingCue=recipe.openingCue??'confirm'
  const audioContact=opening>0?buildImpactContact({
    source:attacker,target,character:sequence.character,defender:match.fighters[victim],
    direction,move,zone,cue:openingCue,calibrated,snapshot,hitStop:recipe===JOZIEL_FLAME_LADDER?.029:recipe.overload?.03:.075,
    deck:match.flatArena?undefined:deckOffset,
  }):null
  const contact=dealt>0?audioContact:null
  publishPower(match,sequence,'power-start',openingCue,dealt,{contact,audioContact})
  if(contact)match.hitStop=Math.max(match.hitStop??0,contact.hitStop)
  return true
}

// This animation is a presentation response to the last practice portal.
// Rotating twice brings the original silhouette back upright before landing.
function advancePowerTumble(p,dt){
  const tumble=p.powerTumble
  if(!tumble)return
  if(p.y===FLOOR){
    p.powerTumble=null
    p.powerTumbleAngle=0
    return
  }
  tumble.age+=dt
  const t=clamp(tumble.age/.79,0,1)
  p.powerTumbleAngle=tumble.direction*4*Math.PI*(1-Math.pow(1-t,1.17))
}

function advancePowerSequence(match,dt){
  const sequence=match.powerSequence
  const {fighter,target,recipe,direction}=sequence
  const [a,b]=[match.players[fighter],match.players[target]]
  sequence.time=Math.min(sequence.total,sequence.time+dt)
  // Move only from the authored impulses; a normal camera still follows
  // both participants. There is no cinematic position or camera teleport.
  const captured=sequence.ladder&&updateLadderCapture(sequence,b,{edge:WALK_EDGE,width:WORLD_WIDTH})
  for(const p of [a,b]){
    if(p===b&&captured)continue
    if(p===b&&sequence.suspension){
      const hold=sequence.suspension
      if(sequence.time<hold.until)p.vy=(p.vy+(hold.y-p.y)*92*dt)*Math.exp(-14*dt)
      else{
        sequence.suspension=null
        p.vy=Math.max(34,p.vy)+1050*dt
      }
    }else p.vy=(p.vy??0)+1050*dt
    p.y=Math.min(FLOOR,p.y+p.vy*dt)
    if(p.y===FLOOR)p.vy=0
    advancePowerTumble(p,dt)
  }
  if(sequence.push>0){
    const drag=sequence.pushDrag??13
    const decayed=sequence.push*Math.exp(-dt*drag)
    const step=(sequence.push-decayed)/drag
    b.x=clamp(b.x+(sequence.travelDirection??direction)*step,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
    sequence.push=decayed
  }
  if(sequence.rebote){
    steerTripleRebote(sequence,a,b,FLOOR)
    if(sequence.rebote.pendingFloor&&b.y===FLOOR&&b.vy===0){
      sequence.rebote.pendingFloor=false
      const index=sequence.rebote.bounces++
      const deck=match.flatArena?0:deckOffset(b.x)
      match.binaryBursts.push({x:b.x,y:b.y+deck-9,age:0})
      b.vy=index<2?-190:-145
    }
  }
  if(recipe.overload)steerOverload(sequence,a,b,{edge:WALK_EDGE,width:WORLD_WIDTH,dt})
  if(sequence.spiral)steerSpiralSuper(sequence,a,b,{floor:FLOOR,edge:WALK_EDGE,width:WORLD_WIDTH,dt})
  while(sequence.pose+1<recipe.poses.length&&recipe.poses[sequence.pose+1].at<=sequence.time+1e-8)sequence.pose++
  const pose=recipe.poses[sequence.pose]
  a.state=pose.state
  a.frame=Math.max(0,(pose.frame??0)+(sequence.time-pose.at)*(pose.rate??1))
  if(pose.chargePose!==undefined)a.chargePose=pose.chargePose
  let freshImpact=false
  while(sequence.step<recipe.beats.length&&recipe.beats[sequence.step].at<=sequence.time+1e-8){
    const beat=recipe.beats[sequence.step]
    const final=!sequence.ladder&&sequence.step===recipe.beats.length-1
    const snapshot=poseSnapshot(a,b,FLOOR)
    const descending=b.vy>0&&snapshot.targetAirborne
    if(sequence.rebote&&beat.damage>0){
      const move=beat.cue==='aria-rebote-upper'?'uppercut':'air-punch'
      const defender=match.fighters[target]
      const deck=match.flatArena?()=>0:deckOffset
      const contact=authoredMeleeContact(a,b,'aria',defender,move,a.facing,deck)
      if(!tripleReboteStrikeReady(sequence,a,b,beat,FLOOR)||
        !meleeOverlapsVertically(contact,b,defender,move,b.y+deck(b.x),b.y<FLOOR)){
        // Do not invent a hit if the scripted path did not reach the limb.
        sequence.step++
        if(final)sequence.total=sequence.time
        continue
      }
      const dealt=powerDamage(match,sequence,beat.damage,final)
      sequence.step++
      if(beat.cue==='aria-rebote-upper')b.vy=-455
      else {
        b.vy=880
        sequence.rebote.pendingFloor=true
        if(final){
          sequence.travelDirection=a.facing
          sequence.push=385
          sequence.pushDrag=11
        }
      }
      if(dealt>0){
        const impact=buildImpactContact({source:a,target:b,character:'aria',defender,direction:a.facing,
          move,cue:beat.cue,deck,calibrated:contact,snapshot,zone:move==='uppercut'?'face':'body',hitStop:.052})
        publishPower(match,sequence,'power-beat',beat.cue,dealt,{contact:impact,index:beat.index,duration:.28,direction:a.facing})
        match.hitStop=Math.max(match.hitStop??0,.052)
        freshImpact=true
      }
      continue
    }
    if(sequence.rebote&&beat.cue==='aria-rebote-phase'){
      sequence.step++
      const rim={x:a.x,y:a.y+(match.flatArena?0:deckOffset(a.x))-90}
      publishPower(match,sequence,'power-cast','aria-portal-cast',0,{portal:rim,index:beat.index,duration:.28})
      continue
    }
    const portal=beat.cue==='aria-portal-cast'||beat.cue==='aria-portal-burst'
      ? {x:clamp(b.x+direction*Math.min(14,b.vy*.08),WALK_EDGE,WORLD_WIDTH-WALK_EDGE),
         y:b.y+(match.flatArena?0:deckOffset(b.x))+35}
      : null
    sequence.step++
    if(beat.suspend&&snapshot.targetAirborne){
      sequence.suspension={until:sequence.time+beat.suspend,y:b.y}
      b.vy*=.12
    }
    if(beat.launch)b.vy=-beat.launch
    let beatDirection=direction
    if(sequence.spiral&&sequence.step>=2)beatDirection=-direction
    if(beat.victimDrop){
      b.vy=beat.victimDrop
      sequence.suspension=null
      sequence.push=0
      sequence.travelDirection=beatDirection
      a.vy=Math.max(30,a.vy)
    }
    if(beat.tumble&&snapshot.targetAirborne)b.powerTumble={age:0,direction,drag:beat.drag}
    if(beat.actorLaunch)a.vy=-beat.actorLaunch
    if(recipe.overload&&beat.packet){
      sequence.overloadWrap??={time:sequence.time,count:0}
      sequence.overloadWrap.count=beat.packet
      sequence.overloadWrap.lastTime=sequence.time
    }
    if(recipe.overload&&beat.cue==='overload-expel'){
      if(sequence.overloadWrap){
        sequence.overloadWrap.releasedAt=sequence.time
        sequence.overloadWrap.releaseTargetCenter=b.x
        sequence.overloadWrap.releaseTargetFeet=b.y+(match.flatArena?0:deckOffset(b.x))
      }
      sequence.travelDirection=-direction
      sequence.push=0
    }
    const pushDirection=sequence.travelDirection??beatDirection
    const push=beat.push??(beat.cue==='aria-binary-bomb'?25:0)
    if(push>0){
      const space=pushDirection>0?WORLD_WIDTH-WALK_EDGE-b.x:b.x-WALK_EDGE
      const drag=sequence.pushDrag=beat.drag??13
      sequence.push=Math.max(0,Math.min(sequence.push+push*drag,(space-3)*drag))
    }
    const dealt=powerDamage(match,sequence,beat.damage,final)
    // The locked-in sequence still makes physical contact when early beats
    // are capped at 1 HP. Keep visual/hitstop/damage rules unchanged.
    const audible=beat.damage>0
    const profile=audible?(recipe===JOZIEL_DOUBLE_IMPACT?{move:'throw',zone:'body',pause:beat.index===0?.077:.112}:recipe.overload?overloadProfile(beat):sequence.ladder?{move:beat.cue==='ladder-hook'?'uppercut':'heavy-kick',zone:beat.cue==='ladder-hook'?'face':'body',pause:.029}:beat.cue==='spiral-air-finish'?{zone:'body',pause:.11}:beat.cue==='spiral-air-grip'?{zone:'body',pause:.063}:powerImpactProfile(beat.cue,pose.state,beat.index)):null
    const audioContact=audible?buildImpactContact({
      source:a,target:b,character:sequence.character,defender:match.fighters[target],
      direction:beatDirection,move:profile?.move??pose.state.replace(/^melee-/,''),cue:beat.cue,
      zone:profile?.zone??'body',profile,snapshot,hitStop:profile?.pause??.043,
      calibrated:recipe===JOZIEL_DOUBLE_IMPACT
        ?doubleImpactContact(beat.index,direction,a.x,FLOOR+(match.flatArena?0:deckOffset(a.x))):null,
      deck:match.flatArena?undefined:deckOffset,
    }):null
    if(portal&&audioContact){
      audioContact.sourceX=portal.x
      audioContact.sourceY=portal.y
      audioContact.sourceMode='effect'
    }
    const contact=dealt>0?audioContact:null
    if(recipe.overload&&beat.packet&&audioContact){
      sequence.overloadWrap.contactX=audioContact.x
      sequence.overloadWrap.contactY=audioContact.y
    }
    publishPower(match,sequence,beat.cue==='aria-portal-cast'?'power-cast':'power-beat',beat.cue,dealt,
      {...beat,contact,audioContact,portal,descending})
    if(contact){
      match.hitStop=Math.max(match.hitStop??0,contact.hitStop)
      freshImpact=true
      b.impactPose=match.fighters[target]==='aria'?(contact.zone==='face'?'hurt-heavy':'hurt-light')
        :contact.zone==='face'?'hurt-face':'hurt-body'
    }
  }
  if(sequence.ladder){
    const arrivals=advanceLadder(sequence,a,b,{dt,floor:FLOOR,edge:WALK_EDGE,width:WORLD_WIDTH,
      floorAt:match.flatArena?()=>0:deckOffset})
    for(const hit of arrivals){
      const final=hit.index===2
      sequence.ladder.connects++
      const damage=powerDamage(match,sequence,hit.damage,final)
      if(final)captureLadderTarget(sequence,b,hit)
      else{
        b.vy=-hit.launch
        const drag=sequence.pushDrag=8
        const space=direction>0?WORLD_WIDTH-WALK_EDGE-b.x:b.x-WALK_EDGE
        sequence.push=Math.max(0,Math.min(sequence.push+hit.push*drag,(space-3)*drag))
      }
      const cue='ladder-shot-'+(hit.index+1)
      const contact=buildImpactContact({source:a,target:b,character:sequence.character,defender:match.fighters[target],
        direction,move:'projectile',zone:'body',cue,calibrated:{contactX:hit.x,contactY:hit.y},
        snapshot:poseSnapshot(a,b,FLOOR),hitStop:final?.031:.025,
        deck:match.flatArena?undefined:deckOffset})
      if(damage>0){
        publishPower(match,sequence,'power-beat',cue,damage,{contact,index:hit.index,duration:final?.66:.38})
        match.hitStop=Math.max(match.hitStop??0,contact.hitStop)
        freshImpact=true
      }
    }
  }
  const spiralSlamLanded=(sequence.spiral||recipe.overload||sequence.rebote?.bounces===3)&&sequence.step===recipe.beats.length&&b.y===FLOOR&&b.vy===0
  if(spiralSlamLanded&&sequence.spiral&&sequence.spiral.floorAt===undefined)sequence.spiral.floorAt=sequence.time
  setPose(b,spiralSlamLanded?'back-down':b.y<FLOOR||b.vy<0?'air-hit':b.impactPose,dt)
  if(freshImpact)b.frame=0
  a.combo.age=0
  if(sequence.time+1e-8<sequence.total)return
  match.powerSequence=null
  // The approved paired pose ends on the floor. Only then does the game
  // release Aria into real ballistic motion, without jumping to a new X.
  if(recipe===JOZIEL_DOUBLE_IMPACT){
    b.y=FLOOR-4
    b.vy=-recipe.releaseLaunch
  }
  if(sequence.rebote)delete a.reboteVisibility
  // After the last authored beat, the ordinary game owns the landing / KO.
  a.swing=.22
  setPose(a,a.y<FLOOR?'double-jump':'ready')
  b.downed=true
  b.recovery=spiralSlamLanded?.29:0
  b.hurt=0
  b.fall=b.y<FLOOR||spiralSlamLanded?'back':'front'
  b.knockback=b.y<FLOOR?(sequence.travelDirection??direction)*(recipe.releaseDrift??(b.powerTumble?sequence.push:76)):0
  b.finalKO=b.hp===0&&decidedAfterRound(match,fighter)
  b.koLandedFromAir=false
  setPose(b,b.y<FLOOR?'back-air':b.finalKO?'ko-fall':spiralSlamLanded?'back-rise':'front-fall')
  publishPower(match,sequence,'power-end','release',0,{duration:0})
  if(b.hp===0){
    match.ending=Number.EPSILON
    match.shots=[]
  }
}

// Contact feedback has no effect on damage, hit boxes or combo windows.
export function impactFeedback(match,target,direction,zone,move,damage,blocked=false,calibrated=null,snapshot=null,powered=false){
  const knockout=!blocked&&target.hp<=0
  const pause=blocked?.025:knockout?.15:move==='uppercut'?.10:
    ['heavy-kick','air-kick','low-spin','spin'].includes(move)?.09:
    damage>=14?.08:.04
  match.hitStop=Math.max(match.hitStop??0,pause)
  const bursts=match.hitBursts??(match.hitBursts=[])
  const targetIndex=match.players.indexOf(target),sourceIndex=1-targetIndex,source=match.players[sourceIndex]
  const blueFire=!blocked&&source.blueStrike===move&&source.state==='melee-'+move
  if(blueFire)source.blueStrikeContact={move,frame:source.frame,hitAt:source.frame}
  const contact=buildImpactContact({
    source,target,character:match.fighters?.[1-targetIndex],defender:match.fighters?.[targetIndex],
    direction,kind:blocked?'block':'hit',zone,move,calibrated,hitStop:pause,
    snapshot:snapshot??poseSnapshot(source,target,FLOOR),deck:match.flatArena?undefined:deckOffset,
  })
  const event={
    x:target.x-direction*15,
    feet:target.y+(match.flatArena?0:deckOffset(target.x)),
    target:targetIndex,source:sourceIndex,direction,zone,move,
    character:match.fighters?.[sourceIndex],defender:match.fighters?.[targetIndex],powered,
    ...(blueFire?{blueFire:true,blueFlame:true}:{}),
    ...(!blocked&&match.livePowers&&match.fighters?.[sourceIndex]==='aria'?{binary:true}:{}),
    strength:blocked?.34:knockout?1:Math.min(.82,.3+damage*.025),
    blocked,knockout,age:0,duration:pause+.17,
    contact,hitStop:pause,
    ...calibrated
  }
  bursts.push(event)
  ;(match.impactAudioEvents??=[]).push(event)
  if(bursts.length>8)bursts.splice(0,bursts.length-8)
}

// Preserve projectile damage, geometry and cadence. The display follows the
// baqueta's actual arrival height and the near edge of the receiving body.
function recordBaquetaContact(match,shot,target,blocked){
  const source=shot.owner,targetIndex=1-source
  const attacker=match.players[source]
  const zone='body',direction=shot.direction,move='baqueta'
  const x=target.x-direction*14,y=shot.y
  const contact=buildImpactContact({source:attacker,target,character:'nayla',
    defender:match.fighters?.[targetIndex],direction,kind:blocked?'block':'hit',zone,move,
    calibrated:{contactX:x,contactY:y},snapshot:poseSnapshot(attacker,target,FLOOR),
    deck:match.flatArena?undefined:deckOffset})
  const bursts=match.hitBursts??(match.hitBursts=[])
  const event={x,feet:contact.feet,target:targetIndex,source,direction,zone,move,
    character:'nayla',defender:match.fighters?.[targetIndex],contact,age:0,duration:.23,
    baqueta:true,blocked,strength:blocked?.34:.62,knockout:!blocked&&target.hp<=0}
  bursts.push(event)
  ;(match.impactAudioEvents??=[]).push(event)
  if(bursts.length>8)bursts.splice(0,bursts.length-8)
}

// Contact-only audio channel for real hits that do not create a melee
// burst. Created after guard/immunity resolution; proximity cannot emit it.
function recordExtraContact(match,target,source,direction,zone,move,damage,blocked,arrival){
  const defender=match.players.indexOf(target)
  const contact={
    kind:blocked?'block':'hit',zone,move,limb:'energy',direction,
    x:arrival?.x??target.x,y:arrival?.y??target.y-100
  }
  const event={
    source,target:defender,move,zone,damage,blocked,contact,
    strength:blocked?.34:.35+damage*.025,knockout:!blocked&&target.hp<=0
  }
  match.extraAudioContacts.push(event)
  ;(match.impactAudioEvents??=[]).push(event)
}

export function tick(match, commands, dt) {
  match.punchContacts=[]
  match.extraAudioContacts=[]
  match.impactAudioEvents=[]
  match.baquetaEvents=[]
  match.baquetaChecks=0
  match.defenseEvents=[]
  match.recoveryEvents=[]
  match.powerEvents=[]
  match.loreLimbEvents=[]
  if(match.livePowers||match.practiceBlueShot||match.practiceReceiverFx||match.blueShotFx){
    match.blueShotFx=(match.blueShotFx??[]).filter(e=>(e.age+=dt)<.27)
  }
  match.powerEffects=(match.powerEffects??[]).filter(effect=>(effect.age+=dt)<effect.duration)
  match.players.forEach((p,i)=>{
    p.combo.age+=dt
    if(p.comboTrainingLock&&match.players[1-i].combo.age>=COMBO_WINDOW)p.comboTrainingLock=false
    if(match.fighters?.[i]!=='lore'||p.loreImbueTime===undefined)return
    p.loreImbueTime=match.ending>0||match.result!==null?0:Math.max(0,p.loreImbueTime-dt)
    if(!p.loreImbueTime)p.loreImbueHits=0
  })
  match.binaryBursts=(match.binaryBursts??[]).filter(burst=>(burst.age+=dt)<.38)
  if (match.result !== null) {
    if (isFightFinished(match)) {
      const winner=matchChampion(match)
      match.players.forEach((p,i)=>{
        const fighter=match.fighters?.[i]
        if (winner===i && victoryFighter(fighter)){
          if(p.state!=='victory'){
            // The overall champion can lose the last round; clear that round's
            // knockdown state so the score-selected winner can stand and celebrate.
            p.downed=false
            p.finalKO=false
            p.koLandedFromAir=false
            p.vy=0
            p.hurt=0
            p.eyeStun=0
          }
          setPose(p,'victory',dt)
        }
        else if (winner!==i && (p.finalKO || p.hp===0)) setPose(p,'ko',dt)
      })
      return
    }
    advanceRoundIntermission(match,dt)
    return
  }
  if (match.ending > 0) {
    match.ending += dt
    match.players.forEach(p => {
      if (p.downed) advanceFall(p, dt)
      else if (p.y < FLOOR) {
        p.vy += 1350 * dt
        p.y = Math.min(FLOOR, p.y + p.vy * dt)
        if (p.y === FLOOR) {
          p.vy = 0
          setPose(p,'idle')
        }
      } else setPose(p,'idle',dt)
    })
    if (match.ending >= .75 && match.players.every(p =>
      p.finalKO || p.hp === 0 ? p.state.endsWith('-down') : p.y === FLOOR)) {
      const [a, b] = match.players
      match.result = a.hp === b.hp ? 'draw' : a.hp > b.hp ? 0 : 1
      match.roundResults[match.round-1] = match.result
      if (match.result !== 'draw') match.players[match.result].wins++
    }
    return
  }
  if(match.powerSequence){advancePowerSequence(match,dt);return}
  if(match.jozielComboMode!=='infinite')match.time = Math.max(0, match.time - dt)
  const [a, b] = match.players
  const gaitBefore=match.players.map(p=>[p.x,p.state,p.facing])
  if(match.showcaseMeter)for(const p of match.players)p.energy=Math.min(POWER_COST,p.energy+1.8*dt)
  const hits = []
  const breakers = []
  const powerOpeners=match.players.map((p,i)=>{
    const c=commands[i]
    return c.power&&canStartPower(match,i,c.powerVariant)?selectedPower(match,i,c.powerVariant):null
  })
  const breakerModes=match.players.map((p,i)=>commands[i].breaker?availableBreaker(p,match.players[1-i]):null)
  const guardCrossStarts=match.players.map((p,i)=>!breakerModes[i]&&commands[i].evade&&availableGuardCross(p,match.players[1-i],match.fighters[i]))
  const guardCrossProtected=new Set(match.players.filter((p,i)=>p.guardCross||guardCrossStarts[i]))
  const floorOffset = match.flatArena ? () => 0 : deckOffset
  match.players.forEach((p, i) => {
    const other = match.players[1-i]
    const c = commands[i]
    const powerStarter=powerOpeners[i]
    if(p.crossDrawOffset)p.crossDrawOffset*=Math.exp(-24*dt)
    p.powerCooldown=Math.max(0,(p.powerCooldown??0)-dt)
    p.projectileCooldown=Math.max(0,(p.projectileCooldown??0)-dt)
    if(p.y===FLOOR && !p.downed && !p.airRecovery){
      p.juggleHits=0
      p.airRecoveryUsed=false
      p.airRecoveryGuard=false
      p.airRecoveryWindow=0
    }
    const recoveryPressed=Boolean(c.recover||c.evade)&&!p.airRecoveryHeld
    p.airRecoveryHeld=Boolean(c.recover||c.evade)
    const aria = match.fighters?.[i] === 'aria'
    const joziel = isJoziel(match.fighters?.[i])
    const nayla = match.fighters?.[i] === 'nayla'
    const lore = match.fighters?.[i] === 'lore'
    const loreImbueButton = lore && Boolean(c.imbue || c.fire && !c.down && !c.charge)
    const loreImbuePressed = loreImbueButton && !p.loreImbueButton
    if(lore)p.loreImbueButton=loreImbueButton
    const fullKit = hasFullFightKit(match.fighters?.[i])
    const preparingJump = p.state === 'jump-prep'
    const legacyEvade = fullKit && c.down && c.fire && p.y === FLOOR
    p.evadeCooldown=Math.max(0,(p.evadeCooldown??0)-dt)
    p.breakerCooldown=Math.max(0,(p.breakerCooldown??0)-dt)
    p.breakerShield=Math.max(0,(p.breakerShield??0)-dt)
    const evade = legacyEvade || c.evade && canStartEvade(p,match.fighters?.[i])
    // Polling can see the first half of a physical chord one sample earlier.
    // Only suppress the opening of its light normal, before any active hit frame.
    if(evade && c.evade && p.frame<.055 && (p.strike?.move==='jab' || p.strike?.move==='light-kick')){
      p.swing=0
      p.strike=null
      clearCancel(p)
    }
    const braidSpecial=aria && c.charge && c.fire && !c.down
    const eyeSpecial=nayla && c.charge && c.fire && !c.down && p.y===FLOOR
    p.fireBuffer = lore || legacyEvade || evade || braidSpecial || eyeSpecial ? 0 : c.fire ? .55 : Math.max(0, p.fireBuffer - dt)
    if(!p.fireBuffer)p.bufferedBlueShot=null
    else if(c.fire)p.bufferedBlueShot=c.shotVariant==='impulse'?'impulse':'normal'
    p.slideBuffer = c.attack && !c.strike && c.down && (!fullKit || c.move*p.facing>.18) ? .42 : Math.max(0, p.slideBuffer - dt)
    const breaker=fullKit?breakerModes[i]:null
    if(breaker){
      const combo=breaker==='combo-breaker'
      p.energy-=combo?COMBO_BREAKER_COST:BREAKER_COST
      p.breakerCooldown=combo?COMBO_BREAKER_COOLDOWN:BREAKER_COOLDOWN
      p.breakerAction=BREAKER_RECOVERY
      // All guard counters have an authored extension at cell three.
      // Keep the actual hand push visible under the contact flash/hit stop.
      p.guardThrustFrame=combo?null:(nayla?2/11:2/14)+.004
      p.block=0
      p.blockedMelee=false
      p.swing=0
      p.strike=null
      p.fireBuffer=0
      p.slideBuffer=0
      p.pursuitTime=0
      p.pursuitAttack=null
      clearCancel(p)
      if(combo){
        p.airRecoveryWindow=0
        p.comboBreakerUsed=true
        p.breakerShield=COMBO_BREAKER_INVULNERABILITY
        p.hurt=0
        p.eyeStun=0
        p.downed=false
        p.knockback=0
        p.recovery=0
        p.juggleHits=0
        p.comboCatch=false
        p.comboCaught=false
        p.vy=Math.max(0,p.vy)
        p.facing=Math.sign(other.x-p.x)||p.facing
      }
      breakers.push({type:breaker,fighter:i,target:1-i,direction:p.facing})
      setPose(p,'melee-counter')
      if(p.guardThrustFrame!==null)p.frame=p.guardThrustFrame
      return
    }
    if(guardCrossStarts[i]){
      p.energy-=GUARD_CROSS_COST
      p.guardCross={from:p.x,clock:0,direction:p.facing}
      p.evadeCooldown=ROLL_COOLDOWN
      p.block=0
      p.blockedMelee=false
      p.fireBuffer=0
      p.slideBuffer=0
      p.evadeTime=0
      p.swing=0
      p.strike=null
      clearCancel(p)
      setPose(p,'roll-forward')
      match.defenseEvents.push({type:'guard-cross',fighter:i,target:1-i,direction:p.facing,x:p.x,feet:p.y+floorOffset(p.x)})
    }
    if(p.guardCross){
      const cross=p.guardCross
      cross.clock=Math.min(GUARD_CROSS_TIME,cross.clock+dt)
      const progress=cross.clock/GUARD_CROSS_TIME
      const end=clamp(other.x+cross.direction*GUARD_CROSS_CLEARANCE,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      p.x=cross.from+(end-cross.from)*(progress*progress*(3-2*progress))
      setPose(p,'roll-forward')
      p.frame=progress*.28
      if(progress>=1){
        p.guardCross=null
        p.facing=-cross.direction
        setPose(p,'idle')
      }
      return
    }
    if(p.breakerAction>0){
      p.breakerAction=Math.max(0,p.breakerAction-dt)
      if(p.y<FLOOR)advanceBreakerGravity(p,dt)
      setPose(p,'melee-counter',dt)
      if(Number.isFinite(p.guardThrustFrame)){
        p.frame=p.guardThrustFrame+Math.max(0,BREAKER_RECOVERY-p.breakerAction-GUARD_THRUST_HOLD)
      }
      return
    }
    if(recoveryPressed&&!p.comboTrainingLock&&!c.breaker&&canAirRecover(match,i,FLOOR)){
      // Keep velocity continuity: no teleport, new jump, or invulnerability.
      p.comboCatch=false
      p.airRecovery={age:0,direction:Math.sign(other.x-p.x)||p.facing,drift:p.knockback*.38}
      p.airRecoveryUsed=true
      p.airRecoveryWindow=0
      p.downed=false
      p.fall=null
      p.hurt=0
      p.recovery=0
      p.knockback=0
      p.eyeStun=0
      p.swing=0
      p.strike=null
      p.block=0
      p.facing=p.airRecovery.direction
      p.takeoffFacing=p.facing
      p.groundFlipDirection=0
      p.doubleJump=true
      p.jumpSpinDirection=0
      p.shortHop=false
      p.fireBuffer=p.slideBuffer=0
      clearCancel(p)
      setPose(p,'air-recovery')
      match.recoveryEvents.push({fighter:i,character:match.fighters[i]})
    }
    if(p.airRecovery){
      const rec=p.airRecovery
      rec.age+=dt
      const t=Math.min(1,rec.age/AIR_RECOVERY_DURATION)
      p.x=clamp(p.x+rec.drift*(1-t)*dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      advanceBreakerGravity(p,dt)
      p.frame=rec.age
      if(p.y===FLOOR||t===1){
        p.facing=Math.sign(other.x-p.x)||rec.direction
        p.takeoffFacing=p.facing
        p.airRecovery=null
        p.airRecoveryGuard=p.y<FLOOR
        setPose(p,p.y===FLOOR?'landing':c.move*p.facing<-.18?'air-recovery-guard':'jump')
      }
      return
    }
    if (p.downed) {
      p.airRecoveryWindow=Math.max(0,(p.airRecoveryWindow??0)-dt)
      advanceFall(p, dt)
      return
    }
    if(p.breakerRecoil>0){
      const remaining=Math.max(0,p.breakerRecoil-dt)
      p.x=clamp(p.x+p.breakerDirection*(p.breakerPushSpeed??COMBO_PUSH_SPEED)*(remaining/BREAKER_RECOIL)*dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      p.breakerRecoil=remaining
      if(p.y<FLOOR)advanceBreakerGravity(p,dt)
      setPose(p,p.breakerPose,dt)
      return
    }
    if(p.portal){
      const portal=p.portal
      portal.time=Math.min(.64,portal.time+dt)
      const t=portal.time/.64
      const arc=ariaPortalArc(portal,FLOOR)
      p.x=arc.x
      p.y=arc.y
      if(t>=1){
        p.facing=other.x>=p.x?1:-1
        p.portal=null
        p.vy=0
        p.doubleJump=false
        setPose(p,'landing')
      }else setPose(p,'portal-swing',dt)
      return
    }
    if (!p.hurt && !p.block && !(p.slide > 0) && !(p.evadeChord && p.evadeTime>0) && !p.swing) p.facing = other.x === p.x ? p.facing : Math.sign(other.x - p.x)
    p.block = Math.max(0, p.block - dt)
    const back = c.move * p.facing < -.18
    const backTap = fullKit && back && !p.backHeld && p.y === FLOOR
    const doubleBack = backTap && p.backTapFacing === p.facing && (p.backTapTime ?? 0) > 0
    p.backHeld = back
    p.backTapTime = backTap ? .26 : Math.max(0,(p.backTapTime ?? 0)-dt)
    if(backTap)p.backTapFacing=p.facing
    p.hurt = Math.max(0, p.hurt - dt)
    if(p.eyeStun)p.eyeStun=Math.max(0,p.eyeStun-dt)
    const wasSwinging=p.swing>0
    p.swing = Math.max(0, p.swing - dt)
    p.cancelTime=Math.max(0,(p.cancelTime??0)-dt)
    p.chainBufferTime=Math.max(0,(p.chainBufferTime??0)-dt)
    p.jumpBufferTime=Math.max(0,(p.jumpBufferTime??0)-dt)
    p.pursuitTime=Math.max(0,(p.pursuitTime??0)-dt)
    const comboLab=match.jozielComboLab&&match.fighters?.[i]==='joziel'
    if(p.comboKnee&&p.state!=='melee-air-kick')p.comboKnee=false
    if(comboLab&&c.flameKnee&&p.risingBlueHook&&p.cancelFrom==='uppercut'&&other.downed)
      p.comboKneeBuffer=.19
    else if(p.comboKneeBuffer>0)p.comboKneeBuffer=Math.max(0,p.comboKneeBuffer-dt)
    const liveKnee=match.livePowers&&match.fighters?.[i]==='joziel'&&
      (c.flameKnee||(c.attack&&c.strike==='heavy-kick'))&&canFlameKneeFollowup(p,other)
    const kneeChain=liveKnee||comboLab&&p.y<FLOOR&&!p.strike&&
      p.cancelFrom==='uppercut'&&p.cancelTime>0&&p.comboKneeBuffer>0&&p.frame>=.42&&
      other.downed&&other.y<FLOOR&&(other.x-p.x)*p.facing>28&&Math.abs(other.x-p.x)<134&&
      !other.airRecovery
    if(comboLab&&c.doubleImpact&&p.cancelFrom==='heavy-punch'&&p.cancelTime>0)p.comboGrabBuffer=.19
    else if(p.comboGrabBuffer>0)p.comboGrabBuffer=Math.max(0,p.comboGrabBuffer-dt)
    const shotChain=comboLab&&match.jozielComboMode==='projectile'&&c.comboFire&&
      p.cancelFrom==='heavy-punch'&&p.cancelTime>0&&!p.strike&&p.y===FLOOR&&
      other.y===FLOOR&&other.hurt>0&&hasFreeProjectile(p,match.shots,i)
    const infiniteLink=comboLab&&match.jozielComboMode==='infinite'&&p.cancelFrom==='air-kick'&&
      p.cancelTime>0&&p.y===FLOOR&&other.comboCaught&&other.y===FLOOR&&
      !p.strike&&other.hurt>0&&canReachFollowup(p,other,'jab')
    const shotLink=comboLab&&match.jozielComboMode==='projectile'&&p.cancelFrom==='flame-shot'
    const grabChain=comboLab&&p.comboGrabBuffer>0&&p.cancelFrom==='heavy-punch'&&p.cancelTime>0&&
      !p.strike&&p.y===FLOOR&&other.y===FLOOR&&!other.downed&&other.hurt>0&&
      (other.x-p.x)*p.facing>0&&Math.abs(other.x-p.x)<STRIKES.throw.reach
    const requestedMove=c.attack?selectedStrike(c,p.y<FLOOR,fullKit):null
    if(wasSwinging&&!p.hurt&&!p.block){
      if(requestedMove){
        p.chainInput=requestedMove
        p.chainBufferTime=CHAIN_INPUT_TIME
      }
      if(fullKit&&c.jump&&p.state==='melee-uppercut')p.jumpBufferTime=CHAIN_INPUT_TIME
    }
    if(p.pursuitTime>0&&p.y===FLOOR&&c.attack)p.pursuitAttack=airStrike(c.strike)
    const pursuitStrike=p.pursuitTime>0&&p.y<FLOOR&&p.pursuitAttack
    const startingMove=pursuitStrike||requestedMove
    const startingAttack=Boolean(startingMove)&&!(p.pursuitTime>0&&p.y===FLOOR)
    const followup=p.chainBufferTime>0?p.chainInput:null
    const chain=followup && p.cancelTime>0 && !p.strike &&
      (CHAIN_ROUTES[p.cancelFrom]?.includes(followup)||infiniteLink&&followup==='jab'||shotLink&&followup==='uppercut') &&
      canReachFollowup(p,other,followup)
    const threatened = (other.swing > 0 || commands[1-i].attack) &&
      Math.abs(p.x-other.x) < 160 && Math.abs(p.y-other.y) < 64 ||
      match.shots.some(shot => shot.owner !== i && !shot.returning && !shot.drop && !shot.hit && (p.x-shot.x)*shot.direction > 0 &&
        Math.abs(p.x-shot.x) < 145 && Math.abs(p.y+floorOffset(p.x)-PROJECTILE_HEIGHT-shot.y) < 45)
    let state = 'idle'
    const counter = fullKit && p.block>0 && c.attack && !c.strike && p.y===FLOOR
    if(counter){
      p.block=0
      p.swing=STRIKES.counter.duration
      p.strike={target:other,direction:p.facing,stats:STRIKES.counter,move:'counter',beat:0}
      state='melee-counter'
    }
    else if (p.hurt) state = p.impactPose || 'hurt'
    else if (p.block) state = p.state
    else if(shotChain){
      clearCancel(p)
      p.blueStrike=null
      p.fireBuffer=0
      p.projectileCooldown=PROJECTILE_COOLDOWN
      p.blueShotMode='normal'
      p.swing=.58
      state='shoot'
    }
    else if(grabChain){
      clearCancel(p)
      p.comboGrabBuffer=0
      p.swing=STRIKES.throw.duration
      p.strike={target:other,direction:p.facing,stats:STRIKES.throw,move:'throw',beat:0}
      state='melee-throw'
    }
    else if(kneeChain || (comboLab&&c.flameKnee&&p.y<FLOOR&&!p.swing&&!p.downed&&!p.risingBlueHook)){
      clearCancel(p)
      p.comboKneeBuffer=0
      startKnee(p,other)
      state='melee-air-kick'
    }
    else if(p.jumpBufferTime>0&&canPursue(p,other)){
      // A confirmed launcher can cancel into the normal grounded jump preparation.
      p.swing=0
      clearCancel(p)
      p.pursuitTime=PURSUIT_INPUT_TIME
      p.pursuitAttack=c.attack?airStrike(c.strike):null
      p.shortHop=false
      p.takeoffFacing=p.facing
      state='jump-prep'
    }
    else if(chain){
      const stats=armBlueStrike(match,p,i,followup)
      const separation=isAirStrike(followup) ? Math.max(0,(other.knockback??0)*p.facing)*stats.windup : 0
      const step=Math.max(0,Math.abs(other.x-p.x)-stats.reach+4+separation)
      p.x=clamp(p.x+Math.min(15,step)*p.facing,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      p.swing=stats.duration
      p.strike={target:other,direction:p.facing,stats,move:followup,beat:0}
      clearCancel(p)
      state='melee-'+followup
    }
    else if(p.swing>0&&p.state==='aria-power-windup'&&p.strike&&p.swing>p.strike.stats.duration+1e-8){
      const progress=1-(p.swing-p.strike.stats.duration)/p.strike.powerSpec.windup
      p.chargePose=p.strike.powerSpec.chargeScreen ? Math.min(6,Math.floor(progress*8.2))
        :progress<.34?2:progress<.70?4:6
      state='aria-power-windup'
    }
    else if (p.swing) {
      if(p.state==='aria-power-windup'&&p.strike)setPose(p,'melee-'+p.strike.move)
      state = p.state
      if(p.comboKnee&&p.y<FLOOR&&state==='melee-air-kick')kneeTravel(p,other,dt,x=>clamp(x,WALK_EDGE,WORLD_WIDTH-WALK_EDGE))
      if(p.risingBlueHook&&p.state==='melee-uppercut'){
        if(p.frame<JOZIEL_HOOK_TAKEOFF&&p.frame+dt>=JOZIEL_HOOK_TAKEOFF&&p.y===FLOOR)
          p.vy=-JOZIEL_HOOK_LIFT
        const step=hookRushDistance(p.frame,p.frame+dt)
        const gap=(other.x-p.x)*p.facing
        p.x=clamp(p.x+Math.min(step,Math.max(0,gap-33))*p.facing,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      }
      if(p.strike&&!p.strike.comboKnee&&!p.strike.powered&&p.strike.powerSpec?.entry!=='close-grab'){
        const {target,direction,stats,move}=p.strike
        const step=meleeApproach({fighter:match.fighters?.[i],defender:match.fighters?.[1-i],
          move,direction,separation:(target.x-p.x)*direction,maximum:stats.reach,
          spent:p.strike.step??0,feetGap:p.y-target.y,dt})
        const nextX=clamp(p.x+direction*step,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
        p.strike.step=(p.strike.step??0)+Math.abs(nextX-p.x)
        p.x=nextX
      }
      if (p.baquetaPending && p.frame+dt>=NAYLA_THROW_RELEASE){
        p.baquetaPending=false
        const feet=p.y+floorOffset(p.x)
        const hand=naylaThrowHand(p,feet)
        const x=p.x+46*p.facing, y=feet-95
        // Position the visible launch at the hand without changing the target hit corridor.
        match.shots.push({x,y,releaseX:hand.x-x,releaseY:hand.y-y,direction:p.facing,owner:i,baqueta:true,age:0})
      }
      if (p.eyeFlashPending && p.frame+dt>=NAYLA_FLASH_WINDUP){
        p.eyeFlashPending=false
        if((other.x-p.x)*p.facing>0 && Math.abs(other.x-p.x)<290 && Math.abs(other.y-p.y)<100){
          hits.push({target:other,damage:5,direction:p.facing,zone:'face',stun:.68,unblockable:true,auxiliary:'eye-flash'})
        }
      }
      if(match.jozielComboMode==='projectile'&&p.blueShotMode==='normal'&&p.state==='shoot'&&p.frame<BLUE_SHOT_RELEASE){
        const recoil=t=>Math.min(1,t/.18)
        p.x=clamp(p.x-p.facing*18*(recoil(p.frame+dt)-recoil(p.frame)),WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      }
      if(p.blueShotMode==='impulse'&&p.state==='shoot'){
        const stride=(t)=>clamp((t-.12)/.16,0,1)**2
        const advance=(stride(p.frame+dt)-stride(p.frame))*44
        const gap=(other.x-p.x)*p.facing
        p.x=clamp(p.x+p.facing*Math.min(advance,Math.max(0,gap-56)),WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      }
      if(p.blueShotMode&&p.state==='shoot'&&p.frame<BLUE_SHOT_RELEASE-1e-8&&p.frame+dt>=BLUE_SHOT_RELEASE-1e-8){
        const origin=blueShotPose(p,p.y+floorOffset(p.x),BLUE_SHOT_RELEASE)
        const impulse=p.blueShotMode==='impulse'
        match.shots.push({...origin,direction:p.facing,owner:i,blueFire:true,layered:true,impulse,age:-dt})
        match.blueShotFx.push({kind:'release',...origin,impulse,age:0})
      }
      if (p.binaryShot && p.frame+dt>=ARIA_SHOT_WINDUP){
        p.binaryShot=false
        match.shots.push({x:p.x+ARIA_SHOT_REACH*p.facing,y:p.y+floorOffset(p.x)-ARIA_SHOT_HEIGHT,direction:p.facing,owner:i,binary:true})
      }
      if (p.strike && p.swing <= p.strike.stats.duration-(p.strike.stats.beats?.[p.strike.beat] ?? p.strike.stats.windup)+1e-8) {
        const {powered, target, direction, stats, move, powerSpec, comboKnee} = p.strike
        const beat=p.strike.beat
        const more=stats.beats && beat<stats.beats.length-1
        if(more)p.strike.beat++
        else p.strike = null
        const highTarget=target.y<FLOOR&&(target.downed||move==='uppercut'&&target.y<p.y)
        const heightLimit=highTarget?83:49
        const fighter=match.fighters?.[i], defender=match.fighters?.[1-i]
        const visible=authoredMeleeReach(fighter,defender,move,direction)
        const reach=comboKnee?stats.reach:powered?Math.max(104,stats.reach):Math.min(stats.reach,visible??Infinity)
        const closeGrip=powerSpec?.entry==='close-grab'
        const gap=(target.x-p.x)*direction
        if ((!isAirStrike(move) || p.y < FLOOR) &&
          gap>0 && (closeGrip?gap<=powerSpec.reach+1e-8:gap<reach) &&
          Math.abs(p.y-target.y) < heightLimit && (!(stats.throw || stats.groundOnly) || target.y===FLOOR)) {
          const contact=comboKnee?{
            contactX:target.x-direction*15,contactY:target.y+floorOffset(target.x)-62
          }:powered?null:authoredMeleeContact(p,target,fighter,defender,move,direction,floorOffset)
          if(comboKnee||meleeOverlapsVertically(contact,target,defender,move,target.y+floorOffset(target.x),target.y<FLOOR))
            hits.push({target, damage:powered ? Math.max(18,stats.damage) : stats.damage, zone:stats.zone, launch:powered || stats.throw || move==='uppercut', knockdown:stats.knockdown, unblockable:stats.throw&&!closeGrip, linked:more, direction, chainMove:move, contact,powerSpec})
        }
      }
    }
    else if (evade || fullKit && p.evadeTime>0) {
      if (!(p.evadeTime>0)) {
        p.evadeChord=Boolean(c.evade && !p.evadeCooldown)
        p.evadeTime=p.evadeChord?ROLL_TIME:.34
        if(p.evadeChord)p.evadeCooldown=ROLL_COOLDOWN
        p.evadeFacing=p.facing
        p.evadeMove=Math.abs(c.move)>.18?Math.sign(c.move):p.evadeChord?p.facing:0
        if(p.evadeChord)clearCancel(p)
      }
      p.evadeTime=Math.max(0,p.evadeTime-dt)
      const forward=p.evadeMove===(p.evadeChord?p.evadeFacing:p.facing)
      state=p.evadeMove===0?'dodge':forward?'roll-forward':'roll-back'
      const speed=!p.evadeChord?275:p.evadeTime<=ROLL_RECOVERY?155:forward?450:300
      p.x=clamp(p.x+p.evadeMove*speed*dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
    }
    else if (p.slide > 0 && p.y === FLOOR) {
      p.slide -= dt
      p.x = clamp(p.x + p.facing * 365 * dt, WALK_EDGE, WORLD_WIDTH-WALK_EDGE)
      state = 'slide'
      if (!p.slideHit && Math.abs(p.x-other.x) < 77 && Math.abs(p.y-other.y) < 45) {
        p.slideHit = true
        hits.push({target:other,damage:6,zone:'low',direction:p.facing,chainMove:'slide'})
      }
    }
    else if(powerStarter){
      const move=powerStarter.starter
      // The power touches with the original outstretched grab drawing (cell 1).
      // This entry is not the regular unblockable throw.
      const stats=powerStarter.entry==='close-grab'
        ? {...STRIKES[move],reach:powerStarter.reach,windup:powerStarter.grabContact??.135,
           duration:powerStarter.grabDuration??(powerStarter.grabContact ? .54 : .35)}
        : STRIKES[move]
      p.facing=Math.sign(other.x-p.x)||p.facing
      clearCancel(p)
      const windup=powerStarter.windup??0
      p.swing=stats.duration+windup
      p.strike={target:other,direction:p.facing,stats,move,beat:0,powerSpec:powerStarter}
      p.powerCooldown=.68+windup
      state=windup?'aria-power-windup':'melee-'+move
      if(windup){
        p.chargePose=powerStarter.chargeScreen?0:2
        publishPower(match,{fighter:i,target:1-i,character:match.fighters[i],direction:p.facing,step:0,variant:powerStarter.chargeScreen?'charged':'simple'},
          'power-windup','aria-power-windup',0,{duration:powerStarter.chargeScreen?windup+.17:windup})
      }
    }
    else if (braidSpecial && p.y < FLOOR && p.energy>=20) {
      const dir=other.x>=p.x?1:-1
      const toX=clamp(other.x+dir*72,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      p.energy-=20
      p.portal={fromX:p.x,fromY:p.y,toX,x:(p.x+toX)/2,y:Math.min(p.y-152,FLOOR-276),time:0}
      state='portal-swing'
    }
    else if (braidSpecial && p.y===FLOOR) {
      p.swing=STRIKES.braid.duration
      p.strike={target:other,direction:p.facing,stats:STRIKES.braid,move:'braid',beat:0}
      state='melee-braid'
    }
    else if (eyeSpecial && p.energy>=NAYLA_FLASH_COST) {
      p.energy-=NAYLA_FLASH_COST
      p.eyeFlashPending=true
      p.swing=1.05
      state='eye-flash'
    }
    else if (loreImbuePressed && !startingAttack && !c.charge && !c.jump && !c.down &&
      !(back && threatened) && canStartLoreImbue(p)) {
      p.energy-=LORE_IMBUE_COST
      p.loreImbueTime=LORE_IMBUE_TIME
      p.loreImbueHits=LORE_IMBUE_HITS
      p.loreImbueSerial=(p.loreImbueSerial??0)+1
      match.loreLimbEvents.push({kind:'imbue',fighter:i,serial:p.loreImbueSerial})
      state='idle'
    }
    else if (!lore && p.fireBuffer > 0 && hasFreeProjectile(p,match.shots,i)) {
      p.fireBuffer = 0
      p.projectileCooldown=PROJECTILE_COOLDOWN
      p.blueShotMode=match.practiceBlueShot&&joziel
        ? match.practiceBlueShot==='impulse'?'impulse':'normal'
        : match.livePowers&&match.fighters?.[i]==='joziel'?p.bufferedBlueShot??'normal':null
      p.bufferedBlueShot=null
      p.swing = p.blueShotMode ? .58 : nayla ? NAYLA_THROW_DURATION : .48
      state = 'shoot'
      if(aria)p.binaryShot=true
      else if(nayla)p.baquetaPending=true
      else if(!p.blueShotMode)match.shots.push({ x:p.x + 33*p.facing, y:p.y+floorOffset(p.x)-PROJECTILE_HEIGHT, direction:p.facing, owner:i, blueFire:joziel })
    }
    else if (back && p.airRecoveryGuard && p.y<FLOOR && !c.down) state='air-recovery-guard'
    else if (back && threatened && p.y === FLOOR && !c.charge && !preparingJump && !(c.down && c.attack)) state = c.down ? 'guard-low' : 'guard-high'
    else if (startingAttack || p.slideBuffer > 0 && p.y === FLOOR) {
      const sliding = p.slideBuffer > 0 && p.y === FLOOR
      if (sliding) {
        p.slideBuffer = 0
        p.slide = .76
      }
      // During pursuit, a new airborne button edge takes precedence over the buffered tap.
      const move=requestedMove||startingMove||'jab'
      clearCancel(p)
      if(p.pursuitTime>0){
        p.pursuitTime=0
        p.pursuitAttack=null
      }
      const stats=armBlueStrike(match,p,i,sliding?null:move)
      p.swing = sliding ? 0 : stats.duration
      state = sliding ? 'slide' : 'melee-'+move
      if(lore&&move==='throw')p.loreThrowVisual=false
      const powered = !lore && !sliding && move!=='throw' && move!=='combo' && c.charge && p.energy >= 30
      if (powered) p.energy -= 30
      if (!sliding) p.strike = {powered,target:other,direction:p.facing,stats,move,beat:0}
      else p.slideHit = false
    } else if (c.charge && p.y === FLOOR && !c.move && !c.down && !c.jump && !preparingJump) {
      const time = p.state === 'charge' ? p.frame + dt : 0
      p.chargePose = Math.min(6, Math.floor(time * 7 / .44))
      p.energy = Math.min(100, p.energy + 10 * dt)
      state = 'charge'
    } else if ((p.state === 'charge' || p.state === 'charge-release' && p.frame < .33) &&
      p.y === FLOOR && !c.move && !c.down && !c.jump && (lore || !c.fire)) {
      if (p.state === 'charge') {
        p.releasePose = p.chargePose
        p.chargeHoldTime = p.frame
      }
      const time = p.state === 'charge-release' ? p.frame + dt : 0
      p.chargePose = Math.max(0, p.releasePose - Math.floor(time * 7 / .33))
      state = 'charge-release'
    } else if (c.down && p.y === FLOOR && !preparingJump && !(fullKit && c.jump) &&
      !(p.state === 'landing' && p.frame + dt < LANDING_MOVING_TIME)) {
      if (!back) p.x = clamp(p.x + c.move * 94 * dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      state = back ? 'guard-low' : !c.move ? (fullKit?'crouch':'guard-low') : 'crawl'
    }
    else {
      const dash = fullKit && p.y === FLOOR && !c.jump && !preparingJump && (doubleBack || p.state === 'backdash' && p.frame+dt < .32)
      const braking = fullKit && p.y === FLOOR && !c.move && !c.jump &&
        (p.state === 'run' && p.frame >= .10 || p.state === 'run-stop' && p.frame + dt < .31)
      if(dash){
        if(p.state !== 'backdash')p.dashDirection=-p.facing
        p.backTapTime=0
        const speed=p.state==='backdash'?Math.max(0,470*(1-p.frame/.32)):470
        p.x=clamp(p.x+p.dashDirection*speed*dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      }
      if(braking){
        const speed=p.state==='run-stop'?Math.max(0,175*(1-p.frame/.31)):175
        p.x=clamp(p.x+p.facing*speed*dt,WALK_EDGE,WORLD_WIDTH-WALK_EDGE)
      }
      const walking=fullKit && p.y===FLOOR && !back && Math.abs(c.move)>0 && Math.abs(c.move)<.72
      const startingJump = c.jump && p.y === FLOOR && !preparingJump
      if (startingJump) {
        p.shortHop=fullKit && (c.shortHop || c.down)
        p.takeoffFacing=p.facing
        p.groundFlipDirection=fullKit && !p.shortHop && c.move*p.facing>.28 ? p.facing : 0
      } else if (preparingJump && p.frame + dt >= JUMP_PREP_TIME) {
        p.vy=-(p.shortHop ? SHORT_HOP_IMPULSE : JUMP_IMPULSE)
      }
      else if (c.jump && p.y < FLOOR && !p.doubleJump) {
        p.doubleJump = true
        p.jumpSpinDirection=Math.sign(c.move)||p.facing
        p.vy = -DOUBLE_JUMP_IMPULSE
      }
      const airborne=p.y<FLOOR || p.vy<0
      const planting = startingJump || preparingJump && !airborne
      const landing = p.state === 'landing' && !startingJump && p.frame + dt < (c.move ? LANDING_MOVING_TIME : LANDING_TIME)
      const speed=airborne ? (p.doubleJump ? 620 : p.shortHop ? 245 : 425) : back ? 165 : 245
      const velocity=walking&&!airborne ? Math.sign(c.move)*110 : c.move*speed
      const movement = planting || dash || braking ? 0 : landing ? velocity*Math.min(1,p.frame/.065) : velocity
      const pursuitDistance=p.pursuitTime>0 && airborne && isJuggle(other)
        ? Math.min(245*dt,Math.max(0,(other.x-p.x)*p.takeoffFacing-54))*p.takeoffFacing : 0
      const step=p.pursuitTime>0&&airborne&&!c.move?pursuitDistance:movement*dt
      p.x = clamp(p.x + step, WALK_EDGE, WORLD_WIDTH-WALK_EDGE)
      state = planting ? 'jump-prep' : airborne ? (p.doubleJump ? 'double-jump' : p.shortHop ? 'short-hop' : 'jump')
        : landing ? 'landing' : dash ? 'backdash' : braking ? 'run-stop' : c.move ? (back ? 'backstep' : walking ? 'walk' : 'run') : 'idle'
      if (state === 'idle' && fullKit && (p.state === 'crouch' || p.state === 'crouch-rise' && p.frame+dt < .15)) state='crouch-rise'
      if (state === 'idle' && (aria || lore) && (p.state === 'idle-phone' || p.state === 'idle-hair') && p.frame < 1.15) state=p.state
      if (state === 'idle' && (aria || lore) && p.state === 'idle' && p.frame >= 4.8) {
        p.lastIdleGesture=p.lastIdleGesture==='idle-phone'?'idle-hair':'idle-phone'
        state=p.lastIdleGesture
      }
      if(state==='idle' && joziel && p.state==='idle-flame' && p.frame<1.36)state='idle-flame'
      if(state==='idle' && joziel && p.state==='idle-hair' && p.frame<.90)state='idle-hair'
      if(state==='idle' && joziel && p.state==='idle' && p.frame>=4.8){
        const gestures=['idle-flame','idle-hair','idle-gesture']
        const index=((p.idleGestureIndex??-1)+1)%gestures.length
        p.idleGestureIndex=index
        state=gestures[index]
      }
      if(state==='idle' && nayla && (p.state==='idle-stick' && p.frame<1.2 || p.state==='idle-hair' && p.frame<.8))state=p.state
      if(state==='idle' && nayla && p.state==='idle' && p.frame>=4.8){
        p.lastIdleGesture=p.lastIdleGesture==='idle-stick'?'idle-hair':'idle-stick'
        state=p.lastIdleGesture
      }
      if (state === 'idle' && !aria && !nayla && (p.state === 'idle-gesture' && p.frame < 1.2 || p.state === 'idle' && p.frame >= 4.8)) state = 'idle-gesture'
    }
    const offGroundBefore=p.y<FLOOR
    p.attackLandingArt=Math.max(0,(p.attackLandingArt??0)-dt)
    p.vy += 1350 * dt
    p.y = Math.min(FLOOR, p.y + p.vy * dt)
    if (p.y === FLOOR) {
      if(offGroundBefore&&state.startsWith('melee-air-'))p.attackLandingArt=.126
      else if(state!=='idle'&&state!=='landing'&&!state.startsWith('melee-air-'))p.attackLandingArt=0
      if (state === 'jump' || state === 'short-hop' || state === 'double-jump' || state==='air-recovery-guard') state = 'landing'
      p.vy = 0
      p.doubleJump = false
      if(state!=='jump-prep') p.groundFlipDirection=0
    }
    if(p.y<FLOOR)p.attackLandingArt=0
    setPose(p,state,dt)
  })
  for(const event of breakers){
    const rival=match.players[event.target]
    rival.swing=0
    rival.strike=null
    rival.block=0
    rival.blockedMelee=false
    rival.slide=0
    rival.slideBuffer=0
    rival.fireBuffer=0
    rival.evadeTime=0
    rival.guardCross=null
    rival.binaryShot=false
    rival.baquetaPending=false
    rival.eyeFlashPending=false
    rival.pursuitTime=0
    rival.pursuitAttack=null
    clearCancel(rival)
    rival.combo.age=Math.max(COMBO_WINDOW,rival.combo.age)
    if(event.type==='combo-breaker'){
      rival.combo.hits=0
      rival.combo.damage=0
      rival.hurt=0
      rival.downed=false
      rival.knockback=0
      rival.recovery=0
      rival.vy=Math.max(0,rival.vy)
    }
    rival.breakerDirection=event.direction
    rival.breakerPushSpeed=event.type==='breaker'?GUARD_PUSH_SPEED:COMBO_PUSH_SPEED
    rival.breakerRecoil=BREAKER_RECOIL
    rival.breakerPose=match.fighters?.[event.target]==='aria'?'hurt-light':'hurt-body'
    rival.facing=-event.direction
    setPose(rival,rival.breakerPose)
    const combo=event.type==='combo-breaker'
    match.hitStop=Math.max(match.hitStop??0,combo?.070:.055)
    const source=match.players[event.fighter]
    match.defenseEvents.push({...event,x:(source.x+rival.x)/2,feet:source.y+floorOffset(source.x)})
  }
  if (!a.portal && !b.portal && !crossing(a) && !crossing(b) && Math.abs(a.x-b.x) < 52 && Math.abs(a.y-b.y) < 55) {
    const mid = clamp((a.x+b.x)/2,WALK_EDGE+26,WORLD_WIDTH-WALK_EDGE-26)
    const order=a.x===b.x?a.facing:Math.sign(b.x-a.x)
    const separated=[mid-26*order,mid+26*order]
    for(const [i,p] of match.players.entries()){
      // Keep collision and attack reach exact. Blend only the rendered
      // displacement caused by the pushbox snapping apart on roll recovery.
      if(match.fighters[i]==='aria'&&p.state==='roll-forward'&&p.evadeChord&&p.evadeTime<=ROLL_RECOVERY)
        p.crossDrawOffset=clamp((p.crossDrawOffset??0)+p.x-separated[i],-16,16)
      p.x=separated[i]
    }
  }
  match.players.forEach((p,i)=>{
    const [x,was,face]=gaitBefore[i]
    updateGroundGait(p,x,was,face)
  })
  match.shots = match.shots.filter(shot => {
    const previousX=shot.x
    if(shot.baqueta){
      shot.age+=dt
      if(shot.drop){
        const floor=FLOOR+floorOffset(shot.x)-3
        shot.drop.velocity+=930*dt
        shot.y=Math.min(floor,shot.y+shot.drop.velocity*dt)
        if(shot.y>=floor){
          if(!shot.drop.rest)match.baquetaEvents.push({kind:'baqueta-floor',character:'nayla',source:shot.owner,x:shot.x,y:floor})
          shot.drop.rest+=dt
          if(shot.drop.rest>=.18){
            shot.drop=null
            shot.returning=true
          }
        }
        return true
      }
      if(shot.x<=20 || shot.x>=WORLD_WIDTH-20){
        shot.x=clamp(shot.x,20,WORLD_WIDTH-20)
        shot.returning=true
      }
      if(shot.returning){
        const owner=match.players[shot.owner]
        const dx=owner.x+20*owner.facing-shot.x
        const dy=owner.y+floorOffset(owner.x)-95-shot.y
        const distance=Math.hypot(dx,dy)
        const travel=690*dt
        if(distance<=travel || shot.age>5)return false
        shot.x+=dx/distance*travel
        shot.y+=dy/distance*travel
        return true
      }
    }
    if(shot.layered)shot.age+=dt
    shot.x += shot.direction * (shot.impulse?805:610) * (shot.layered&&shot.age<1e-8?0:dt)
    if(shot.baqueta)shot.x=clamp(shot.x,20,WORLD_WIDTH-20)
    const target = match.players[1-shot.owner]
    if (!shot.hit && !(target.evadeChord && avoidingContact(target)) && target.x > Math.min(previousX,shot.x)-26 && target.x < Math.max(previousX,shot.x)+26 && Math.abs(shot.y-(target.y+floorOffset(target.x)-PROJECTILE_HEIGHT)) < 45) {
      match.impacts++
      if(shot.baqueta)match.baquetaChecks++
      const useReceiver=match.practiceReceiverFx||match.livePowers
      if(shot.binary&&!useReceiver)match.binaryBursts.push({x:shot.x,y:shot.y,age:0})
      const withReceiver=useReceiver&&(shot.layered||shot.binary)
      const projectile=withReceiver||shot.layered?{shot,targetIndex:1-shot.owner,x:shot.x,y:shot.y}:null
      hits.push({ target, damage: shot.baqueta?11:13, direction: shot.direction, baqueta:shot.baqueta?shot:null,projectile,auxiliary:shot.baqueta?null:'projectile',arrival:{x:shot.x,y:shot.y} })
      if(shot.baqueta){shot.hit=true;return true}
      return false
    }
    return shot.x > -30 && shot.x < WORLD_WIDTH+30
  })
  for (const {target, damage, direction, launch, knockdown, unblockable, linked, stun, baqueta, chainMove, contact, powerSpec, projectile, auxiliary, arrival, zone='body'} of hits) {
    const attacker=match.players.find(p=>p!==target)
    const infinite=match.jozielComboMode==='infinite'&&match.fighters?.[match.players.indexOf(attacker)]==='joziel'
    const corner=infinite&&(direction>0?WORLD_WIDTH-WALK_EDGE-target.x:target.x-WALK_EDGE)<=18
    const comboShot=match.jozielComboMode==='projectile'&&projectile?.shot.layered&&match.fighters?.[projectile.shot.owner]==='joziel'
    const comboMove=comboShot?'flame-shot':chainMove
    const juggling=isJuggle(target)
    if(juggling&&(target.juggleHits??0)>=JUGGLE_LIMIT)continue
    if ((chainMove && breakers.some(event=>match.players[event.target]===attacker)) ||
        target.breakerShield>0 || (guardCrossProtected.has(target) && chainMove!=='throw') ||
        (avoidingContact(target) && (powerSpec?.entry==='close-grab' || chainMove!=='throw' || !target.evadeChord)) ||
        target.hp === 0 || (target.downed && target.y === FLOOR)) continue
    const input = commands[match.players.indexOf(target)]
    const impactBefore=chainMove?poseSnapshot(attacker,target,FLOOR):null
    const lowGuard=input.down && (input.move * direction > .18 || Math.abs(input.move)<.18)
    const highGuard=!input.down && input.move * direction > .18
    const airGuard=target.state==='air-recovery-guard'&&target.airRecoveryGuard&&target.y<FLOOR&&highGuard&&zone!=='low'&&chainMove!=='throw'
    const guarding = !unblockable && (target.y === FLOOR||airGuard) && !target.hurt && !target.swing &&
      target.state !== 'charge' && target.state !== 'slide' &&
      ((lowGuard && zone!=='face') || (highGuard && zone!=='low'))
    if (guarding) {
      if(baqueta){baqueta.drop={velocity:30,rest:0};recordBaquetaContact(match,baqueta,target,true)}
      else if(auxiliary)recordExtraContact(match,target,1-match.players.indexOf(target),direction,zone,auxiliary,0,true,arrival)
      attacker.combo.age=Math.max(COMBO_WINDOW,attacker.combo.age)
      clearCancel(attacker)
      target.facing = -direction
      target.block = airGuard?0:.2
      target.blockedMelee=!airGuard&&Boolean(chainMove)
      setPose(target, airGuard?'air-recovery-guard':input.down ? 'guard-low' : 'guard-high')
      if(chainMove){
        if(match.showcaseMeter)target.energy=Math.min(100,target.energy+5)
        impactFeedback(match,target,direction,zone,chainMove,damage,true,contact,impactBefore)
      }
      continue
    }
    if(powerSpec&&match.time>0&&!hits.some(hit=>hit.target===attacker)&&confirmPower(match,attacker,target,powerSpec,direction,chainMove,zone,contact))return
    if(powerSpec?.entry==='close-grab')continue
    const source=match.players.indexOf(attacker)
    const limb=(match.fighters?.[source]==='lore'&&!powerSpec&&!projectile&&contact&&
      attacker.loreImbueTime>0&&attacker.loreImbueHits>0)?LORE_IMBUE_LIMBS[chainMove]:null
    const empoweredDamage=damage+(limb?LORE_IMBUE_DAMAGE:0)
    const scaledDamage=juggling?empoweredDamage*(1-.18*(target.juggleHits??0)):empoweredDamage
    // A spectator exhibition gives both bots time to show their moves.
    // Keep the timing and the human/live damage rules intact.
    const exhibitionScale=match.exhibition ? .17 : 1
    const dealt=Math.min(target.hp,Math.max(1,Math.round(scaledDamage*exhibitionScale)))
    const combo=attacker.combo
    const inCombo=combo.age<COMBO_WINDOW && isComboRecoil(target)
    combo.hits=(inCombo?combo.hits:0)+1
    combo.damage=(inCombo?combo.damage:0)+dealt
    combo.age=0
    const chainLimit=match.jozielComboMode==='projectile'?5:CHAIN_HIT_LIMIT
    const canChain=(Object.hasOwn(CHAIN_ROUTES,comboMove)||comboShot) &&
      (corner||combo.hits<chainLimit)&& (infinite||target.hp>dealt)
    if(canChain){
      attacker.cancelFrom=comboMove
      attacker.cancelTime=corner&&chainMove==='air-kick'?.52:
        (match.jozielComboLab||match.livePowers)&&chainMove==='uppercut'&&attacker.risingBlueHook?.31:CHAIN_CANCEL_TIME
    }else clearCancel(attacker)
    clearCancel(target)
    target.pursuitTime=0
    target.pursuitAttack=null
    target.combo.age=Math.max(COMBO_WINDOW,target.combo.age)
    if(!infinite)target.hp -= dealt
    if(match.practiceLockedInfinite&&corner&&comboMove)target.comboTrainingLock=true
    target.comboCaught=false
    // Annotate a confirmed ordinary throw for its animation only. The game
    // already launches the opponent in this same hit; don't move either fighter.
    if(chainMove==='throw'&&dealt>0&&match.fighters?.[source]==='lore'&&attacker.state==='melee-throw'&&!powerSpec)
      attacker.loreThrowVisual=true
    if(limb&&dealt>0){
      attacker.loreImbueHits--
      if(!attacker.loreImbueHits)attacker.loreImbueTime=0
      match.loreLimbEvents.push({kind:'hit',fighter:source,target:1-source,limb,move:chainMove,
        contact,serial:attacker.loreImbueSerial})
    }
    if(dealt>0&&projectile){
      const {shot,targetIndex,x,y}=projectile
      const fx=match.blueShotFx??(match.blueShotFx=[])
      fx.push({kind:'impact',x,y,impulse:shot.impulse,age:0,source:shot.owner,target:targetIndex,
        direction,anchor:target.x,style:shot.binary?'digital':'flame',binary:!!shot.binary,blueFire:!!shot.layered})
      if(fx.length>12)fx.shift()
    }
    if(match.showcaseMeter&&chainMove&&dealt>0)attacker.energy=Math.min(100,attacker.energy+9)
    target.meleeImpact=Boolean(chainMove)
    if(chainMove&&dealt>0)impactFeedback(match,target,direction,zone,chainMove,empoweredDamage,false,contact,impactBefore,Boolean(limb))
    if(baqueta&&dealt>0)recordBaquetaContact(match,baqueta,target,false)
    if(auxiliary&&dealt>0)recordExtraContact(match,target,source,direction,zone,comboShot?'flame-shot':auxiliary,dealt,false,arrival)
    if(comboShot)match.hitStop=Math.max(match.hitStop,.068)
    // Audio-only events, emitted after confirmed, unblocked damage.
    if(dealt>0 && ['jab','crouch-jab','air-punch','heavy-punch','uppercut','counter'].includes(chainMove)){
      match.punchContacts.push({target:match.players.indexOf(target),move:chainMove})
    }
    const interruptedRecovery=Boolean(target.airRecovery||target.airRecoveryUsed)
    target.airRecovery=null
    target.airRecoveryGuard=false
    target.airRecoveryWindow=0
    target.evadeTime = 0
    target.guardCross=null
    target.breakerRecoil=0
    target.breakerAction=0
    target.slide = 0
    target.slideBuffer = 0
    target.swing = 0
    target.binaryShot=false
    target.baquetaPending=false
    target.eyeFlashPending=false
    target.portal=null
    target.strike = null
    target.block = 0
    target.blockedMelee=false
    target.facing = -direction
    const targetFighter=match.fighters?.[match.players.indexOf(target)]
    const ariaTarget=targetFighter==='aria'
    const loreTarget=targetFighter==='lore'
    const customFall=ariaTarget || isJoziel(targetFighter) || targetFighter==='nayla' || loreTarget
    if (launch || knockdown || target.y < FLOOR || target.hp === 0 || ((ariaTarget||loreTarget) && damage>=17 && !canChain)) {
      const alreadyFalling = target.downed
      target.downed = true
      target.fall = launch || target.y < FLOOR ? 'back' : 'front'
      target.knockback = direction * 205
      if(juggling){
        target.juggleHits=(target.juggleHits??0)+1
        target.vy=Math.min(target.vy,-255+(target.juggleHits-1)*30)
        target.knockback=direction*90
      }else if (!alreadyFalling && target.fall === 'back') {
        target.juggleHits=0
        target.vy=Math.min(target.vy,-305)
        if(canChain)target.knockback=direction*100
      }
      if (!alreadyFalling && target.fall === 'front') {
        target.knockback = 0
        target.x = clamp(target.x + direction * 18, WALK_EDGE, WORLD_WIDTH-WALK_EDGE)
      }
      if(corner&&chainMove==='air-kick'&&attacker.comboKnee){
        target.comboCatch=true
        target.vy=-95
        target.knockback=direction*58
      }
      target.recovery = 0
      target.finalKO = target.hp === 0 && decidedAfterRound(match,match.players.indexOf(attacker))
      target.koLandedFromAir = false
      if(!alreadyFalling&&!interruptedRecovery&&target.hp>0&&launch&&target.vy<0&&chainMove!=='throw'&&!powerSpec)
        {target.airRecoveryWindow=AIR_RECOVERY_WINDOW;target.airRecoveryTraitsDecided=false}
      setPose(target, customFall && target.y < FLOOR ? 'air-hit' : target.fall + (target.fall === 'front' ? '-fall' : '-air'))
    } else {
      target.hurt = stun??(canChain?.42:combo.hits>=CHAIN_HIT_LIMIT?.19:.32)
      if(stun)target.eyeStun=stun
      target.impactPose=match.fighters?.[match.players.indexOf(target)]==='aria'?(damage>=14?'hurt-heavy':'hurt-light'):zone==='face'?'hurt-face':zone==='body'?'hurt-body':'hurt'
      target.x = clamp(target.x + direction * (inCombo||canChain ? 5 : 18), WALK_EDGE, WORLD_WIDTH-WALK_EDGE)
      setPose(target, target.impactPose)
      target.frame = 0
    }
  }
  if (match.time === 0 || a.hp === 0 || b.hp === 0) {
    // A decisive time-out still has a defeated fighter, without changing health.
    if (match.time === 0 && a.hp > 0 && b.hp > 0 && a.hp !== b.hp) {
      const [winner, loser] = a.hp > b.hp ? [a,b] : [b,a]
      if (decidedAfterRound(match,match.players.indexOf(winner)) && !((match.roundLimit??0)===match.round && winner.wins+1===loser.wins)) {
        const airborne = loser.y < FLOOR
        loser.fall = airborne ? 'back' : 'front'
        loser.finalKO = loser.downed = true
        loser.koLandedFromAir = false
        loser.knockback = loser.recovery = 0
        setPose(loser, airborne ? 'back-air' : 'ko-fall')
      }
    }
    match.ending = Number.EPSILON
    match.shots = []
  }
}

function updateGroundGait(p,previousX,previousState,previousFacing){
  if(p.y===FLOOR&&['walk','backstep','run'].includes(p.state)){
    const distance=Math.min(12,Math.abs(p.x-previousX))
    p.gaitDistance=(previousState===p.state&&previousFacing===p.facing?(p.gaitDistance??0):0)+distance
  }else p.gaitDistance=0
}

function setPose(p, state, dt = 0) {
  keepBluePose(p,state)
  p.frame = p.state === state ? p.frame + dt : 0
  p.state = state
}

function advanceBreakerGravity(p,dt){
  p.vy+=1350*dt
  p.y=Math.min(FLOOR,p.y+p.vy*dt)
  if(p.y===FLOOR)p.vy=0
}

function advanceFall(p, dt, betweenRounds = false, fighterId) {
  if (p.y < FLOOR || p.vy < 0) {
    let slide=p.knockback*dt
    if(p.powerTumble){
      const drag=p.powerTumble.drag
      const remaining=p.knockback*Math.exp(-dt*drag)
      slide=(p.knockback-remaining)/drag
      p.knockback=remaining
    }
    p.x = clamp(p.x + slide, WALK_EDGE, WORLD_WIDTH-WALK_EDGE)
    p.vy += 1350 * dt
    p.y = Math.min(FLOOR, p.y + p.vy * dt)
    p.vy = p.y === FLOOR ? 0 : p.vy
    advancePowerTumble(p,dt)
    if(p.y===FLOOR&&p.comboCatch&&!p.finalKO){
      p.comboCatch=false
      p.comboCaught=true
      p.downed=false
      p.hurt=.37
      p.knockback=0
      p.juggleHits=0
      p.impactPose='hurt-body'
      setPose(p,'hurt-body')
      return
    }
    if (p.finalKO && p.y === FLOOR) {
      p.koLandedFromAir = true
      setPose(p,'ko-fall')
      return
    }
    setPose(p,p.state==='air-hit' && p.frame+dt<.21?'air-hit':p.fall+'-air',dt)
    return
  }
  p.recovery += dt
  if (p.finalKO && !betweenRounds && p.recovery < KO_SETTLE_TIME) setPose(p,'ko-fall',dt)
  else if (p.finalKO && !betweenRounds) setPose(p,'ko-down',dt)
  else if (p.fall === 'front' && p.recovery < .29) setPose(p, 'front-fall', dt)
  else if (p.hp === 0 && !betweenRounds || p.recovery < .24) setPose(p, p.fall + '-down', dt)
  else if(betweenRounds && (p.state.endsWith('-down')||p.roundRiseElapsed!==undefined)){
    const elapsed=p.roundRiseElapsed??0
    p.roundRiseElapsed=elapsed+dt
    p.knockback=0
    if(elapsed<ROUND_RISE_DURATION){
      setPose(p,p.fall+'-rise')
      p.frame=roundRiseFrame(fighterId,p.fall,elapsed)
      return
    }
    if(elapsed<ROUND_RISE_DURATION+ROUND_RISE_READY){
      setPose(p,'ready',dt)
      return
    }
    delete p.roundRiseElapsed
    p.downed=false
    p.hurt=0
    // Preserve the final planted stance until round retreat begins.
  }
  else if (!betweenRounds && p.recovery < .54) setPose(p, p.fall + '-rise', dt)
  else {
    p.downed = false
    p.hurt = 0
    setPose(p, 'idle')
  }
}
