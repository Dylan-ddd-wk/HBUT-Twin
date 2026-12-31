const {chromium}=require('playwright-core'),{pathToFileURL}=require('url'),path=require('path'),fs=require('fs'),assert=require('node:assert/strict'),validator=require('gltf-validator'),http=require('node:http');
const {build}=require('esbuild');
(async()=>{
fs.mkdirSync('artifacts',{recursive:true});
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge',headless:true});
let server;
try{
 const p=await b.newPage({viewport:{width:1320,height:790},locale:'zh-CN'});
 p.on('pageerror',e=>console.log('ERR',e.stack));p.on('console',m=>{if(m.type()!=='debug')console.log(m.type(),m.text().substring(0,250))});
 const target=process.env.HTML||'dist/index.html';
 if(!process.argv.includes('reload')){
  await p.context().setOffline(true);await p.goto(pathToFileURL(path.resolve(target)).href+'#home');await p.locator('#progress[hidden]').waitFor({state:'attached',timeout:30000});
  await p.locator('#credits button').click();const start=Date.now();
  const [file]=await Promise.all([p.waitForEvent('download',{timeout:90000}),p.locator('dialog [data-do="glb"]').click()]);
  assert.equal(file.suggestedFilename(),'湖北工业大学校园模型·Blender精细版.glb');
  await file.saveAs('artifacts/HBUT-Map.glb');console.log('Export ms',Date.now()-start);await p.context().setOffline(false)
 }
 const bytes=fs.readFileSync('artifacts/HBUT-Map.glb');
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));
 const triangles=doc.meshes.reduce((s,m)=>s+m.primitives.reduce((a,r)=>a+doc.accessors[r.indices??r.attributes.POSITION].count/3,0),0);
 const details=doc.meshes.filter(m=>m.name?.startsWith('Blender · '));
 console.log('bytes',bytes.length,'meshes',doc.meshes.length,'nodes',doc.nodes.length,'maps',doc.images.length,'triangles',triangles,'Blender',details.length,'no geometry',doc.nodes.filter(o=>o.mesh==null&&!o.children&&o.camera==null).map(o=>o.name));
 assert.equal(details.length,8);
 const audit=await validator.validateBytes(new Uint8Array(bytes),{maxIssues:200});
 fs.writeFileSync('artifacts/gltf-audit.json',JSON.stringify(audit,null,2));
 console.log('validator',audit.issues.numErrors,audit.issues.numWarnings,audit.issues.numInfos,audit.issues.messages.slice(0,3));
 const js=await build({stdin:{contents:"import * as T from 'three';import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';"+fs.readFileSync('tools/glbview.js','utf8'),resolveDir:process.cwd()},bundle:true,write:false,format:'iife',minify:true});
 server=http.createServer((req,res)=>{
   if(req.url==='/campus.glb'){res.writeHead(200,{'Content-Length':bytes.length,'Content-Type':'model/gltf-binary'});res.end(bytes);return}
   res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end('<!doctype html><style>body{margin:0}</style><script>'+js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>')
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>window.complete,undefined,{timeout:35000});
 await p.screenshot({path:'artifacts/render-glb.png'});await p.evaluate(()=>window.libView());await p.waitForTimeout(170);await p.screenshot({path:'artifacts/render-glblib.png'});
 assert.equal(audit.issues.numErrors,0);assert.equal(audit.issues.numWarnings,0);
}finally{if(server)server.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
