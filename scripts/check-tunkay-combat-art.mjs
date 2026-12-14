import {readFile,readdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {checkTunkayGeometry,webpDimensions} from './check-tunkay-geometry.mjs'
import {APPROVED_AERIAL_FIT} from '../public/tunkay/aerial-approved.mjs'
import {JOZIEL_DIRECTIONAL_REFERENCE} from '../public/tunkay/fighter-scale.mjs'
import {DOUBLE_IMPACT_SHEETS,DOUBLE_IMPACT_FIT} from '../public/tunkay/joziel-double-impact.mjs'
const root=new URL('../public/tunkay/',import.meta.url)
const dirs=['aerial-approved','recovery-art','gesture-art','lore-review-art','preview-art/doble-impacto']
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
  const pairing=dir==='preview-art/doble-impacto'
  const size=pairing&&b.length>=24&&b.toString('hex',0,8)==='89504e470d0a1a0a'&&b.toString('ascii',12,16)==='IHDR'
    ? [b.readUInt32BE(16),b.readUInt32BE(20)] : webpDimensions(b)
  if(pairing){
   const key=Object.keys(DOUBLE_IMPACT_SHEETS).find(k=>DOUBLE_IMPACT_SHEETS[k]===name)
   if(!key||size?.[0]!==DOUBLE_IMPACT_FIT.width*(key.startsWith('first')?2:3)||size?.[1]!==DOUBLE_IMPACT_FIT.height*2)
    errors.push(file+': cuadrícula inválida para Doble Impacto')
  }
  if(!size||JSON.stringify([...size,createHash('sha256').update(b).digest('hex')])!==JSON.stringify(ledger.files[file]))
   errors.push(file+': hoja nueva o cambiada sin registrar')
  if(dir==='aerial-approved'){
   const id=name.split('-')[0],fit=APPROVED_AERIAL_FIT[id]
   if(!fit||size?.[0]!==fit.cell*8||size?.[1]!==fit.cell*2)errors.push(file+': cuadrícula aérea inválida')
  }
 }
}
for(const file of Object.keys(ledger.files))if(!actual.includes(file))errors.push(file+': atlas registrado ausente')
if(JSON.stringify(DOUBLE_IMPACT_FIT)!==JSON.stringify(ledger.doubleImpactFit))errors.push('Escala o ancla de Doble Impacto modificada sin calibración registrada')
if(JSON.stringify(APPROVED_AERIAL_FIT)!==JSON.stringify(ledger.aerialFit))errors.push('Escala o ancla aérea modificada sin calibración registrada')
if(JSON.stringify(JOZIEL_DIRECTIONAL_REFERENCE)!==JSON.stringify(ledger.jozielDirectional))errors.push('Calibración direccional de Joziel modificada sin registro')
if(errors.length){console.error(errors.join('\n'));process.exitCode=1}
else console.log(old.count+' archivos de sprites base + '+actual.length+' atlas y efectos alternos verificados.')
