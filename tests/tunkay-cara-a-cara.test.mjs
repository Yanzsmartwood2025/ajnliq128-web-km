import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {approachPose,createFaceOff,preparationArt,confrontationArt,FACE_OFF_MS,FACE_OFF_REDUCED_MS} from '../public/tunkay/select-motion.mjs'

const root=new URL('../public/tunkay/',import.meta.url)
const load=path=>readFileSync(new URL(path,root))
test('four fighters have original-source preparation and close-ups facing both sides',()=>{
  for(const id of ['aria','joziel','lore','nayla']){
    const p1=preparationArt(id,'left'),p2=preparationArt(id,'right')
    const c1=confrontationArt(id,'left'),c2=confrontationArt(id,'right')
    assert.notEqual(p1,p2);assert.notEqual(c1,c2)
    assert.equal(preparationArt(id,'left',true),null)
    for(const p of [p1,p2]){
      const bytes=load(p)
      assert.equal(bytes.subarray(0,4).toString(),'RIFF')
      assert.ok(bytes.includes(Buffer.from('ANIM')))
      const durations=[]
      for(let offset=12;offset+8<=bytes.length;){
        const chunk=bytes.toString('ascii',offset,offset+4), size=bytes.readUInt32LE(offset+4)
        if(chunk==='ANIM')assert.equal(bytes.readUInt16LE(offset+12),0,'continuous loop')
        if(chunk==='ANMF')durations.push(bytes.readUIntLE(offset+20,3))
        offset+=8+size+(size&1)
      }
      assert.equal(durations.length,8)
      assert.ok(durations.every(ms=>ms>=145&&ms<=300),'avoid visible stops in preparation')
      assert.match(p,/-sprites\.webp\?v=fuego-iniciar-1$/)
      assert.ok(bytes.length<680*1024,'single visible animation must stay light')
    }
    for(const p of [c1,c2]){
      assert.ok(load(p).length<80*1024)
      assert.equal(load(p).includes(Buffer.from('ANIM')),false)
    }
  }
  assert.equal(preparationArt('beat','left'),null)
  assert.equal(preparationArt('black','right'),preparationArt('joziel','right'))
})
for(const reduced of [false,true])test('face-off shows, blocks duplicate clicks and launches exactly once '+(reduced?'with static reduced motion':'with full motion'),()=>{
  const calls=[]
  let callback
  const transition=createFaceOff({
    show:pair=>calls.push(pair),
    hide:()=>calls.push('hide'),
    schedule:(fn,ms)=>{callback=fn;calls.push(ms);return 17},
    forget:n=>calls.push('clear '+n)
  })
  const p={left:'lore',right:'nayla'}
  assert.equal(transition.begin(p,reduced,()=>calls.push('fight')),true)
  assert.equal(transition.active(),true)
  assert.equal(transition.begin(p,false,()=>calls.push('double')),false)
  if(reduced){assert.equal(transition.skip(),true);callback()}
  else{callback();assert.equal(transition.skip(),false)}
  assert.equal(transition.active(),false)
  assert.deepEqual(calls,[p,reduced?FACE_OFF_REDUCED_MS:FACE_OFF_MS,'clear 17','hide','fight'])
})
test('both ordinary play modes activate the interstitial; live controller starts directly',()=>{
  const main=load('./main.mjs').toString()
  const html=load('./index.html').toString()
  assert.match(main, /confirm-versus'\)\.onclick=\(\)=>startRosterFaceOff\(false\)/)
  assert.match(main, /confirm-exhibition'\)\.onclick=\(\)=>startRosterFaceOff\(true\)/)
  assert.match(main, /beginFight\(event\)\{confirmFight\(true,event\)\}/)
  assert.match(main, /primeArenaAudio\(\)[\s\S]{0,170}faceOff\.begin\(pair/)
  assert.match(main, /versusMenu\.inert=true[\s\S]{0,200}faceOffPanel\.hidden=false/)
  assert.match(html, /id="face-off"[^>]* hidden/)
  assert.match(main, /faceOffPanel\.dataset\.camera='close'/)
  assert.match(main, /portrait\.complete&&portrait\.naturalWidth/)
  assert.match(html, /<b>VS<\/b>/)
  assert.doesNotMatch(html,/<b>VERSUS<\/b>/)
})
test('Black is not an available fighter, including the initial matchup and HUD',()=>{
  const html=load('./index.html').toString(), main=load('./main.mjs').toString()
  assert.deepEqual([...html.matchAll(/<button type="button" data-fighter="([^"]+)"/g)].map(e=>e[1]),['joziel','aria','nayla','lore'])
  assert.doesNotMatch(html, /\bBlack\b/)
  assert.match(main,/const DEFAULT_FIGHTERS=Object\.freeze\(\['joziel','aria'\]\)/)
  assert.match(main,/match\.fighters=\[\.\.\.DEFAULT_FIGHTERS\]/)
})


test('each face-off approaches using real directional steps then holds the fighting stance',()=>{
  for(const fighter of ['aria','joziel','lore','nayla']){
    for(const side of ['left','right']){
      const start=approachPose(fighter,side,0),step=approachPose(fighter,side,360),guard=approachPose(fighter,side,1100)
      assert.notEqual(start.frame,step.frame)
      assert.equal(start.phase,'walk');assert.equal(guard.phase,'guard');assert.equal(guard.frame,fighter==='aria'?2:3)
      assert.equal(approachPose(fighter,side,0,true).phase,'guard')
      for(const pose of [start,guard])assert.ok(load('./'+pose.path).length>500)
      assert.notDeepEqual(start,approachPose(fighter,side==='left'?'right':'left',0))
    }
  }
})


test('knuckle sound is a compact original cue tied to the selected gesture',()=>{
  assert.ok(load('./select-motion/knuckles.mp3').length<4096)
  const main=load('./main.mjs').toString()
  assert.match(main,/gameLevel\(menuKnuckles/)
  assert.match(main,/portrait\.getAttribute\('src'\)!==image/)
  assert.match(main,/playMenuKnuckles\(portrait,image\)/)
})

test('local starts remain available from the Live selector without starting its tournament',()=>{
  const main=load('./main.mjs').toString()
  const html=load('./index.html').toString()
  assert.match(html, /id="confirm-versus"[^>]*>Iniciar batalla<\/button>/)
  assert.match(html, /id="confirm-exhibition"[^>]*>PC vs PC<\/button>/)
  assert.doesNotMatch(main, /'confirm-(versus|exhibition)'\)\.hidden=inLive/)
  assert.match(main, /selectedRival=id\s+rosterArena=selectedArena\.value/)
  assert.match(main, /function startRosterFaceOff\(exhibition\)\{[\s\S]*?liveSelection=false/)
  assert.match(main, /canOperate:\(\)=>liveAccess&&liveSelection/)
})
