const fs=require('fs'),rate=44100,b=Buffer.alloc(rate*80),chords=[[38,57,62,65,69,76],[34,53,58,62,69,72],[41,57,60,65,69,72],[36,55,60,64,67,74]]
const clicks=[8.66,13.68,20.98,26.99,28.76,33.08]
const keys=[...Array.from({length:14},(_,j)=>5.85+j*.125),27.25,27.54,27.78]
let low=0,prev=0,seed=101
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)-.5
for(let i=0;i<rate*40;i++){
let t=i/rate,k=t%.5,u=t%.25,v=t%5,c=chords[Math.floor(t/5)%4],note=(n,s)=>Math.sin(Math.PI*880*2**((n-69)/12)*s),exp=Math.exp
let a=.25*exp(-14*k)*Math.sin(310*k+36*(1-exp(-38*k)))+.13*note(c[0],v)*Math.min(1,v*6)*(1-exp(-14*k))
for(let j=1;j<6;j++)a+=.034*note(c[j],v)*Math.min(1,v*3,5-v)
for(let j=0;j<4;j++){let s=u+j*.25,n=c[1+((Math.floor(t*4)+20-j)*3%5)];a+=.10*note(n+12,s)*exp(-6*s)*Math.min(1,160*s)}
a+=(rand())*.11*exp(-60*u)
a*=.25
// A short, damped switch strike and release at each visible click.
const tap=(d,f)=>d<0||d>.08?0:exp(-103*d)*(.45*Math.sin(f*d)+.2*Math.sin(f*1.72*d)+.32*rand())
for(const at of clicks)a+=.48*tap(t-at,6700)+.29*tap(t-at-.078,11200)
for(const at of keys)a+=.105*tap(t-at,4300+at*50)
const phase=u2=>Math.sin(2*Math.PI*u2)
const swipe=Math.round(t/5)*5,offset=t-swipe
const noise=rand()
low+=.21*(noise-low)
if(swipe>0&&swipe<40)a+=.26*exp(-offset*offset*44)*(low-prev+.18*low)
prev=low
if(t>33.24&&t<34.6){
let d=t-33.24
a+=.065*Math.min(1,d*120)*exp(-4*d)*phase(784*d)
if(d>.115)a+=.065*Math.min(1,(d-.115)*100)*exp(-4*(d-.115))*phase(1174.66*(d-.115))
}
b.writeInt16LE(Math.round(32000*a*Math.min(1,40-t)),2*i)}
fs.writeFileSync(process.argv[2]||'beat.raw',b)
