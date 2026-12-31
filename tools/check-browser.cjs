const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict');
(async()=>{
fs.mkdirSync('artifacts',{recursive:true});
 const acc=process.argv.includes('axe'),testFeed=process.argv.includes('feed'),mobile=process.argv.includes('phone'),fallback=process.argv.includes('flat'),slow=process.argv.includes('motion');
 const {demoServer}=await import('./feed.mjs');const server=demoServer();
 if(testFeed)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let b,p;
 try{
 b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
 const target=pathToFileURL(path.resolve(process.env.HTML||'dist/index.html')).href;
 const base=testFeed?'http://127.0.0.1:'+server.address().port:target;
 p=await b.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},reducedMotion:slow?'no-preference':'reduce',locale:'zh-CN',hasTouch:mobile,offline:!testFeed});
 p.setDefaultTimeout(22500);
 let errors=[],issues=[];
 p.on('pageerror',e=>{console.log('ERR',e.stack);errors.push(e.message)});
 p.on('console',m=>{
   if(m.type()==='error'){
     console.log('console',m.type(),m.text().slice(0,120));
     if(/WebGL|Shader Error|GL_INVALID/.test(m.text()))errors.push(m.text().slice(0,240))
   }
 });
 if(fallback)await p.addInitScript(()=>{const c=HTMLCanvasElement.prototype,g=c.getContext;c.getContext=function(k,...rest){if(k==='webgl2')return null;return g.call(this,k,...rest)}});
 if(!testFeed)await p.context().setOffline(true);
 else await p.route('https://api.open-meteo.com/**',r=>r.fulfill({json:{current:{time:'2026-10-20T10:00',temperature_2m:22,relative_humidity_2m:61,weather_code:2,wind_speed_10m:7}}}));
 await p.goto(base+'#home');
 await p.waitForSelector('#progress[hidden]',{state:'attached',timeout:32000});
 if(acc)await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const get=q=>p.locator(q), el=a=>get('[data-do="'+a+'"]:visible').first(),act=async a=>{const button=await get('dialog').isVisible()?get('dialog [data-do="'+a+'"]').first():el(a);await button.click();if(slow)await p.waitForTimeout(1050)},key=a=>p.keyboard.press(a);
 const text=async q=>(await get(q).first().innerText()).trim();
 const download=async a=>{
   const [file]=await Promise.all([p.waitForEvent('download'),act(a)]);
   const filePath=await file.path();const bytes=fs.readFileSync(filePath);assert.ok(bytes.length>0);return bytes;
 };
 async function audit(mode){
  await p.waitForTimeout(130);
  if(!acc)return;
  const matches=await p.evaluate(async()=>{
   const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}});
   return a.violations.map(i=>[i.id,i.nodes.length,i.nodes.slice(0,4).map(n=>[n.target,n.failureSummary.slice(0,200)])])
  });
  if(matches.length){issues.push([mode,matches]);console.log('axe',mode,JSON.stringify(matches).slice(0,780))}
 }
 const flat=()=>get('.flat').isVisible();
 assert.equal(await flat(),fallback);assert.equal(await text('.phead h2'),'校园导览');
 await audit('home');
 console.log('initial view ok');
 if(testFeed){
   await act('mode:data');await act('dataSource');await get('#endpoint').fill(base+'/readings');await act('connect');
   await get('#dialog').waitFor({state:'hidden'});
   assert.ok((await text('.tag')).includes('模拟接口'));
   const before=await text('.source-line'),m=await text('#readings');
   console.log(before,m.split('\n')[1]);
   await p.waitForFunction(t=>document.querySelector('.source-line')?.innerText!==t,before,{timeout:35500});
   const after=await text('.source-line');assert.notEqual(before,after);
   console.log(after,(await text('#readings')).split('\n')[1]);await act('dataSource');await act('restoreDemo');
   assert.equal(await text('.tag'),'模拟数据');assert.deepEqual(errors,[]);console.log('LIVE POLL OK');
   return
 }
 await act('about');assert.ok((await text('dialog')).includes('1952'));await act('sources');const geo=JSON.parse((await download('geojson')).toString());
 assert.equal(geo.features.filter(i=>i.geometry.type==='Point').length,51);await key('Escape');
 await act('help');await key('Escape');await act('weather');assert.ok((await text('#weatherInfo')).includes('天气'));await key('Escape');
 await act('category:life');assert.ok((await text('.place-list')).includes('东苑食堂'));
 await get('#keyword').fill('一教');await key('Enter');assert.equal(await text('.phead h2'),'教一楼');
 await act('photo:t1');assert.ok((await get('.bigpic').evaluate(img=>img.naturalWidth))>10);
 await key('Escape');await act('back');await act('clear');
 await get('#keyword').fill('does-not-exist');assert.ok(await get('.empty').isVisible());await act('clear');await act('category:featured');
 await get('#pane [data-do="visit:lib"]').click();await audit('detail');await act('routeTo:lib');
 assert.ok((await text('.steps')).includes('厚德桥'));assert.ok((await text('.distance')).includes('550'));
 if(!fallback){
   await act('street');assert.ok(await get('#localView').isVisible());
   await get('#walkRange').fill('250');
   assert.equal(await text('#roadName'),'晨曦路');
   assert.equal(await text('#walkStatus'),'25%');
   await audit('street');
   await act('rate');assert.equal(await el('rate').innerText(),'2×');
   await act('switchView');assert.ok(await get('#tracker').isVisible());
   assert.equal(await text('#walkStatus'),'25%');
   await act('switchView');await get('#walkRange').fill('1000');
   assert.ok((await text('#roadRemaining')).includes('已到达'));
   await act('walkToggle');await key('Escape');assert.ok(!(await get('#localView').isVisible()));
 }
 console.log('searching, photos, directions ok');
 await act('swap');assert.equal(await get('#origin').inputValue(),'lib');await get('#destination').selectOption('lib');
 assert.ok((await text('.empty')).includes('相同'));await get('#destination').selectOption('northgate');
 assert.ok(await get('.steps').isVisible());assert.ok((await download('routeSave')).length>150);await audit('route');
 await act('walk');await p.waitForTimeout(1100);assert.ok(await get('#tracker').isVisible());await act('walkToggle');
 await get('#walkRange').evaluate(a=>{a.value=500;a.dispatchEvent(new Event('input',{bubbles:true}))});assert.equal(await text('#walkStatus'),'50%');
 await act('walkToggle');await act('walkEnd');await act('mode:tour');await act('tourStart:2');await act('playTour');await act('next');
 assert.equal(await text('.playing-title b'),'东苑公寓');await audit('tour');
 await act('prev');await act('tourExit');await act('mode:home');await act('collapse');await act('expand');
 console.log('walking / tour / collapse ok');
 await act('measure');assert.ok(await flat());await act('area');
 for(const [x,y]of(mobile?[[78,297],[189,301],[203,392]]:[[500,236],[670,302],[647,426]]))await p.mouse.click(x,y);
 await audit('measure');const sketch=JSON.parse((await download('measureSave')).toString());
 assert.ok(sketch.properties.area_m2>0);await act('measureUndo');await act('measureClear');await act('measureEnd');
 if(!fallback){
   await act('plan');assert.ok(await flat());await act('model');assert.ok(!(await flat()));
   await act('popover:light');await act('light:21');assert.ok(await get('.night').count());await act('light:10.5');
   await get('#solarDate').fill('2026-06-21');await get('#solarDate').dispatchEvent('change');
   assert.ok((await text('#sunTimes')).includes('日出'));await act('closePop');
   await act('orbit');assert.equal(await el('orbit').getAttribute('aria-pressed'),'true');await act('zoomIn');
   assert.equal(await el('orbit').getAttribute('aria-pressed'),'false');
 }
 await act('zoomOut');await act('north');await act('home');
 await act('popover:layers');await get('[data-layer=labels]').uncheck();await get('[data-layer=trees]').uncheck();await act('closePop');await p.waitForTimeout(130);
 assert.equal(await get('#annotations .pin:visible').count(),0);
 const image=await download('shot');assert.ok(image.length>50000);assert.equal(image.toString('ascii',1,4),'PNG');
 console.log('measurement, layers, screenshot ok');
 await act('mode:data');await audit('monitor');await act('metric:people');await get('#timeSlot').fill('9');
 assert.equal(await text('#hourReadout'),'09:00');
 await act('playTime');await p.waitForTimeout(1720);await act('playTime');
 assert.notEqual(await text('#hourReadout'),'09:00');await get('#sensor').selectOption('lib');await act('metric:temp');
 assert.equal(await get('.ranking li').count(),5);await act('ranking');assert.equal(await get('.ranking li').count(),35);
 await act('ranking');assert.equal(await get('.ranking li').count(),5);
 await act('dataSource');await audit('connect');
 assert.equal((await download('template')).toString().trim().split('\n').length,841);
 assert.equal((await download('ids')).toString().trim().split('\n').length,36);
 await get('#fileInput').setInputFiles({name:'bad.csv',mimeType:'text/csv',buffer:Buffer.from('id,hour,power_kw,people,temp_c\nunknown,10,3,4,22')});
 await get('#sourceError:not(:empty)').waitFor();assert.ok((await text('#sourceError')).includes('ID'));
 await get('#fileInput').setInputFiles({name:'dashboard.csv',mimeType:'text/csv',buffer:Buffer.from('id,hour,power_kw,people,temp_c\nlib,9,134.5,250,24.6')});
 await get('dialog').waitFor({state:'hidden'});assert.ok((await text('#readings')).includes('134.5'));assert.equal(await text('#hourReadout'),'09:00');
 await get('#timeSlot').fill('14');assert.ok((await text('#coverage')).includes('无记录'));
 assert.ok((await download('export')).toString().includes('lib,9,134.5,250,24.6'));
 await act('dataSource');
 const negative=[{id:'lib',hour:6,power_kw:0,people:0,temp_c:-28.7},{id:'lib',hour:7,power_kw:0,people:0,temp_c:-15.2}];
 await get('#fileInput').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(negative))});
 await get('dialog').waitFor({state:'hidden'});await act('metric:temp');await get('#timeSlot').fill('6');
 assert.ok((await text('#readings')).includes('-28.7'));
 const cy=Number(await get('.trend circle').last().getAttribute('cy'));assert.ok(cy>=6&&cy<=86);
 assert.equal(await get('.ranking li').count(),1);
 await act('dataSource');await act('restoreDemo');assert.ok((await text('#coverage')).includes('35'));
 await act('mode:home');await act('tourStart:0');await key('Escape');await key('/');await get('#keyword').fill('图书馆');await key('Enter');assert.equal(await text('.phead h2'),'图书馆');
 await act('monitor:lib');assert.equal(await get('#sensor').inputValue(),'lib');
 console.log('monitor, import, export, navigation ok');assert.deepEqual(errors,[]);
 if(acc){fs.writeFileSync('artifacts/axe'+(mobile?'mobile':'')+'.json',JSON.stringify(issues,null,2));assert.deepEqual(issues,[])}
 console.log('ALL UI TESTS PASSED',process.argv.slice(2));
 }catch(e){if(p){console.log(await p.evaluate(()=>[document.querySelector('#stage')?.dataset.mode,document.querySelector('dialog')?.open,document.querySelector('#pane')?.innerText.slice(0,185)]));await p.screenshot({path:'artifacts/error'+process.argv.slice(2).join('-').replace(/[^a-z0-9-]/gi,'')+'.png'})}console.log(e.stack);process.exitCode=1}
 finally{if(testFeed)server.close();await b?.close()}
})()
