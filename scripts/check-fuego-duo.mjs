import {writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {generateTournamentLine,selectTournamentGeminiKey} from '../app/api/tunkay/torneo/providers/gemini-narration.mjs'
import {checkDeepgramSignal} from '../app/api/tunkay/torneo/locucion/deepgram-direct.mjs'

const marker='[fuego-duo-proof-20261206]'
const stage=process.env.VERCEL_ENV
const now=Date.now()
if(process.env.VERCEL==='1' && stage==='production' && process.env.VERCEL_GIT_COMMIT_REF==='main' &&
  process.env.VERCEL_GIT_COMMIT_MESSAGE?.split('\n',1)[0]?.trimEnd().endsWith(marker) &&
  now>=Date.parse('2026-12-06T16:00:00Z')&&now<Date.parse('2026-12-06T20:00:00Z')){
  try{
    const {line,http}=await generateTournamentLine({key:selectTournamentGeminiKey(process.env),
      text:'Bienvenidos a La Flama Blanca. Todo está listo para el combate.',kind:'sample',timeout:6000})
    // Do not synthesize a substitute in this proof: successful audio must be the Gemini-authored phrase.
    const voice=line?await checkDeepgramSignal(process.env.TUNKAY_DEEPGRAM_API_KEY,fetch,line):null
    const report={checkedAt:new Date().toISOString(),gemini:{generated:Boolean(line),http},
      deepgram:voice,chainOk:voice?.state==='ok'}
    await writeFile(fileURLToPath(new URL('../public/tunkay/api-duo-20261206.json',import.meta.url)),JSON.stringify(report)+'\n','utf8')
    console.log('Fuego combined narration verification:',JSON.stringify(report))
  }catch{console.warn('Fuego combined narration check did not complete.')}
}
