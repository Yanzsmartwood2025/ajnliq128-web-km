export function readGamepad(pad, previous = {}) {
  const down = index => Boolean(pad?.buttons[index]?.pressed)
  const axis = pad?.axes[0] ?? 0
  const vertical = pad?.axes[1] ?? 0
  const held = {
    jump: down(0) || down(12) || vertical < -.55,
    fire: down(1),
    attack: down(2),
    heavyPunch: down(4),
    lightKick: down(5),
    heavyKick: down(7),
    power: down(11),
    pause: down(9)
  }
  const evadeHeld=held.attack&&held.lightKick
  const breakerHeld=held.heavyPunch&&held.heavyKick
  const breaker=breakerHeld&&!(previous.heavyPunch&&previous.heavyKick)
  const evade=!breakerHeld&&evadeHeld&&!(previous.attack&&previous.lightKick)
  const defensiveChord=evadeHeld||breakerHeld
  const strike=defensiveChord?undefined:
    held.heavyPunch&&!previous.heavyPunch?'heavy-punch':
      held.lightKick&&!previous.lightKick?'light-kick':held.heavyKick&&!previous.heavyKick?'heavy-kick':undefined
  return {
    held,
    pause: held.pause && !previous.pause,
    confirm: down(0) && !previous.confirm,
    command: {
      move: down(14) ? -1 : down(15) ? 1 : Math.abs(axis) > .23 ? axis : 0,
      down: down(13) || vertical > .48,
      jump: held.jump && !previous.jump,
      fire: held.fire && !previous.fire,
      attack: !defensiveChord && (held.attack && !previous.attack || Boolean(strike)),
      evade,
      breaker,
      power: held.power && !previous.power,
      strike,
      charge: down(3)
    }
  }
}

export function rumble(pad, strongMagnitude, weakMagnitude, duration) {
  try {
    const actuator = pad?.vibrationActuator
    const request = actuator?.playEffect
      ? actuator.playEffect('dual-rumble', {startDelay:0, duration, strongMagnitude, weakMagnitude})
      : pad?.hapticActuators?.[0]?.pulse?.(Math.max(strongMagnitude, weakMagnitude), duration)
    void request?.catch?.(() => {})
  } catch {
    // Some controllers expose the actuator without supporting vibration.
  }
}
