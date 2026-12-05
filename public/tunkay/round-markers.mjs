// Record each scheduled round in its actual position, not a series of wins.
export function fightRoundMarkers(match, side, finished=false) {
  const limit=match.roundLimit??Math.max(1,(match.winsToFinish??2)*2-1)
  const results=match.roundResults??[]
  return Array.from({length:limit},(_,i)=>{
    const winner=results[i]
    if (winner===0||winner===1) return winner===side?'won':'lost'
    if (winner==='draw') return 'draw'
    if (finished) return 'unplayed'
    return match.round===i+1?'current':'pending'
  })
}
const rendered=new WeakMap()
const words={won:'ganada',lost:'perdida',draw:'empatada',current:'en curso',pending:'pendiente',unplayed:'no disputada'}

export function paintRoundMarkers(node,match,side,name,finished) {
  const history=match.roundResults??[]
  const key=[match.roundLimit,match.winsToFinish,match.round,side,name,finished,...history].join(':')
  if(rendered.get(node)===key)return
  rendered.set(node,key)
  const states=fightRoundMarkers(match,side,finished)
  const dots=states.map(state=>{
    const dot=node.ownerDocument.createElement('span')
    dot.className='round-marker'
    dot.dataset.state=state
    dot.setAttribute('aria-hidden','true')
    return dot
  })
  node.replaceChildren(...dots)
  node.setAttribute('aria-label',(name||'Luchador')+': '+states.map((state,i)=>'ronda '+(i+1)+' '+words[state]).join(', ')+'.')
}
