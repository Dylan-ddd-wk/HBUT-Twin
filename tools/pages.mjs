// Build a separate, directly hostable, base-path independent GitHub Pages site.
// Both original single-file HTML editions remain available as offline downloads.
import {build,transform} from 'esbuild';
import {copyFileSync as copy,existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join,relative} from 'node:path';
import {createRequire} from 'node:module';
import {checkMedia,imageSize} from './quality.mjs';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
process.chdir(root);
const read=p=>readFileSync(p,'utf8');
const dir='artifacts/pages';
const put=(path,data)=>writeFileSync(join(dir,path),data);
const fromCache=existsSync('artifacts/mobile/sphere-gate.webp');
const compact=fromCache||existsSync('dist/mobile.html');
checkMedia();
if(fromCache)checkMedia(false,true);
// The release ZIP already includes the compact WebPs inside the portable HTML.
// Reuse those files on clean checkouts without running FFmpeg again.
const mobile=new Map();
if(compact&&!fromCache){
  const embedded=/<script id="media-([a-z]+-[a-z]+)" type="application\/octet-stream">data:image\/webp;base64,([A-Za-z0-9+/=]+)<\/script>/g;
  for(const [,key,data] of read('dist/mobile.html').matchAll(embedded))mobile.set(key,Buffer.from(data,'base64'));
}
for(const d of ['assets','media','licenses',...(compact?['lite']:[])])mkdirSync(join(dir,d),{recursive:true});
const assets={},icons={},env={trees:'./media/trees.webp'};
const lucide=createRequire(import.meta.url)('lucide');
for(const file of readdirSync('assets')){
  if(!/^[a-zA-Z0-9_-]+\.(png|jpg|webp)$/.test(file))continue;
  copy('assets/'+file,join(dir,'assets',file));
  assets[file.split('.')[0]]='./assets/'+file;
}
for(const id of new Set(read('src/icons.txt').trim().split(/\s+/))){
  if(!lucide[id])throw Error('Unknown icon '+id);
  icons[id]=lucide[id].map(([el,attrs])=>'<'+el+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('');
}
for(const key of ['field','gate','river']){
  env[key]='./media/env-'+key+'.webp';
  env[key+'Dusk']='./media/dusk-env-'+key+'.webp';
}
for(const name of Object.values(env))copy(name,join(dir,name));
const tags=[];
for(const id of Object.keys(JSON.parse(read('panoramas/views.json')))){
  if(!/^[a-z]+$/.test(id))throw Error('Invalid camera ID');
  for(const kind of ['thumb','sphere','photo','dusk','blue','night']){
    const key=kind+'-'+id,file=key+'.webp';
    copy('media/'+file,join(dir,'media',file));
    let option='';
    if(compact&&!['thumb','blue'].includes(kind)){
      if(fromCache)copy('artifacts/mobile/'+file,join(dir,'lite',file));
      else{
        if(!mobile.has(key))throw Error('Missing compact image '+key+'. Run npm run build:mobile first.');
        put('lite/'+file,mobile.get(key));
      }
      const size=imageSize(join(dir,'lite',file));
      const sphere=kind==='sphere'||kind==='night';
      if(size.join('x')!==(sphere?'3072x1536':'1920x1080'))throw Error('Unexpected compact size for '+file);
      option=' data-lite="./lite/'+file+'"';
    }
    tags.push('<script id="media-'+key+'" type="application/octet-stream"'+option+'>./media/'+file+'</script>');
  }
}
const target=['chrome111','edge111','firefox115','safari16.4'];
const outputs=await build({
  absWorkingDir:root,entryPoints:['src/online.js'],outdir:dir,metafile:true,
  entryNames:'[name]-[hash]',chunkNames:'[name]-[hash]',format:'esm',splitting:true,
  bundle:true,minify:true,charset:'utf8',legalComments:'inline',target,loader:{'.gz':'binary'},
  plugins:[{name:'pages',setup(b){
    b.onResolve({filter:/^campus:(assets|reflections)$/},args=>({path:args.path.slice(7),namespace:'pages'}));
    b.onLoad({filter:/.*/,namespace:'pages'},({path})=>({loader:'js',contents:path==='assets'
      ?'export const assets='+JSON.stringify(assets)+',icons='+JSON.stringify(icons)
      :'export default '+JSON.stringify(env)}));
  }}]
});
const modules=outputs.metafile.outputs;
const start=Object.entries(modules).find(([,m])=>m.entryPoint==='src/online.js');
if(!start)throw Error('No Pages entry point');
const local=path=>'./'+relative(dir,path).replaceAll('\\','/');
const hints=start[1].imports.filter(m=>m.kind==='import-statement').map(m=>'<link rel="modulepreload" href="'+local(m.path)+'">');
const css=['style','details','responsive','immersive','online'].map(name=>read('src/'+name+'.css')).join('\n');
const theme=await transform(css,{minify:true,loader:'css',charset:'utf8',target});
const welcome=[
  '<div id="arrival" role="status">',
  '  <img src="./media/thumb-gate.webp" alt="" width="336" height="190" fetchpriority="high">',
  '  <span class="signature" role="img" aria-label="湖北工业大学"></span>',
  '  <p>正在打开数字孪生校园…</p><button type="button" hidden>重新加载</button>',
  '  <noscript>请启用 JavaScript 以浏览互动校园。</noscript>',
  '</div>',
  '<script>',
  '  const arrival=document.getElementById("arrival");',
  '  arrival.querySelector("button").addEventListener("click",()=>location.reload());',
  '  window.addEventListener("error",e=>{',
  '    if(!arrival.hidden && (e.target.id==="viewer" || e instanceof ErrorEvent)){',
  '      arrival.querySelector("p").textContent="网页加载失败，请检查网络后重试。";',
  '      arrival.querySelector("button").hidden=false;',
  '    }',
  '  },true);',
  '</script>'
].join('\n');
const site=read('src/shell.html')
  .replace('</title>','</title>\n<meta name="description" content="走进湖北工业大学，环顾东门、图书馆与巡司河畔。体验 Blender 日暮全景、三维校园地图和路线规划。">\n'+hints.join('\n'))
  .replace('/*INLINE_THEME*/',()=>theme.code)
  .replace('<body>','<body>\n'+welcome)
  .replace('<!--BLENDER_MEDIA-->',()=>tags.join('\n'))
  .replace('<script>/*INLINE_JS*/</script>','<script type="module" id="viewer" src="'+local(start[0])+'"></script>');
if(/INLINE_JS|INLINE_THEME|BLENDER_MEDIA/.test(site))throw Error('Incomplete HTML');
put('index.html',site);
put('.nojekyll','');
copy('LICENSE',join(dir,'LICENSE'));
for(const n of ['three','lucide','fflate'])copy('licenses/'+n+'.txt',join(dir,'licenses',n+'.txt'));
console.log('Pages built at '+dir+', adaptive media: '+compact+', HTML '+Buffer.byteLength(site)+' bytes.');
for(const [name,m] of Object.entries(modules)) console.log(name,m.bytes,m.entryPoint||'shared');
