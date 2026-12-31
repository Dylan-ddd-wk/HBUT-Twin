// Check touch targets at narrow widths and at the breakpoints of the viewer.
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');

(async()=>{
  fs.mkdirSync('artifacts',{recursive:true});
  const browser=await chromium.launch({headless:true,channel:process.env.BROWSER_CHANNEL||'msedge'});
  const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},offline:true,reducedMotion:'reduce',locale:'zh-CN'});
  const target=pathToFileURL(path.resolve(process.env.HTML||'dist/index.html')).href;
  p.setDefaultTimeout(30000);
  const problems=[];
  p.on('pageerror',e=>problems.push(e.message));
  try{
    await p.goto(target+'#360compare/axis');
    const wait=()=>p.waitForSelector('#dialog[open] .pan-stage:not(.switching)');
    await wait();
    const sizes=[[320,568],[340,620],[360,640],[375,667],[390,844],[414,896],[431,882],[531,815],[531,320],
      [568,320],[640,360],[676,375],[720,406],[768,1024],[790,410],[792,420],[844,390],
      [932,430],[975,470],[1024,768],[1280,720],[1440,900],[1920,1080]];
    for(const [width,height] of sizes){
      await p.setViewportSize({width,height});
      const covered=await p.evaluate(async()=>{
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const res=[];
        for(const b of document.querySelectorAll('#dialog [data-tour]')){
          const {left,top,right,bottom,width:w,height:h}=b.getBoundingClientRect();
          if(!w||!h)continue;
          const hit=document.elementFromPoint(left+w/2,top+h/2);
          if(left<-1||right>innerWidth+1||top<-1||bottom>innerHeight+1||!b.contains(hit))
            res.push([b.dataset.tour,Math.round(left),Math.round(top),hit?.closest('button')?.dataset.tour]);
        }
        const h=document.getElementById('dialogTitle');
        if(h.offsetHeight>parseFloat(getComputedStyle(h).lineHeight)*1.5)res.push(['wrapped heading']);
        if(innerHeight<=480&&innerWidth>=531&&document.querySelector('.pan-summary').offsetHeight>48)res.push(['tools too tall']);
        return res
      });
      if(covered.length)problems.push([width,height,covered]);
      if(covered.length||[320,390,568,844,1280].includes(width))await p.screenshot({path:'artifacts/viewport-'+width+'.png'})
    }
    await p.setViewportSize({width:1000,height:700});
    await p.evaluate(()=>{
      for(const id of ['gate','field','library','aerial','river','electric','gate']){
        document.querySelector(`.pan-browse [data-camera="${id}"]`).click()
      }
    });
    await wait();
    assert.equal(await p.locator('#dialogTitle').innerText(),'东门');
    assert.equal(await p.locator('.pan-message').isVisible(),false);
    const tour=key=>p.locator(`[data-tour="${key}"]`);
    await tour('pins').click();
    const label=p.locator('.pan-locator span');
    await p.waitForFunction(()=>document.querySelector('.pan-locator span').textContent.includes('262°'));
    await p.locator('.pan-lens').focus();await p.keyboard.press('ArrowRight');
    await p.waitForFunction(()=>!document.querySelector('.pan-locator span').textContent.includes('262°'));
    const heading=await label.innerText();
    for(const light of ['dusk','photo','compare']){
      await tour(light).click();await wait();
      assert.equal(await label.innerText(),heading)
    }
    const lost=await p.locator('.pan-lens').evaluate(c=>{
      const test=c.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      test?.loseContext();return Boolean(test)
    });
    if(lost){
      await p.locator('.pan-photo').waitFor({state:'visible'});await wait();
      assert(await p.locator('.pan-compare').isVisible());
      assert.equal(await tour('sphere').isVisible(),false)
    }
    console.log('Checked',sizes.length,'viewports, rapid switching, heading retention, WebGL recovery:',lost);
    if(problems.length)console.log(JSON.stringify(problems).slice(0,980));
    assert.equal(problems.length,0)
  }finally{await browser.close()}
})().catch(e=>{console.error(String(e.stack).slice(0,620));process.exitCode=1});
