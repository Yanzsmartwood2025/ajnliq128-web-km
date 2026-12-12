import {ARIA_AERIAL_LASH_ZONES,ARIA_AERIAL_LASH_BANDS} from './aria-power-recipe.mjs'
import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'
import {authoredMeleeTip} from './melee-contact.mjs?v=flama-20261212-r2'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const powerProfiles={
  'drum-roll':{limb:'stick',zone:'body',band:.58,pause:.026,origin:[42,93]},
  'drum-kick':{limb:'foot',zone:'body',band:.69,pause:.055,move:'heavy-kick'},
  'baqueta-burst':{limb:'stick',zone:'body',band:.61,pause:.045,origin:[46,95]},
  uppercut:{limb:'fist',zone:'face',band:.76,pause:.066,move:'uppercut'},
  'blue-inferno-rain':{limb:'energy',zone:'body',band:.54,pause:.059,groundOrigin:true},
  'blue-inferno-launch':{limb:'energy',zone:'body',band:.66,pause:.082,groundOrigin:true},
  'blue-pillar':{limb:'energy',zone:'body',band:.57,pause:.066,groundOrigin:true},
  'final-cry':{limb:'energy',zone:'body',band:.63,pause:.076},
  roundhouse:{limb:'foot',zone:'body',band:.63,pause:.048},
  'low-kick':{limb:'foot',zone:'low',band:.26,pause:.041,move:'sweep'},
  'sky-kick':{limb:'foot',zone:'body',band:.68,pause:.054,move:'heavy-kick'},
  'aria-jab':{limb:'fist',zone:'body',band:.60,pause:.032,move:'jab'},
  'aria-kick':{limb:'foot',zone:'body',band:.52,pause:.040,move:'light-kick'},
  'aria-heavy-kick':{limb:'foot',zone:'body',band:.65,pause:.054,move:'heavy-kick'},
  'aria-braid-aerial':{limb:'braid',zone:'body',band:.59,pause:.047,origin:[28,123]},
  'aria-braid-recoil':{limb:'braid',zone:'low',band:.45,pause:.056,origin:[28,112]},
  'aria-punch':{limb:'fist',zone:'body',band:.64,pause:.050,move:'heavy-punch'},
  'aria-braid-snap':{limb:'braid',zone:'body',band:.67,pause:.062,origin:[28,123]},
  'aria-portal-burst':{limb:'energy',zone:'low',band:.30,pause:.060,groundOrigin:true},
  'aria-binary-bomb':{limb:'energy',zone:'body',band:.60,pause:.078,origin:[59,106]},
}
const lowStates=new Set(['crouch','crawl','guard-low','melee-crouch-jab','slide','melee-low-spin'])
const footMoves=new Set(['light-kick','heavy-kick','air-kick','sweep','slide','low-spin','spin'])
const moveLimb=move=>footMoves.has(move)?'foot':move==='braid'?'braid':move==='throw'?'grab':'fist'

export function poseSnapshot(source,target,floor){
  return {
    sourceState:source.state,targetState:target.state,
    sourceAirborne:source.y<floor-1,targetAirborne:target.y<floor-1,
    sourceFrame:source.frame,targetFrame:target.frame,
  }
}

// Both paths use world coordinates, including the bridge deck slope. The
// nested contract gives VFX both the actual limb origin and the body contact;
// legacy spark coordinates and collision geometry are not modified here.
export function buildImpactContact({
  source,target,character,defender,direction,kind='hit',move,cue,zone='body',
  deck=()=>0, calibrated=null, snapshot={}, profile=null, hitStop=0,
}){
  const sourceFeet=source.y+deck(source.x)
  const feet=target.y+deck(target.x)
  const sourceHeight=fighterStandingHeight(character)
  const targetHeight=fighterStandingHeight(defender)
  const targetLow=!snapshot.targetAirborne&&lowStates.has(snapshot.targetState)
  const height=targetHeight*(targetLow?.74:1)
  const band=profile?.band??(zone==='low'?.25:zone==='face'?.80:.60)
  const limb=profile?.limb??moveLimb(move)
  const tip=authoredMeleeTip(character,profile?.move??move,direction)
  const radius=height*.145
  const bodyX=target.x-direction*radius*.44
  const trueX=tip?source.x+tip.x:null
  const trueY=tip?sourceFeet+tip.y:null
  const xy=calibrated&&Number.isFinite(calibrated.contactX)&&Number.isFinite(calibrated.contactY)
    ?{x:calibrated.contactX,y:calibrated.contactY}
    :profile?{
      // Follow the receiving sprite if the limb's terminal point projects
      // beyond it. Practical contact stays within the near body silhouette.
      x:Number.isFinite(trueX)?target.x+direction*clamp((trueX-target.x)*direction,-radius,radius*.36):bodyX,
      y:Number.isFinite(trueY)?clamp(trueY,feet-height*Math.min(.90,band+.12),feet-height*Math.max(.11,band-.12)):feet-height*band,
    }:{x:target.x-direction*15,y:feet-height*band}
  return {
    ...xy,feet,direction,kind,move:move??null,cue:cue??null,limb,zone,
    sourceX:profile?.groundOrigin?target.x:(trueX??(source.x+direction*(profile?.origin?.[0]??sourceHeight*.19))),
    sourceY:profile?.groundOrigin?feet:(trueY??(sourceFeet-(profile?.origin?.[1]??sourceHeight*.57))),
    sourceMode:tip?'atlas':profile?.origin||profile?.groundOrigin?'effect':'body',
    hitStop, ...snapshot,
  }
}

const blueFlameBands=[.72,.50,.78,.37,.62,.82,.43,.58,.72,.52]
export const blueFlameBand=index=>blueFlameBands[index]??.58
export function powerImpactProfile(cue,pose,step){
  const profile=powerProfiles[cue]
  if(!profile)return null
  if(cue==='blue-inferno-rain'){
    const band=blueFlameBand(step)
    return {...profile,band,zone:band>.70?'face':band<.45?'low':'body',pause:.042}
  }
  if(cue==='aria-braid-aerial'){
    const zone=ARIA_AERIAL_LASH_ZONES[step]??'body'
    return {...profile,zone,band:ARIA_AERIAL_LASH_BANDS[zone]}
  }
  if(cue==='sky-kick'&&pose==='melee-air-kick')return {...profile,move:'air-kick',pause:.063}
  if(cue==='baqueta-burst'&&step===2)return {...profile,pause:.069}
  return profile
}
