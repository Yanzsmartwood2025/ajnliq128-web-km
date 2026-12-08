class BurbujaRecorder extends AudioWorkletProcessor {
 constructor(){super();this.part=new Float32Array(2048);this.n=0;}
 process(inputs){
  const a=inputs[0]?.[0];if(!a)return true;
  for(const x of a){this.part[this.n++]=x;if(this.n===this.part.length){this.port.postMessage(this.part,[this.part.buffer]);this.part=new Float32Array(2048);this.n=0;}}
  return true;
 }
}
registerProcessor('ajn-burbuja-mic',BurbujaRecorder);
