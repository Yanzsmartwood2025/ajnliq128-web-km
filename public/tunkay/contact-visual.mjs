import {fighterStandingHeight} from './fighter-scale.mjs?v=flama-20261212-r2'

// Use the physical intersection selected by strike registration, never an
// independently estimated spark offset when a calibrated contact is available.
export function strikeSparkPoint(burst,defender){
  const art=Number.isFinite(burst.contactX)&&Number.isFinite(burst.contactY)
  if(art)return {x:burst.contactX,y:burst.contactY}
  const height=fighterStandingHeight(defender)
  const point=burst.zone==='face'?.86:burst.zone==='low'?.23:.56
  return {x:burst.x,y:burst.feet-height*point}
}
