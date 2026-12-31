import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync,existsSync} from 'node:fs';
import {spherePacket,wrapJpeg,wrapWebp} from '../tools/spheres.mjs';
import {stops} from '../src/stops.js';

test('Panorama XMP uses geographic camera angles and full frames',()=>{
  const gate=spherePacket('gate',6144,3072).toString();
  for(const pair of ['PoseHeadingDegrees="262.48"','InitialViewHeadingDegrees="262"',
    'InitialHorizontalFOVDegrees="63"','CroppedAreaImageWidthPixels="6144"','UsePanoramaViewer="True"'])
    assert(gate.includes('GPano:'+pair));
  const river=spherePacket('river',3072,1536).toString();
  assert(river.includes('GPano:InitialViewHeadingDegrees="339"'));
  assert.throws(()=>spherePacket('gate',1920,1080));
  assert.throws(()=>spherePacket('unknown',3072,1536));
});
test('Day and evening downloads match the Blender viewpoints without duplicate metadata',()=>{
  assert.equal(stops.length,8);
  for(const {id} of stops){
    const full=spherePacket(id,6144,3072);
    for(const [dir,type] of [['','sphere'],['dusk/','night']]){
      const jpeg=readFileSync(new URL('../panoramas/'+dir+id+'.jpg',import.meta.url));
      assert(jpeg.includes(full));
      assert(jpeg.equals(wrapJpeg(jpeg,full)));
      for(const [path,w] of [['media',6144],['artifacts/mobile',3072]]){
        const name=new URL('../'+path+'/'+type+'-'+id+'.webp',import.meta.url);
        if(w===3072&&!existsSync(name))continue;
        const webp=readFileSync(name),xml=spherePacket(id,w,w/2);
        assert(webp.includes(xml));
        assert(webp.equals(wrapWebp(webp,xml,w,w/2)))
      }
    }
  }
});

