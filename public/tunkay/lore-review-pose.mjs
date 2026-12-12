import {gaitFrame} from './gait-visual.mjs?v=1'
import {koBackFrame} from './ko-motion.mjs?v=flama-20261212-r2'
import {STRIKES} from './combat.mjs?v=flama-20261212-r2'
import {directionalContactFrame} from './strike-motion.mjs?v=flama-20261212-r2'
// Rendering only. Combat frames, input, damage, reach, and recovery windows are not redefined.
const p=(sheet,column)=>({sheet,column})
export const LORE_REVIEW_SHEETS=Object.freeze([2,3,8,10,20,23,26,27,28,29,30,33,35,37,103])
export function loreReviewPose(player,aerial=null){
  const {state,vy,hp}=player
  const duration=STRIKES[state?.slice(6)]?.duration??null
  const frame=Math.max(player.frame,duration!==null && player.swing>0 ? duration-player.swing : 0)+1e-8
  if((state==='ko'||state?.startsWith('ko-'))&&player.fall==='back'){
      const phase=koBackFrame('lore',state,frame,player.koLandedFromAir)
      return phase===3?p(139,0):p(35,phase)
    }
  if((state==='ko'||state.startsWith('ko-'))&&player.fall!=='back'&&koBackFrame('lore',state,frame,false)===3)return p(138,0)
  // Regular knockdowns and an early-round KO are rendered as front/back,
  // not ko-*. Use the approved grounded pose before checking health.
  if(state==='front-down'||(state==='front-fall'&&frame>=2/11)||(state==='front-rise'&&frame<1/12))return p(138,0)
  if(state==='back-down'||(state==='back-rise'&&frame<.048))return p(139,0)
  if(state==='back-rise')return p(37,frame<.132?1:frame<.216?2:3)
  if(hp<=0||player.finalKO||player.powerTumble)return null
  if(state==='combo-breaker'||(state==='melee-counter'&&player.breakerAction>0))return null
  switch(state){
    case 'walk':return p(2,gaitFrame(player,'lore',4,8)%4)
    case 'backstep':{
      const beat=gaitFrame(player,'lore',8,16)%8
      return p(beat%2?103:3,Math.floor(beat/2))
    }
    case 'jump-prep':return frame<.031?null:p(8,0)
    case 'jump':
    case 'double-jump':
      if(aerial?.roll&&frame>=.092&&frame<.475){
        const column=aerial.phase==='open'?2:aerial.artAngle?1:frame<.22?0:2
        return {...p(10,column),rotation:aerial.rotation}
      }
      if(aerial?.roll)return frame<.092?p(8,1):null
      if(state==='double-jump')return frame<.092?p(8,1):null
      if(vy< -206)return p(8,1)
      if(vy<190)return p(8,2)
      return null // End extension remains the dedicated, calibrated jump/land art.
    case 'landing':return frame<.064?p(8,3):null
    case 'melee-combo':
      // Existing dedicated move art supplies the bridges; the new atlas supplies
      // the exact .10/.21/.42 contact silhouettes for this three-beat combo.
      if(frame<.10)return p('jab',0)
      if(frame<.149)return p(23,0)
      if(frame<.181)return p('jab',2)
      if(frame<.21)return p('cross',0)
      if(frame<.265)return p(23,1)
      if(frame<.32)return p('cross',2)
      if(frame<.42)return p('kick',1)
      if(frame<.485)return p(23,2)
      if(frame<.54)return p('kick',2)
      if(frame<.60)return p('kick',3)
      return p(23,3)
    case 'roll-forward':
    case 'roll-back':return p(state==='roll-forward'?26:27,frame<.085?0:frame<.165?1:frame<.26?2:3)
    case 'dodge':return p(28,frame<.068?0:frame<.125?1:frame<.253?2:3)
    case 'melee-counter':return p(29,frame<.068?0:frame<.14?1:frame<.233?2:3)
    case 'melee-air-punch':return p(20,directionalContactFrame('lore',state,frame,player.facing))
    case 'air-hit':return p(33,frame<.065?2:frame<.11?0:frame<.166?1:3)
    case 'back-air':
      return vy>=0&&frame>=.125?p(35,frame<.20?1:2):null
    case 'melee-throw':
      // An unsuccessful attempt extends a hand but never shows a completed toss.
      return p(30,frame<.12?1:frame<.30?0:player.loreThrowVisual&&frame<.426?2:3)
    default:return null
  }
}
