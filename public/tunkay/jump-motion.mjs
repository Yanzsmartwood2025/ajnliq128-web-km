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
  return state === 'jump-prep' || state === 'jump' || state === 'short-hop' || state === 'double-jump'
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
  const keys=fighter==='joziel'&&player.state==='jump' ? [['jump-full',0],['jump-full',1],['jump-full',2],['jump-full',2],['jump-full',3]] : airKeys[fighter]?.[player.state]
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
const airborneReaction=new Set(['air-hit','back-air','front-air','hurt','hurt-face','hurt-body'])
export const isFluidAerial=state=>['jump-prep','jump','short-hop','double-jump','landing','air-hit','back-air','front-air'].includes(state)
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

// The 8 Joziel poses already paint the rotation; Aria and Lore each have
// one inverted cell, whereas Nayla's tucked cell is upright. Subtract only
// what is painted in the current cell, not a second whole turn.
const TAU=Math.PI*2
const jozielRotationMarks=[0,.077,.147,.219,.275,.335,.400,.468]
const safeTime=t=>Number.isFinite(t)?Math.max(0,t):0
const sign=d=>d<0?-1:1
const pose=(stem,frame,phase,rotation=0,artAngle=0)=>({stem,frame,phase,rotation,artAngle})
function rotationBetween(t,lo,hi){return smooth((t-lo)/(hi-lo))}
const normalizedAngle=a=>Math.atan2(Math.sin(a),Math.cos(a))
function somersaultPose(player,fighter,double){
  if(!airKeys[fighter])return null
  const t=safeTime(player.frame)
  const dir=sign(double?player.jumpSpinDirection??jumpFacing(player):player.groundFlipDirection)
  if(fighter==='joziel'||fighter==='black'){
    let i=0
    while(i<7&&t>=jozielRotationMarks[i+1])i++
    // Hold the last cell of the same canonical directional sheet until landing.
    return pose('double-jump',i,t<.08?'launch':i<=2?'tuck':i<=5?'turn':i<7?'open':'extend')
  }
  const turn=rotationBetween(t,.085,.460)
  const bodyAngle=dir*TAU*turn
  const roll=rotation=>normalizedAngle(bodyAngle-rotation)
  const phase=t<.075?'launch':t<.175?'tuck':t<.39?'turn':t<.476?'open':'extend'
  const closeToFloor=player.vy>280
  switch(fighter){
    case 'aria': {
      if(t<.075)return pose('flip',0,phase)
      if(t>=.476)return pose('jump-extended',3,phase)
      if(t>=.395)return pose('flip',3,phase,roll(0))
      const inverse=turn>=.36&&turn<.64
      const artAngle=inverse?dir*Math.PI:0
      return pose('flip',inverse?2:1,phase,roll(artAngle),artAngle)
    }
    case 'nayla':
      if(t<.07)return pose('double-jump',0,phase)
      if(t<.118)return pose('double-jump',1,phase,roll(0))
      if(t<.400)return pose('double-jump',2,phase,roll(0))
      return double&&t>.59&&closeToFloor?pose('landing',0,'extend'):pose('double-jump',3,phase,roll(0))
    case 'lore': {
      if(t<.052)return pose('jump',1,phase)
      if(t<.094)return pose('double-jump',0,phase,roll(0))
      if(t>=.48)return pose(closeToFloor?'landing':'jump',closeToFloor?0:3,phase)
      if(t>=.40)return pose('double-jump',3,phase,roll(0))
      const inverse=turn>=.36&&turn<.64
      const artAngle=inverse?dir*Math.PI:0
      return pose('double-jump',inverse?2:1,phase,roll(artAngle),artAngle)
    }
    default: return null
  }
}

// Only the horizontal, first full jump uses a forward turn. The second
// press keeps the game's native double-jump move, with the same art stages.
export function firstJumpSomersault(player,fighter){
  if(player.state!=='jump'||!player.groundFlipDirection||safeTime(player.frame)>.53)return null
  return somersaultPose(player,fighter,false)
}

export function airImpactKey(player,fighter,offFloor,reducedMotion=false){
  const state=player.state
  if(!airKeys[fighter]||!offFloor||!airborneReaction.has(state))return null
  const t=safeTime(player.frame),fall=state==='back-air'||state==='front-air'
  let phase=fall?(player.vy>=130||t>.22?'recover':t<.075&&player.vy<0?'recoil':'follow')
    :t<.075?'recoil':t<.145?'follow':'recover'
  // A multi-beat suspension may keep the same air-hit state for seconds
  // while still launching/releasing the body. Match the original cels to
  // the direction of travel after the short first-recoil timing, not to
  // the age of the state alone.
  if(fighter==='joziel'&&t>=.145){
    phase=player.vy<-130?'recoil':player.vy>130?'recover':'follow'
    if(Math.abs(player.vy)<70&&t>.31)
      phase=(Math.floor((t-.31)/.16)%2)?'recover':'follow'
  }
  const index=phase==='recoil'?1:phase==='follow'?2:3
  // Lore's actual directional hurt sheet has only one airborne drawing.
  // Keep that silhouette and ease it backward, instead of borrowing a
  // grounded pose, reversing her hair or faking a second raster frame.
  const tLean=fall?smooth(t/.075)*(1-smooth((t-.12)/.22)):smooth(t/.045)*(1-smooth((t-.064)/.15))
  const tilt=reducedMotion?0:-sign(player.facing)*tLean*(fighter==='lore'?.21:.113)
  const stem=fighter==='lore'?'air-hit':fighter==='nayla'?'air-hit':'airhit'
  return {...pose(stem,fighter==='lore'?3:index,phase,tilt),impact:true,pivot:.54}
}

export function aerialPresentation(player,fighter,offFloor,reducedMotion=false){
  const impact=airImpactKey(player,fighter,offFloor,reducedMotion)
  if(impact)return impact
  let rolled=firstJumpSomersault(player,fighter)
  if(!rolled&&player.state==='double-jump')rolled=somersaultPose(player,fighter,true)
  if(rolled)return {...rolled,roll:true}
  // A roll ending at .53 s must not fall back to the generic bent apex on
  // the last portion of the same jump. Keep the intentional open silhouette.
  if(player.state==='jump'&&player.groundFlipDirection&&safeTime(player.frame)>.53){
    if(fighter==='aria')return pose('jump-extended',3,'extend')
    if(fighter==='nayla')return pose('double-jump',3,'extend')
    if(fighter==='lore')return pose(player.vy>280?'landing':'jump',player.vy>280?0:3,'extend')
  }
  const key=airJumpKey(player,fighter)
  return key?{...key,rotation:jumpFollowThrough(player,false,reducedMotion)}:null
}

// Preserve an airborne attack's cooldown and hitboxes at touchdown, but show
// the same planted landing frames as an uninterrupted jump for every fighter.
export function presentAttackLanding(player,floor){
  if(player.y!==floor||!(player.attackLandingArt>0)||player.hp<=0||player.downed||
     !(player.state==='idle'||player.state==='landing'||player.state.startsWith('melee-air-')))return player
  return {...player,state:'landing',frame:Math.max(0,.126-player.attackLandingArt)}
}
