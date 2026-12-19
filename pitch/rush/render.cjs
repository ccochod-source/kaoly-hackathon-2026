const {chromium}=require('playwright-core'),{spawn}=require('child_process');
(async()=>{let b=await chromium.launch(),p=await b.newPage({viewport:{width:1920,height:1080}});await p.goto('file://'+process.cwd()+'/rush/film.html')
let ff=spawn('ffmpeg','-loglevel error -y -f image2pipe -framerate 30 -i - -c:v libx264 -preset veryfast -crf 15 -pix_fmt yuv420p -movflags faststart silent.mp4'.split(' '),{stdio:['pipe','inherit','inherit']})
for(let i=0;i<1200;i++){await p.evaluate(t=>draw(t),i/30);if(!ff.stdin.write(await p.screenshot({type:'jpeg',quality:97})))await new Promise(r=>ff.stdin.once('drain',r))}
ff.stdin.end();await b.close()})().catch(e=>{console.error(e);process.exit(1)})
