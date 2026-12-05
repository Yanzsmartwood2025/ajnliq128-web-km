const rounds=[
  { file:'round-one', fightAt:1.550875, label:'ROUND 1' },
  { file:'round-two', fightAt:1.427167, label:'ROUND 2' },
  { file:'deciding-round', fightAt:1.18, label:'FINAL ROUND' }
]

export function roundAnnouncement(round,limit=null){
  if(limit===null)return rounds[Math.max(0,Math.min(rounds.length-1,round-1))]
  if(round===limit&&round>1)return {...rounds[2],label:'FINAL ROUND · '+round}
  if(round===1||round===2)return rounds[round-1]
  return {file:'round',fightAt:1.05,label:'ROUND '+round}
}
