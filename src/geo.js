// Campus x points 7.52 degrees west of geographic north. z points 7.52 degrees
// north of east. Undo the same local tangent-plane approximation used to
// prepare the OSM extract. Output is for locating the model, not surveying.
export function reference(site) {
  const [lon,lat]=site.origin,theta=site.yaw*Math.PI/180;
  const c=Math.cos(theta),s=Math.sin(theta);
  function degrees([x,z]){
    return [+(lon+(z*c-x*s)/96010).toFixed(7),+(lat+(x*c+z*s)/110860).toFixed(7)]
  }
  function meters([lng,latitude]){
    const east=(lng-lon)*96010,north=(latitude-lat)*110860;
    return [north*c-east*s,north*s+east*c]
  }
  return {degrees,meters,north:-Math.PI/2-theta}
}
function ring(points){
  const v=points.slice();
  if(v.length<3)throw Error('Invalid polygon');
  if(v.at(-1).join()!==v[0].join())v.push(v[0]);
  const sum=v.slice(1).reduce((k,[x,z],i)=>k+x*v[i][1]-z*v[i][0],0);
  return sum>0?v.reverse():v
}
export function geoJSON(site,places) {
  const {degrees}=reference(site);
  const features=[];
  const add=(type,coordinates,properties)=>features.push({type:'Feature',geometry:{type,coordinates},properties});
  for(const p of places){
    add('Point',degrees(p.p),{layer:'地点',id:p.id,name:p.name,category:p.kind,zone:p.zone,description:'示意位置'});
  }
  for(const r of site.roads){
    add('LineString',r.p.map(degrees),{layer:'路网',name:r.name,kind:r.kind,osm_way:r.ref||null});
  }
  add('LineString',site.river.map(degrees),{layer:'河流',name:'巡司河'});
  for(const f of site.features){
    add('Polygon',[ring(f.ring.map(degrees))],{layer:'OSM 建筑参考轮廓',osm_way:f.ref});
  }
  return {type:'FeatureCollection',name:'湖北工业大学校园示意空间数据',attribution:site.attribution,
    license:'https://opendatacommons.org/licenses/odbl/1-0/',features}
}

// Horizontal distances and shoelace area in the metric model plane.
export function summarize(vertices,area){
  const p=vertices.slice(),close=area&&p.length>=3;
  if(close)p.push(vertices[0]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const hits=(a,b,c,d)=>{
    const apart=i=>Math.max(a[i],b[i])<Math.min(c[i],d[i])||Math.min(a[i],b[i])>Math.max(c[i],d[i]);
    if(apart(0)||apart(1))return false;
    return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
  };
  let length=0,sum=0,complex=false;
  for(let i=1;i<p.length;i++){
    const [a,b]=[p[i-1],p[i]];
    length+=Math.hypot(b[0]-a[0],b[1]-a[1]);
    sum+=a[0]*b[1]-b[0]*a[1];
    if(close)for(let j=1;j<i-1;j++){
      if(j===1&&i===p.length-1)continue;
      if(hits(a,b,p[j-1],p[j]))complex=true
    }
  }
  return {length,area:close&&!complex?Math.abs(sum/2):null,complex,close}
}
export function sketch(site,pts,closed,name){
  const xy=pts.map(reference(site).degrees);
  const m=summarize(pts,closed);
  const poly=m.close&&!m.complex;
  return {type:'Feature',properties:{name,attribution:site.attribution,length_m:+m.length.toFixed(2),area_m2:poly?+m.area.toFixed(2):null},
    geometry:poly?{type:'Polygon',coordinates:[ring(xy)]}:{type:'LineString',coordinates:xy}}
}
