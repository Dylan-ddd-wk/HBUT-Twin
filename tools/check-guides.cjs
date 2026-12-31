const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL,fileURLToPath}=require('node:url');

async function run(){
  const albumOnly=process.argv.includes('album');
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  try{
    fs.mkdirSync('artifacts',{recursive:true});
    const page=await browser.newPage({viewport:{width:1366,height:840},offline:true,locale:'zh-CN',reducedMotion:'reduce'});
    const faults=[];
    page.on('pageerror',err=>faults.push(err.message));
    page.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))faults.push(r.url().slice(0,145))});
    for(const file of albumOnly?['renders/index.html']:['renders/index.html','START.html']){
      const album=file!=='START.html';
      const name=album?'album':'guide';
      const route=pathToFileURL(path.resolve(file)).href;
      await page.goto(route);
      const targets=await page.locator('a[href],img[src],video[poster],source[src]').evaluateAll(ns=>ns.flatMap(n=>[n.href,n.src,n.poster].filter(Boolean)));
      for(const url of targets)if(url.startsWith('file:')){
        const target=fileURLToPath(url);
        if(process.argv.includes('no-film')&&target.endsWith('HBUT.mp4'))continue;
        assert(fs.existsSync(target)&&fs.statSync(target).size>0,'Missing link '+target);
        assert(path.resolve(target).startsWith(process.cwd()+path.sep),'Source outside the project')
      }
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      for(const width of [1366,390,320,820]){
        await page.setViewportSize({width,height:width>500?840:780});
        await page.evaluate(async()=>{
          await Promise.all([...document.images].filter(im=>im.getBoundingClientRect().top<innerHeight).map(im=>im.decode()))
        });
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),file+' viewport '+width);
        if(width===1366||width===390){
          await page.screenshot({path:'artifacts/'+name+'-'+width+'.png'});
          const violations=await page.evaluate(async()=>{
            const result=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
            return result.violations.map(item=>[item.id,item.nodes.slice(0,3).map(n=>n.target)])
          });
          if(violations.length)faults.push({file,width,violations})
        }
      }
      if(album){
        assert.equal(await page.locator('figure a[href$=".png"]').count(),16);
        await page.locator('nav a[href="#library"]').click();
        await page.locator('#library img').first().evaluate(im=>im.decode());
        assert(await page.locator('#library').evaluate(sec=>sec.getBoundingClientRect().top<100))
      }else if(!process.argv.includes('no-film')){
        const state=await page.locator('video').evaluate(async v=>{
          v.muted=true;
          await v.play();
          await new Promise(resolve=>v.requestVideoFrameCallback(resolve));
          v.pause();return [v.videoWidth,v.videoHeight,v.duration];
        });
        assert.equal(state[0],1920);assert.equal(state[1],1080);assert(Math.abs(state[2]-24)<.1)
      }
      console.log('Checked',file,targets.length,'links and resources')
    }
    assert.deepEqual(faults,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(String(e.stack).slice(0,1100));process.exitCode=1});
