import {enabledGameSave} from "./game-save-spec.mjs"
// V17 private two-phase model allowlist. No model binary or credentials.
// Shell pin is deliberately fail-closed until exact QA shell metadata is supplied.
import {NAYLA_MODEL,MAX_CHUNK_BYTES,validModelNonce} from './model-spec.mjs'
export const OUTFIT_ID='nayla-v18-outfits'
export const OUTFIT_REQUEST='AJN_NAYLA_OUTFIT_REQUEST_V17'
export const OUTFIT_RESPONSE='AJN_NAYLA_OUTFIT_V17'
export const OUTFIT_PROGRESS='AJN_NAYLA_OUTFIT_PROGRESS_V18'
export const OUTFIT_RETRY='AJN_NAYLA_OUTFIT_RETRY_V18'
export const OUTFIT_SHELL=Object.freeze({version:'V18',bytes:3_382_242,sha256:'6d3e0e2b0a65abbace29e229391a7111c571788bd204f3fcae9e0f081fe1356b'})
export const OUTFIT_ASSETS=Object.freeze([
 Object.freeze({asset:'pajama',phase:1,version:'v18-pajama',path:'/v1/nayla/v17-pajama.glb',bytes:4_471_240,sha256:'183c034c9c909298ac3feaffa81e5d108389aa12096ad47f63b7aeb15026fdde',chunks:Object.freeze([
  {offset:0,bytes:2_000_000,sha256:'13d2e405423d08dc81ea6bd0b658e633b9bfe5f0954dd824d9489756941e7494'},
  {offset:2_000_000,bytes:2_000_000,sha256:'bb4659bbeb118ada523e789954dc0687867a7426f516b2298726b245e2992e0f'},
  {offset:4_000_000,bytes:471_240,sha256:'34c9f2e4be0afad1c42ae7fd2bdbec2015c211be2a5142e7304015ff2edcfb14'},
 ].map(Object.freeze))}),
 Object.freeze({asset:'street',phase:2,version:'v18-street',path:NAYLA_MODEL.path,bytes:NAYLA_MODEL.bytes,sha256:NAYLA_MODEL.sha256,chunks:NAYLA_MODEL.chunks}),
])
export const OUTFIT_MAX_TOTAL=8_496_644
const hashOk=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
export function enabledOutfit(entry){
 return enabledGameSave("nayla",entry)||OUTFIT_SHELL.bytes>0&&OUTFIT_SHELL.bytes<=4_000_000&&hashOk(OUTFIT_SHELL.sha256)&&entry?.version===OUTFIT_SHELL.version&&entry.path==='/v1/nayla/v18.html'&&entry.bytes===OUTFIT_SHELL.bytes&&entry.sha256===OUTFIT_SHELL.sha256
}
export const outfitByVersion=version=>OUTFIT_ASSETS.find(s=>s.version===version)??null
export const outfitByPhase=phase=>OUTFIT_ASSETS.find(s=>s.phase===phase)??null
export function getOutfitChunk(spec,index){if(!OUTFIT_ASSETS.includes(spec)||typeof index!=='string'||! /^[0-2]$/.test(index))return null;return spec.chunks[Number(index)]??null}
export function outfitEndpoint(spec,index){if(!getOutfitChunk(spec,index))throw Error('Invalid outfit chunk');return '/api/owner-demo/nayla/model/'+spec.version+'/'+index}
function checkInvariant(){
 let total=0;
 for(const s of OUTFIT_ASSETS){if(!hashOk(s.sha256)||s.chunks.length!==3)throw Error('Invalid pinned outfit');let off=0;for(const c of s.chunks){if(c.offset!==off||c.bytes<=0||c.bytes>MAX_CHUNK_BYTES||!hashOk(c.sha256))throw Error('Invalid outfit range');off+=c.bytes}if(off!==s.bytes)throw Error('Invalid outfit size');total+=s.bytes}
 if(total!==OUTFIT_MAX_TOTAL)throw Error('Invalid outfit budget')
}
checkInvariant()
