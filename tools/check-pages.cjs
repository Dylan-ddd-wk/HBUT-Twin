// Run the same public path checks on a local build or on a published GitHub Pages URL.
const {chromium}=require('playwright-core');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base='/HBUT-Twin/',dir=path.resolve('artifacts/pages');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  const key=route.slice(base.length)||'index.html',file=path.resolve(dir,key);
  if(!route.startsWith(base)||!file.startsWith(dir+path.sep)||!types[path.extname(file)]||!fs.existsSync(file)){
    res.writeHead(404);res.end();return;
  }
  res.setHeader('Content-Type',types[path.extname(file)]);
  res.setHeader('Content-Length',fs.statSync(file).size);fs.createReadStream(file).pipe(res);
});
async function run(){
  let url=process.env.PAGES_URL;
  if(!url){
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    url='http://127.0.0.1:'+server.address().port+base;
  }
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  const dest=path.resolve('artifacts',process.env.PAGES_URL?'test-public':'test-pages');
  fs.mkdirSync(dest,{recursive:true});
  try{
    for(const mode of ['desktop','touch','flat']){
      const phone=mode==='touch',flat=mode==='flat';
      const p=await browser.newPage({viewport:phone?{width:390,height:844}:{width:1366,height:820},hasTouch:phone,locale:'zh-CN',reducedMotion:'reduce'});
      p.setDefaultTimeout(55000);
      const errors=[],requests=[];
      p.on('request',r=>{if(r.url().startsWith(url))requests.push(r.url().slice(url.length))});
      p.on('pageerror',e=>errors.push(e.message));
      p.on('response',r=>{if(r.url().startsWith(url)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
      if(flat)await p.addInitScript(()=>{
        const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:get.call(this,t,...args)};
      });
      const find=q=>p.locator(q),action=k=>find('[data-tour="'+k+'"]').click();
      const shot=name=>p.screenshot({path:path.join(dest,mode+'-'+name+'.png'),animations:'disabled',timeout:15000});
      const ready=async id=>{
        await find('.pan-stage:not(.switching) [data-camera="'+id+'"][aria-current=location]').waitFor();
        await find('[data-tour=save]:enabled').waitFor();
        await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      };
      try{
        await p.goto(url,{waitUntil:'domcontentloaded',timeout:80000});
        await ready('gate');
        assert(await find(flat?'.pan-photo':'.pan-lens').isVisible());
        const lite=await find('#media-sphere-gate').evaluate(n=>n.hasAttribute('data-lite'));
        const match=(phone&&lite?'lite/':'media/')+(flat?'photo':'sphere')+'-gate.webp';
        assert(requests.includes(match),match+' not requested');
        assert(!requests.some(s=>s.startsWith('app-')),'Map downloaded too early');
        assert.equal(requests.filter(s=>/\/(photo|sphere|dusk|night)-[a-z]+\.webp/.test(s)).length,1);
        const bytes=await p.evaluate(()=>performance.getEntriesByType('resource').reduce((n,i)=>n+i.encodedBodySize,performance.getEntriesByType('navigation')[0].encodedBodySize));
        console.log(mode,match,bytes,'encoded bytes on first view');
        await shot('gate');
        await find('[data-camera="axis"]').click();await ready('axis');
        if(!flat){await action('still');await ready('axis')}
        await action('compare');await ready('axis');
        await find('.pan-compare input').press('End');
        assert.equal(await find('.pan-compare input').inputValue(),'100');
        await find('.pan-compare input').press('Home');
        await find('.pan-compare input').press('ArrowRight');
        await action('dusk');await ready('axis');
        if(!flat){await action('sphere');await ready('axis');assert(await find('.pan-lens').isVisible())}
        await action('reference');
        await find('.pan-reference img').evaluate(im=>im.decode());
        await action('close-ref');
        await action(phone?'map':'locate');
        await find('#arrival').waitFor({state:'hidden'});
        await find(flat?'canvas.flat':'canvas.webgl').waitFor();
        await find('#progress').waitFor({state:'hidden'});
        if(!phone)assert.equal(await find('.phead h2').innerText(),'图书馆广场');
        assert(requests.some(s=>s.startsWith('app-')));
        await shot('map');
        await p.goto(url+'#route/gate/lib');await find('#stage[data-mode=route]').waitFor();
        assert((await find('#pane').innerText()).includes('图书馆'));
        await p.goto(url+'#data/electric');await find('#stage[data-mode=data]').waitFor();
        await p.goto(url+'#360/river');await ready('river');
        await p.goto(url+'#compare/axis');await ready('axis');
        assert(await find('.pan-compare').isVisible());
        assert.deepEqual(errors,[]);
        console.log('PASS',mode,'tour, lighting, reference, map, route, telemetry, deep links');
      }catch(e){
        console.error('Error context',mode,(await p.title()).slice(0,100),errors.slice(0,5),requests.slice(-8));
        await shot('problem').catch(()=>{});throw e;
      }finally{await p.close()}
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack);process.exitCode=1}).finally(()=>server.close());
