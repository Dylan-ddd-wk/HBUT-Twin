import {build} from 'esbuild';
import {readFileSync,mkdirSync,readdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {createRequire} from 'node:module';
const root=dirname(fileURLToPath(import.meta.url));
process.chdir(root);
const icons=createRequire(import.meta.url)('lucide');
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
  entryPoints:['src/app.js'],bundle:true,minify:true,format:'iife',target:['chrome111','edge111','firefox115','safari16.4'],
  legalComments:'inline',write:false,charset:'utf8',
  plugins:[{name:'offline',setup(b){
    b.onResolve({filter:/^campus:assets$/},()=>({path:'embed',namespace:'campus'}));
    b.onLoad({filter:/.*/,namespace:'campus'},()=>({contents:'export const assets='+JSON.stringify(assets)+';export const icons='+JSON.stringify(iconMap),loader:'js'}))
  }}]
});
let code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
let file=read('src/shell.html').replace('/*INLINE_THEME*/',()=>['style','details','responsive'].map(x=>read('src/'+x+'.css')).join('\n')).replace('/*INLINE_JS*/',()=>code);
const notices=['three','lucide'].map(pkg=>read('node_modules/'+pkg+'/LICENSE')).join('\n');
file+='\n<!-- Third-party software notices\n'+notices.replaceAll('--','—')+'\n-->';
mkdirSync('dist',{recursive:true});
writeFileSync('dist/index.html',file);
console.log('dist/index.html  '+(Buffer.byteLength(file)/1048576).toFixed(2)+' MiB · '+Object.keys(assets).length+' embedded assets');

