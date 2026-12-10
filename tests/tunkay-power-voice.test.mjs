import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createPowerVoice} from '../public/tunkay/power-voice.mjs'

function audioRig(){
  const nodes=[]
  const context={
    state:'running',currentTime:0,
    createGain:()=>({gain:{cancelAndHoldAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}}),
    createBufferSource(){
      const node={context,connect:val=>val,disconnect(){},start:(...a)=>{node.started=a},stop:(...a)=>{node.stopped=a}}
      nodes.push(node)
      return node
    },
  }
  let ready=true
  const voice=createPowerVoice({context:()=>context,buffer:()=>ready?{duration:2.01}:null,destination:()=>({})})
  return {nodes,context,voice,ready:value=>{ready=value}}
}

for(const [character,total] of [['joziel',1.64],['joziel',3.62]]){
  test(`one original voice from the first pose to the tail: ${character}/${total}`,()=>{
    const {nodes,context,voice}=audioRig(), sequence={character,time:0,total}
    assert.equal(voice.sync(sequence),true)
    assert.deepEqual(nodes[0].started,[0,.035])
    assert(nodes[0].loop&&nodes[0].loopStart>0&&nodes[0].loopEnd<2.01)
    for(const at of [.22,.80,1.5,total-.001]){
      sequence.time=context.currentTime=at
      assert.equal(voice.sync(sequence),true)
    }
    assert.equal(nodes.length,1)
    assert.equal(nodes[0].stopped,undefined)
    context.currentTime=total
    assert.equal(voice.sync(null),false)
    assert.deepEqual(nodes[0].stopped,[total+.085])
  })
}
test('no audio for other fighters; resuming picks up the existing effort',()=>{
  const {nodes,voice,ready}=audioRig()
  assert.equal(voice.sync({character:'aria',time:0}),false)
  assert.equal(voice.sync({character:'black',time:0,total:1.64}),false)
  const sequence={character:'joziel',time:2.4}
  ready(false)
  assert.equal(voice.sync(sequence),false)
  ready(true)
  assert.equal(voice.sync(sequence),true)
  assert(nodes[0].started[1]>1.56&&nodes[0].started[1]<nodes[0].loopEnd)
  voice.stop()
  voice.stop()
  assert.equal(nodes.length,1)
})
