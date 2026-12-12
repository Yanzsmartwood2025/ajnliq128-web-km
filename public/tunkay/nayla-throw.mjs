import {fighterSpriteScale,SPRITE_CELL} from './fighter-scale.mjs?v=flama-20261212-r2'

export const NAYLA_THROW_RELEASE=.31
export const NAYLA_THROW_DURATION=.60
// Source-space palms identified on the release cell of each directional row.
const palms={right:[146,61],left:[44,61]}
export const naylaThrowFrame=t=>t<.07?0:t<NAYLA_THROW_RELEASE?1:t<.48?2:3
export function naylaThrowHand(player,feet){
  const [x,y]=palms[player.facing<0?'left':'right']
  const scale=fighterSpriteScale('nayla')
  return {x:player.x+(x-SPRITE_CELL/2)*scale.x,y:feet+(y-scale.soleRow)*scale.y}
}
export function naylaThrownStickPoint(shot){
  const age=Math.max(0,shot.age??0)
  if(shot.drop||shot.returning)return {x:shot.x,y:shot.y}
  const blend=Math.max(0,1-(Math.max(0,age-.034)/.14))
  return {x:shot.x+(shot.releaseX??0)*blend,y:shot.y+(shot.releaseY??0)*blend}
}
