// Encode the masters once. The standalone build only needs the media/ derivatives.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,resolve} from 'node:path';
import {tagSphere} from './spheres.mjs';
import eyes from '../panoramas/views.json' with {type:'json'};
process.chdir(dirname(fileURLToPath(import.meta.url))+'/..');
const sample=process.env.HBUT_PREVIEW;
const compact=process.env.HBUT_COMPACT==='1';
if(compact&&sample)throw new Error('Use full camera masters for the compact build.');
const dir=sample?'artifacts/proof':compact?'artifacts/mobile':'media';
mkdirSync(dir,{recursive:true});
const ff=process.env.FFMPEG_PATH||'ffmpeg';
let total=0;
function encode(kind,id,input,width,quality){
  const dest=dir+'/'+kind+'-'+id+'.webp';
  if(!existsSync(input))throw new Error('Missing original '+input);
  const sphere=!sample&&(kind==='sphere'||kind==='night');
  if(sphere)tagSphere(input,id,6144);
  if(!existsSync(dest)||statSync(dest).mtimeMs<Math.max(statSync(input).mtimeMs,statSync(fileURLToPath(import.meta.url)).mtimeMs)){
    const args=['-hide_banner','-v','error','-threads','2','-y','-i',input,
      '-filter_threads','2','-vf',`scale='min(${width},iw)':-2:flags=lanczos,format=yuv420p`,
      '-frames:v','1','-c:v','libwebp','-compression_level',sample?'1':'4','-quality',String(quality),'-threads','2',dest];
    const result=spawnSync(ff,args,{windowsHide:true,stdio:'inherit'});
    if(result.error)throw result.error;
    if(result.status!==0)throw Error('Encoding failed '+id);
  }
  if(sphere)tagSphere(dest,id,width);
  const bytes=statSync(dest).size;
  total+=bytes;
  console.log(dest,Math.round(bytes/1024)+' KiB');
}
const wanted=process.argv.slice(2);
for(const id of Object.keys(eyes)){
  if(wanted.length&&!wanted.includes(id))continue;
  const still=sample?resolve(sample,['first','library'].includes(id)?'entry':'riverside',id+'.png'):'renders/'+id+'.png';
  const sphere=sample?resolve(sample,['gate','electric','field','aerial'].includes(id)?'horizon':'equi',id+'.jpg'):'panoramas/'+id+'.jpg';
  const blue=sample?resolve(sample,'eveningC','dusk-'+id+'.png'):'renders/dusk/'+id+'.png';
  const night=sample?resolve(sample,'nightproof',id+'.jpg'):'panoramas/dusk/'+id+'.jpg';
  const selected=['SPHERES','STILLS','DUSK','NIGHT'].filter(type=>process.env[type+'_ONLY']);
  const wants=key=>!selected.length||selected.includes(key);
  if(wants('SPHERES')){
    encode('sphere',id,sphere,compact?3072:6144,compact?85:90);
    if(['gate','river','field'].includes(id))encode('env',id,sphere,1024,86);
  }
  if(wants('STILLS')){
    encode('photo',id,still,compact?1920:3840,compact?87:92);
    encode('thumb',id,still,336,84);
  }
  if(wants('DUSK')){
    encode('dusk',id,blue,compact?1920:3840,compact?87:92);
    encode('blue',id,blue,336,84);
  }
  if(wants('NIGHT')){
    encode('night',id,night,compact?3072:6144,compact?85:90);
    if(['gate','river','field'].includes(id))encode('dusk-env',id,night,1024,86);
  }
}
console.log((total/1048576).toFixed(2)+' MiB encoded');

