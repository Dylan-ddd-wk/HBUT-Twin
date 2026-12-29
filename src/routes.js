// Weighted walking network. Every POI projects onto its nearest walkable edge.
// Splitting at the projection (instead of snapping to an intersection) avoids
// spurious round trips when the two entrances are on the same street.
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const separation=(p,[a,b])=>{
  const u=b[0]-a[0],v=b[1]-a[1],den=u*u+v*v;
  const t=den?Math.max(0,Math.min(1,((p[0]-a[0])*u+(p[1]-a[1])*v)/den)):0;
  const pos=[a[0]+t*u,a[1]+t*v];
  return {t,pos,d:dist(p,pos)}
};
function nearest(pt,segments){
  let best={d:Infinity};
  for(const seg of segments){
    const hit=separation(pt,seg.p);
    if(hit.d<best.d)best={...hit,seg};
  }
  return best
}
export function network(site,places){
  const segments=[];
  for(const r of site.roads)for(let i=1;i<r.p.length;i++)segments.push({p:[r.p[i-1],r.p[i]],name:r.name});
  const edges=site.edges.map(p=>({p,name:nearest([(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2],segments).seg.name,splits:[]}));
  const lookup=new Map(),nodes=[],entrances={};
  function node(p){
    const key=p.map(v=>v.toFixed(3)).join(':');
    if(!lookup.has(key)){lookup.set(key,nodes.length);nodes.push({p,edges:[]})}
    return lookup.get(key)
  }
  for(const poi of places){
    const hit=nearest(poi.door,edges);
    const dest=node(hit.pos);
    hit.seg.splits.push({t:hit.t,idx:dest});
    entrances[poi.id]={idx:dest,d:hit.d,point:hit.pos,name:hit.seg.name};
  }
  for(const {p,name,splits} of edges){
    const ids=[node(p[0]),...splits.sort((a,b)=>a.t-b.t).map(x=>x.idx),node(p[1])];
    for(let i=1;i<ids.length;i++){
      const a=ids[i-1],b=ids[i];if(a===b)continue;
      const d=dist(nodes[a].p,nodes[b].p);
      nodes[a].edges.push({to:b,d,name});nodes[b].edges.push({to:a,d,name})
    }
  }
  const cache={};
  function from(start){
    if(cache[start])return cache[start];
    const weights=new Float64Array(nodes.length).fill(Infinity),prev=[];
    const open=new Set([start]);weights[start]=0;
    while(open.size){
      let best=Infinity,cur;
      for(const n of open)if(weights[n]<best){cur=n;best=weights[n]}
      open.delete(cur);
      for(const {to,d,name} of nodes[cur].edges){
        if(weights[to]>best+d){
          weights[to]=best+d;prev[to]={from:cur,d,name};open.add(to);
        }
      }
    }
    return cache[start]={weights,prev}
  }
  function route(a,b){
    if(!entrances[a]||!entrances[b]||a===b)return null;
    const start=entrances[a].idx,end=entrances[b].idx;
    const {weights,prev}=from(start);if(!Number.isFinite(weights[end]))return null;
    const points=[nodes[end].p],steps=[];
    for(let n=end;n!==start;){
      const leg=prev[n];n=leg.from;points.unshift(nodes[n].p);
      if(leg.name===steps[0]?.name)steps[0].d+=leg.d;else steps.unshift({name:leg.name,d:leg.d});
    }
    const clean=[];
    // Near a junction, a projected entrance can be a couple of metres from
    // the next edge. Merge these fragments into the neighbouring leg.
    if(steps.length>1&&steps[0].d<3){const first=steps.shift();steps[0].d+=first.d}
    for(const step of steps){
      if(step.d<3&&clean.length)clean.at(-1).d+=step.d;
      else if(step.name===clean.at(-1)?.name)clean.at(-1).d+=step.d;
      else clean.push({...step});
    }
    return {points,steps:clean,distance:weights[end],minutes:Math.max(1,Math.ceil(weights[end]/75))};
  }
  return {route,entrances,nodes};
}
export function followLine(points,t){
  let total=0,len=[];
  for(let i=1;i<points.length;i++){len[i]=dist(points[i-1],points[i]);total+=len[i]}
  let d=Math.min(1,Math.max(0,t))*total;
  for(let i=1;i<points.length;i++){
    if(d<=len[i]&&len[i]>0){
      const [x,z]=points[i-1],[u,v]=points[i];
      return [x+(u-x)*d/len[i],z+(v-z)*d/len[i],Math.atan2(x-u,z-v)];
    }
    d-=len[i];
  }
  return [...points.at(-1),0]
}

