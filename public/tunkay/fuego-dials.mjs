// Palette IDs are passed intact from the roster to the VS screen and battle renderer.
export const FUEGO_PALETTES=Object.freeze([
  {id:0,label:'Original',chip:'#dfe9f3',filter:'none'},
  {id:100,label:'Noche',chip:'#466481'},
  {id:101,label:'Ámbar',chip:'#e5a639',filter:'sepia(.42) saturate(1.28) hue-rotate(-8deg)'},
  {id:102,label:'Violeta',chip:'#b88bf0',filter:'sepia(.38) saturate(1.65) hue-rotate(229deg)'}
])
export const paletteChoice=id=>FUEGO_PALETTES.find(preset=>preset.id===Number(id))??FUEGO_PALETTES[0]
export function createPaletteSlots(){
  const values={left:0,right:0}
  return {
    forSide(side,id){return id==='black'?100:values[side]??0},
    choose(side,id){if(Object.hasOwn(values,side))values[side]=paletteChoice(id).id},
    adjust(side,level){if(Object.hasOwn(values,side))values[side]=volumenGuard(level,0)}
  }
}

export function volumenGuard(value,fallback=100){
  if(value==null||value===''||!Number.isFinite(Number(value)))return fallback
  return Math.max(0,Math.min(100,Math.round(Number(value))))
}

export function decorateFader(input,output){
  const sync=()=>{
    const value=Number(input.value)
    const max=Number(input.max)||100
    input.style.setProperty('--fader-level',100*value/max+'%')
    input.setAttribute('aria-valuetext',value+' %')
    output.value=value+'%'
  }
  input.classList.add('fuego-fader')
  input.addEventListener('input',sync)
  sync()
  return sync
}
