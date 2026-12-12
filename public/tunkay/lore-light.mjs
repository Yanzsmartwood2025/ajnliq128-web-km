import {authoredMeleeTip} from './melee-contact.mjs?v=flama-20261212-r2'
const clamp=x=>Math.max(0,Math.min(1,x))
const glow=(ctx,x,y,r,strength)=>{
  const g=ctx.createRadialGradient(x,y,1,x,y,r)
  g.addColorStop(0,'#fff6e5');g.addColorStop(.22,'#ffdf9a');g.addColorStop(.57,'#e8a4f475');g.addColorStop(1,'#dfa6ee00')
  ctx.globalAlpha*=strength;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
};
export function drawLoreBodyLight(ctx,p,feet,elapsed,reduced){
  const charge=p.state==='charge'?clamp(p.frame*2.7):p.state==='charge-release'?.65*(1-clamp(p.frame/.33)):0;
  const armed=!!p.loreImbueHits&&p.loreImbueTime>0
  if(!charge&&!armed)return
  const pulse=reduced?1:.88+Math.sin(elapsed*9)*.12
  ctx.save();ctx.globalCompositeOperation='screen'
  if(charge){
    glow(ctx,p.x,feet-87,59,charge*.70*pulse)
    ctx.globalAlpha=charge*.44*pulse
    ctx.beginPath();ctx.ellipse(p.x,feet-10,31,7,0,0,Math.PI*2)
    ctx.strokeStyle='#ffe7b0';ctx.lineWidth=1.4;ctx.stroke()
  }
  if(armed){
    const sign=p.facing<0?-1:1,move=p.state.startsWith('melee-')?p.state.slice(6):''
    const tip=authoredMeleeTip('lore',move,sign)
    const positions=tip?[[p.x+tip.x,feet+tip.y]]:[[p.x+22*sign,feet-82],[p.x-19*sign,feet-81],[p.x+16*sign,feet-10],[p.x-20*sign,feet-10]]
    for(const [x,y] of positions){
      ctx.save();ctx.globalAlpha=1;glow(ctx,x,y,tip?21:13,pulse*(tip?.80:.49));ctx.restore()
    }
    if(tip&&!reduced){
      const [x,y]=positions[0], low=/kick|spin|sweep/.test(move), a=1-clamp(p.frame/.6)*.45
      ctx.globalAlpha=a*.58;ctx.strokeStyle='#ffdd9d';ctx.lineWidth=3
      ctx.shadowBlur=7;ctx.shadowColor='#ebaeee';ctx.beginPath()
      ctx.moveTo(x-38*sign,y+(low?15:-16));ctx.quadraticCurveTo(x-19*sign,y+(low?19:-10),x,y);ctx.stroke()
    }
  }
  ctx.restore()
}
export function drawLoreContact(ctx,burst,reduced){
  if(!burst.loreLimb||!burst.contact)return
  const x=burst.contact.x,y=burst.contact.y
  if(!Number.isFinite(x)||!Number.isFinite(y))return
  const p=clamp(burst.age/.19)
  if(p===1)return
  ctx.save();ctx.globalCompositeOperation='screen'
  glow(ctx,x,y,13+p*23,(1-p)**2*.9)
  if(!reduced){
    ctx.globalAlpha=(1-p)**2*.67;ctx.strokeStyle='#ffd89c';ctx.lineWidth=1.5
    for(let i=0;i<5;i++){
      const a=i*1.256637,d=4+p*19
      ctx.beginPath();ctx.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d);ctx.lineTo(x+Math.cos(a)*(d+6),y+Math.sin(a)*(d+6));ctx.stroke()
    }
  }
  ctx.restore()
}
