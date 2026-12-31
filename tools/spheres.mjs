// Embed a virtual camera in the project's full-sphere renders.
// https://developers.google.com/streetview/spherical-metadata
// https://developers.google.com/speed/webp/docs/riff_container
import {strict as assert} from 'node:assert';
import {readFileSync, writeFileSync, renameSync} from 'node:fs';
import {bearing} from '../src/locator.js';
import {stops} from '../src/stops.js';
import {RAD} from '../src/lens.js';
import {imageSize} from './quality.mjs';

const ns='http://ns.google.com/photos/1.0/panorama/';
const xmpHeader=Buffer.from('http://ns.adobe.com/xap/1.0/\0');
const creator='HBUT Twin / Blender Cycles';

export function spherePacket(key,w,h){
  const stop=stops.find(v=>v.id===key);
  assert(stop&&w===2*h&&w>0,'Not a full HBUT panorama');
  const data={
    UsePanoramaViewer:'True',ProjectionType:'equirectangular',
    StitchingSoftware:creator,PoseHeadingDegrees:bearing(0).toFixed(2),
    PosePitchDegrees:0,PoseRollDegrees:0,
    InitialViewHeadingDegrees:Math.round(bearing(stop.yaw*RAD))%360,
    InitialViewPitchDegrees:Math.round(stop.pitch),InitialViewRollDegrees:0,
    InitialHorizontalFOVDegrees:stop.fov,
    FullPanoWidthPixels:w,FullPanoHeightPixels:h,
    CroppedAreaImageWidthPixels:w,CroppedAreaImageHeightPixels:h,
    CroppedAreaLeftPixels:0,CroppedAreaTopPixels:0
  };
  return Buffer.from(`<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:GPano="${ns}"
   ${Object.entries(data).map(([k,v])=>'GPano:'+k+'="'+v+'"').join('\n   ')}/>
 </rdf:RDF>
</x:xmpmeta>`);
}

// Keep the encoded block (including the original DCT coefficients) verbatim.
// Only handle the JFIF images from our encoder, plus our own tagged variant.
export function wrapJpeg(src,xml){
  assert(src.readUInt32BE(0)===0xffd8ffe0,'Expected project JFIF');
  const pos=4+src.readUInt16BE(4);
  let tail=pos;
  if(src.readUInt16BE(pos)===0xffe1){
    tail=pos+2+src.readUInt16BE(pos+2);
    const old=src.subarray(pos+4,tail);
    assert(old.subarray(0,xmpHeader.length).equals(xmpHeader)&&old.includes(creator),'Unexpected APP1 segment')
  }
  assert(!src.includes(xmpHeader,tail),'Another XMP packet already exists');
  const tag=Buffer.from([255,225,0,0]);
  tag.writeUInt16BE(2+xmpHeader.length+xml.length,2);
  return Buffer.concat([src.subarray(0,pos),tag,xmpHeader,xml,src.subarray(tail)])
}

// This project uses single-frame opaque VP8. XMP is announced by bit 2
// of the extended header. The RIFF size includes the odd-byte padding.
export function wrapWebp(src,xml,w,h){
  assert.equal(src.toString('ascii',0,4),'RIFF');
  assert.equal(src.toString('ascii',8,12),'WEBP');
  assert.equal(src.readUInt32LE(4)+8,src.length);
  const extended=src.toString('ascii',12,16)==='VP8X';
  const pos=extended?30:12;
  assert.equal(src.toString('ascii',pos,pos+4),'VP8 ');
  const n=src.readUInt32LE(pos+4);
  const end=pos+8+n+(n&1);
  assert.equal(src.readUInt16LE(pos+14)&16383,w);
  assert.equal(src.readUInt16LE(pos+16)&16383,h);
  if(extended){
    assert.equal(src.readUInt32LE(16),10);
    assert.equal(src.readUInt32LE(20),4);
    assert.equal(src.toString('ascii',end,end+4),'XMP ');
    const length=src.readUInt32LE(end+4);
    assert.equal(end+8+length+(length&1),src.length);
    assert(src.includes(creator,end),'External WebP metadata')
  }else assert.equal(src.length,end);
  const header=Buffer.alloc(30);
  header.write('RIFF',0);
  header.write('WEBPVP8X',8);
  header.writeUInt32LE(10,16);
  header[20]=4;
  header.writeUIntLE(w-1,24,3);
  header.writeUIntLE(h-1,27,3);
  const tag=Buffer.alloc(8);
  tag.write('XMP ',0);
  tag.writeUInt32LE(xml.length,4);
  const out=Buffer.concat([header,src.subarray(pos,end),tag,xml,Buffer.alloc(xml.length&1)]);
  out.writeUInt32LE(out.length-8,4);
  return out
}

export function tagSphere(file,key,width){
  const [w,h]=imageSize(file);
  assert.equal(w,width,file);
  const xml=spherePacket(key,w,h),original=readFileSync(file);
  const tagged=file.endsWith('.jpg')?wrapJpeg(original,xml):wrapWebp(original,xml,w,h);
  if(!original.equals(tagged)){
    const tmp=file+'.pending';
    writeFileSync(tmp,tagged);
    assert.deepEqual(imageSize(tmp),[w,h]);
    renameSync(tmp,file)
  }
}

