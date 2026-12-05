// Render-only color profiles, applied once per cached native sprite cell.
const profiles={
  aria:{lift:24,contrast:.055,vibrance:.16,detail:.32},
  nayla:{lift:29,contrast:.060,vibrance:.15,detail:.34},
  joziel:{lift:24,contrast:.063,vibrance:.20,detail:.30},
  black:{lift:17,contrast:.070,vibrance:.17,detail:.30},
  lore:{lift:23,contrast:.045,vibrance:.13,detail:.30}
}
const byFighter=new Map()
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const luma=(r,g,b)=>(54*r+183*g+19*b+128)>>8
let luminance=new Uint8Array(0)

function tableFor(fighter){
  if(byFighter.has(fighter))return byFighter.get(fighter)
  const profile=profiles[fighter]??profiles.joziel
  const curve=new Float32Array(256)
  for(let value=0;value<256;value++){
    const t=value/255
    // Lift the middle values. Fade out at black and white to protect fabric and skin detail.
    curve[value]=profile.lift*4*t*(1-t)-profile.lift*t*(1-t)**3+profile.contrast*(value-119)*Math.sin(Math.PI*t)**2
  }
  const result={profile,curve}
  byFighter.set(fighter,result)
  return result
}

export function refineSpritePixels(data,width,height,fighter){
  const pixels=width*height
  if(!Number.isInteger(pixels)||pixels<1||data.length!==pixels*4)return data
  if(luminance.length<pixels)luminance=new Uint8Array(pixels)
  const {profile,curve}=tableFor(fighter)
  for(let i=0,p=0;i<pixels;i++,p+=4)luminance[i]=luma(data[p],data[p+1],data[p+2])
  for(let y=0,i=0,p=0;y<height;y++)for(let x=0;x<width;x++,i++,p+=4){
    const a=data[p+3]
    if(a<12)continue
    const r=data[p],g=data[p+1],b=data[p+2],value=luminance[i]
    let detail=0
    // Restrict sharpening to opaque interior texture; no halos on antialiased edges.
    if(a>239&&x>0&&y>0&&x<width-1&&y<height-1&&
      data[p-1]>239&&data[p+7]>239&&data[p-width*4+3]>239&&data[p+width*4+3]>239){
      const neighbours=(luminance[i-1]+luminance[i+1]+luminance[i-width]+luminance[i+width])*.25
      const difference=value-neighbours
      if(Math.abs(difference)>2)detail=clamp(difference*profile.detail,-9,9)
    }
    const widest=Math.max(r,g,b), narrowest=Math.min(r,g,b)
    const chroma=widest-narrowest
    const skinLike=r>g&&g>b&&chroma>14&&chroma<90&&r-g<53&&g-b<37
    const vibrance=1+profile.vibrance*(1-chroma/255)*(skinLike?.25:1)
    // Preserve the hue by giving the three channels the same capped light gain.
    const gain=clamp(curve[value]+detail,-narrowest*.80, (255-widest)*.78)
    data[p]=r+gain+(r-value)*(vibrance-1)
    data[p+1]=g+gain+(g-value)*(vibrance-1)
    data[p+2]=b+gain+(b-value)*(vibrance-1)
  }
  return data
}

// Budget the canvas backbuffer rather than upscaling a sub-CSS bitmap.
// Keep the 30 Hz mobile render cadence; lower-memory touch devices stay lighter.
export function fightCanvasResolution(cssWidth,cssHeight,dpr=1,compact=false,memory){
  const width=Math.max(1,Number(cssWidth)||1), height=Math.max(1,Number(cssHeight)||1)
  const lowMemory=compact&&Number(memory)>0&&Number(memory)<=3
  const density=Math.min(
    Math.max(1,Number(dpr)||1),
    compact?(lowMemory?1:1.35):1.5,
    Math.sqrt((compact?(lowMemory?620000:1050000):2200000)/(width*height))
  )
  return {width:Math.max(1,Math.floor(width*density)),height:Math.max(1,Math.floor(height*density))}
}
