import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fighterGeometryProfile, fighterHeightCm, fighterSpriteScale } from '../public/tunkay/fighter-scale.mjs'

const spriteRoot = fileURLToPath(new URL('../public/tunkay/sprites/', import.meta.url))
const ledgerUrl = new URL('../docs/tunkay-sprite-geometry.json', import.meta.url)
const roster = { aria: 175, nayla: 178, joziel: 150, black: 150, lore: 170, beat: 190 }
const raster = /\.(?:webp|png|jpe?g|gif|avif|svg|bmp|tiff?)$/i
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const almost = (a, b) => Math.abs(a - b) < 1e-8

// Legacy directional Joziel atlases have intentionally different frame grids.
const asymmetric = new Map([
  ['joziel-idle', '6x1/5x1'],
  ['joziel-jump', '8x1/3x2'],
  ['joziel-shoot', '6x1/4x2']
])

export function atlasIdentity(path) {
  if (path === 'nayla-preview/baqueta.webp') return {fighter:'nayla', sheet:'baqueta', cell:0, format:'prop'}
  const nayla = /^nayla-preview\/([a-z0-9-]+)\.webp$/.exec(path)
  if (nayla) return {fighter:'nayla', sheet:nayla[1], cell:192, format:'rows'}
  const split = /^(aria|joziel)-([a-z0-9-]+)-(right|left)\.webp$/.exec(path)
  if (split) return {fighter:split[1], sheet:split[2], side:split[3], cell:192, format:'split'}
  const low = /^(aria|joziel|nayla|lore)-low-spin\.webp$/.exec(path)
  if (low) return {fighter:low[1], sheet:'low-spin', cell:384, format:'rows'}
  const lore = /^lore-([a-z0-9-]+)\.webp$/.exec(path)
  if (lore) return {fighter:'lore', sheet:lore[1], cell:['poses','movimientos-01-07'].includes(lore[1])?192:384,
    format:lore[1]==='poses'?'legacy':lore[1]==='movimientos-01-07'?'bands':'rows'}
  if (path === 'joziel-charge.webp' || path === 'joziel-idle-gesture.webp')
    return {fighter:'joziel', sheet:path.slice(7,-5), cell:192, format:'legacy'}
  return null
}

export function webpDimensions(bytes) {
  if (bytes.length < 20 || bytes.toString('ascii',0,4) !== 'RIFF' || bytes.toString('ascii',8,12) !== 'WEBP') return null
  for (let at = 12; at + 8 <= bytes.length;) {
    const tag = bytes.toString('ascii',at,at+4), size = bytes.readUInt32LE(at+4), body = at+8
    if (body + size > bytes.length) return null
    if (tag === 'VP8X' && size >= 10) return [bytes.readUIntLE(body+4,3)+1,bytes.readUIntLE(body+7,3)+1]
    if (tag === 'VP8L' && size >= 5 && bytes[body] === 0x2f) {
      const packed = bytes.readUInt32LE(body+1)
      return [(packed&0x3fff)+1,((packed>>>14)&0x3fff)+1]
    }
    if (tag === 'VP8 ' && size >= 10 && bytes.toString('hex',body+3,body+6) === '9d012a')
      return [bytes.readUInt16LE(body+6)&0x3fff,bytes.readUInt16LE(body+8)&0x3fff]
    at = body + size + size % 2
  }
  return null
}

async function imagePaths(root, current = root) {
  const files = []
  for (const entry of await readdir(current,{withFileTypes:true})) {
    const path = join(current,entry.name)
    if (entry.isDirectory()) files.push(...await imagePaths(root,path))
    else if (raster.test(entry.name)) files.push(relative(root,path).replaceAll('\\','/'))
  }
  return files.sort()
}

const fitTuple = (profile, fallback) =>
  [profile.referencePixels === fallback.referencePixels ? null : profile.referencePixels,
    profile.fit === fallback.fit ? null : profile.fit,
    profile.soleRow === fallback.soleRow ? null : profile.soleRow]

