const {chromium}=require('playwright-core'),{pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const target=pathToFileURL(path.resolve(process.env.HTML||'dist/index.html')).href;
const views={gate:'东门',first:'教一楼',electric:'电气楼',axis:'图书馆广场',library:'图书馆',field:'中区操场',river:'巡司河畔',aerial:'校园鸟瞰'};
const flags=process.argv.slice(2),photos=flags.includes('photos'),proof=flags.includes('proof'),testAxe=flags.includes('axe');
const mode=flags.includes('flat')?'flat':flags.includes('touch')?'touch':'desktop';
const touch=mode==='touch';
const viewport=touch?{width:390,height:844}:{width:1366,height:768};
async function run(){
  fs.mkdirSync('artifacts',{recursive:true});
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
  const p=await browser.newPage({viewport,reducedMotion:'reduce',hasTouch:touch,locale:'zh-CN',offline:true});
  try{
    const issues=[],errors=[];
    p.setDefaultTimeout(23000);
    p.on('pageerror',e=>{console.error(e.stack);errors.push(e.message)});
    p.on('console',m=>{if(m.type()==='error'){
      console.error('console',m.text().slice(0,120));
      if(/WebGL|Shader Error|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,240))
    }});
    p.on('requestfailed',r=>console.warn('Request failed:',r.url().slice(0,96)));
    await p.context().setOffline(true);
    if(mode==='flat')await p.addInitScript(()=>{
      const proto=HTMLCanvasElement.prototype,fn=proto.getContext;
      proto.getContext=function(k,...a){return k==='webgl2'?null:fn.call(this,k,...a)};
    });
    await p.goto(target,{timeout:50000});
    const find=q=>p.locator(q),tour=key=>find(`[data-tour="${key}"]`);
    const action=key=>tour(key).click();
    const key=k=>p.keyboard.press(k);
    async function ready(id){
      if(process.env.VERBOSE)console.log('Waiting for',mode,id,await p.title());
      await p.waitForSelector('#dialog[open] .pan-stage:not(.switching)',{timeout:45000});
      await p.waitForFunction(name=>document.getElementById('dialogTitle').textContent===name,views[id]);
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
      assert.equal(await find('.pan-browse [aria-current=location]').getAttribute('data-camera'),id);
      assert.equal(await find('.pan-message').isVisible(),false);
    }
    async function shot(n){
      await p.screenshot({path:'artifacts/'+mode+'-'+n+'.png',animations:'disabled'});
    }
    async function audit(label){
      if(!testAxe)return;
      const report=await p.evaluate(async()=>{
        const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
        return a.violations.map(i=>[i.id,i.nodes.length,i.nodes.slice(0,3).map(n=>[n.target,n.failureSummary.slice(0,180)])]);
      });
      if(report.length)issues.push({label,report});
    }
    await ready('gate');
    assert.equal(await find('#nav button').count(),0,'the 3D map should not initialize on the panorama landing page');
    const lens=find('.pan-lens');
    assert.equal(await lens.isVisible(),mode!=='flat');
    if(testAxe)await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    await shot('gate');await audit('gate');
    await action('reference');
    const ref=find('#pan-reference');
    await ref.locator('img').evaluate(im=>im.decode());
    assert(await ref.isVisible());assert((await ref.innerText()).includes('东门实景'));
    assert((await ref.locator('a').getAttribute('href')).includes('hbut.edu.cn'));
    await shot('reference');await audit('reference');
    await action('enlarge');assert(await find('.pan-reference.large').isVisible());
    await key('Escape');assert(await ref.isVisible());
    await key('Escape');assert(!await ref.isVisible());
    assert(await find('#dialog').isVisible());
    console.log(mode,'first frame ready');
    if(mode==='flat'){
      assert(await find('.pan-photo').isVisible());
      assert(!await tour('sphere').isVisible());
      await action('dusk');await ready('gate');await action('compare');await ready('gate');
      assert(await find('.pan-compare').isVisible());
      await shot('comparison');
      await action('next');await ready('first');await action('map');
      assert(await find('.flat').isVisible());
      await find('.pan-entrance').click();await ready('first');
      await key('Escape');await find('#dialog').waitFor({state:'hidden'});
    }else{
      for(const id of Object.keys(views)){
        if(id==='gate')continue;
        await find(`.pan-browse [data-camera="${id}"]`).click();
        await ready(id);
        assert(await lens.isVisible());
        if(proof||id==='library')await shot(id);
      }
      await action('still');await ready('aerial');
      assert(await find('.pan-photo').isVisible());
      await shot('photo');await audit('photo');
      await action('dusk');await ready('aerial');
      assert.equal(await tour('dusk').getAttribute('aria-pressed'),'true');
      await find('.pan-browse [data-camera="axis"]').click();await ready('axis');
      await action('compare');await ready('axis');await shot('comparison');await audit('comparison');
      const divider=find('.pan-compare input');
      await divider.focus();
      await key('End');assert.equal(await divider.inputValue(),'100');
      await key('Home');assert.equal(await divider.inputValue(),'0');
      const range=await divider.boundingBox();
      await p.mouse.click(range.x+range.width*.667,range.y+22);
      assert(Number(await divider.inputValue())>55&&Number(await divider.inputValue())<80,'comparison position');
      await action('plus');await action('plus');
      assert(await find('.pan-photo.magnified').isVisible());
      assert(await p.evaluate(()=>document.querySelector('.pan-photo').style.transform===document.querySelector('.pan-night img').style.transform));
      await action('reset');
      const [comparison]=await Promise.all([p.waitForEvent('download'),action('save')]);
      assert(comparison.suggestedFilename().startsWith('图书馆广场·日暮对比'));
      assert(fs.statSync(await comparison.path()).size>23000);
      await action('photo');await ready('axis');
      await find('.pan-browse [data-camera="aerial"]').click();await ready('aerial');
      if(photos){
        for(const id of Object.keys(views)){
          await find(`.pan-browse [data-camera="${id}"]`).click();
          await ready(id);await shot(id+'-still')
        }
      }
      await action('sphere');await ready('aerial');
      await action('dusk');await ready('aerial');
      assert(await lens.isVisible());assert.equal(await tour('dusk').getAttribute('aria-pressed'),'true');
      await shot('evening');
      await action('compare');await ready('aerial');
      assert(await lens.isVisible()&&await find('.pan-compare').isVisible());
      await shot('split');await audit('split');
      await divider.press('End');await p.waitForTimeout(150);
      const day=await p.screenshot({clip:{x:82,y:192,width:142,height:120}});
      await divider.press('Home');await p.waitForTimeout(150);
      assert(!day.equals(await p.screenshot({clip:{x:82,y:192,width:142,height:120}})),'Lighting slider left both sides unchanged');
      await divider.press('ArrowRight');await divider.press('PageUp');await ready('aerial');
      await lens.focus();await key('PageUp');await ready('river');
      await find('.pan-browse [data-camera="aerial"]').click();await ready('aerial');
      const [split]=await Promise.all([p.waitForEvent('download'),action('save')]);
      assert(split.suggestedFilename().startsWith('校园鸟瞰·全景日暮对比'));
      assert(fs.statSync(await split.path()).size>23500);
      await action('photo');await ready('aerial');
      await action('pins');await shot('pins');
      await find('.pan-locator').waitFor({state:'visible'});
      assert((await find('.pan-locator span').textContent()).includes('278°'));
      const pin=find('.pan-links button:visible').first();
      const at=await pin.getAttribute('data-camera');await pin.click();await ready(at);
      await action('pins');
      await find('.pan-browse [data-camera="gate"]').click();await ready('gate');
      const crop={x:90,y:205,width:185,height:179};
      const sample=()=>p.screenshot({clip:crop,animations:'disabled'});
      const before=await sample();
      if(!touch){
        await p.mouse.move(590,342);await p.mouse.down();await p.mouse.move(321,375,{steps:5});await p.mouse.up();
      }else{
        const c=await p.context().newCDPSession(p);
        const send=(type,...points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({x,y,id:i}))});
        await send('touchStart',[122,222],[232,222]);await send('touchMove',[98,222],[250,222]);await send('touchMove',[65,222],[298,222]);await send('touchEnd');
        await c.detach();
      }
      await p.waitForTimeout(200);
      assert(!(await sample()).equals(before),'pointer did not move camera');
      await action('reset');await p.waitForTimeout(180);
      assert((await sample()).equals(before),'reset failed');
      await action('plus');await action('minus');await action('spin');
      assert.equal(await tour('spin').getAttribute('aria-pressed'),'true');
      await action('reset');await lens.focus();await key('ArrowRight');await key('Home');
      await key('PageDown');await ready('first');await key('PageUp');await ready('gate');
      await action('strip');assert(!await find('.pan-browse').isVisible());await action('strip');
      await key('i');assert(!await find('.pan-top').isVisible());await key('Escape');assert(await find('.pan-top').isVisible());
      const [download]=await Promise.all([p.waitForEvent('download'),action('save')]);
      assert(download.suggestedFilename().startsWith('东门·360'));
      assert(fs.statSync(await download.path()).size>32000);
      if(!process.env.HBUT_PREVIEW){
        const image=fs.readFileSync(await download.path());
        assert(image.includes('GPano:ProjectionType="equirectangular"'));
        assert(image.includes('GPano:InitialViewHeadingDegrees="262"'));
        assert(image.includes('GPano:InitialViewPitchDegrees="5"'));
        assert(image.includes('GPano:FullPanoWidthPixels="'+(image.readUIntLE(24,3)+1)+'"'))
      }
      if(touch){
        await p.setViewportSize({width:844,height:390});await ready('gate');await shot('wide');
        await p.setViewportSize({width:320,height:568});await ready('gate');await shot('short');
        await p.setViewportSize(viewport);
      }
      await action('locate');await find('.link360').waitFor({state:'visible'});await shot('locate');
      console.log(mode,'located gate on map');
      assert.equal(await find('.phead h2').innerText(),'东门');
      await find('.link360').click();await ready('gate');await action('map');
      await find('.pan-entrance').click();await ready('gate');await key('Escape');
      await find('#dialog').waitFor({state:'hidden'});
      await p.goto(target+'#360/river');await ready('river');
      await p.goto(target+'#360dusk/gate');await ready('gate');
      assert(await lens.isVisible()&&await tour('dusk').getAttribute('aria-pressed')==='true');
      await p.goto(target+'#360compare/river');await ready('river');
      assert(await lens.isVisible()&&await find('.pan-compare').isVisible());
      await p.goto(target+'#dusk/library');await ready('library');
      assert.equal(await tour('dusk').getAttribute('aria-pressed'),'true');
      await p.goto(target+'#compare/axis');await ready('axis');
      assert(await find('.pan-compare').isVisible());
      await p.goto(target+'#render/axis');await ready('axis');assert(await find('.pan-photo').isVisible());
      await p.goto(target+'#home');await find('#dialog').waitFor({state:'hidden'});
      await shot('home');
    }
    if(issues.length)console.warn(JSON.stringify(issues).slice(0,1850));
    assert.equal(issues.length,0);assert.deepEqual(errors,[]);
    console.log('Passed',mode,'offline tour',testAxe?'with axe':'');
  }catch(e){
    console.error(String(e).slice(0,800));
    await p.screenshot({path:'artifacts/'+mode+'-problem.png',timeout:5000}).catch(()=>{});
    process.exitCode=1;
  }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});

