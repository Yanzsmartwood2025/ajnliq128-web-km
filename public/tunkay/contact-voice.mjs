// One genuinely confirmed hit, one short recording from the recipient's bank.
// Reactions are independent of phrase/charge/laugh cooldowns and never queue.
const local=new URL('./audio/joziel-overload/',import.meta.url)
const old=new URL('./audio/signature-modern/',import.meta.url)
const vocal=(file,start,len,amp)=>({file,start,len,amp})
const authored=(id,kind,start,len,amp)=>vocal(new URL(id+'/und/pain-'+kind+'.mp3',local).href,start,len,amp)
const roster=(file,start,len,amp)=>vocal(new URL('hurt-'+file+'.mp3?v=voice-catalog-12',old).href,start,len,amp)
const pools={
 aria:{light:[authored('aria','light',.066,.185,.91),authored('aria','light',.761,.196,.92)],strong:[authored('aria','heavy',.142,.24,1.04)],air:[authored('aria','launch',.212,.27,.83)]},
 joziel:{light:[authored('joziel','light',.394,.182,.95),authored('joziel','light',1.193,.197,.93)],strong:[authored('joziel','heavy',.045,.235,1.05)],air:[authored('joziel','launch',.117,.275,.96)]},
 nayla:{light:[roster('nayla',.012,.173,1.09),roster('nayla-light-2',.094,.175,1.04)],strong:[roster('nayla-strong',.052,.225,.95),roster('nayla-medium',.026,.167,1.13)]},
 lore:{light:[roster('lore',0,.119,1.06),roster('lore-light-2',.015,.139,1.03),roster('lore-light-3',.019,.121,1.05)],strong:[roster('lore-strong',0,.24,1),roster('lore-medium',.024,.176,.97)]},
 black:{light:[roster('black',.012,.166,.9)],strong:[roster('black',.015,.232,1.06)]},
 beat:{light:[roster('beat',.02,.116,1)],strong:[roster('beat',.016,.145,1.12)]},
}
export function contactVoicePriority(event){
 if(event?.contact?.kind!=='hit'||event?.blocked||event?.hit===false||event.audioOnly&&!event.confirmedOverloadContact)return null
 if(event.damage===0&&!event.confirmedOverloadContact)return null
 if(event.contact.limb==='energy'&&/^(overload-energy-3|overload-expel)$/.test(event.cue??''))return 'air'
 const move=event.move??event.contact.move??''
 if(/uppercut|air-|throw/.test(move)||event.launched)return 'air'
 if(event.powered||event.strength>=.67||/heavy|spin|projectile/.test(move)||event.damage>=4)return 'strong'
 return 'light'
}

export function createContactVoice({fetcher=globalThis.fetch,onCue}={}){
 let context,bus
 const buffers=new Map(),last=new Map(),turn=new Map()
 let events=new WeakSet()
 function connect(ac,out){
   if(ac===context&&out===bus)return
   reset()
   context=ac;bus=out;buffers.clear()
   if(!ac||!out||!fetcher)return
   for(const file of new Set(Object.values(pools).flatMap(x=>Object.values(x).flat().map(s=>s.file)))){
     void fetcher(file).then(async r=>r.ok?ac.decodeAudioData(await r.arrayBuffer()):null)
       .then(b=>{if(b&&ac===context)buffers.set(file,b)}).catch(()=>{})
   }
 }
 function reset(){
   for(const slot of last.values())slot.stop()
   last.clear();turn.clear();events=new WeakSet()
 }
 function play(event,i,id,{pan=0,quiet=false}={}){
   const kind=contactVoicePriority(event),bank=Object.hasOwn(pools,id)?pools[id]:null
   if(!kind||!bank||!bus||context?.state!=='running'||events.has(event))return false
   const ready=list=>list.filter(x=>buffers.has(x.file))
   let variants=ready(bank[kind]??bank.strong)
   if(!variants.length)variants=ready(bank.light)
   if(!variants.length)return false
   const key=i+':'+id+':'+kind, n=turn.get(key)??0
   const unique=variants.filter((x,j)=>variants.findIndex(y=>y.file===x.file&&y.start===x.start)===j)
   const sample=unique[n%unique.length], buffer=buffers.get(sample.file)
   const span=Math.min(sample.len,buffer.duration-sample.start)
   if(span<.07)return false
   const ac=context,now=ac.currentTime,previous=last.get(i)
   // A hit trade may co-exist across the two fighters, but an old cry on
   // the same fighter smoothly gives way to the next confirmed collision.
   previous?.stop(.026)
   const src=ac.createBufferSource(),gain=ac.createGain()
   src.buffer=buffer
   const amp=sample.amp*(quiet?.75:1)
   gain.gain.setValueAtTime(0,now)
   gain.gain.linearRampToValueAtTime(amp,now+.006)
   gain.gain.setValueAtTime(amp,now+span-.031)
   gain.gain.linearRampToValueAtTime(0,now+span)
   src.connect(gain)
   const stereo=ac.createStereoPanner?.()
   if(stereo){stereo.pan.value=Math.max(-.37,Math.min(.37,pan*.65));gain.connect(stereo).connect(bus)}
   else gain.connect(bus)
   const record={stop(delay=0){
     try{const at=ac.currentTime+delay;gain.gain.cancelScheduledValues(at);gain.gain.setTargetAtTime(0,at,.004);src.stop(at+.02)}catch{}
   }}
   src.onended=()=>{if(last.get(i)===record)last.delete(i);src.disconnect();gain.disconnect();stereo?.disconnect()}
   src.start(now,sample.start,span)
   last.set(i,record);turn.set(key,n+1);events.add(event)
   onCue?.(id,kind,i)
   return true
 }
 return {connect,play,reset}
}
