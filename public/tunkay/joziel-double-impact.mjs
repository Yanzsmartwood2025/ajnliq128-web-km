// The four previously approved sheets depict only Joziel grabbing Aria.
// All coordinates are native 512×320 cels; the existing uniform fit is kept.
export const DOUBLE_IMPACT_ID='double-impact'
export const DOUBLE_IMPACT_FIRST_BEAT=.53
export const DOUBLE_IMPACT_SECOND_BEAT=1.24
const phaseTwo=.69
export const DOUBLE_IMPACT_FIT=Object.freeze({width:512,height:320,sole:316,scale:.58})
export const DOUBLE_IMPACT_SHEETS=Object.freeze({
  firstRight:'Primer-jalón-derecha.png',firstLeft:'Primer-jalón-izquierda.png',
  secondRight:'Joziel-Aria-mira-derecha.png',secondLeft:'Joziel-Aria-mira-izquierda.png'
})
export const JOZIEL_DOUBLE_IMPACT=Object.freeze({
  starter:'throw', entry:'close-grab', reach:72, grabContact:.28, grabDuration:.46,
  guardRejectBeforeContact:true, presentation:DOUBLE_IMPACT_ID,
  opening:0, openingCue:'double-impact-grab', total:1.44, releaseLaunch:410,releaseDrift:485,
  poses:[{at:0,state:'melee-throw',frame:.29,rate:.5}],
  beats:[
    {at:DOUBLE_IMPACT_FIRST_BEAT,cue:'double-impact-palm-1',damage:12,duration:.32,index:0},
    {at:DOUBLE_IMPACT_SECOND_BEAT,cue:'double-impact-palm-2',damage:18,duration:.36,index:1},
  ],
})
export const doubleImpactEligible=(match,index)=>
  match.fighters?.[index]==='joziel'&&match.fighters?.[1-index]==='aria'&&
  !(match.costumes?.[index]||match.costumes?.[1-index])
const cels1=[.12,.32,.53,phaseTwo]
const cels2=[.13,.27,.425,.55,.65,.77]
const handByBeat=[[[161,239],[330,250]],[[185,269],[320,267]]]
export function doubleImpactContact(index,direction,actorX,floor){
  const first=index===0,right=direction>0
  const pad=first?(right?78:426):(right?58:454)
  const hand=handByBeat[index]?.[right?0:1]
  if(!hand)return null
  return {contactX:actorX+(hand[0]-pad)*DOUBLE_IMPACT_FIT.scale,
    contactY:floor+(hand[1]-DOUBLE_IMPACT_FIT.sole)*DOUBLE_IMPACT_FIT.scale}
}
export function doubleImpactCel(time,direction){
  if(!Number.isFinite(time)||time<0||time>=JOZIEL_DOUBLE_IMPACT.total)return null
  const first=time<phaseTwo,right=direction>0
  const frame=(first?cels1:cels2).findIndex(end=>time+1e-8<(first?end:phaseTwo+end))
  const sheet=DOUBLE_IMPACT_SHEETS[(first?'first':'second')+(right?'Right':'Left')]
  const pad=first?(right?78:426):(right?58:454)
  return {first,right,frame,sheet,pad,columns:first?2:3}
}
