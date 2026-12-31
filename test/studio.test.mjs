import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {optics,project,RAD} from '../src/lens.js';
import {bearing,eastNorth} from '../src/locator.js';
import eyes from '../panoramas/views.json' with {type:'json'};

const eq=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} is not near ${b}`);
test('The panorama compass and the tangent plane use the same geographic north',()=>{
  eq(bearing(0),262.48);
  for(const deg of [-800,-270,-50,0,7.52,36,97.52,180,241,692]){
    const yaw=deg*RAD;
    const [east,north]=eastNorth(Math.sin(yaw),-Math.cos(yaw));
    eq(Math.sin(bearing(yaw)*RAD),east);eq(Math.cos(bearing(yaw)*RAD),north);
  }
});
test('Blender +Y is the centre meridian, +X is to the right, +Z is up',()=>{
  const view=optics(1280,720,90);
  eq(project([0,6,0],0,0,view)[0],.5);
  eq(project([5,5,0],0,0,view)[0],1);
  eq(project([0,16,9],0,0,view)[1],0);
  eq(project([12,0,0],90*RAD,0,view)[0],.5);
  eq(project([-1,0,0],-90*RAD,0,view)[1],.5);
  assert.equal(project([0,-50,0],0,0,view),null);
  assert.equal(project([0,0,0],0,0,view),null)
});
test('Panorama navigation pins invert the perspective shader on wide and portrait screens',()=>{
  for(const [w,h] of [[390,844],[1920,1080],[320,568],[844,390]]){
    const o=optics(w,h,w>h?73:45,.073);
    for(const [deg,tilt] of [[77,1.3],[16,-41],[-179,28],[181,-5],[391,87]]){
      const yaw=deg*RAD,pitch=tilt*RAD;
      for(const [u,v] of [[.1,.7],[.55,.45],[.99,.02],[.7,.91],[.5,.5]]){
        const x=(2*u-1)*o.fx,y=(1-2*v-2*o.offset)*o.fy;
        const f=Math.cos(pitch)-y*Math.sin(pitch);
        const dir=[f*Math.sin(yaw)+x*Math.cos(yaw),f*Math.cos(yaw)-x*Math.sin(yaw),Math.sin(pitch)+y*Math.cos(pitch)];
        const p=project(dir,yaw,pitch,o);
        eq(p[0],u);eq(p[1],v)
      }
    }
  }
});
test('Each panorama has a unique finite camera origin above ground',()=>{
  const sites=Object.keys(eyes).sort();
  assert.deepEqual(sites,['aerial','axis','electric','field','first','gate','library','river']);
  assert.equal(new Set(Object.values(eyes).map(q=>q.join('/'))).size,8);
  for(const xyz of Object.values(eyes)){
    assert.equal(xyz.length,3);
    assert(xyz.every(Number.isFinite)&&xyz[2]>1&&xyz[2]<1000)
  }
});
test('The Blender geometry packet is aligned, indexed within bounds and carries valid plant variants',()=>{
  const data=gunzipSync(readFileSync(new URL('../media/landmarks.bin.gz',import.meta.url)));
  const size=data.readUInt32LE();
  assert.equal(size%4,0);
  const meta=JSON.parse(data.subarray(4,4+size));
  assert.equal(meta.version,1);assert.equal(meta.scale,4096);
  const parts=meta.parts.map(p=>p[0]).sort();
  assert.deepEqual(parts,['electric','gate','ground','lib','river','square','t1','track']);
  let pos=4+size,count=0;
  for(const [name,n,m] of meta.parts){
    assert(n>0&&m>0,name);
    for(let i=0;i<n*3;i++)assert(Math.abs(data.readInt32LE(pos+4*i))<meta.scale*3600,name);
    pos+=n*12;
    for(let i=0;i<m*3;i++)assert(data.readUInt32LE(pos+4*i)<n,name);
    pos+=m*12;
    for(let i=0;i<m;i++)assert(data[pos+i*4+3]<=9,name);
    pos+=m*4;count+=m;
  }
  assert.equal(pos,data.length);
  assert(count>140000);
  const plants=meta.trees;
  assert(plants.length>4000);
  for(const p of plants){
    assert(p.every(Number.isInteger)&&p.length===7);
    assert(p[3]>0&&p[4]>0&&p[5]>=0&&p[5]<8)
  }
  assert.equal(new Set(plants.map(p=>p[5])).size,8)
});
