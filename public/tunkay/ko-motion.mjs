// A finishing fall has a short stagger and collapse, then locks its grounded pose.
export const KO_SETTLE_TIME = .30
export function koBackFrame(fighter,state,age,fromAir=false){
  const k=koContactFrame(state,age,fromAir)
  return fighter==='joziel'||fighter==='black'?[2,3,4,5][k]:k
}

export function koContactFrame(state, frame, fromAir = false) {
  if (state !== 'ko-fall') return 3
  if (fromAir) return frame < .075 ? 2 : 3
  return frame < .065 ? 0 : frame < .135 ? 1 : frame < .215 ? 2 : 3
}
