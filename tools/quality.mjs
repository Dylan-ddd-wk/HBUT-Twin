// Do not accidentally ship a preview, a truncated image or a mismatched camera pair.
import fs from 'node:fs';
import {strict as assert} from 'node:assert';

export function imageSize(file){
  const n=fs.statSync(file).size;
  assert(n>80,file+' empty');
  const fd=fs.openSync(file,'r');
  const b=Buffer.alloc(Math.min(n,65536));
  try{fs.readSync(fd,b,0,b.length,0)}finally{fs.closeSync(fd)}
  if(b.toString('ascii',1,4)==='PNG'&&b.toString('ascii',12,16)==='IHDR'){
    return [b.readUInt32BE(16),b.readUInt32BE(20)]
  }
  if(b.readUInt16BE(0)===0xffd8){
    let p=2;
    while(p+10<=b.length&&b[p]===255){
      while(b[p]===255)p++;
      const marker=b[p++];
      if([0xc0,0xc1,0xc2].includes(marker))return [b.readUInt16BE(p+5),b.readUInt16BE(p+3)];
      const len=b.readUInt16BE(p);
      if(len<2)break;
      p+=len
    }
  }
  if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'){
    assert.equal(n,b.readUInt32LE(4)+8,'Incomplete WebP '+file);
    switch(b.toString('ascii',12,16)){
      case 'VP8 ':return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
      case 'VP8X':return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
      case 'VP8L':{
        const wh=b.readUInt32LE(21);
        return [1+(wh&16383),1+((wh>>>14)&16383)]
      }
    }
  }
  throw Error('Unknown image header '+file)
}

export function checkMedia(masters=false,compact=false){
  const base=compact?'artifacts/mobile/':'media/';
  const d=compact?2:1;
  const dimensions=(path,w,h)=>{
    const wh=imageSize(path);
    assert.deepEqual(wh,[w,h],`${path} is ${wh.join('×')}, expected ${w}×${h}`)
  };
  const day=JSON.parse(fs.readFileSync('panoramas/views.json'));
  assert.equal(Object.keys(day).length,8);
  if(masters)assert.deepEqual(day,JSON.parse(fs.readFileSync('panoramas/dusk/views.json')),'Mismatched camera origins');
  for(const name of Object.keys(day)){
    if(masters)for(const root of ['','dusk/']){
      dimensions('panoramas/'+root+name+'.jpg',6144,3072);
      dimensions('renders/'+root+name+'.png',3840,2160)
    }
    for(const [key,w,h] of [['thumb',336,190],['blue',336,190],['photo',3840,2160],['dusk',3840,2160],['sphere',6144,3072],['night',6144,3072]]){
      dimensions(base+key+'-'+name+'.webp',w>336?w/d:w,w>336?h/d:h)
    }
  }
  for(const id of ['gate','field','river'])for(const prefix of ['env-','dusk-env-'])dimensions(base+prefix+id+'.webp',1024,512);
  dimensions('media/trees.webp',2048,4096)
}
