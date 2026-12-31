const fs=require('fs'),{pathToFileURL}=require('url'),path=require('path'),{chromium}=require('playwright-core'),{build}=require('esbuild'),{once}=require('events'),{spawn}=require('child_process');
(async()=>{
fs.mkdirSync('artifacts',{recursive:true});
 const input=process.env.HBUT_PREVIEW?'artifacts/proof':'media';
 const js=await build({loader:{'.gz':'binary'},plugins:[{name:'studio',setup(b){
   b.onResolve({filter:/^campus:reflections$/},()=>({path:'reflections',namespace:'studio'}));
   b.onLoad({filter:/.*/,namespace:'studio'},()=>{
     const maps={};
     for(const key of ['field','gate','river']){
       maps[key]='data:image/webp;base64,'+fs.readFileSync(input+'/env-'+key+'.webp').toString('base64');
       maps[key+'Dusk']='data:image/webp;base64,'+fs.readFileSync(input+'/dusk-env-'+key+'.webp').toString('base64');
     }
     maps.trees='data:image/webp;base64,'+fs.readFileSync('media/trees.webp').toString('base64');
     return {contents:'export default '+JSON.stringify(maps),loader:'js'}
   });
 }}],stdin:{contents:fs.readFileSync('tools/reel.js','utf8').replace('assets/logo.png','data:image/png;base64,'+fs.readFileSync('assets/logo.png').toString('base64')),resolveDir:process.cwd()},bundle:true,format:'esm',write:false,minify:true});
 fs.writeFileSync('artifacts/movie.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>html,body,main{height:100%;width:100%;overflow:clip;margin:0}#movie{display:none}</style><main><canvas class="webgl"></canvas><canvas class="flat" hidden></canvas></main><canvas id="movie" width="1920" height="1080"></canvas><script type="module">'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script></html>');
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});let proc;
 try{
  const p=await b.newPage({viewport:{width:1920,height:1080},locale:'zh-CN'});
  p.on('pageerror',e=>console.log('ERR',e.stack));p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().slice(0,100))});
  await p.goto(pathToFileURL(path.resolve('artifacts/movie.html')).href);await p.waitForFunction(()=>window.sample!=null,undefined,{timeout:32000});
  const duration=await p.evaluate(()=>window.seconds);console.log('seconds',duration);
  fs.writeFileSync('artifacts/movie-proof.jpg',Buffer.from(await p.evaluate(()=>window.proof()),'base64'));
  if(!process.argv.includes('encode'))return;
  const fps=30,n=Math.round(duration*fps);
  const exe=process.env.FFMPEG_PATH||'ffmpeg';
  proc=spawn(exe,['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-c:v','libx264','-crf','17','-preset','veryfast','-threads','5','-an','-movflags','+faststart','-metadata','title=湖北工业大学 · 数字孪生校园','-metadata','comment=校园三维示意模型。用电功率为模拟数据。地理数据 © OpenStreetMap contributors. www.openstreetmap.org/copyright','artifacts/movie.mp4'],{windowsHide:true,stdio:['pipe','inherit','inherit']});
  await once(proc,'spawn');
  const completion=once(proc,'exit');
  proc.stdin.on('error',err=>console.error('FFmpeg',err.message));
  const start=Date.now();
  for(let i=0;i<n;i++){
   const bytes=Buffer.from(await p.evaluate(t=>window.sample(t),i/fps),'base64');
   if(proc.exitCode!==null)throw Error('FFmpeg 提前退出');
   if(!proc.stdin.write(bytes))await once(proc.stdin,'drain');
   if(i%60===0){const line=[i,n,((Date.now()-start)*.001).toFixed(1)].join(' ');console.log(line);fs.writeFileSync('artifacts/movie.log',line)}
  }
  proc.stdin.end();const [code]=await completion;console.log('exit',code);if(code)throw Error('encoder failed');
  fs.writeFileSync('artifacts/movie.log','done '+n);
 }finally{if(proc&&proc.exitCode==null)proc.kill();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
