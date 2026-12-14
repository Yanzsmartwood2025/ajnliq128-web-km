// A few WebP cells contain pale key-color remnants in the anti-aliased
// silhouette. Correct only those edge colors in the existing sprite cache.
const atlases=/\/joziel-(ko-supine|ko|hurt-back|hurt-front)-(?:left|right)\.webp(?:[?#].*)?$/
export function hasJozielFallMatte(fighter,src,cell){
 if(fighter!=='joziel'||!Number.isInteger(cell)||cell<0)return false
 const stem=atlases.exec(src)?.[1]
 return stem==='ko-supine'?cell===0:stem==='ko'?cell<=3:
   stem==='hurt-back'?cell>=3&&cell<=6:stem==='hurt-front'?cell>=3&&cell<=6:false
}
// Confirmed in live jump/impact cels and the especially bright right uppercut.
const airAtlases=/\/sprites\/joziel-(?:airhit|airkick|airpunch|double-jump|hop|jump-full|jump-keys|uppercut)-(?:left|right)\.webp(?:[?#].*)?$/
const approvedAir=/\/aerial-approved\/joziel-(?:jump|recovery)\.webp(?:[?#].*)?$/
export function hasJozielMotionMatte(fighter,src,cell){
 if(hasJozielFallMatte(fighter,src,cell))return true
 return fighter==='joziel'&&Number.isInteger(cell)&&cell>=0&&(airAtlases.test(src)||approvedAir.test(src))
}
export function correctFallMatte(data,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data?.length!==width*height*4)return 0
 let fixed=0
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const j=(y*width+x)*4,alpha=data[j+3]
  if(alpha<18||alpha>=242)continue
  const min=Math.min(data[j],data[j+1],data[j+2]),max=Math.max(data[j],data[j+1],data[j+2])
  // Preserve facial highlights, dyed hair and tinted leather: require a
  // bright, nearly neutral pixel touching the actual transparent exterior.
  if(min<112||max-min>27)continue
  let exterior=false
  for(let yy=Math.max(0,y-1);yy<=Math.min(height-1,y+1);yy++)
   for(let xx=Math.max(0,x-1);xx<=Math.min(width-1,x+1);xx++)
    if(data[(yy*width+xx)*4+3]<25)exterior=true
  if(!exterior)continue
  let r=0,g=0,b=0,w=0
  for(let yy=Math.max(0,y-3);yy<=Math.min(height-1,y+3);yy++)
   for(let xx=Math.max(0,x-3);xx<=Math.min(width-1,x+3);xx++){
    const p=(yy*width+xx)*4
    if(data[p+3]<246||Math.max(data[p],data[p+1],data[p+2])>129)continue
    // Dark opaque material must corroborate that the white/pale point is
    // contamination. Borrow its color, not black and never new alpha.
    const share=1/(1+(yy-y)**2+(xx-x)**2)
    r+=data[p]*share;g+=data[p+1]*share;b+=data[p+2]*share;w+=share
   }
  if(w<.18)continue
  data[j]=.16*data[j]+.84*r/w
  data[j+1]=.16*data[j+1]+.84*g/w
  data[j+2]=.16*data[j+2]+.84*b/w
  fixed++
 }
 return fixed
}
