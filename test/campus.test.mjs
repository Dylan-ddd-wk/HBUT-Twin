import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {places,byId,tours,featured,categories,sources} from '../src/places.js';
import site from '../src/site.json' with {type:'json'};
import {reference,summarize,geoJSON,sketch} from '../src/geo.js';
import {network,followLine} from '../src/routes.js';
import {travelPath} from '../src/travel.js';
import {hourNow,valuesAt,series,demoDay,asCSV,parseReadings,readSnapshot,ids,header,selectHour,metrics,colorsAt} from '../src/telemetry.js';
import {solar,formatHour} from '../src/sun.js';
import {demoServer} from '../tools/feed.mjs';
const approx=(a,b,max=1e-5)=>assert.ok(Math.abs(a-b)<max,a+' ≠ '+b);
const demo=demoDay();
const net=network(site,places);
test('所有地点、图像及路线引用都能解析',()=>{
  assert.equal(new Set(places.map(p=>p.id)).size,places.length);
  for(const p of places){
    assert.ok(sources[p.source]);assert.ok(categories[p.cat]);assert.ok(p.range>=12);
    assert.ok(p.p.concat(p.door).every(Number.isFinite));
    if(p.photo)assert.ok(['jpg','png','webp'].some(ext=>existsSync(new URL('../assets/'+p.photo+'.'+ext,import.meta.url))),p.id)
  }
  for(const id of [...featured,...tours.flatMap(t=>t.route),...ids])assert.ok(byId[id],id)
});
test('全部 '+places.length*(places.length-1)+' 个有向起终点组合连通，距离和分段吻合',()=>{
  for(const a of places){
    assert.ok(net.entrances[a.id].d<10,a.id);
    for(const b of places){
      const r=net.route(a.id,b.id);
      if(a===b){assert.equal(r,null);continue}
      assert.ok(r?.distance>0&&r.distance<3600,a.name+' - '+b.name+' '+r?.distance);
      assert.ok(r.minutes===Math.ceil(r.distance/75));
      assert.deepEqual(r.points[0],net.entrances[a.id].point);
      assert.deepEqual(r.points.at(-1),net.entrances[b.id].point);
      approx(r.distance,net.route(b.id,a.id).distance);
      approx(r.distance,r.steps.reduce((a,b)=>a+b.d,0));
      approx(r.distance,r.points.slice(1).reduce((s,[x,y],i)=>s+Math.hypot(x-r.points[i][0],y-r.points[i][1]),0));
      assert.ok(r.steps.every(p=>p.name&&p.d>0));
      assert.ok(followLine(r.points,.5).every(Number.isFinite))
    }
  }
});
test('东门至图书馆沿中轴，走厚德桥、晨曦路及广场',()=>{
  const r=net.route('gate','lib');
  approx(r.distance,550.44,.01);
  assert.deepEqual(r.steps.map(s=>s.name),['厚德桥','晨曦路','图书馆广场']);
  assert.equal(r.minutes,8);
  assert.equal(net.route('unknown','lib'),null);
  assert.equal(sketch(site,r.points,false,'route').geometry.type,'LineString')
});
test('沿路镜头按路网距离移动，在校训石一侧通过，能准确到达全部终点',()=>{
  const main=travelPath(net.route('gate','lib'),byId.lib);
  assert.equal(main.sample(.05).name,'厚德桥');
  assert.equal(main.sample(.34).name,'晨曦路');
  assert.equal(main.sample(.84).name,'图书馆广场');
  for(let n=0;n<=1000;n++){
    const {x,z}=main.sample(n/1000);
    assert.ok(Math.abs(x)>6.6||Math.abs(z-177)>2.2);
  }
  for(const p of places)for(const q of places)if(p!==q){
    const result=net.route(p.id,q.id),path=travelPath(result,q);
    approx(result.distance,path.length);
    for(const t of [0,.17,.5,.91,1]){
      const {x,y,z,pitch,yaw,remain}=path.sample(t);
      const [u,v]=followLine(result.points,t);
      assert.ok(Number.isFinite(yaw)&&Number.isFinite(pitch)&&y>0);
      approx(x,u);approx(z,v);approx(remain,result.distance*(1-t));
    }
    assert.equal(path.sample(1).name,q.name)
  }
});
test('局部坐标与经纬度双向转换，地理北向在正北视角朝画面上方',()=>{
  const crs=reference(site);
  assert.deepEqual(crs.degrees([0,0]),site.origin);
  for(const {p} of places){
    const [x,y]=crs.meters(crs.degrees(p));approx(x,p[0],.012);approx(y,p[1],.012)
  }
  const [x,z]=crs.meters([site.origin[0],site.origin[1]+.001]);
  approx(x*Math.cos(crs.north)-z*Math.sin(crs.north),0);
  approx(x*Math.sin(crs.north)+z*Math.cos(crs.north),-110.86)
});
test('每个 GeoJSON 建筑外环闭合、方向逆时针，所有坐标位于武汉南湖片区',()=>{
  const geo=geoJSON(site,places);
  assert.equal(geo.features.length,site.features.length+site.roads.length+1+places.length);
  for(const {geometry:g} of geo.features){
    if(g.type==='Polygon'){
      const p=g.coordinates[0];assert.deepEqual(p[0],p.at(-1));
      assert.ok(p.slice(1).reduce((s,[x,y],i)=>s+p[i][0]*y-p[i][1]*x,0)>0)
    }
    const coords=g.coordinates.flat(2);
    for(let i=0;i<coords.length;i+=2){
      assert.ok(coords[i]>114.27&&coords[i]<114.34);
      assert.ok(coords[i+1]>30.45&&coords[i+1]<30.51)
    }
  }
});
test('测量距离、周长和面积，自交多边形不给出面积',()=>{
  const points=[[0,0],[30,0],[30,40],[0,40]];
  assert.equal(summarize(points,false).length,100);
  assert.deepEqual(summarize(points,true),{length:140,area:1200,close:true,complex:false});
  assert.deepEqual(summarize(points.slice().reverse(),true),{length:140,area:1200,close:true,complex:false});
  assert.equal(summarize([[0,0],[1,1],[0,1],[1,0]],true).area,null);
  assert.equal(summarize(points.slice(0,2),true).area,null);
  assert.equal(sketch(site,points,true,'shape').geometry.type,'Polygon')
});
test('日照随季节与武汉时间变化，方位、单位向量与日长合理',()=>{
  const summer=solar(site,'2026-06-21',12.4),winter=solar(site,'2026-12-22',12.4);
  assert.ok(summer.altitude>82&&summer.altitude<84);
  assert.ok(winter.altitude>35&&winter.altitude<37);
  assert.ok(winter.set<summer.set&&winter.rise>summer.rise);
  for(const hour of [0,6,9,12.5,15,20,23.5]){
    const p=solar(site,'2024-02-29',hour);approx(Math.hypot(...p.direction),1);
    if(hour===9)assert.ok(p.azimuth<180&&p.direction[2]>0);
    if(hour===15)assert.ok(p.azimuth>180&&p.direction[2]<0);
    if(hour===0)assert.ok(p.altitude<0)
  }
  assert.equal(formatHour(10.5),'10:30');assert.equal(formatHour(21),'21:00')
});
test('模拟日包含全部点位，CSV 往返不丢失字段及精度',()=>{
  const d=parseReadings(asCSV(demo));
  assert.equal(Object.keys(d).length,ids.length);
  for(const k of ids){assert.deepEqual(demo[k],d[k]);assert.equal(d[k].length,24)}
  for(let h=0;h<24;h++){
    const v=valuesAt(d,h);
    assert.equal(v.n,ids.length);
    assert.equal(v.people,ids.reduce((out,key)=>out+d[key][h].people,0));
    assert.ok(v.power>0&&v.temp>15&&v.temp<35);
    for(const key of Object.keys(metrics))assert.equal(Object.keys(colorsAt(v.rows,key)).length,ids.length)
  }
});
test('不补齐缺失时段，功率与人数求和，温度取平均，切换楼栋单算',()=>{
  const raw=[{id:'lib',hour:9,power_kw:52.5,people:130,temp_c:25},{id:'t1',hour:9,power_kw:33.4,people:116,temp_c:24}];
  const d=parseReadings(JSON.stringify(raw)),r=valuesAt(d,9);
  assert.deepEqual([r.people,r.power,r.temp],[246,85.9,24.5]);
  assert.equal(valuesAt(d,9,'lib').people,130);
  assert.equal(selectHour(d,22),9);
  assert.equal(series(d,'power')[22],null);
  assert.equal(valuesAt(d,7).people,null);
  assert.deepEqual(parseReadings('temp_c,hour,people,power_kw,id\n22,9,33,2.5,lib').lib[9],{id:'lib',hour:9,people:33,power:2.5,temp:22})
});
test('拒绝缺列、重复、越界、类型与编号等异常数据',()=>{
  for(const row of ['wrong,10,3,3,21','lib,24,0,3,21','lib,17,,3,24','lib,17,-1,3,21','lib,9,1,1.5,21','lib,8,1,33,105','lib,2,3,4','lib,12,NaN,23,25','lib,9,5,10,20\nlib,9,6,10,20'])
    assert.throws(()=>parseReadings(header+'\n'+row));
  for(const text of ['','[]','[null]','[1','[{"id":"t1"}]',header, 'x'.repeat(1500001)])assert.throws(()=>parseReadings(text))
});
test('支持负温、零功率、科学计数法，拒绝数组编号和非十进制输入',()=>{
  const row={id:'lib',hour:0,power_kw:0,people:0,temp_c:-15.6};
  const d=parseReadings(JSON.stringify([row]));
  assert.equal(valuesAt(d,0).temp,-15.6);
  assert.equal(valuesAt(d,0).power,0);
  assert.equal(valuesAt(parseReadings(header+'\nlib,12,1.5e3,0,-1'),12).power,1500);
  assert.throws(()=>parseReadings(JSON.stringify([{...row,id:['lib']}])));
  assert.throws(()=>parseReadings(header+'\nlib,0x12,1,0,2'));
});
test('接口读取支持分段 UTF-8，按实际响应限制字节并中止超大数据',async()=>{
  const input=new TextEncoder().encode(asCSV(demo));
  const page=new Response(new ReadableStream({start(c){c.enqueue(input.slice(0,2));c.enqueue(input.slice(2));c.close()}}));
  const d=await readSnapshot(page);assert.deepEqual(d.lib,demo.lib);
  await assert.rejects(readSnapshot(new Response(input,{headers:{'content-length':'1500001'}})),/1\.5 MB/);
  let cancelled=false;
  const stream=new ReadableStream({pull(c){c.enqueue(new Uint8Array(150001))},cancel(){cancelled=true}});
  await assert.rejects(readSnapshot(new Response(stream)),/1\.5 MB/);
  assert.equal(cancelled,true);
  await assert.rejects(readSnapshot(new Response(null)),/没有找到/);
});
test('本机示例接口只提供模拟读数，GET 可读且禁止写入',async()=>{
  const srv=demoServer();await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  try{
    const url='http://127.0.0.1:'+srv.address().port+'/readings';
    const response=await fetch(url);assert.equal(response.status,200);
    assert.equal(response.headers.get('x-hbut-demo'),'1');
    const data=parseReadings(await response.text());
    assert.equal(Object.keys(data).length,ids.length);
    assert.ok(valuesAt(data,hourNow()).n===ids.length);
    assert.equal((await fetch(url,{method:'PUT'})).status,405);
  }finally{srv.close()}
});
