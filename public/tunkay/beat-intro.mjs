const canvas=document.getElementById('beat')
const ctx=canvas.getContext('2d')
const replay=document.getElementById('replay'),skip=document.getElementById('skip'),status=document.getElementById('status')
export const duration=5.5
const names=['walk-a','walk-b','rest','cover','reveal']
const art={}
const ready=Promise.all(names.map(async name=>{
 const img=new Image()
 img.src='./characters/beat/intro/'+name+'.webp?v=beat-entry-black-1'
 await img.decode()
 art[name]=img
}))
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{x=clamp(x);return x*x*(3-2*x)}
const fraction=x=>x-Math.floor(x)
const noise=n=>fraction(Math.sin(n*17.937+4.115)*42163.3789)
const particles=Array.from({length:105},(_,i)=>({a:noise(i*5+1)*Math.PI*2,r:.19+noise(i*5+2)*.81,d:noise(i*5+3),v:noise(i*5+4)>.52?'1':'0'}))
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function drawImage(name,x,floor,height,alpha=1,squash=1){
 const img=art[name];if(!img||alpha<=0)return
 const h=height*squash,w=h*img.width/img.height
 ctx.globalAlpha=alpha
 ctx.drawImage(img,x-w/2,floor-h,w,h)
 ctx.globalAlpha=1
}
export function draw(t,width=canvas.width,height=canvas.height){
 const w=width,h=height,unit=Math.min(w,h),portrait=w<h
 if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
 const floor=h*(portrait?.82:.85),body=Math.min(h*.66,w*(portrait?.97:.66))
 const before=t<1.57
 const entry=ease(t/1.60)
 const x=w*(.49+(1-entry)*(portrait?.36:.31)),cx=w*.49
 const change=clamp((t-2.14)/1.22)
 const unwind=clamp((t-3.29)/.66)
 const wave=(Math.sin((t-3.31)*19)*Math.exp(-7*Math.max(0,t-3.31)))*unit*.013
 const hit=t>=3.31&&t<3.90?wave:0
 const bg=ctx.createRadialGradient(cx,h*.43,.02*unit,cx,h*.49,Math.max(w,h)*.7)
 bg.addColorStop(0,'#293840');bg.addColorStop(.48,'#121b23');bg.addColorStop(1,'#040608')
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 ctx.save()
 ctx.translate(hit,0)
 ctx.font=Math.max(8,unit*.021)+'px monospace'
 for(let i=0;i<27;i++){
  const py=h*(.02+noise(i*9+5)*.75)
  ctx.fillStyle='rgba(155,192,202,'+(.025+noise(i*3)*.061)+')'
  ctx.fillText(i%3===1?'01001001   01':'00110101   10',w*noise(i*7+1)-unit*.12,py)
 }
 const mist=ctx.createLinearGradient(0,floor-h*.13,0,h)
 mist.addColorStop(0,'#526a7300');mist.addColorStop(.3,'#8aa4aa21');mist.addColorStop(.72,'#11171ccc');mist.addColorStop(1,'#050609')
 ctx.fillStyle=mist;ctx.fillRect(0,floor-h*.13,w,h-floor+h*.13)
 ctx.strokeStyle='#8eb7bf22';ctx.lineWidth=1
 for(let i=-10;i<=10;i++){
  ctx.beginPath();ctx.moveTo(cx+i*unit*.028,floor-h*.071);ctx.lineTo(cx+i*unit*.31,h);ctx.stroke()
 }
 for(let i=0;i<6;i++){
  const py=floor-h*.067+(h-floor+h*.064)*(i/5)**1.8
  ctx.beginPath();ctx.moveTo(0,py);ctx.lineTo(w,py);ctx.stroke()
 }
 ctx.save();ctx.translate(x,floor+unit*.008);ctx.scale(1,.19)
 const shade=ctx.createRadialGradient(0,0,0,0,0,body*.38);shade.addColorStop(0,'#030507db');shade.addColorStop(1,'#03050700')
 ctx.fillStyle=shade;ctx.fillRect(-body*.38,-body*.38,body*.76,body*.76);ctx.restore()
 if(before){
  const cycle=t*3.25, phase=fraction(cycle), step=Math.floor(cycle)%2
  const pass=phase>.38?ease((phase-.38)/.39)*(1-ease((phase-.79)/.17))*.86:0
  const stop=ease((t-1.30)/.27)
  const foot=floor-Math.sin(phase*Math.PI)*unit*.017*(1-stop)
  drawImage(step?'walk-b':'walk-a',x,foot,body,1-Math.max(stop,pass))
  drawImage('rest',x,foot,body,Math.max(stop,pass))
 }else if(t<1.87){
  const cover=ease((t-1.60)/.25)
  drawImage('rest',x,floor,body,1-cover)
  drawImage('cover',x,floor,body,cover)
 }else if(t<3.32){
  const tension=Math.sin((t-2)*24)*change*unit*.007
  drawImage('cover',cx+tension,floor,body,1,1-.018*change)
 }else{
  const recoil=ease(unwind)
  drawImage('reveal',cx+hit,floor,body,1,.84+.14*recoil)
 }
 if(t>=2.05&&t<4.23){
  const press=clamp((t-2.05)/1.20),burst=t>3.28?clamp((t-3.28)/.95):0
  const hy=floor-body*.85
  for(const p of particles){
   if(press<p.d*.88)continue
   const radius=body*(burst ? .10+.58*burst : .41-.27*ease(press))*p.r
   const a=p.a+press*.78*(p.d>.5?-1:1)
   const dx=Math.cos(a)*radius,dy=Math.sin(a)*radius*(portrait?1.18:.83)
   const alpha=(.3+.68*press)*(1-burst)**1.4*(.31+.68*p.d)
   ctx.fillStyle='rgba(202,244,244,'+alpha+')'
   ctx.font=Math.round(unit*(.013+p.d*.01))+'px monospace'
   ctx.fillText(p.v,cx+dx,hy+dy)
  }
 }
 ctx.restore()
 const heading=ease((t-3.85)/.45)
 if(heading>0){
  ctx.globalAlpha=heading
  ctx.textAlign='center';ctx.fillStyle='#ecf5f3';ctx.font='700 '+Math.round(unit*.084)+'px Georgia'
  ctx.fillText('BEAT',cx,h*.94)
  ctx.textAlign='start';ctx.globalAlpha=1
 }
}
let raf=0,elapsed=0
function resize(){
 const box=canvas.getBoundingClientRect(),scale=Math.min(2,devicePixelRatio||1)
 draw(elapsed,Math.max(1,Math.round(box.width*scale)),Math.max(1,Math.round(box.height*scale)))
}
function finish(){
 cancelAnimationFrame(raf);elapsed=duration;resize()
 status.textContent='Beat · Entrada finalizada'
}
function play(){
 cancelAnimationFrame(raf);elapsed=0
 const start=performance.now()
 status.textContent='Beat · Entrada'
 const tick=now=>{
  elapsed=Math.min(duration,(now-start)/1000)
  resize()
  if(elapsed<duration)raf=requestAnimationFrame(tick)
  else finish()
 }
 raf=requestAnimationFrame(tick)
}
replay.onclick=play;skip.onclick=finish
window.addEventListener('resize',resize)
ready.then(()=>{
 replay.disabled=skip.disabled=false
 if(reduce.matches)finish();else play()
}).catch(()=>{status.textContent='No se pudo cargar la entrada de Beat.'})
