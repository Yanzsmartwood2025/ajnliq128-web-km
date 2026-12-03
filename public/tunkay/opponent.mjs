export function createOpponent(random = Math.random) {
  let reconsider = 0, attackIn = 0, command = { move: 0 }
  return (human, rival, dt) => {
    reconsider -= dt
    attackIn -= dt
    if (reconsider > 0) return { ...command, attack: false, jump: false }
    reconsider = .11 + random() * .12
    const gap = human.x - rival.x
    const direction = Math.sign(gap)
    const distance = Math.abs(gap)
    const reach = rival.energy >= 30 ? 137 : 86
    command = { move: 0 }
    if (human.swing > .22 && distance < 145 && random() < .55) {
      command = { move: -direction, jump: random() < .3 }
    } else if (distance < reach && Math.abs(human.y - rival.y) < 55 && attackIn <= 0) {
      command.attack = true
      attackIn = .55 + random() * .35
    } else if (rival.energy < 30 && distance > 150 && distance < 340 && !human.swing && random() < .65) {
      command.charge = true
    } else if (distance > reach - 12) {
      command.move = direction
    } else if (attackIn > .38) {
      command.move = -direction
    }
    return command
  }
}
