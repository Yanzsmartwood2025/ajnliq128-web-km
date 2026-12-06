import {mkdir,writeFile} from 'node:fs/promises'
import {dirname} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const MARKER='[fuego-api-signal-20261206]'
const EXPIRES=Date.parse('2026-12-06T16:00:00Z')
const START=Date.parse('2026-12-06T13:00:00Z')
const output=fileURLToPath(new URL('../public/tunkay/api-signal-20261206.json',import.meta.url))
const states=new Set(['ok','missing','rejected','unavailable'])
export function shouldCheckFuegoSignals(env,now){
  return env.VERCEL === '1' && env.VERCEL_ENV === 'production' &&
    env.VERCEL_GIT_COMMIT_REF === 'main' &&
    typeof env.VERCEL_GIT_COMMIT_MESSAGE==='string' &&
    env.VERCEL_GIT_COMMIT_MESSAGE.split('\n',1)[0].trimEnd().endsWith(MARKER) &&
    now>=START&&now<EXPIRES
}
const safeState=result=>{
  const state=states.has(result?.state)?result.state:'unavailable'
  const http=result?.http
  return {state,...(Number.isInteger(http)&&http>=100&&http<=599?{http}:{})}
}
export async function collectFuegoSignals(env,{deepgram,gemini,now=Date.now}){
  const checkedAt=new Date(now()).toISOString()
  const [d,g]=await Promise.allSettled([
    Promise.resolve().then(()=>deepgram(env.TUNKAY_DEEPGRAM_API_KEY)),
    Promise.resolve().then(()=>gemini(env.GEMINI_API_KEY)),
  ])
  return {checkedAt,deepgram:safeState(d.value),gemini:safeState(g.value)}
}
async function run(){
  if(!shouldCheckFuegoSignals(process.env,Date.now()))return
  // Only this explicitly marked production build makes a fixed, tiny request
  // to each provider. HTTP visitors can read only a precomputed status file.
  const [{checkDeepgramSignal},{checkGeminiSignal}]=await Promise.all([
    import('../app/api/tunkay/torneo/locucion/deepgram-direct.mjs'),
    import('../app/api/tunkay/torneo/providers/gemini-signal.mjs'),
  ])
  const report=await collectFuegoSignals(process.env,{deepgram:checkDeepgramSignal,gemini:checkGeminiSignal})
  await mkdir(dirname(output),{recursive:true})
  await writeFile(output,JSON.stringify(report)+'\n','utf8')
  console.log('Fuego API signal:',JSON.stringify(report))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  // No provider detail or credentials can appear on build error. Verification
  // failing must not take down the existing production game.
  await run().catch(()=>console.warn('Fuego API signal check did not complete.'))
}
