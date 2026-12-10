import test from 'node:test'
import assert from 'node:assert/strict'
import {createPaletteSlots,paletteChoice,volumenGuard,decorateFader} from '../public/tunkay/fuego-dials.mjs'

test('J1 and J2 keep separate palettes, even when selecting the same character',()=>{
  const slots=createPaletteSlots()
  assert.equal(slots.forSide('right','lore'),0)
  slots.choose('left',102)
  slots.choose('right',101)
  assert.equal(slots.forSide('left','nayla'),102)
  assert.equal(slots.forSide('right','nayla'),101)
  assert.equal(slots.forSide('right','aria'),101)
  assert.equal(slots.forSide('left','black'),100)
  slots.choose('left','unsupported')
  assert.equal(slots.forSide('left','nayla'),0)
  assert.equal(slots.forSide('right','nayla'),101)
  assert.notEqual(paletteChoice(101).filter,paletteChoice(102).filter)
})

test('game master volume defaults to 100, preserves mute and clamps stored values',()=>{
  for(const [input,expected] of [[null,100],['',100],['0',0],['-2',0],['500',100],['45.8',46],['invalido',100]])assert.equal(volumenGuard(input),expected)
})

test('the styled fader retains range semantics and follows Live values above 100',()=>{
  const invoked={}, attributes={}, properties={}
  const slider={max:160,value:100,style:{setProperty:(key,value)=>properties[key]=value},classList:{add:label=>attributes.class=label},addEventListener:(event,fn)=>invoked[event]=fn,setAttribute:(key,value)=>attributes[key]=value}
  const output={}
  const refresh=decorateFader(slider,output)
  assert.equal(attributes.class,'fuego-fader')
  assert.equal(properties['--fader-level'],'62.5%')
  assert.equal(output.value,'100%')
  slider.value=80;invoked.input()
  assert.equal(properties['--fader-level'],'50%')
  assert.equal(attributes['aria-valuetext'],'80 %')
  slider.value=160;refresh()
  assert.equal(properties['--fader-level'],'100%')
  assert.equal(output.value,'160%')
})

test('independent manual shades retain intermediate values and override a quick preset on that side only',()=>{
  const slots=createPaletteSlots()
  slots.adjust('left','25')
  slots.adjust('right','65')
  assert.deepEqual(['left','right'].map(side=>slots.forSide(side,'joziel')),[25,65])
  slots.choose('left',101)
  assert.deepEqual(['left','right'].map(side=>slots.forSide(side,'joziel')),[101,65])
  slots.adjust('left','10')
  assert.deepEqual(['left','right'].map(side=>slots.forSide(side,'joziel')),[10,65])
  slots.adjust('left',999)
  assert.equal(slots.forSide('left','joziel'),100)
})
