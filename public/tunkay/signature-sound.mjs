// Original algorithmic foley. Effort buffers are temporary synthesized breath
// textures, not a performed / cloned character voice or a spoken line.
const OWNED=new Set(['lore','nayla'])
const HEAVY=new Set(['heavy-punch','uppercut','heavy-kick','air-kick','spin','low-spin','throw','counter'])
const LEVELS=Object.freeze({
  'light-body': [.126,104,.48,2500,.25,.23],
  'heavy-body': [.222,64,.76,1480,.46,.35],
  'lore-palm': [.155,123,.48,2320,.29,.31],
  'lore-pearl-kick': [.230,71,.77,1770,.37,.39],
  'nayla-strike': [.158,96,.52,2070,.27,.29],
  'nayla-heavy-strike': [.210,69,.65,1740,.34,.37],
  'landing': [.123,94,.39,1530,.18,.21],
  'fall': [.268,57,.82,1020,.47,.38],
  'baqueta-hit': [.100,288,.51,5300,.30,.34],
  'baqueta-floor': [.158,365,.41,5800,.25,.29],
  'lore-effort-light': [.148,212,.25,1910,.2,.14],
  'lore-effort-strong': [.187,249,.34,1900,.23,.16],
  'nayla-effort-light': [.139,177,.24,1640,.21,.13],
  'nayla-effort-strong': [.187,190,.30,1540,.25,.16],
})
const cache=new WeakMap()
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const fallStates=new Set(['front-fall','back-fall','front-air','back-air','air-hit','front-down','back-down','ko','ko-fall','ko-down'])

export const hasSignatureSounds=fighter=>OWNED.has(fighter)
export function signatureImpact({attacker,defender,move,blocked=false,knockout=false,strength=0,loreLimb,baqueta=false}={}){
  if(baqueta||move==='baqueta')return 'baqueta-hit'
  if(blocked || !OWNED.has(attacker)&&!OWNED.has(defender))return null
  const strong=knockout||strength>=.66||HEAVY.has(move)
  if(attacker==='lore'&&(loreLimb||strong))return (loreLimb==='leg'||loreLimb==='foot'||move?.includes('kick')||move?.includes('spin'))?'lore-pearl-kick':'lore-palm'
  if(attacker==='nayla')return strong?'nayla-heavy-strike':'nayla-strike'
  return strong?'heavy-body':'light-body'
}
export function signatureEffort(fighter,{strength=0,knockout=false,move,blocked=false,baqueta=false}={}){
  if(!OWNED.has(fighter)||blocked||baqueta||move==='baqueta')return null
  return fighter+'-effort-'+(knockout||strength>=.66||HEAVY.has(move)?'strong':'light')
}

function passed(before,after,state,threshold){
  return after.state===state && Number.isFinite(after.frame)&&after.frame+1e-9>=threshold&&
    (before.state!==state|| !Number.isFinite(before.frame)||before.frame+1e-9<threshold)
}
export function signatureLanding(before,after,fighter,floor,{common=false}={}){
  if((!common&&!OWNED.has(fighter))||!Number.isFinite(floor)||!before||!after||!Number.isFinite(before.y)||!Number.isFinite(after.y)||after.y<floor-.01)return null
  const crossing=before.y<floor-.01
  const falling=after.downed||before.downed||fallStates.has(after.state)||fallStates.has(before.state)
  if(!falling)return crossing?'landing':null
  // Airborne KO and backward falls reach the definitive floor edge immediately.
  // A forward fall still plays the front-fall atlas after its y clamps to FLOOR:
  // wait for its authored contact instead of ringing both edges.
  if(crossing && (after.koLandedFromAir||after.state.startsWith('ko-')||
    after.fall!=='front' && !after.state.startsWith('front-')))return 'fall'
  if(!after.koLandedFromAir&&passed(before,after,'ko-fall',.215))return 'fall'
  if(passed(before,after,'front-fall',fighter==='lore'?2/11:3/11))return 'fall'
  if(after.state==='front-down'&&before.state==='front-fall'&&
    (before.frame??0)+1e-9<(fighter==='lore'?2/11:3/11))return 'fall'
  if(after.state==='back-down'&&!fallStates.has(before.state))return 'fall'
  return null
}

