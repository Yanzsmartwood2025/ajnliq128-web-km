// This module receives only the fixed, server-resolved Spanish cue, not chat or arbitrary user input.
const URL='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
const byteLimit=10_240
const creativeCues=new Set(['sample','intro','fight','next','return'])
const fighterNames=['Aria','Joziel','Black','Nayla','Lore']
const containsWord=(s,w)=>new RegExp('(?<![\\p{L}])'+w+'(?![\\p{L}])','iu').test(s)
export const canVaryTournamentLine=(kind)=>creativeCues.has(kind)
export function selectTournamentGeminiKey(env){
  if(env.VERCEL_ENV==='production')return env.GEMINI_API_KEY?.trim()||''
  if(env.VERCEL_ENV==='preview')return env.GEMINI_TEST_API_KEY?.trim()||''
  return ''
}
export function validTournamentLine(raw,base,kind){
  if(typeof raw!=='string'||raw.length>180)return null
  const line=raw.trim().normalize('NFC')
  if(!/^[¿¡\p{L}][\p{L}\p{M} ,.!¡?¿:;’'-]{12,149}$/u.test(line))return null
  const words=line.match(/\p{L}+/gu)??[]
  if(words.length<5||words.length>22)return null
  for(const fighter of fighterNames)if(containsWord(line,fighter)!==containsWord(base,fighter))return null
  if((kind==='sample'||kind==='intro')&&!line.includes('La Flama Blanca'))return null
  return line
}
async function readJson(res){
  const reader=res.body?.getReader()
  if(!reader)return null
  let total=0,string=''
  const decoder=new TextDecoder()
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)return JSON.parse(string+decoder.decode())
      total+=value.byteLength
      if(total>byteLimit){void reader.cancel().catch(()=>{});return null}
      string+=decoder.decode(value,{stream:true})
    }
  }finally{reader.releaseLock()}
}
/**
 * @param {{key?:string,text:string,kind:string,fetchFn?:typeof fetch,timeout?:number}} input
 * @returns {Promise<{line:string|null,http?:number}>}
 */
export async function generateTournamentLine({key,text,kind,fetchFn=fetch,timeout=1900}){
  if(!key||!canVaryTournamentLine(kind)||!text)return {line:null}
  let http
  try{
    const res=await fetchFn(URL,{
      method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(timeout),
      headers:{'Content-Type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({
        systemInstruction:{parts:[{text:'Eres locutor deportivo de La Flama Blanca. Reformula la frase de referencia como una sola intervención de cinco a veintidós palabras, en español latino natural, con energía. Conserva todos los nombres exactamente. No agregues hechos, números, ganadores, promociones ni insultos. Responde solo con la frase, sin comillas ni etiquetas.'}]},
        contents:[{role:'user',parts:[{text}]}],
        generationConfig:{temperature:.65,maxOutputTokens:100},
      }),
    })
    http=res.status
    if(!res.ok){void res.body?.cancel().catch(()=>{});return {line:null,http}}
    const result=await readJson(res)
    const parts=result?.candidates?.[0]?.content?.parts
    if(!Array.isArray(parts))return {line:null,http}
    const raw=parts.filter(p=>p?.thought!==true&&typeof p?.text==='string').map(p=>p.text).join('')
    return {line:validTournamentLine(raw,text,kind),http}
  }catch{return {line:null,...(http===undefined?{}:{http})}}
}
