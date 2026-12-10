// Victory choreography samples AUTHORED cells; effects never substitute for a missing exact gesture.
const k=(at,cell,stem='victory')=>({at,cell,stem})
const CHOREOGRAPHY={
  lore:[
    {id:'coqueta',fx:'kiss',beats:[k(0,0),k(.25,1),k(.58,2),k(1.02,2)]},
    {id:'baile',fx:'dance',beats:[k(0,0),k(.24,1),k(.52,2),k(.79,1),k(1.06,2),k(1.29,0),k(1.55,2)]}
  ],
  aria:[
    {id:'baile',fx:'dance',beats:[k(0,1),k(.21,0),k(.47,1),k(.69,0),k(.93,2),k(1.19,3)]},
    {id:'telefono',fx:'phone',beats:[k(0,1),k(.19,0,'phone'),k(.42,1,'phone'),k(.66,2,'phone'),k(1.18,3,'phone'),k(1.60,2)]}
  ],
  nayla:[
    {id:'pirueta',fx:'stick',beats:[k(0,0),k(.20,1,'stick-trick'),k(.44,2,'stick-trick'),k(.75,3,'stick-trick'),k(1.05,2),k(1.32,3)]},
    {id:'bateria',fx:'drum',beats:[k(0,0),k(.18,0,'drumroll'),k(.31,1,'drumroll'),k(.44,2,'drumroll'),k(.57,3,'drumroll'),k(.70,0,'drumroll'),k(.85,2,'drumroll'),k(1.04,1,'stick-trick'),k(1.25,2,'stick-trick'),k(1.51,3)]}
  ],
  joziel:[
    {id:'recarga',fx:'blue-charge',beats:[k(0,0),k(.19,1,'charge'),k(.37,3,'charge'),k(.58,5,'charge'),k(.84,6,'charge'),k(1.10,7,'charge'),k(1.27,2),k(1.56,3)]},
    {id:'desvanecer',fx:'blue-vanish',beats:[k(0,1),k(.25,2),k(.51,0,'flame-idle'),k(.74,2,'flame-idle'),k(1.07,1),k(1.24,3)]}
  ]
}
// Four original sheets are kept byte-for-byte. Facing transitions use each
// authored direction; a deliberate look toward the camera can use the frontal
// victory rows. No transform turns one anatomical side into the other.
const RIGHT='right',LEFT='left'
const beat=(at,row,col,side)=>({at,row,col,side})
const row=(side)=>((at,r,c)=>beat(at,r,c,side))
const R=row(RIGHT),L=row(LEFT)
const GESTURES={
  aria:{
    right:[
      [R(0,0,0),R(.13,1,1),R(.27,2,0),R(.40,0,2),R(.55,2,2),R(.70,2,3),
       R(.86,1,1),R(1.01,2,0),R(1.14,2,1),R(1.29,2,2),R(1.48,2,3),R(1.69,2,1)],
      [R(0,0,0),R(.13,2,0),R(.24,3,0),R(.40,3,1),R(.64,3,2),R(.90,3,3),
       R(1.15,3,2),R(1.35,3,1),R(1.55,3,0),R(1.72,2,1)],
    ],
    left:[
      [L(0,0,0),L(.13,1,1),L(.26,1,2),R(.42,2,0),R(.58,2,2),R(.72,2,3),
       L(.87,0,2),R(1.03,2,0),R(1.18,2,1),R(1.33,2,2),R(1.49,2,3),L(1.68,1,0)],
      [L(0,0,0),L(.13,0,2),R(.26,3,0),R(.43,3,1),R(.65,3,2),R(.90,3,3),
       R(1.12,3,2),R(1.33,3,1),R(1.54,3,0),L(1.72,1,0)],
    ],
  },
  lore:{
    right:[
      [R(0,1,0),R(.13,1,1),R(.27,2,0),R(.43,2,1),R(.63,2,2),R(.82,2,0),
       R(.96,2,3),R(1.15,1,2),R(1.32,3,3),R(1.57,2,3)],
      [R(0,1,0),R(.14,3,0),R(.28,1,1),R(.42,3,1),R(.57,3,2),R(.72,1,2),
       R(.86,3,0),R(1.00,3,2),R(1.16,3,1),R(1.35,1,0),R(1.57,3,3)],
    ],
    left:[
      [L(0,0,0),L(.13,1,1),L(.27,0,1),R(.43,2,1),L(.63,1,2),L(.81,0,2),
       R(.98,2,3),L(1.15,0,1),L(1.36,1,1),L(1.60,1,0)],
      [L(0,1,0),L(.14,1,1),L(.28,0,1),L(.42,1,2),R(.57,3,1),R(.70,3,2),
       R(.86,3,0),L(1.00,1,1),L(1.15,0,2),L(1.33,1,2),L(1.57,0,0)],
    ],
  }
}
export function victoryGesture(fighter,elapsed,variant=0,facing=1){
  const track=GESTURES[fighter]?.[facing<0?LEFT:RIGHT]?.[victoryVariant(variant)]
  if(!track)return null
  const t=time(elapsed)
  let index=0
  while(index+1<track.length&&t>=track[index+1].at)index++
  const b=track[index]
  const duration=(track[index+1]?.at??2.42)-b.at
  const progress=clamp((t-b.at)/Math.max(.01,duration))
  return {...b,index,progress,settled:index===track.length-1}
}
const CLIPS={
  lore:[[0,.25,.58],[0,.21,.52,.79,1.06,1.29,1.55]],
  aria:[[0,.21,.47,.69,.93,1.19],[0,.19,.42,.66,1.18,1.60]],
  nayla:[[0,.20,.44,.75,1.05,1.32],[0,.18,.44,.70,1.04,1.51]],
  joziel:[[0,.19,.58,1.27,1.56],[0,.25,.51,.74,1.07,1.24]]
}
const FALLBACK={
  lore:[[0,1,2],[0,1,2,1,2,0,2]],
  aria:[[1,0,1,0,2,3],[1,2,2,2,2,3]],
  nayla:[[0,1,2,3,2,3],[0,1,2,1,2,3]],
  joziel:[[0,1,2,1,3],[1,2,0,2,1,3]]
}
export const VICTORY_BANNER_AT=1.83
export const VICTORY_FREEZE_AT=2.8
const key=f=>f==='black'?'joziel':f
const clamp=(x,min=0,max=1)=>Math.min(max,Math.max(min,x))
const smooth=(lo,hi,x)=>{const t=clamp((x-lo)/(hi-lo));return t*t*(3-2*t)}
const time=x=>Number.isFinite(x)?Math.max(0,x):0
function active(times,t){
  let index=0
  while(index+1<times.length && t >= times[index+1])index++
  return index
}
// For a match serial that starts at 0, win animations alternate: 0,1,0,1.
// Store the result once per match; do not base it on rendering frame or wall time.
export function victoryVariant(matchSerial=0){
  return Number.isSafeInteger(matchSerial)&&matchSerial>=0 ? matchSerial%2 : 0
}
export function victoryPoseIndex(fighter,elapsed,variant=0){
  const who=key(fighter)
  if(!Object.hasOwn(CLIPS,who))return null
  const v=victoryVariant(variant)
  return FALLBACK[who][v][active(CLIPS[who][v],time(elapsed))]
}
// All transforms are around the WORLD floor contact point, not around image center.
// Only Aria's already authored first frame has an emphatic hop; Lore keeps boots planted.
export function victoryMotion(fighter,elapsed,variant=0,reducedMotion=false){
  const who=key(fighter)
  if(!Object.hasOwn(CHOREOGRAPHY,who))return null
  const t=time(elapsed),v=victoryVariant(variant)
  const ch=CHOREOGRAPHY[who][v]
  const at=active(ch.beats.map(b=>b.at),t), b=ch.beats[at]
  const beatPower=smooth(.08,.35,t)*(1-smooth(1.43,1.78,t))
  const pulse=beatPower*Math.sin(t*Math.PI*(who==='lore'?5.2:5.65))
  const isDance=ch.fx==='dance'
  const isVanish=ch.fx==='blue-vanish'
  const planted=who==='aria'||who==='lore'
  const phrase=smooth(.07,.29,t)*(1-smooth(1.56,1.97,t))
  const amplitude=isDance?.087:who==='lore'?.049:.040
  const upperShear=planted&&!reducedMotion?phrase*amplitude*(.81*Math.sin(t*Math.PI*(isDance?3.95:2.18))+.19*Math.sin(t*Math.PI*7.1)):0
  const phase=clamp((t-.92)/.75)
  const bodyOpacity=isVanish?1-smooth(1.18,1.73,t):1
  return {
    id:ch.id,fx:ch.fx,stem:b.stem,cell:b.cell,fallbackCell:victoryPoseIndex(fighter,t,v),localTime:t-b.at,
    time:t,
    // Feet stay in world space while the upper silhouette follows the beat.
    offsetX:planted?0:!reducedMotion&&isDance?pulse*5:0,
    offsetY:0,tilt:planted?0:!reducedMotion&&isDance?pulse*.025:0,
    upperShear,opacity:bodyOpacity,
    cues:{
      kiss:ch.fx==='kiss'?smooth(.62,.71,t)*(1-smooth(.86,1.08,t)):0,
      flourish:ch.fx==='stick'&&t>=.2&&t<1.05 ? t-.2 : ch.fx==='drum'&&t>=1.04&&t<1.51 ? t-1.04 : null,
      drum:ch.fx==='drum'&&b.stem==='drumroll' ? t-.18 : null,
      charge:ch.fx==='blue-charge'?smooth(.12,.58,t)*(1-smooth(1.13,1.43,t)):isVanish?smooth(.26,.92,t)*(1-smooth(1.37,1.83,t)):0,
      fade:isVanish?phase:0
    }
  }
}
// Optional effects in world coordinates. Call 'rear' before sprite and 'front' after it.
// The phone and drumsticks themselves are not synthesized here: their authored sprite
// and existing Nayla props are sampled via motion.stem and motion.cues, respectively.
export function drawVictoryAccent(ctx,motion,x,feet,bodyHeight,facing=1,layer='front',reducedMotion=false){
  if(!motion||!(bodyHeight>0))return
  const {charge,kiss,fade}=motion.cues
  const fore=layer==='front', f=facing<0?-1:1
  if((charge<=.01||fore)&&!(fore&&(kiss>.015||fade>0&&fade<1)))return
  ctx.save()
  try{
    if(charge>.01&&!fore){
      const y=feet-bodyHeight*.43,r=Math.max(12,bodyHeight*.47)
      const aura=ctx.createRadialGradient(x,y,0,x,y,r)
      aura.addColorStop(0,'rgba(93,184,255,.28)')
      aura.addColorStop(.52,'rgba(59,157,255,.18)')
      aura.addColorStop(1,'rgba(32,90,255,0)')
      ctx.globalAlpha=charge*.79
      ctx.fillStyle=aura
      ctx.fillRect(x-r,y-r,r*2,r*2)
      if(!reducedMotion){
        ctx.fillStyle='#8cd0ff'
        for(let i=0;i<8;i++){
          const u=((motion.time*(.64+i*.04)+i*.13)%1)
          const side=i%2?1:-1
          ctx.globalAlpha=charge*Math.sin(Math.PI*u)*.55
          ctx.beginPath()
          ctx.arc(x+side*bodyHeight*(.11+i*.017)*(.75+u*.45),feet-bodyHeight*(.08+.77*u),1.3+i%3*.38,0,Math.PI*2)
          ctx.fill()
        }
      }
    }
    if(kiss>.015&&fore&&!reducedMotion){
      const t=smooth(.63,1.09,motion.time)
      const h=bodyHeight*.052
      ctx.translate(x+f*(bodyHeight*.14+bodyHeight*.22*t),feet-bodyHeight*(.79+.15*t))
      ctx.scale(f,1)
      ctx.globalAlpha=kiss*.88
      ctx.fillStyle='#ff98c8'
      ctx.beginPath()
      ctx.moveTo(0,h*.76)
      ctx.bezierCurveTo(-h*1.8,-h*.41,-h*.58,-h*1.32,0,-h*.54)
      ctx.bezierCurveTo(h*.58,-h*1.32,h*1.8,-h*.41,0,h*.76)
      ctx.fill()
    }
    if(fade>0&&fade<1&&fore&&!reducedMotion){
      ctx.globalAlpha=Math.sin(Math.PI*fade)*.71
      ctx.fillStyle='#a8d9ff'
      for(let i=0;i<12;i++){
        const dx=(i/11-.5)*bodyHeight*(.35+.45*fade)
        const dy=bodyHeight*(.17+((i*5)%12)*.062+fade*.23)
        ctx.fillRect(x+dx,feet-dy,1.4+(i%3)*.75,1.7)
      }
    }
  }finally{ctx.restore()}
}
