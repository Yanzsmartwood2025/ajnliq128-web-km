import assert from 'node:assert/strict'
import {tick,createMatch,FLOOR,availableFollowups,canPursue} from '../public/tunkay/combat.mjs'
const base={move:0,down:false,jump:false,attack:false,charge:false,fire:false}
const roster=['aria','joziel','black','nayla','lore']
let cnt=0
for(const f of roster)for(const dir of [-1,1])for(const dt of [1/120,1/60,1/30]){
 const m=createMatch(99,'studio');m.fighters=[f,'nayla'];const [p,q]=m.players;p.x=600;q.x=600+dir*60;p.facing=dir;q.facing=-dir
 const step=(a={},b={})=>tick(m,[{...base,...a},{...base,...b}],dt)
 for(const move of ['jab','heavy-punch','light-kick','heavy-kick']){
  const h=q.hp
  step({attack:true,strike:move})
  for(let i=0;i<100&&q.hp===h;i++)step()
  assert(q.hp<h, '4 hit route '+[f,dir,dt,move,p.state,q.y,q.hp])
  assert.equal(m.hitBursts.at(-1).move,move)
  cnt++
 }
 assert.equal(p.combo.hits,4)
 assert.deepEqual(availableFollowups(p,q),[])
 step({attack:true,strike:'jab'})
 for(let i=0;i<650;i++)step()
 assert.equal(p.combo.hits,4)
 const n=createMatch(99,'studio');n.fighters=[f,'nayla'];const [a,b]=n.players;a.x=600;b.x=600+dir*60;a.facing=dir;b.facing=-dir
 const advance=(s={},t={})=>tick(n,[{...base,...s},{...base,...t}],dt)
 advance({attack:true,strike:'heavy-punch',down:true})
 for(let i=0;i<100&&b.hp===100;i++)advance()
 assert.equal(b.hp,85,[f,dir,dt,'uppercut'])
 advance({jump:true})
 assert.equal(a.state,'jump-prep',[f,dir,dt])
 advance({attack:true,strike:'heavy-kick'})
 for(let i=0;i<100&&b.hp===85;i++)advance()
 assert(b.hp<85,[f,dir,dt,'air kick',a.state,a.y,b.y,a.x,b.x,b.hp])
 assert.equal(n.hitBursts.at(-1).move,'air-kick')
 assert.equal(a.combo.hits,2)
 cnt++
}
console.log('passed',cnt)
let cases=0
function setup(dir, distance=60, delay=1/60){
 const match=createMatch(99,'studio')
 match.fighters=['joziel','nayla']
 const [p,q]=match.players
 p.x=600;q.x=600+dir*distance;p.facing=dir;q.facing=-dir
 function step(a={},b={}){tick(match,[{...base,...a},{...base,...b}],delay)}
 function until(test,t=120){for(let i=0;i<t&&!test();i++)step()}
 return {match,p,q,step,until}
}
for(const dir of [-1,1])for(const dt of [1/120,1/60,1/30]){
 let game=setup(dir,170,dt)
 game.step({attack:true,strike:'heavy-punch',down:true})
 for(let i=0;i<Math.round(.16/dt);i++)game.step()
 game.step({jump:true})
 for(let i=0;i<Math.round(.23/dt);i++)game.step()
 assert.equal(game.q.hp,100)
 assert.equal(game.p.y,FLOOR)
 assert.equal(game.p.cancelTime,0)
 assert.equal(game.match.hitBursts.length,0)
 cases++
 game=setup(dir,53,dt)
 const block={move:dir}
 game.step({attack:true,strike:'heavy-punch',down:true},block)
 while(!game.match.hitBursts.length)game.step({},block)
 assert(game.match.hitBursts.at(-1).blocked)
 assert.equal(canPursue(game.p,game.q),false)
 game.step({jump:true})
 assert.equal(game.p.y,FLOOR)
 assert.equal(game.p.cancelTime,0)
 assert.equal(game.q.hp,100)
 cases++
 game=setup(dir,60,dt)
 game.step({attack:true,strike:'heavy-punch',down:true})
 game.until(()=>game.q.hp<100)
 assert.equal(canPursue(game.p,game.q),true)
 game.step({jump:true,attack:true,strike:'heavy-kick'})
 game.until(()=>game.q.hp<85)
 assert.equal(game.match.hitBursts.at(-1).move,'air-kick')
 for(const [strike,move] of [['jab','air-punch'],['heavy-kick','air-kick']]){
  let hp=game.q.hp
  game.step({attack:true,strike})
  game.until(()=>game.q.hp<hp)
  assert.equal(game.match.hitBursts.at(-1).move,move,'4-air route '+[dt,dir,game.q.hp,game.p.state,game.q.state,game.p.y,game.q.y])
 }
 assert.equal(game.p.combo.hits,4)
 let hp=game.q.hp
 game.step({attack:true,strike:'jab'})
 game.until(()=>game.q.y===FLOOR)
 assert.equal(game.q.hp,hp)
 assert.deepEqual(availableFollowups(game.p,game.q),[])
 cases++
}
console.log(cases,'negative and air chain checks passed')
