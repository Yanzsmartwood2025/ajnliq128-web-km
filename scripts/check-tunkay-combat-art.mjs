import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {checkTunkayGeometry,webpDimensions} from './check-tunkay-geometry.mjs'
import {APPROVED_AERIAL_FIT} from '../public/tunkay/aerial-approved.mjs'
import {JOZIEL_DIRECTIONAL_REFERENCE} from '../public/tunkay/fighter-scale.mjs'
const root=new URL('../public/tunkay/',import.meta.url)
const dirs=['aerial-approved','recovery-art','gesture-art','lore-review-art']
const ledger=JSON.parse(await readFile(new URL('../docs/tunkay-combat-atlases.json',import.meta.url),'utf8'))
const old=await checkTunkayGeometry()
const errors=[...old.errors]
const actual=[]
for(const dir of dirs){
 for(const name of await readdir(new URL(dir+'/',root))){
  if(!/\.(webp|png|jpe?g|avif)$/i.test(name))continue
  const file=dir+'/'+name
  actual.push(file)
  const b=await readFile(new URL(file,root))
  const size=webpDimensions(b)
  if(!size||JSON.stringify([...size,createHash('sha256').update(b).digest('hex')])!==JSON.stringify(ledger.files[file]))
   errors.push(file+': hoja nueva o cambiada sin registrar')
  if(dir==='aerial-approved'){
   const id=name.split('-')[0],fit=APPROVED_AERIAL_FIT[id]
   if(!fit||size?.[0]!==fit.cell*8||size?.[1]!==fit.cell*2)errors.push(file+': cuadrícula aérea inválida')
  }
 }
}
for(const file of Object.keys(ledger.files))if(!actual.includes(file))errors.push(file+': atlas registrado ausente')
if(JSON.stringify(APPROVED_AERIAL_FIT)!==JSON.stringify(ledger.aerialFit))errors.push('Escala o ancla aérea modificada sin calibración registrada')
if(JSON.stringify(JOZIEL_DIRECTIONAL_REFERENCE)!==JSON.stringify(ledger.jozielDirectional))errors.push('Calibración direccional de Joziel modificada sin registro')
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}
else console.log(old.count+' archivos de sprites base + '+actual.length+' atlas y efectos alternos verificados.')
