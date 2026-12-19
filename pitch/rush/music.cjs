const fs=require('fs'),rate=44100,b=Buffer.alloc(rate*80),chords=[[38,57,62,65,69,76],[34,53,58,62,69,72],[41,57,60,65,69,72],[36,55,60,64,67,74]]
for(let i=0;i<rate*40;i++){
let t=i/rate,k=t%.5,u=t%.25,v=t%5,c=chords[Math.floor(t/5)%4],note=(n,s)=>Math.sin(Math.PI*880*2**((n-69)/12)*s),exp=Math.exp
let a=.25*exp(-14*k)*Math.sin(310*k+36*(1-exp(-38*k)))+.13*note(c[0],v)*Math.min(1,v*6)*(1-exp(-14*k))
for(let j=1;j<6;j++)a+=.034*note(c[j],v)*Math.min(1,v*3,5-v)
for(let j=0;j<4;j++){let s=u+j*.25,n=c[1+((Math.floor(t*4)+20-j)*3%5)];a+=.10*note(n+12,s)*exp(-6*s)*Math.min(1,160*s)}
a+=(Math.random()-.5)*.11*exp(-60*u)
b.writeInt16LE(Math.round(32000*a*Math.min(1,40-t)),2*i)}
fs.writeFileSync('/private/tmp/beat.raw',b)
