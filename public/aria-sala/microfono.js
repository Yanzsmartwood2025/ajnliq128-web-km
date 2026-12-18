class AriaMic extends AudioWorkletProcessor {
  constructor(){super();this.length=0;this.parts=[];this.port.onmessage=()=>this.finish()}
  finish(){
    if(this.done)return
    this.done=true
    const data=new Float32Array(this.length)
    let at=0
    for(const chunk of this.parts){data.set(chunk,at);at+=chunk.length}
    this.parts=[]
    this.port.postMessage({data,rate:sampleRate},[data.buffer])
  }
  process(inputs){
    if(this.done)return false
    const frame=inputs[0]?.[0]
    if(frame){
      const limit=Math.round(sampleRate*8),n=Math.min(frame.length,limit-this.length)
      if(n>0){this.parts.push(frame.slice(0,n));this.length+=n}
      if(this.length>=limit)this.finish()
    }
    return !this.done
  }
}
registerProcessor('aria-mic',AriaMic)
