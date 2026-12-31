import site from './site.json' with {type:'json'};
import {RAD} from './lens.js';

// Convert the +Y centre meridian in Blender to geographic north, using
// precisely the same campus orientation as the GeoJSON download.
export function bearing(yaw,rotation=site.yaw){
  return ((yaw/RAD-90-rotation)%360+360)%360
}
export function eastNorth(x,z){
  const t=site.yaw*RAD;
  return [z*Math.cos(t)-x*Math.sin(t),x*Math.cos(t)+z*Math.sin(t)]
}
const cardinals=['北','东北','东','东南','南','西南','西','西北'];
const size=216;
export function locator(root){
  const base=root.querySelector('canvas');
  const overlay=root.querySelector('svg');
  const wedge=root.querySelector('[data-wedge]');
  const label=root.querySelector('span');
  const ctx=base.getContext('2d',{alpha:false});
  base.width=base.height=size*2;
  const origin=eastNorth(34,194);
  const pixel=([x,z])=>{
    const [east,north]=eastNorth(x,z);
    return [size/2+(east-origin[0])*.149,size/2-(north-origin[1])*.149]
  };
  ctx.scale(2,2);
  ctx.fillStyle='#102b43';ctx.fillRect(0,0,size,size);
  ctx.lineCap=ctx.lineJoin='round';
  function trace(vertices,color,width=0){
    ctx.beginPath();
    for(const [x,y] of vertices.map(pixel))ctx.lineTo(x,y);
    if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
    else{ctx.closePath();ctx.fillStyle=color;ctx.fill()}
  }
  for(const area of [site.boundary,site.east])trace(area,'#216068');
  trace(site.river,'#419fd3',6);
  for(const r of site.roads)trace(r.p,r.kind==='bridge'?'#fff1cc':'#90b8ba',Math.max(.7,r.w*.092));
  for(const f of site.features)trace(f.ring,'#c9dfdf');
  ctx.fillStyle='#fff';ctx.font='bold 13px "Segoe UI",sans-serif';ctx.textAlign='center';
  ctx.fillText('N',19,18);
  ctx.beginPath();ctx.moveTo(19,22);ctx.lineTo(24,39);ctx.lineTo(19,35);ctx.lineTo(14,39);ctx.closePath();ctx.fill();
  ctx.textAlign='right';ctx.font='11px "Segoe UI",sans-serif';
  ctx.fillText('200 m',203,196);ctx.fillRect(173,200,30,1.4);
  let last='',shape='';
  function place(eye){
    const [x,y]=pixel([eye[0],-eye[1]]);
    overlay.style.left=100*x/size+'%';overlay.style.top=100*y/size+'%'
  }
  function face(yaw,pitch,fx){
    const heading=bearing(yaw);
    const angle=Math.min(77,Math.atan(fx/Math.max(.23,Math.cos(pitch)))/RAD);
    const key=angle.toFixed(1);
    if(key!==shape){
      const x=(54*Math.sin(angle*RAD)).toFixed(2),y=(-54*Math.cos(angle*RAD)).toFixed(2);
      wedge.setAttribute('d',`M0,0L-${x},${y}A54,54,0,0,1,${x},${y}Z`);
      shape=key
    }
    overlay.style.transform=`translate(-50%,-50%) rotate(${heading}deg)`;
    const text=cardinals[Math.round(heading/45)%8]+' · '+(Math.round(heading)%360)+'°';
    if(last!==text){
      label.textContent=text;root.setAttribute('aria-label','全景相机在校园中的位置，朝向'+text);
      last=text
    }
  }
  return {place,face}
}
