import {build} from 'esbuild';
import {existsSync,readFileSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {checkMedia} from './tools/quality.mjs';
const root=dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const icons=createRequire(import.meta.url)('lucide');
const preview=Boolean(process.env.HBUT_PREVIEW);
const compact=process.env.HBUT_COMPACT==='1';
const input=preview?'artifacts/proof':compact?'artifacts/mobile':'media';
const output=preview?'artifacts/preview.html':compact?'dist/mobile.html':'dist/index.html';
if(!preview)checkMedia(false,compact);
const read=src=>readFileSync(join(root,src),'utf8');
const assets={},iconMap={};
for(const file of readdirSync('assets')){
  if(!/\.(png|jpg|webp)$/i.test(file))continue;
  const [id,ext]=file.split('.');
  assets[id]='data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+readFileSync('assets/'+file).toString('base64')
}
const iconNames=new Set(read('src/icons.txt').trim().split(/\s+/));
for(const name of iconNames){
  const shapes=icons[name];if(!shapes)throw Error('Unknown icon '+name);
  iconMap[name]=shapes.map(([el,attrs])=>'<'+el+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
}
const result=await build({
  absWorkingDir:root,
  loader:{'.gz':'binary'},
  entryPoints:['src/app.js'],bundle:true,minify:true,format:'iife',target:['chrome111','edge111','firefox115','safari16.4'],
  legalComments:'inline',write:false,charset:'utf8',
  plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/^campus:reflections$/},()=>({path:'reflections',namespace:'studio'}));
    b.onLoad({filter:/.*/,namespace:'studio'},()=>{
      const maps={};
      for(const key of ['field','gate','river']){
        maps[key]='data:image/webp;base64,'+readFileSync(input+'/env-'+key+'.webp').toString('base64');
        maps[key+'Dusk']='data:image/webp;base64,'+readFileSync(input+'/dusk-env-'+key+'.webp').toString('base64');
      }
      if(!preview||existsSync('media/trees.webp'))maps.trees='data:image/webp;base64,'+readFileSync('media/trees.webp').toString('base64');
      return {contents:'export default '+JSON.stringify(maps),loader:'js'}
    });
    b.onResolve({filter:/^campus:assets$/},()=>({path:'embed',namespace:'campus'}));
    b.onLoad({filter:/.*/,namespace:'campus'},()=>({contents:'export const assets='+JSON.stringify(assets)+';export const icons='+JSON.stringify(iconMap),loader:'js'}))
  }}]
});
let code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const media=[];
for(const name of Object.keys(JSON.parse(read('panoramas/views.json')))){
  if(!/^[a-z]+$/.test(name))throw Error('Invalid camera');
  for(const kind of ['thumb','sphere','photo','dusk','blue','night']){
    const id=kind+'-'+name;
    const data=readFileSync(join(root,input,id+'.webp')).toString('base64');
    media.push(`<script id="media-${id}" type="application/octet-stream">data:image/webp;base64,${data}</script>`)
  }
}
let file=read('src/shell.html')
  .replace('Blender 版</title>',compact?'Blender 轻量版</title>':'Blender 版</title>')
  .replace('/*INLINE_THEME*/',()=>['style','details','responsive','immersive'].map(x=>read('src/'+x+'.css')).join('\n'))
  .replace('/*INLINE_JS*/',()=>code)
  .replace('<!--BLENDER_MEDIA-->',()=>media.join('\n'));
const notices=['three','lucide','fflate'].map(pkg=>read('licenses/'+pkg+'.txt')).join('\n');
file+='\n<!-- Third-party software notices\n'+notices.replaceAll('--','—')+'\n-->';
mkdirSync('dist',{recursive:true});
writeFileSync(output,file);
console.log(output+'  '+(Buffer.byteLength(file)/1048576).toFixed(2)+' MiB · '+(Object.keys(assets).length+media.length)+' embedded assets');

