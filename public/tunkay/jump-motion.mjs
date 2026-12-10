export const JUMP_PREP_TIME = .06
export const JUMP_IMPULSE = 515
export const SHORT_HOP_IMPULSE = 295
export const LANDING_TIME = .20
export const LANDING_MOVING_TIME = .085

export function jumpPhase(velocity, shortHop = false) {
  const impulse = shortHop ? SHORT_HOP_IMPULSE : JUMP_IMPULSE
  if (velocity < -impulse * .8) return 0
  if (velocity < -impulse * .36) return 1
  if (velocity < impulse * .37) return 2
  return 3
}

export function jumpFacing(fighter) {
  const {state, facing, takeoffFacing} = fighter
  return state === 'jump-prep' || state === 'jump' || state === 'short-hop'
    ? takeoffFacing ?? facing
    : facing
}


// Original pose keys; physics and collision boxes continue to use world position.
// Ascending extension → knees gather at the apex → feet open for contact.
const jozielKeys={
  jump:[['jump-keys',0],['jump',2],['jump-keys',1],['jump',4],['jump',5]],
  'short-hop':[['hop',1],['hop',1],['hop',2],['hop',3],['hop',3]]
}
const airKeys={
  joziel:jozielKeys,black:jozielKeys,
  aria:{
    jump:[['jump-extended',1],['jump-extended',2],['jump',2],['jump',3],['jump-extended',3]],
    'short-hop':[['hop',1],['hop',1],['hop',2],['hop',3],['hop',3]]
  },
  nayla:{
    jump:[['jump',1],['jump',1],['jump',2],['landing',0],['jump',3]],
    'short-hop':[['short-hop',1],['short-hop',1],['short-hop',2],['short-hop',3],['short-hop',3]]
  },
  lore:{
    jump:[['jump',1],['jump',1],['jump',2],['jump',3],['jump',3]],
    'short-hop':[['short-hop',1],['short-hop',1],['short-hop',2],['short-hop',3],['short-hop',3]]
  }
}
export function airJumpKey(player,fighter){
  const keys=airKeys[fighter]?.[player.state]
  if(!keys)return null
  const ratio=player.vy/(player.state==='short-hop'?SHORT_HOP_IMPULSE:JUMP_IMPULSE)
  // The compressed apex gets its own beat. The extension becomes readable
  // just before touch; do not cycle in elapsed seconds on the way down.
  const cuts=player.state==='short-hop'?[-.78,-.34,.13,.57]:[-.87,-.34,.22,.61]
  let phase=cuts.findIndex(c=>ratio<c)
  if(phase<0)phase=4
  const [stem,frame]=keys[phase]
  return {stem,frame,phase}
}

export function landingKey(time,fighter){
  // The first 85 ms remain legible even when the player immediately moves.
  if(fighter==='lore'||fighter==='nayla')return time<.035?1:time<.107?2:3
  return time<.028?0:time<.075?1:time<.142?2:3
}

// A small counter-lean adds follow-through between drawings without rescaling art.
// Landing leans pivot at the feet so the soles stay anchored to the arena.
const smooth=t=>{const k=Math.max(0,Math.min(1,t));return k*k*(3-2*k)}
const landPulse=t=>Math.sin(Math.PI*smooth(t))
export const isFluidAerial=state=>['jump-prep','jump','short-hop','double-jump','landing'].includes(state)
export function jumpFollowThrough(player,flip=false,reducedMotion=false){
  if(flip||reducedMotion)return 0
  const direction=jumpFacing(player)??1
  if(player.state==='jump-prep')
    return direction*.059*smooth(player.frame/JUMP_PREP_TIME)
  if(player.state==='landing')
    return direction*.061*landPulse(player.frame/.115)
  if(player.state!=='jump'&&player.state!=='short-hop')return 0
  const impulse=player.state==='short-hop'?SHORT_HOP_IMPULSE:JUMP_IMPULSE
  const ratio=Math.max(-1,Math.min(1,player.vy/impulse))
  // Continuous lean across take-off, apex and extension. Art stays discrete:
  // no crossfade, extra gravity or displaced attack frame.
  const angle=ratio<0?.059*(1-smooth((ratio+1)/1.02)):.046*landPulse(ratio)
  return direction*angle*(player.state==='short-hop'?.8:1)
}

export function jumpCanvasRate({compact,stage3d,waiting,reduce,averageCost=0,players=[]}){
  if(waiting||stage3d)return 30
  if(!compact)return 0 // use available browser refresh on desktop
  if(!reduce&&averageCost>0&&averageCost<11&&players.some(p=>isFluidAerial(p.state)))return 45
  return 30
}

// Use the character's directional air artwork; only roll forward on a full first jump.
export function firstJumpSomersault(player, fighter) {
  if (player.state !== 'jump' || !player.groundFlipDirection || player.frame>.53) return null
  const direction = player.groundFlipDirection
  const progress = Math.max(0, Math.min(1, (player.frame - .035) / .43))
  if (fighter === 'joziel' || fighter === 'black') {
    return { stem:'double-jump', frame:Math.min(7, Math.floor(progress * 8)), rotation:0 }
  }
  if (!['aria','nayla','lore'].includes(fighter)) return null

  const turn = progress * progress * (3 - 2 * progress)
  const angle = direction * 2 * Math.PI * turn
  const wrapped = direction * 2 * Math.PI * (turn > .5 ? turn - 1 : turn)
  if (fighter === 'nayla') {
    // Her existing tucked pose has the correct hair, clothing and baquetas in each direction.
    return { stem:'double-jump', frame:progress < .10 ? 0 : progress > .88 ? 3 : 2, rotation:wrapped }
  }
  const inverted = turn >= .30 && turn <= .70
  return {
    stem:fighter === 'aria' ? 'flip' : 'double-jump',
    frame:progress < .12 ? 0 : progress > .86 ? 3 : inverted ? 2 : 1,
    rotation:inverted ? angle - direction * Math.PI : wrapped
  }
}
