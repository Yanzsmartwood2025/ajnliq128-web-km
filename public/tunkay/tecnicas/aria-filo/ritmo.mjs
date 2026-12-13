import {LENGTH as SOURCE,fxCues,BOUNCES,hits} from './core.mjs'
export const FPS=60
// [fotograma original a 30 fps, fotograma nuevo a 60 fps].
export const keys=[[0,0],[17,18],[38,54],[102,152],[127,184],[228,318],[263,372],[312,435],[361,497],[410,559],[423,576],[437,600],[452,628],[SOURCE-1,660]]
export const LENGTH=661
const remap=(v,src,dst)=>{
 const a=keys.findIndex(k=>k[src]>v)
 if(a===0)return keys[0][dst]
 if(a<0)return keys.at(-1)[dst]
 const x=keys[a-1],y=keys[a],u=(v-x[src])/(y[src]-x[src])
 return x[dst]+u*(y[dst]-x[dst])
}
export const sourceFrame=f=>Math.round(remap(f,1,0))
export const outputFrame=f=>Math.round(remap(f,0,1))
export const retimedCues=fxCues.map(c=>({...c,f:outputFrame(c.f)}))
export const requiredFrames=[...BOUNCES,...hits.map(o=>o.f)]
