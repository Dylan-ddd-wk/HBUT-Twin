// Capture the actual offline UI. No code is injected into the app.
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 try{
  const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce',viewport:{width:1536,height:936},offline:true});
  page.setDefaultTimeout(25000);
  const warnings=[];
  page.on('pageerror',e=>warnings.push(String(e)));
  page.on('console',m=>{if(m.type()==='error')warnings.push(m.text().slice(0,220))});
  const app=pathToFileURL(path.resolve(process.env.HTML||'dist/index.html')).href;
  await page.context().setOffline(true);
  fs.mkdirSync('guide',{recursive:true});fs.mkdirSync('artifacts',{recursive:true});
  const loc=selector=>page.locator(selector).first();
  const click=key=>page.locator('[data-do="'+key+'"]:visible').first().click({timeout:4500});
  const picture=async (hash,name,selector,content,prepare)=>{
    await page.goto(app+'#'+(hash||'home'));
    await page.waitForSelector('#progress[hidden]',{state:'attached',timeout:30000});
    await page.waitForSelector(selector,{timeout:17000});
    if(prepare)await prepare();
    await page.waitForTimeout(370);await page.mouse.move(1,1);
    const label=await loc(selector).innerText();
    assert.ok(label.includes(content),label+' expected '+content);
    assert.equal(await page.locator('canvas.webgl:visible').count(),1);
    if(!hash)await page.screenshot({path:'artifacts/home.png'});
    await page.screenshot({type:'jpeg',quality:92,path:'guide/'+name+'.jpg'});
    console.log(name,label.substring(0,22))
  };
  await picture('','home','.phead h2','校园导览');
  const ready=()=>page.waitForSelector('#dialog[open] .pan-stage:not(.switching)',{timeout:30000});
  await picture('360/gate','panorama','#dialogTitle','东门',ready);
  await picture('compare/axis','compare','#dialogTitle','图书馆广场',ready);
  await picture('360compare/library','dual','#dialogTitle','图书馆',ready);
  await picture('360dusk/river','river','#dialogTitle','巡司河畔',ready);
  await picture('place/lib','library','.phead h2','图书馆');
  await picture('tour','tour','.phead h2','校园漫游');
  await picture('route/gate/lib','route','.distance','550');
  await picture('street/gate/lib','street','#roadName','晨曦路');
  await picture('data','monitor','.phead h2','运行监测',async()=>loc('#timeSlot').fill('15'));
  await picture('data/electric','electric','.phead h2','运行监测',async()=>{
    assert.equal(await loc('#sensor').inputValue(),'electric');
    await loc('#timeSlot').fill('10')
  });
  await picture('night','night','.night .phead h2','校园导览');
  await page.goto(app+'#model');
  await page.waitForSelector('dialog[open]');assert.ok((await loc('dialog').innerText()).includes('GLB'));
  await page.keyboard.press('Escape');await page.goto(app+'#map');
  await page.waitForSelector('canvas.flat:visible');
  await page.goto(app+'#place/invalid');await page.waitForSelector('canvas.flat:visible');
  await click('model');
  assert.deepEqual(warnings,[]);console.log('Verified illustrated guide views.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});