export function signatureSoundProfile(kind){
  const def=Object.hasOwn(LEVELS,kind)?LEVELS[kind]:null
  if(!def)return null
  const [seconds,pitch,body,filter,noise,level]=def
  return {seconds,pitch,body,filter,noise,level,effort:kind.includes('-effort-')}
}
function waveform(context,kind){
  let buffers=cache.get(context)
  if(!buffers)cache.set(context,buffers=new Map())
  if(buffers.has(kind))return buffers.get(kind)
  const p=signatureSoundProfile(kind),sr=context.sampleRate
  const count=Math.max(1,Math.floor(p.seconds*sr))
  const b=context.createBuffer(1,count,sr), dst=b.getChannelData(0)
  let seed=113,low=0,cons=0,phase=0
  const wood=kind.startsWith('baqueta-'),onFloor=kind==='baqueta-floor'
  const heavy=kind==='fall'||kind==='heavy-body'||kind==='lore-pearl-kick'
  for(let i=0;i<count;i++){
    const t=i/sr
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const white=seed/2147483648-1
    low+=(white-low)*.13
    cons+=(white-cons)*.44
    const drift=p.effort ? .83+.17*Math.exp(-t*18)+.14*Math.sin(t*25) : .71+.29*Math.exp(-t*(wood?70:38))
    phase+=2*Math.PI*p.pitch*drift/sr
    if(p.effort){
      const e=Math.sin(Math.PI*i/count)**1.65*Math.exp(-t*5)
      // A damped breath modulated with a little voiced vibration, deliberately nonverbal.
      dst[i]=e*(p.body*(Math.sin(phase)*.50+.15*Math.sin(phase*2)+.05*Math.sin(phase*5))+(cons-low)*p.noise*.4)
    } else if(wood){
      const click=Math.sin(phase*6.2)*.32+Math.sin(phase*3.4)*.29+Math.sin(phase*1.7)*.12
      const bounce=onFloor?.26*Math.exp(-Math.abs(t-.053)*100)+.12*Math.exp(-Math.abs(t-.091)*112):0
      dst[i]=Math.min(1,t/.0018)*(click*(Math.exp(-t*52)+bounce)+(white-cons)*p.noise*.55*Math.exp(-t*69))
    } else {
      const e=Math.exp(-t*(heavy?23:34))
      const chest=Math.sin(phase)*p.body*.63+(Math.sin(phase*1.79)*p.body*.15)
      const slap=(cons-low*.25)*p.noise*1.32*Math.exp(-t*(heavy?37:61))
      const clothing=low*.19*Math.exp(-Math.abs(t-.068)*49)*(heavy?1:.3)
      dst[i]=Math.min(1,t/.003)*(chest*e+slap+clothing)
    }
  }
  buffers.set(kind,b);return b
}
export function playSignatureSound(context,bus,kind,{strength=.5,pan=0,delay=0}={}){
  const p=signatureSoundProfile(kind)
  if(!p||!context||context.state!=='running'||!bus)return false
  const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain()
  const panner=typeof context.createStereoPanner==='function' ? context.createStereoPanner() : null
  source.buffer=waveform(context,kind)
  source.playbackRate.value=.97+clamp(Number.isFinite(strength)?strength:.5)*.055
  filter.type='lowpass'
  filter.frequency.value=p.filter
  filter.Q.value=p.effort?.68:.2
  gain.gain.value=p.level*(.77+clamp(Number.isFinite(strength)?strength:.5)*.33)
  source.connect(filter).connect(gain)
  if(panner){panner.pan.value=clamp(Number.isFinite(pan)?pan:0,-1,1);gain.connect(panner).connect(bus)}
  else gain.connect(bus)
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();panner?.disconnect()}
  source.start(context.currentTime+delay)
  return true
}
