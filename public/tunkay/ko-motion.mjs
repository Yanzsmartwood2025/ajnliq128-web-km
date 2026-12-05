// A finishing fall has a short stagger and collapse, then locks its grounded pose.
export const KO_SETTLE_TIME = .30

export function koContactFrame(state, frame, fromAir = false) {
  if (state !== 'ko-fall') return 3
  if (fromAir) return frame < .075 ? 2 : 3
  return frame < .065 ? 0 : frame < .135 ? 1 : frame < .215 ? 2 : 3
}
