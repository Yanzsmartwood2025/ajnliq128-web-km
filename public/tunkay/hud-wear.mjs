// Original portrait coordinates: outer lip corner, normalized in the source image.
const MOUTH={
  joziel:[.57,.340], black:[.57,.340], aria:[.589,.517], nayla:[.616,.500], lore:[.609,.410]
}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))

export function mapHudMouth(fighter,width,height,sourceWidth,sourceHeight,mirrored=false){
  const anchor=MOUTH[fighter]
  if(!anchor || !(width>0 && height>0 && sourceWidth>0 && sourceHeight>0))return null
  const scale=Math.max(width/sourceWidth,height/sourceHeight)
  const imageWidth=sourceWidth*scale,imageHeight=sourceHeight*scale
  const x=(width-imageWidth)*.5+anchor[0]*imageWidth
  const y=(height-imageHeight)*(fighter==='aria'?.24:.1)+anchor[1]*imageHeight
  const left=mirrored?width-x:x
  return left>=0&&left<=width&&y>=0&&y<=height?{left,top:y}:null
}

export function hudDamage(before,player){
  return before&&player?Math.max(0,before.hp-player.hp):0
}

export function mouthMarkOpacity(face){
  return clamp(((face??0)-.055)*1.65,0,.88)
}

export function createHudWear(hud){
  const elements=[...hud.querySelectorAll('.hud-portrait-stack')].map((stack,index)=>{
    const img=stack.querySelector('img')
    const cell={stack,img,index,mark:stack.querySelector('.hud-mouth-mark'),tint:stack.querySelector('.hud-portrait-hit'),id:null,flash:null,opacity:null}
    const place=()=>{
      const point=mapHudMouth(cell.id,img.clientWidth,img.clientHeight,img.naturalWidth,img.naturalHeight,index===1&&cell.id!=='aria')
      cell.mark.hidden=!point
      if(point){
        cell.mark.style.left=point.left+'px'
        cell.mark.style.top=point.top+'px'
      }
    }
    cell.place=place
    img.addEventListener('load',place)
    if(typeof ResizeObserver==='function')new ResizeObserver(place).observe(img)
    return cell
  })
  return {
    setEnabled(enabled){hud.dataset.wear=enabled?'on':'off'},
    setFighter(index,id){
      const cell=elements[index]
      if(cell.id===id)return
      cell.id=id
      cell.stack.dataset.fighter=id
      cell.stack.style.setProperty('--hud-portrait-art','url("'+cell.img.src+'")')
      cell.place()
    },
    reset(){
      for(const cell of elements){
        cell.flash?.cancel()
        cell.flash=null
      }
    },
    sync(wear,before,players,reducedMotion=false){
      for(const cell of elements){
        const opacity=mouthMarkOpacity(wear?.fighters[cell.index]?.face)
        if(opacity!==cell.opacity){
          cell.opacity=opacity
          cell.mark.style.opacity=String(opacity)
        }
        const damage=hudDamage(before?.[cell.index],players?.[cell.index])
        if(!damage)continue
        cell.flash?.cancel()
        const strength=reducedMotion?.28:clamp(.52+damage*.015,.52,.83)
        cell.flash=cell.tint.animate([{opacity:strength},{opacity:0}],{duration:reducedMotion?135:260,easing:'ease-out'})
      }
    }
  }
}