export async function checkTunkayGeometry({ sprites = spriteRoot, ledger } = {}) {
  ledger ??= JSON.parse(await readFile(ledgerUrl,'utf8'))
  const errors = []
  if (ledger.version !== 1 || !ledger.files || !ledger.references || !ledger.calibration)
    return {count:0,errors:['unrecognized sprite geometry ledger']}
  for (const [name, cm] of Object.entries(roster)) {
    if (fighterHeightCm(name) !== cm) errors.push(name+': expected '+cm+' cm')
  }
  if (fighterGeometryProfile('beat')) errors.push('Beat remains a design reference, not a registered playable sprite')
  if (JSON.stringify(fighterGeometryProfile('black')) !== JSON.stringify(fighterGeometryProfile('joziel')))
    errors.push('Black must retain Joziel’s source geometry; tone is a separate visual operation')

  const groups = new Map()
  const knownCalibrations = new Set()
  const actual = await imagePaths(sprites)
  for (const file of actual) {
    const registered = ledger.files[file]
    if (!registered) { errors.push(file+': unregistered sprite; review geometry before integration'); continue }
    if (!Array.isArray(registered) || registered.length!==3 ||
        !registered.slice(0,2).every(n=>Number.isInteger(n)&&n>0)) {
      errors.push(file+': invalid dimension/hash record'); continue
    }
    const identity = atlasIdentity(file)
    if (!identity) { errors.push(file+': atlas layout is not supported by the registered renderer paths'); continue }
    const [w,h,expectedHash] = registered
    const bytes = await readFile(join(sprites,file))
    const actualSize = webpDimensions(bytes)
    if (!actualSize || actualSize[0] !== w || actualSize[1] !== h) errors.push(file+': WebP dimensions do not match the geometry ledger')
    if (!/^[a-f0-9]{64}$/.test(expectedHash) || sha256(bytes) !== expectedHash)
      errors.push(file+': contents changed; compare both directions and approve new geometry explicitly')
    if (identity.format === 'prop') continue
    const cols = w/identity.cell, rows = h/identity.cell
    if (!Number.isInteger(cols) || cols < 1 || !Number.isInteger(rows) || rows < 1)
      errors.push(file+': incomplete '+identity.cell+'px atlas cells')
    if (identity.format==='rows' && (cols!==4 || rows!==2))
      errors.push(file+': directional rows must be a 4×2 atlas')
    if (identity.format==='bands' && (cols!==4 || rows%2!==0))
      errors.push(file+': directional bands require four columns and paired rows')
    if (identity.format==='split') {
      const key = identity.fighter+'-'+identity.sheet
      const pair = groups.get(key) ?? {}
      pair[identity.side] = cols+'x'+rows
      groups.set(key,pair)
    }

    const base = fighterGeometryProfile(identity.fighter)
    const profile = fighterGeometryProfile(identity.fighter,identity.sheet)
    const drawing = fighterSpriteScale(identity.fighter,identity.sheet)
    const actualCalibration = fitTuple(profile,base)
    const fitKey = identity.fighter+'/'+identity.sheet
    const approvedCalibration = ledger.calibration[fitKey] ?? [null,null,null]
    if (actualCalibration.some(n=>n!==null)) knownCalibrations.add(fitKey)
    if (!Array.isArray(approvedCalibration) || approvedCalibration.length!==3 ||
        !approvedCalibration.every((n,i)=>n===actualCalibration[i]))
      errors.push(file+': sheet scale or sole override differs from its reviewed calibration')
    if (!almost(drawing.x/drawing.y,base.widthRatio) || drawing.soleRow<=0 || drawing.soleRow>192 || drawing.y<=0)
      errors.push(file+': non-uniform body build or invalid foot origin')
  }
  const actualSet = new Set(actual)
  for (const file of Object.keys(ledger.files)) if (!actualSet.has(file)) errors.push(file+': registered sprite missing')
  for (const key of Object.keys(ledger.calibration)) if (!knownCalibrations.has(key))
    errors.push(key+': unused calibration; explicitly review or remove it')
  for (const [key,pair] of groups) {
    if (!pair.right || !pair.left) errors.push(key+': missing one authored facing')
    else if (pair.left!==pair.right && asymmetric.get(key)!==pair.left+'/'+pair.right)
      errors.push(key+': facing grids disagree (left '+pair.left+', right '+pair.right+')')
  }

  for (const fighter of ['aria','nayla','joziel','lore']) {
    const profile = fighterGeometryProfile(fighter)
    const direction = ledger.references[fighter]
    if (!direction || !almost(direction.widthRatio,profile.widthRatio) || direction.standingPixels!==profile.standingPixels) {
      errors.push(fighter+': neutral profile calibration changed'); continue
    }
    const projectedHeights = [], torsoWidths = []
    for (const side of ['right','left']) {
      const sample = direction[side]
      if (!sample || !ledger.files[sample.file]) { errors.push(fighter+'/'+side+': missing neutral reference'); continue }
      const {file,col,row,headY,soleY,torso} = sample
      const id = atlasIdentity(file)
      const [w,h] = Array.isArray(ledger.files[file]) ? ledger.files[file] : []
      if (!id || !w || !h || id.fighter!==fighter || (id.side ? id.side!==side : (row%2===0)!==(side==='right')) ||
          ![col,row,headY,soleY,torso?.y,torso?.left,torso?.right].every(Number.isInteger) ||
          col<0 || row<0 || (col+1)*192>w || (row+1)*192>h ||
          headY<0 || soleY>192 || !(headY<torso.y && torso.y<soleY) ||
          torso.left<0 || torso.right>192 || torso.right<=torso.left) {
        errors.push(fighter+'/'+side+': invalid neutral cell or torso/sole landmarks'); continue
      }
      const scale = fighterSpriteScale(fighter,id.sheet)
      if (Math.abs(scale.soleRow-soleY)>1) errors.push(fighter+'/'+side+': neutral supporting foot does not meet the canvas floor')
      projectedHeights.push((soleY-headY)*scale.y)
      torsoWidths.push((torso.right-torso.left)*scale.x)
    }
    if (projectedHeights.length===2 &&
        (Math.abs(projectedHeights[0]-projectedHeights[1])>3.5 || Math.abs(torsoWidths[0]-torsoWidths[1])>3.5))
      errors.push(fighter+': reviewed neutral facings differ by more than 3.5 world units')
  }
  return {count:actual.length,errors}
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {count,errors}=await checkTunkayGeometry()
  if (errors.length) { console.error(errors.map(e=>'• '+e).join('\n')); process.exitCode=1 }
  else console.log('Tunkay geometry: '+count+' original assets registered; roster, directional grids and anchors verified.')
}
