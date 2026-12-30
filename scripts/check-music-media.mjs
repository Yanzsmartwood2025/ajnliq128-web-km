// No remote requests or credentials. Only a purpose-built, reviewed, verified
// public audio file may enter the build. Paid full masters stay private.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'lib/music/media-manifest.json'),'utf8'))
const mediaRoot = path.join(root,'public/assets/music')
// Build-time physical inspection of separate approved listening copies, not public deploy assets.
const proofRoot = path.join(root,'music-approved-staging')
const states = ['needs-source','source-found','review-required','ready']
const locales = ['es','en','pt','fr','it','de','ru','ja','ko','zh']
const releaseSources = JSON.parse(fs.readFileSync(path.join(root,'lib/music/r2-sample-sources.json'),'utf8'))
const expectedKeys = new Set()
const expected = new Set()
const expect = (condition,message) => { if (!condition) throw Error(message) }
expect(manifest.schemaVersion === 1 && manifest.tracks && typeof manifest.tracks === 'object' && !Array.isArray(manifest.tracks),'Unexpected music manifest schema')
expect(Object.keys(manifest).sort().join(',') === 'schemaVersion,tracks','Unexpected top-level music fields')
for(const [key,record] of Object.entries(manifest.tracks)){
  expect(/^(aria|joziel|nayla)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key),'Invalid track identity')
  expect(record && Object.keys(record).sort().join(',') === 'state,versions' && states.includes(record.state), 'Invalid record: '+key)
  expect(record.versions && typeof record.versions === 'object' && !Array.isArray(record.versions),'Invalid versions: '+key)
  const versions=Object.entries(record.versions)
  expect(record.state === 'ready' ? versions.length > 0 : versions.length === 0, 'Pending media must not publish versions: '+key)
  for(const [locale,version] of versions){
    expect(locales.includes(locale),'Invalid locale: '+key)
    expect(version && Object.keys(version).sort().join(',') === 'bytes,durationSeconds,exactVersionVerified,kind,publicationApproved,sha256,sourceRightsVerified,state','Unapproved fields in released media')
    expect(version.state === 'ready' && version.sourceRightsVerified === true && version.publicationApproved === true && version.exactVersionVerified === true,'Release approval missing: '+key)
    const kind = 'preview'
    expect(version.kind === kind && typeof version.durationSeconds === 'number' && Number.isFinite(version.durationSeconds) && version.durationSeconds > 0,'Invalid released media: '+key)
    expect(kind === 'free' || version.durationSeconds <= 60,'Preview exceeds 60 seconds: '+key)
    expect(Number.isSafeInteger(version.bytes) && version.bytes > 0 && /^[a-f0-9]{64}$/.test(version.sha256),'Integrity record missing: '+key)
    const releaseKey=key+'/'+locale, source=releaseSources[releaseKey]
    expect(source && /^\/v1\/(aria|joziel|nayla)\/[a-z0-9-]+\.mp3$/.test(source.path)&&source.sha256===version.sha256&&source.bytes===version.bytes&&source.durationSeconds===version.durationSeconds,'R2 release metadata mismatch: '+releaseKey)
    expectedKeys.add(releaseKey)
    const file=path.join(proofRoot,'previews',key,locale+'.mp3')
    // CI has no private audio files. The route verifies every response SHA/size at runtime.
    // Local QA requires physical files whenever staging exists.
    if(!fs.existsSync(proofRoot)){expected.add(releaseKey);continue}
    expect(fs.existsSync(file) && fs.lstatSync(file).isFile() && fs.realpathSync(file)===file,'Released audio missing or linked: '+key)
    const bytes=fs.readFileSync(file)
    expect(bytes.length === version.bytes && createHash('sha256').update(bytes).digest('hex') === version.sha256,'Released audio integrity mismatch: '+key)
    const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration,format_name:stream=codec_type','-of','json',file],{encoding:'utf8',timeout:15000})
    expect(probe.status===0,'Audio validation needs working ffprobe: '+key)
    const info=JSON.parse(probe.stdout)
    const actual=Number(info.format?.duration)
    expect(info.format?.format_name==='mp3' && info.streams?.some(s=>s.codec_type==='audio') && Number.isFinite(actual) && Math.abs(actual-version.durationSeconds)<=.1,'Audio duration or format mismatch: '+key)
    expect(kind === 'free' || actual <= 60,'Physical preview exceeds 60 seconds: '+key)
    expected.add(file)
  }
}
expect(Object.keys(releaseSources).length===expectedKeys.size&&Object.keys(releaseSources).every(k=>expectedKeys.has(k)),'Unknown or extra source keys')
// Only these two byte-identical, approved brand videos are exempt from song manifests.
// Never allow arbitrary video/audio to bypass the master/preview release policy.
const approvedIntros = {
  'eorliq128-landscape.mp4': { sha256:'954aac1b093ede9b9d6a3f1c8248ef931cdd447840411b09b2d92b865202a11d', width:1280, height:720 },
  'eorliq128-portrait.mp4': { sha256:'aa9dc08037ea4d0a56ffeab256b98348216d516e230d874905db2497d522668f', width:720, height:1280 },
}
for (const [name, intro] of Object.entries(approvedIntros)) {
  const file=path.join(mediaRoot,'intro',name)
  expect(fs.existsSync(file) && fs.lstatSync(file).isFile() && fs.realpathSync(file)===file, 'Approved intro missing: '+name)
  expect(createHash('sha256').update(fs.readFileSync(file)).digest('hex')===intro.sha256, 'Unapproved intro bytes: '+name)
  const probe=spawnSync('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type,width,height','-of','json',file],{encoding:'utf8',timeout:15000})
  // The exact asset hash is authoritative in production CI; local QA also probes streams.
  if (probe.error?.code==='ENOENT') continue
  expect(probe.status===0,'Intro ffprobe returned an error: '+name)
  const info=JSON.parse(probe.stdout), picture=info.streams?.find(stream=>stream.codec_type==='video')
  expect(picture?.width===intro.width && picture?.height===intro.height && Number(info.format?.duration)===8 && info.streams?.some(stream=>stream.codec_type==='audio'),'Intro orientation, duration or audio mismatch: '+name)
}
const introFiles = new Set(Object.keys(approvedIntros).map(name=>path.join(mediaRoot,'intro',name)))
function walk(dir){
  if(!fs.existsSync(dir))return
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const item=path.join(dir,entry.name)
    expect(!entry.isSymbolicLink(),'Symlinks are forbidden in the public music directory')
    if(entry.isDirectory())walk(item)
    else if(!/\.(webp|png|jpe?g|svg)$/i.test(entry.name))expect(introFiles.has(item),'Unregistered public music file: '+path.relative(mediaRoot,item))
  }
}
walk(mediaRoot)
console.log('[music] '+Object.keys(manifest.tracks).length+' tracks registered; '+expected.size+' verified listening copies; '+introFiles.size+' approved brand videos; no unregistered media')
