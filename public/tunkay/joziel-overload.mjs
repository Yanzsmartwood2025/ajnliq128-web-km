// Isolated review recipe: the ordinary move selector never opts in.
const strike = (at,move,damage,push,cue='overload-strike')=>({at,move,damage,push,cue,drag:15,duration:.29})
const pulse = (at,damage,push,cue)=>({at,damage,push,cue,drag:13,duration:.33})
const opening = [
  strike(.13,'jab',1,22),strike(.29,'heavy-punch',2,27),
  strike(.45,'jab',1,25),strike(.63,'heavy-kick',3,42),
  strike(.83,'heavy-punch',2,35),
]
const charging = [1.19,1.33,1.47,1.61].map(t=>pulse(t,1,21,'overload-charge'))
const rush = [
  strike(1.86,'jab',1,34,'overload-pressure'),
  strike(2.00,'heavy-punch',2,37,'overload-pressure'),
  strike(2.14,'light-kick',1,36,'overload-pressure'),
  strike(2.28,'jab',1,34,'overload-pressure'),
  strike(2.42,'heavy-kick',3,47,'overload-pressure'),
  strike(2.58,'heavy-punch',2,43,'overload-pressure'),
]
export const OVERLOAD_PACKETS=[3.72,4.21,4.77]
const sweep=[
 ...[2.92,3.06,3.20].map(t=>pulse(t,1,44,'overload-wall-wave')),
 ...OVERLOAD_PACKETS.map((t,i)=>({...pulse(t,1,44,'overload-energy-'+(i+1)),packet:i+1,duration:.39}))
]
export const OVERLOAD_EXPULSION=6.36
export const OVERLOAD_LAUGH=7.36
export const OVERLOAD_FINAL_CHARGE=5.79
const corner = [
  strike(5.23,'heavy-kick',3,48,'overload-inside'),
  strike(5.65,'uppercut',4,42,'overload-inside'),
]
const finish = {at:OVERLOAD_EXPULSION,cue:'overload-expel',damage:27,push:174,launch:415,drag:4.8,duration:1.02}
const swingPose=({at,move})=>({at:at-.10,state:'melee-'+move,frame:move==='heavy-kick'?.08:move==='uppercut'?.07:.04,rate:1})
const chargePose=(at,chargePose)=>({at,state:'charge',chargePose,frame:.20,rate:1})
export const JOZIEL_OVERLOAD={
  starter:'jab',reach:78,opening:1,openingCue:'overload-strike',
  presentation:'joziel-overload',total:8.43,overload:true,
  beats:[...opening,...charging,...rush,...sweep,...corner,finish],
  poses:[
    {at:0,state:'melee-jab',frame:.12},...opening.map(swingPose),
    chargePose(.98,1),chargePose(1.13,3),chargePose(1.30,4),chargePose(1.52,6),
    ...rush.map(swingPose),chargePose(2.68,5),chargePose(2.85,6),
    ...corner.map(swingPose),chargePose(OVERLOAD_FINAL_CHARGE,6),
    {at:6.24,state:'charge-release',chargePose:6,frame:.04},
    {at:6.67,state:'charge-release',chargePose:3,frame:.30},
    {at:7.04,state:'ready'},
    {at:OVERLOAD_LAUGH,state:'spiral-laugh',frame:0},
  ],
}

export function overloadPhase(time){
  return time<.97?'Golpes de flama':time<1.74?'Carga · cuatro pulsos':
    time<2.66?'Golpes de presión':time<OVERLOAD_PACKETS[0]?'Oleadas hacia la esquina':
    time<OVERLOAD_PACKETS[1]?'Descarga I':time<OVERLOAD_PACKETS[2]?'Descarga II':time<5.23?'Descarga III · esfera completa':
    time<OVERLOAD_FINAL_CHARGE?'Golpes dentro de la esfera':time<OVERLOAD_EXPULSION?'Carga final':
    time<OVERLOAD_LAUGH?'Expulsión total':'Risa de Joziel'
}

export function steerOverload(s,a,b,{edge,width,dt}){
  const t=s.time,d=s.direction
  if(t>=OVERLOAD_EXPULSION)return
  const gap=t>=.98&&t<1.74?76:t>=2.68&&t<5.04?72:t>=OVERLOAD_FINAL_CHARGE?61:52
  const delta=b.x-d*gap-a.x
  a.x=Math.min(width-edge,Math.max(edge,a.x+Math.sign(delta)*Math.min(Math.abs(delta),dt*560)))
}

export function overloadProfile(beat){
  const move=beat.move
  if(move){
    const kick=move.includes('kick')
    const face=move==='uppercut'||move==='heavy-kick'
    return {move,limb:kick?'foot':'fist',zone:face?'face':'body',band:face?.75:.58,
      pause:beat.cue==='overload-inside'?.034:.017}
  }
  if(beat.cue==='overload-expel')return {limb:'energy',zone:'body',band:.62,origin:[48,98],pause:.084}
  if(beat.packet)return {limb:'energy',zone:'body',band:.57,origin:[31,91],pause:[.035,.049,.065][beat.packet-1]}
  if(beat.cue==='overload-wall-wave')return {limb:'energy',zone:'body',band:.53,origin:[37,88],pause:.016}
  return {limb:'energy',zone:'body',band:.57,origin:[31,91],pause:.019}
}
