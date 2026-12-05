import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createMatch,deckOffset,FLOOR,STRIKES,tick} from '../public/tunkay/combat.mjs'
import {authoredMeleeReach,authoredMeleeTip} from '../public/tunkay/melee-contact.mjs'
import {directionalContactFrame} from '../public/tunkay/strike-motion.mjs'
const dt=1/60, neutral={move:0}
const kits=['joziel','black','aria','nayla','lore']
const cases=[
 ['jab','jab',false,false],['heavy-punch','heavy-punch',false,false],
 ['light-kick','light-kick',false,false],['heavy-kick','heavy-kick',false,false],
 ['uppercut','heavy-punch',true,false],['crouch-jab','jab',true,false],
 ['sweep','light-kick',true,false],['low-spin','heavy-kick',true,false],
 ['air-punch','jab',false,true],['air-kick','heavy-kick',false,true]
]
function setup(fighter,facing,distance=55,defender='aria',arena='bridge'){
  const match=createMatch(60,arena)
  match.fighters=[fighter,defender]
  const [a,b]=match.players
  a.x=facing>0?460:740
  b.x=a.x+facing*distance
  a.facing=facing;b.facing=-facing
  return {match,a,b}
}
function play(match,command,defend=neutral){
  tick(match,[{...neutral,...command},defend],dt)
  for(let i=0;i<36&&!match.hitBursts.length;i++)tick(match,[neutral,defend],dt)
}
test('each authored hand/boot contact lands at readable distance in both directions without damage changes',()=>{
  for(const fighter of kits)for(const direction of [-1,1])for(const [move,strike,down,air] of cases){
    const {match,a,b}=setup(fighter,direction)
    if(air){
      a.y=FLOOR-67;b.y=FLOOR-67
      a.vy=0;b.vy=0
    }
    play(match,{attack:true,strike,down})
    const tag=[fighter,direction,move].join(' ')
    assert.equal(b.hp,100-STRIKES[move].damage,tag)
    const event=match.hitBursts.at(-1)
    assert.equal(event.move,move,tag)
    assert(Number.isFinite(event.contactX)&&Number.isFinite(event.contactY),tag)
    const tip=authoredMeleeTip(fighter,move,direction)
    const artY=a.y+deckOffset(a.x)+tip.y
    assert.ok(Math.abs(artY-event.contactY)<12,tag)
  }
})
test('old short-boot ghost range, obvious gaps, and the space above crouch are no longer hits',()=>{
  for(const direction of [-1,1]){
    const hip=setup('joziel',direction,107,'aria','studio')
    assert(STRIKES['light-kick'].reach>107)
    assert(authoredMeleeReach('joziel','aria','light-kick',direction)<83)
    play(hip.match,{attack:true,strike:'light-kick'})
    assert.equal(hip.b.hp,100);assert.deepEqual(hip.match.hitBursts,[])
    for(const fighter of kits){
      const {match,b}=setup(fighter,direction,145)
      play(match,{attack:true,strike:'jab'})
      assert.equal(b.hp,100);assert.deepEqual(match.hitBursts,[])
    }
    const duck=setup('nayla',direction,55,'joziel','studio')
    play(duck.match,{attack:true,strike:'heavy-kick'},{move:0,down:true})
    assert.equal(duck.b.hp,100);assert.deepEqual(duck.match.hitBursts,[])
  }
})
test('real guards create the same anchored contact but take zero HP',()=>{
  for(const direction of [-1,1]){
    const {match,b}=setup('aria',direction,53)
    play(match,{attack:true,strike:'jab'},{move:direction})
    assert.equal(b.hp,100)
    assert(match.hitBursts.at(-1).blocked)
    assert(Number.isFinite(match.hitBursts.at(-1).contactY))
  }
})
test('air strikes select the actual authored leading limb at windup',()=>{
  for(const move of ['air-punch','air-kick'])for(const fighter of kits)for(const direction of [-1,1]){
    const state='melee-'+move
    const expected=fighter==='aria'||(['joziel','black'].includes(fighter)&&direction<0)?1:2
    assert.equal(directionalContactFrame(fighter,state,STRIKES[move].windup,direction),expected)
    assert.notEqual(directionalContactFrame(fighter,state,0,direction),expected)
  }
})

