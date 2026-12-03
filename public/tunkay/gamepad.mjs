export function readGamepad(pad, previous = {}) {
  const down = index => Boolean(pad?.buttons[index]?.pressed)
  const axis = pad?.axes[0] ?? 0
  const vertical = pad?.axes[1] ?? 0
  const held = {
    jump: down(0) || down(12) || vertical < -.55,
    fire: down(1),
    attack: down(2),
    pause: down(9)
  }
  return {
    held,
    pause: held.pause && !previous.pause,
    confirm: down(0) && !previous.confirm,
    command: {
      move: down(14) ? -1 : down(15) ? 1 : Math.abs(axis) > .23 ? axis : 0,
      down: down(13) || vertical > .48,
      jump: held.jump && !previous.jump,
      fire: held.fire && !previous.fire,
      attack: held.attack && !previous.attack,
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
