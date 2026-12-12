import {FLOOR,WORLD_WIDTH} from './combat.mjs?v=flama-20261212-r2'

const stride={
  default:{walk:[8,4],backstep:[9,4],run:[12,6]},
  aria:{walk:[8,4],backstep:[9,4],run:[12,6]},
  nayla:{walk:[9,4],backstep:[10,4],run:[13,4]},
  lore:{walk:[8,4],backstep:[8,4],run:[13,4]},
}
const clamp01=value=>Math.max(0,Math.min(1,value))

// Uses the unmodified simulation poses and positions. A visual stride that is
// pressing against a wall, or a frozen/corrected sprite, is not a new footfall.
export function bridgeContact(before,after,fighter,dt){
  if(!before||!after||!(dt>0)||!Number.isFinite(after.x))return null
  const x=clamp01(after.x/WORLD_WIDTH)
  if(before.y<FLOOR-.35 && after.y>=FLOOR && before.vy>=0){
    return {kind:'landing',x,amount:.54+.46*clamp01((before.vy-125)/440)}
  }
  if(before.y!==FLOOR||after.y!==FLOOR||before.state!==after.state||after.downed
     || !(after.frame>before.frame)||Math.abs(after.x-before.x)<18*dt)return null
  const cadence=(stride[fighter]??stride.default)[after.state]
  if(!cadence)return null
  const [fps,frames]=cadence
  const previous=Math.floor(before.frame*fps+1e-8)
  const current=Math.floor(after.frame*fps+1e-8)
  if(current<=previous || current%Math.floor(frames/2)!==1)return null
  return {kind:'step',x,amount:after.state==='run'?.37:after.state==='walk'?.25:.28}
}

export function createBridgeMotion(){
  let amount=0,x=.5
  return {
    add(events){
      if(!events.length)return
      const strength=events.reduce((sum,event)=>sum+event.amount,0)
      const point=events.reduce((sum,event)=>sum+event.x*event.amount,0)/strength
      const incoming=Math.min(1,strength)
      x=amount>.04?(x*amount*.28+point*incoming)/(amount*.28+incoming):point
      amount=Math.min(1,incoming+amount*.28)
    },
    advance(dt){if(dt>0)amount*=Math.exp(-dt*7.1)},
    read(){return amount>.008?{amount,x}:null},
    clear(){amount=0;x=.5},
  }
}
