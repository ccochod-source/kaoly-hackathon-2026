const {chromium}=require('playwright-core'),{spawn}=require('child_process'),fs=require('fs'),{once}=require('events');
(async()=>{
 const b=await chromium.launch({args:['--disable-gpu']}),p=await b.newPage()
 await p.setContent(fs.readFileSync('rush/film.html','utf8').replace("name+'.png'",JSON.stringify(Object.fromEntries(fs.readdirSync('rush').filter(n=>/^(live|ui|chef).*png$/.test(n)).map(n=>[n.slice(0,-4),'data:image/png;base64,'+fs.readFileSync('rush/'+n).toString('base64')])))+'[name]'))
 await p.evaluate(()=>ready.then(()=>true))
 if(process.argv[2]==='proof'){
 for(let t of [3,6,8.6,13.65,15.8,17.4,22.9,26.97,28.7,32.95,34,38.5]){
 let jpg=await p.evaluate(t=>{draw(t);return canvas.toDataURL('image/jpeg',.94).split(',')[1]},t)
 fs.writeFileSync('/private/tmp/proof'+String(Math.round(t*10)).padStart(3,'0')+'.jpg',Buffer.from(jpg,'base64'))}
 await b.close();return}
 let ff=spawn('ffmpeg','-loglevel error -y -f image2pipe -framerate 60 -i - -c:v libx264 -preset veryfast -crf 16 -pix_fmt yuv420p -movflags faststart silent.mp4'.split(' '),{stdio:['pipe','inherit','inherit']})
 let done=once(ff,'exit')
 await p.exposeFunction('sendFrame',async b64=>{if(!ff.stdin.write(Buffer.from(b64,'base64')))await once(ff.stdin,'drain')})
 await p.evaluate(async()=>{for(let i=0;i<2400;i++){draw(i/60);await sendFrame(canvas.toDataURL('image/jpeg',.96).split(',')[1])}})
 ff.stdin.end();await b.close();if((await done)[0])throw Error('encoder failed')
})().catch(e=>{console.error(e);process.exit(1)})
