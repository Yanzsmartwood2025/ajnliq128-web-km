const profiles=Object.freeze({
  face:{duration:.135,body:128,weight:.46,noise:.46,filter:3700},
  body:{duration:.195,body:76,weight:.92,noise:.21,filter:1150},
  low:{duration:.165,body:99,weight:.63,noise:.33,filter:2050},
  block:{duration:.090,body:170,weight:.33,noise:.30,filter:2650},
});
const caches=new WeakMap();
export const impactSoundProfile=({zone,blocked})=>profiles[blocked?'block':Object.hasOwn(profiles,zone)&&zone!=='block'?zone:'body'];

function render(context,kind){
  let cache=caches.get(context);
  if(!cache)caches.set(context,cache=new Map());
  if(cache.has(kind))return cache.get(kind);
  const p=profiles[kind],n=Math.floor(context.sampleRate*p.duration);
  const buffer=context.createBuffer(1,n,context.sampleRate),out=buffer.getChannelData(0);
  let random=4271,low=0,osc=0;
  for(let i=0;i<n;i++){
    const t=i/context.sampleRate;
    random=(Math.imul(random,1664525)+1013904223)>>>0;
    const white=random/2147483648-1;
    low=.65*low+.35*white;
    osc+=2*Math.PI*p.body*(.77+.23*Math.exp(-t*35))/context.sampleRate;
    const attack=Math.min(1,t/.003);
    out[i]=attack*(Math.sin(osc)*p.weight*Math.exp(-t*29)+(white*.62+low*.38)*p.noise*Math.exp(-t*52));
  }
  cache.set(kind,buffer);
  return buffer;
}
export function playBodyContact(context,bus,burst){
  if(!context||context.state!=='running'||!bus)return false;
  const kind=burst.blocked?'block':Object.hasOwn(profiles,burst.zone)&&burst.zone!=='block'?burst.zone:'body';
  const p=profiles[kind],source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
  source.buffer=render(context,kind);
  source.playbackRate.value=.95+Math.max(0,Math.min(1,burst.strength??.5))*.09;
  filter.type='lowpass';filter.frequency.value=p.filter;
  gain.gain.value=burst.blocked?.24:(.39+.24*(burst.strength??.5))*(burst.layer??1);
  source.connect(filter).connect(gain).connect(bus);
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};
  source.start(context.currentTime+(burst.delay??0));
  burst.onStart?.(source);
  return true;
}

export function playPearlCue(context,bus,kind){
  if(!context||context.state!=='running'||!bus)return;
  const now=context.currentTime,hit=kind==='hit',span=hit?.125:.24;
  const tone=context.createOscillator(),gain=context.createGain();
  tone.type=hit?'triangle':'sine';
  tone.frequency.setValueAtTime(hit?510:255,now);
  tone.frequency.exponentialRampToValueAtTime(hit?115:745,now+span*.85);
  gain.gain.setValueAtTime(.001,now);
  gain.gain.exponentialRampToValueAtTime(hit?.115:.15,now+.021);
  gain.gain.exponentialRampToValueAtTime(.001,now+span);
  tone.connect(gain).connect(bus);
  tone.onended=()=>{tone.disconnect();gain.disconnect()};
  tone.start(now);tone.stop(now+span);
}
