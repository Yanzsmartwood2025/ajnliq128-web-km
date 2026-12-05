const names = Object.freeze({aria:'Aria',nayla:'Nayla',joziel:'Joziel',black:'Black',lore:'Lore'})
const fightName = id => Object.hasOwn(names, id) ? names[id] : null
const line = (presenter, text) => ({presenter,text})

export function fuegoMatchResult(winner, score) {
  const safeScore = typeof score === 'string' && /^\d{1,2} · \d{1,2}$/.test(score) ? score : null
  const suffix = safeScore ? ' Marcador final: '+safeScore+'.' : ''
  const name = fightName(winner)
  if (winner === 'draw') return [
    line('Maia','Empate. Nadie se queda con la pelea.'+suffix),
    line('Noa','Ninguno cedió el último paso. El misterio sigue abierto.'),
  ]
  if (!name) return []
  return [
    line('Maia',name+' gana la pelea.'+suffix),
    line('Noa','Y La Flama Blanca ya tiene un nombre para recordar esta noche.'),
  ]
}

export function createFuegoFightCommentary({now=Date.now,cooldownMs=7000}={}) {
  let serial = null, lastCue = -Infinity, moments = new Set(), history = [], worstGaps = [0,0]
  const observe = (frame) => {
    if (!frame || !Number.isInteger(frame.serial) || frame.serial < 1
      || !Array.isArray(frame.fighters) || frame.fighters.length !== 2
      || !Array.isArray(frame.hp) || frame.hp.length !== 2
      || frame.hp.some(hp=>!Number.isFinite(hp)||hp<0||hp>100)) return []
    const fighters=frame.fighters.map(fightName)
    if (fighters.some(name=>!name)) return []
    if (serial !== frame.serial) {
      serial=frame.serial; moments=new Set(); history=[]; worstGaps=[0,0]; lastCue=-Infinity
    }
    if (frame.finished) {
      if (moments.has('final')) return []
      const result=fuegoMatchResult(frame.winner,frame.score)
      if (result.length) moments.add('final')
      return result
    }
    if (!frame.active || frame.hp.some(hp=>hp===0)) return []
    const t=now()
    history=history.filter(row=>t-row.t<=2500)
    const peak=frame.hp.map((hp,i)=>Math.max(hp,...history.map(row=>row.hp[i])))
    history.push({t,hp:[...frame.hp]})
    const gaps=frame.hp.map((hp,i)=>frame.hp[1-i]-hp)
    worstGaps=worstGaps.map((n,i)=>Math.max(n,gaps[i]))
    if (t-lastCue<cooldownMs) return []
    const cue = (key, maize, noa) => {
      if (moments.has(key)) return []
      moments.add(key);lastCue=t
      return [line('Maia',maize),line('Noa',noa)]
    }
    const order=frame.hp[0]<=frame.hp[1]?[0,1]:[1,0]
    for (const i of order) {
      const name=fighters[i], rival=fighters[1-i], hp=frame.hp[i]
      if (hp<=22 && gaps[i]>=12 && !moments.has('apuros'+i))
        return cue('apuros'+i,name+' está en apuros; le queda muy poca vida.','Le toca ganar espacio. '+rival+' lleva ventaja, pero esto no ha terminado.')
      if (worstGaps[i]>=24 && gaps[i]<=5 && !moments.has('remontada'+i))
        return cue('remontada'+i,name+' recortó la diferencia. Esto se volvió a abrir.','Sí, la ventaja de '+rival+' ya no es la de hace un momento.')
      if (peak[i]-hp>=18 && !moments.has('daño'+i))
        return cue('daño'+i,'Ese intercambio le costó vida a '+name+'.','Y '+rival+' empieza a tomar la iniciativa. A ver cómo responde.')
    }
    return []
  }
  return Object.freeze({observe})
}
