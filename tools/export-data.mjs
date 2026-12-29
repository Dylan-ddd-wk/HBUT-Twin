import {writeFile,mkdir} from 'node:fs/promises';
import {places,byId,featured,sources} from '../src/places.js';
import {ids,asCSV,demoDay} from '../src/telemetry.js';
import {geoJSON,reference} from '../src/geo.js';
import {network} from '../src/routes.js';
import site from '../src/site.json' with {type:'json'};

const dir=new URL('../data/',import.meta.url);
await mkdir(dir,{recursive:true});
const write=(file,text)=>writeFile(new URL(file,dir),text,'utf8');
const csv=rows=>'\uFEFF'+rows.map(row=>row.map(v=>String(v)).join(',')).join('\r\n')+'\r\n';
const json=obj=>JSON.stringify(obj,null,2)+'\n';
const data=demoDay(),graph=network(site,places),ref=reference(site);
await write('demo-day.csv',asCSV(data));
await write('demo-small.json',json(['lib','t1','admin'].flatMap(id=>[8,9,11,15].map(hour=>{
  const {power,people,temp}=data[id][hour];
  return {id,hour,power_kw:power,people,temp_c:temp}
}))));
await write('building-ids.csv',csv([['id','name'],...ids.map(id=>[id,byId[id].name])]));
await write('campus.geojson',json(geoJSON(site,places)));
await write('places.csv',csv([
 ['id','地点','片区','类别','监测点','经度_WGS84近似','纬度_WGS84近似','来源'],
 ...places.map(p=>[p.id,p.name,p.zone,p.kind,ids.includes(p.id)?'是':'否',...ref.degrees(p.p),sources[p.source][1]])
]));
await write('routes.csv',csv([
 ['起点ID','起点','终点ID','终点','路线估算距离_m','步行时间_min','示意路径'],
 ...places.flatMap(a=>places.filter(b=>b!==a).map(b=>{
   const r=graph.route(a.id,b.id);
   return [a.id,a.name,b.id,b.name,r.distance.toFixed(1),r.minutes,r.steps.map(s=>s.name).join(' → ')]
 }))
]));
console.log(places.length+' places, '+ids.length+' monitoring groups, '+(places.length*(places.length-1))+' walking routes.');
