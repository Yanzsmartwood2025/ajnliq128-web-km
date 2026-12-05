// Reviewed speech turns for the concert's Maia / Noa pair. They are captions
// in this preview. An authenticated, operator-only production adapter can
// feed the same text to the existing voice service, not to browser-side keys.
const schedules = Object.freeze({
  entrada: [
    ['Maia', 'Esto es El Fuego: La Flama Blanca. Estamos preparando el evento. Esta noche abrimos la arena, no todos sus secretos.'],
    ['Noa', 'Lo sé, faltan nombres. Por ahora, veamos quién entra al puente. Los demás aún no cruzan.'],
  ],
  control: [
    ['Maia', 'Hacemos una breve pausa de ensayo para revisar la señal.'],
    ['Noa', 'En cuanto esté todo listo volvemos a la arena.'],
  ],
  pausa: [
    ['Maia', 'Terminó la pelea. Hacemos una pausa y volvemos a la arena.'],
    ['Noa', 'Para las próximas ediciones estamos preparando nuevas técnicas y cadenas de golpes. Las mostramos cuando estén listas.'],
  ],
  taller: [
    ['Maia', 'Algunos nombres todavía se guardan bajo llave. El próximo adelanto mostrará lo que uno de ellos está preparando.'],
    ['Noa', 'Y no diremos quién todavía. Antes tiene que ganarse su lugar en la arena.'],
  ],
})

export function fuegoPresenterTurns(moment) {
  if (!Object.hasOwn(schedules, moment)) return []
  return schedules[moment].map(([presenter,text]) => ({presenter,text}))
}

export function fuegoBreakMoment(completedMatches) {
  return Number.isSafeInteger(completedMatches) && completedMatches > 0 && completedMatches % 3 === 0
    ? 'taller'
    : 'pausa'
}
