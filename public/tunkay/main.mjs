import { createMatch, nextRound, tick } from './combat.mjs'
import { makeCamera, renderFrame } from './scene.mjs'
const $ = id => document.getElementById(id)
const canvas=$('arena'), ctx=canvas.getContext('2d',{alpha:false}), camera=makeCamera()
const keys=new Set(), pressed=new Set()
const actions={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'jump',KeyX:'attack',KeyC:'charge'}
let match=createMatch(), paused=false, last=0, elapsed=0
function clear(){keys.clear();pressed.clear()}
function input(action,on){if(on){if(!keys.has(action))pressed.add(action);keys.add(action)}else keys.delete(action)}
addEventListener('keydown',e=>{if(actions[e.code] && !e.target.matches('button,select,input')){e.preventDefault();input(actions[e.code],true)}})
addEventListener('keyup',e=>input(actions[e.code],false))
addEventListener('blur',clear)
for(const button of document.querySelectorAll('[data-action]')){
  const action=button.dataset.action
  button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);input(action,true)}
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=()=>input(action,false)
  button.onclick=e=>{if(e.detail===0){pressed.add(action)}}
}
$('settings').onclick=()=>{paused=true;clear();$('options').showModal()}
$('options').onclose=()=>{paused=false;clear()}
$('next').onclick=()=>{match=nextRound(match);clear()}
$('restart').onclick=()=>{match=createMatch(Number($('duration').value));clear();$('options').close()}
$('duration').onchange=()=>{match.seconds=Number($('duration').value)}
function loop(now){
  const dt=Math.min(.034,(now-(last||now))/1000);last=now
  if(canvas.width!==canvas.clientWidth||canvas.height!==canvas.clientHeight){
    canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight
  }
  if(!paused&&!document.hidden){
    elapsed+=dt
    const [p,rival]=match.players
    const gap=p.x-rival.x
    tick(match,[{
      move:Number(keys.has('right')||pressed.has('right'))-Number(keys.has('left')||pressed.has('left')),
      jump:pressed.has('jump'),attack:pressed.has('attack'),charge:keys.has('charge')
    },{
      move:Math.abs(gap)>106?Math.sign(gap):0,
      jump:Math.sin(elapsed*1.3)>.998&&Math.abs(gap)>140,
      attack:Math.abs(gap)<115&&elapsed%1.45>.87,
      charge:rival.energy<30&&Math.abs(gap)<=106&&elapsed%1.45<=.87,
    }],dt)
  }
  pressed.clear()
  for(const [i,p] of match.players.entries()){
    $('hp'+i).value=p.hp
    $('energy'+i).value=p.energy
    $('wins'+i).textContent='●'.repeat(p.wins)+'○'.repeat(2-p.wins)
  }
  $('clock').textContent=Math.ceil(match.time)
  $('round').textContent='Ronda '+match.round
  $('result').hidden=match.result===null
  if(match.result!==null){
    $('verdict').textContent=match.result==='draw'?'Empate':(match.result===0?'Joziel':'Sombra de Joziel')+' gana'
    $('next').textContent=match.players.some(p=>p.wins===2)?'Nueva pelea':'Siguiente ronda'
  }
  if(canvas.width&&canvas.height) renderFrame(ctx,canvas.width,canvas.height,camera,match,elapsed,dt,$('effects').checked)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
