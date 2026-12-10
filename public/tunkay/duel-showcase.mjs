const hold=Object.freeze({move:0})
const opening=[
  {at:.22,side:0,strike:'jab'},
  {at:1.16,side:1,strike:'jab'},
  {at:2.08,side:1,strike:'heavy-kick'}
]
export function prepareDuelShowcase(match){
  match.demoDuel=true
  match.demoOpening=0
  match.players[0].x=568
  match.players[1].x=624
}
// The short opening passes button inputs through the real combat engine,
// then hands back to the two CPU controllers. No result, HP or hit is set here.
export function showcaseOpeningCommands(match){
  if(!match.demoDuel||match.seconds-match.time>=2.74)return null
  const step=opening[match.demoOpening]
  const commands=[hold,hold]
  if(step&&match.seconds-match.time>=step.at){
    ++match.demoOpening
    commands[step.side]={move:0,attack:true,strike:step.strike}
  }
  return commands
}
