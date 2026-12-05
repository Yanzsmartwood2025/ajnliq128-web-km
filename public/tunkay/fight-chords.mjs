const bindings={
  attack:['light-kick','evade'],
  'light-kick':['attack','evade'],
  'heavy-punch':['heavy-kick','breaker'],
  'heavy-kick':['heavy-punch','breaker']
}

// A short grace period lets the two keys arrive across different render frames.
export function createFightChords(windowMs=46){
  const pending=new Map()
  return {
    down(action,now,emit){
      const binding=bindings[action]
      if(!binding){emit(action);return}
      const [partner,chord]=binding
      const other=pending.get(partner)
      if(other!==undefined&&now-other<=windowMs){
        pending.delete(partner)
        emit(chord)
      }else pending.set(action,now)
    },
    up(action,emit){
      if(pending.delete(action))emit(action)
    },
    flush(now,emit){
      for(const [action,at] of pending)if(now-at>=windowMs){
        pending.delete(action)
        emit(action)
      }
    },
    clear(){pending.clear()}
  }
}
