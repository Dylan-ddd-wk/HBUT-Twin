// Follow the exact routing polyline, smoothing only the look direction.
// A fixed spatial look-ahead keeps head turns independent of browser frame rate.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const smooth=t=>t*t*(3-2*t);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
export function travelPath(route,destination) {
  const {points,steps}=route;
  const distances=[0];
  for(let i=1;i<points.length;i++){
    distances.push(distances.at(-1)+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
  }
  const length=distances.at(-1);
  const last=points.at(-1);
  const offsetX=last[0]-destination.p[0],offsetZ=last[1]-destination.p[1];
  const distanceToCenter=Math.hypot(offsetX,offsetZ);
  const targetAngle=Math.atan2(offsetX,offsetZ);
  const eyeHeight=3.65;
  const finalPitch=clamp(-Math.atan2(destination.h*.49-eyeHeight,Math.max(16,distanceToCenter)),-.47,.08);
  const approach=distanceToCenter>=4.6?Math.min(35,length*.33):0;
  function location(s){
    if(s<=0)return points[0];
    if(s>=length)return last;
    let a=0,b=points.length-1;
    while(b-a>1){const i=(b+a)>>1;if(distances[i]>s)b=i;else a=i}
    const t=(s-distances[a])/Math.max(.000001,distances[b]-distances[a]);
    return [points[a][0]*(1-t)+points[b][0]*t,points[a][1]*(1-t)+points[b][1]*t];
  }
  function direction(s){
    const before=location(s-7.2),ahead=location(s+11.8);
    const x=before[0]-ahead[0],z=before[1]-ahead[1];
    if(Math.hypot(x,z)>.45)return Math.atan2(x,z);
    const p=location(s-.18),q=location(s+.18);return Math.atan2(p[0]-q[0],p[1]-q[1]);
  }
  const endYaw=direction(length);
  // Pick one rotation direction on approach, including for turns of almost 180°.
  const turning=wrap(targetAngle-endYaw);
  function sample(t){
    const s=length*clamp(t),remain=length-s;
    const [x,z]=location(s);
    let yaw=direction(s),pitch=-.07;
    if(approach&&remain<approach){
      const f=smooth(1-remain/approach);
      yaw=endYaw+(1-f)*wrap(yaw-endYaw)+f*turning;
      pitch+=(finalPitch-pitch)*f;
    }
    let d=0,name=destination.name;
    for(const step of steps){
      d+=step.d;
      if(s<d-.005){name=step.name;break}
    }
    return {x,z,y:eyeHeight,yaw,pitch,remain,name}
  }
  return {length,sample}
}

// Heading-up locator. Draw only the visible part of the local 2D map.
export function renderLocator(view,canvas,extent){
  if(!view.flatBase)view.makeFlat();
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const {x,z}=view.street,angle=view.pose.yaw;
  const resolution=2; // pixels per campus metre
  ctx.save();ctx.fillStyle='#edf3ee';ctx.fillRect(0,0,w,h);
  ctx.translate(w*.5,h*.58);ctx.rotate(angle);ctx.scale(resolution,resolution);
  ctx.translate(-x,-z);
  ctx.drawImage(view.flatBase,extent.x,extent.z,extent.w,extent.d);
  ctx.beginPath();
  for(let i=0;i<view.path.length;i++){
    if(i)ctx.lineTo(...view.path[i]);else ctx.moveTo(...view.path[i]);
  }
  ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=6.8;ctx.strokeStyle='#ffffff';ctx.stroke();
  ctx.lineWidth=4;ctx.strokeStyle='#1462fa';ctx.stroke();
  for(const [pt,c] of [[view.path[0],'#16866a'],[view.path.at(-1),'#eb622a']]){
    ctx.beginPath();ctx.arc(...pt,5.2,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke()
  }
  ctx.restore();
  ctx.save();ctx.translate(w*.5,h*.58);
  ctx.beginPath();ctx.moveTo(0,-25);ctx.lineTo(17,15);ctx.lineTo(0,9);ctx.lineTo(-17,15);ctx.closePath();
  ctx.lineWidth=5;ctx.lineJoin='round';ctx.strokeStyle='#fff';
  ctx.shadowColor='#172d54';ctx.shadowBlur=10;ctx.stroke();
  ctx.shadowBlur=0;ctx.fillStyle='#153ebd';ctx.fill();ctx.restore();
}

