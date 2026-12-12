import {fighterSpriteScale} from './fighter-scale.mjs?v=flama-20261212-r2'
export const BLUE_SHOT_RELEASE=.28
const scale=fighterSpriteScale('joziel','shoot')
const poses={
  right:[[0,1,114,109],[.05,2,137,99],[.105,3,82,73],[.19,4,78,66],[BLUE_SHOT_RELEASE,5,147,92],[.43,6,119,113],[.51,7,126,117]],
  left:[[0,0,68,106],[.065,1,63,93],[BLUE_SHOT_RELEASE,2,26,90],[.39,3,26,90],[.44,4,61,93],[.51,5,68,106]]
}
export function blueShotPose(p,feet=p.y,at=p.frame){
  const keys=p.facing<0?poses.left:poses.right
  const key=keys.findLast(k=>k[0]<=at+1e-8)??keys[0]
  return {cell:key[1],x:p.x+(key[2]-96)*scale.x,y:feet+(key[3]-scale.soleRow)*scale.y}
}
