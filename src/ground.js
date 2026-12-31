import {around,randomFrom,makeCanvas,planeAt,shade,clamp,distance} from './geometry.js';
const TAU=Math.PI*2, PI=Math.PI;
export const extent={x:-1024,z:-448,w:2048,d:1408};
const grass='#a0cc82',wall='#d7ddd3',paver='#deded9',curb='#f4f3e9';
// Reusable projected base for both WebGL and the Canvas 2D fallback.
function painter(ctx) {
  function path(pts,close=false){
    ctx.beginPath();
    for(const [x,z] of pts)ctx.lineTo(x,z);
    if(close)ctx.closePath();
  }
  function poly(pts,color){path(pts,true);ctx.fillStyle=color;ctx.fill();}
  function line(pts,w,c,cap='round',dash=[]){
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.lineJoin='round';ctx.lineCap=cap;ctx.setLineDash(dash);
    path(pts);ctx.stroke();ctx.setLineDash([]);
  }
  function rect(x,z,w,d,c,a=0,r=0){
    ctx.save();ctx.translate(x,z);ctx.rotate(a);ctx.fillStyle=c;
    if(!r)ctx.fillRect(-w/2,-d/2,w,d);
    else{ctx.beginPath();ctx.roundRect(-w/2,-d/2,w,d,Math.min(r,w/2,d/2));ctx.fill()}
    ctx.restore()
  }
  function circle(x,z,r,col,edge,width){
    ctx.beginPath();ctx.arc(x,z,r,0,TAU);if(col){ctx.fillStyle=col;ctx.fill()}
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke()}
  }
  return {poly,line,rect,circle,path};
}
function pitch(ctx,kind,x,z,w,d,flip=false){
  ctx.save();ctx.translate(x,z);if(flip)ctx.rotate(PI/2);
  const {line,rect,circle}=painter(ctx);
  ctx.scale(w/30,d/17);
  rect(0,0,30,17,kind==='tennis'?'#4ba894':'#d7795e');
  rect(0,0,27.6,14.8,kind==='tennis'?'#488bb3':'#529e8d');
  ctx.strokeStyle='#f8f3df';ctx.lineWidth=.17;ctx.strokeRect(-13.8,-7.4,27.6,14.8);
  line([[0,-7.4],[0,7.4]],.17,'#f8f3df');
  if(kind==='tennis'){
    ctx.strokeRect(-13.8,-5.7,27.6,11.4);
    ctx.strokeRect(-7.2,-5.7,14.4,11.4);
    line([[-7.2,0],[7.2,0]],.16,'#fff');
  }else{
    circle(0,0,1.86,null,'#fffbea',.16);
    for(let sign of [-1,1]){
      ctx.save();ctx.scale(sign,1);
      rect(10.9,0,5.78,4.65,'#d97f61');
      ctx.strokeRect(8,-2.32,5.78,4.65);circle(8,0,1.87,null,'#fffbea',.15);
      ctx.beginPath();ctx.arc(12.76,0,6.34,PI*.5,PI*1.5);ctx.stroke();
      ctx.restore()
    }
  }
  ctx.restore()
}
function stadium(at,x,z){
  const p=painter(at);at.save();at.translate(x,z);
  const white='#fffdf0';
  p.rect(0,0,189,102,'#de7862',0,6);
  p.rect(0,0,187,100,'#ca604c',0,47);
  for(let i=0;i<9;i++){
    const r=48.25-i*1.35;
    at.beginPath();at.moveTo(-42.5,-r);at.lineTo(42.5,-r);
    at.arc(42.5,0,r,-PI/2,PI/2);at.lineTo(-42.5,r);
    at.arc(-42.5,0,r,PI/2,1.5*PI);at.closePath();
    at.strokeStyle=i===0||i===8?'#fff6e5':'#ffcdb6';at.lineWidth=i===0||i===8?.38:.215;at.stroke()
  }
  p.rect(0,0,159,73.94,'#6ca86b',0,36.97);
  p.rect(0,0,107,70,'#4d9f60');
  for(let j=0;j<7;j++)p.rect(-48.75+j*15,0,7.5,68.6,'#62ae68');
  at.strokeStyle=white;at.lineWidth=.46;at.strokeRect(-52.5,-34,105,68);
  p.line([[0,-34],[0,34]],.45,white);
  p.circle(0,0,9.15,null,white,.41);p.circle(0,0,.58,white);
  for(let s of [-1,1]){
    at.save();at.scale(s,1);
    at.strokeRect(36,-20.15,16.5,40.3);at.strokeRect(47,-9.14,5.5,18.28);
    p.circle(41.5,0,.48,white);at.beginPath();at.arc(41.5,0,9.15,PI*.701,1.299*PI);at.stroke();
    p.rect(53.5,0,2.1,7.38,'#ebefe7');
    p.line([[39,-48.3*s],[39,-37.5*s]],.43,white);
    for(let i=0;i<8;i++)p.line([[24-i*1.81,-(48.3-i*1.35)*s],[24-i*1.81,-(47.1-i*1.35)*s]],.32,white);
    p.rect(64,0,4.3,23.3,'#d0795d',0,1);
    at.restore()
  }
  at.restore()
}
function relief(ctx,site,r){
  const {poly,rect,line,circle,path}=painter(ctx);
  rect(0,180,3200,2300,'#e3ebec');
  // Muted contextual blocks keep the campus silhouette easy to read.
  for(let i=-12;i<12;i++)for(let j=-7;j<10;j++){
    let x=i*104+1,z=j*89+7;
    rect(x,z,96,81,r()>.65?'#dce9e5':'#edf1f0',0,6);
    if(r()>.54)rect(x-4,z,75,57,'#dae8dd',0,6);
  }
  for(const area of [site.boundary,site.east]){
    line([...area,area[0]],9,'#c6d9cd');
    poly(area,grass);
    ctx.save();path(area,true);ctx.clip();
    for(let j=0;j<3500;j++){
      circle(r()*1320-615,r()*922-265,r()*22+5,r()<.5?'rgba(90,148,87,.072)':'rgba(242,247,167,.088)');
    }
    ctx.restore();
  }
  // A thin outlying rail corridor follows the west edge of the teaching area.
  for(let j=0;j<3;j++){
    const pts=[[-1110,-317+j*6],[-640,-300+j*6],[-214,-280+j*6],[580,-224+j*6],[1055,-211+j*6]];
    line(pts,4.6,'#d3dbdc');line(pts,2.2,'#abbac1','butt',[.48,1.2]);line(pts,1.52,'#e7eceb');
  }
  // Building forecourts, cultural promenade and paths around the main lawns.
  rect(0,18,114,147,paver,0,4);
  rect(0,146,115,153,curb,0,6);
  rect(-164,364,57,57,paver,0,28);
  rect(139,295,202,111,paver,0,4);
  rect(-252,-157,209,118,paver,0,4);
  for(let s of [-1,1])for(let t of [-1,1]){
    const x=26*s,z=143+t*33.5;
    rect(x,z,37,55,'#7ea765',0,3);rect(x,z,35,53,'#a7cc78',0,2);
    rect(x,z,31,49,'#acd37e',0,2);
    for(let i=0;i<5;i++)rect(x-14+i*7,z,3.5,47,'rgba(205,229,125,.12)');
  }
  for(let i=-8;i<=8;i++)line([[i*2,51],[i*2,73]],.13,'#bfc8c4');
  for(const [x,z,w,d] of [[-166,73,415,18],[130,74,147,21],[1,148,18,149]]){
    rect(x,z,w,d,'#e6dbcc',0,1.7);
  }
  for(const [x,z,w,d] of [[0,510,65,63],[0,386,78,39],[-127,250,103,9],[-319,187,79,14],[205,119,11,64],[333,222,24,11],[312,205,9,30],[-38,329,13,46],[80,550,57,4],[284,202,42,6]])rect(x,z,w,d,w===65||w===78?'#9ec478':paver,0,3);
  // Diagonal garden walks, drawn independently of the routing skeleton.
  for(const pts of [
    [[-135,433],[-156,412],[-183,391],[-215,379]],
    [[-128,454],[-103,443],[-67,443],[-39,480],[-9,503]],
    [[-89,514],[-54,485],[-23,481],[-7,492]],
    [[-48,392],[-25,414],[-7,417]],[[37,402],[26,419],[8,421]],
    [[-52,502],[-29,520],[-13,534]],[[40,441],[17,465],[17,490],[42,520]],
    [[57,533],[69,514],[95,506],[117,499]],[[104,528],[127,506],[154,494]],
    [[169,442],[187,460],[204,462]],[[222,443],[247,456],[254,466]],
    [[328,456],[345,432],[370,415]],[[399,446],[375,456],[371,482]],
    [[312,197],[318,190],[337,191],[347,209],[345,224]],[[312,178],[331,193],[312,217],[292,222]],
    [[-378,217],[-342,192],[-340,172]],[[-297,196],[-297,179],[-277,176],[-253,199]],
    [[-109,211],[-91,220],[-64,224],[-48,227]],[[-138,329],[-123,349],[-94,365]],
    [[-132,250],[-126,284],[-132,334]],[[19,361],[41,355],[89,362]],[[38,235],[47,260],[47,304]],
  ])line(pts,2.86,'#eee6d6');
  const rim=[...site.river];
  for(const [w,c] of [[45,'#83af81'],[41.5,'#659e82'],[38.4,'#cccabb'],[36,'#64baba'],[31,'#58bccc'],[25,'#60c2d2']])line(rim,w,c);
  for(let j=1;j<rim.length;j++){
    let [x,z]=rim[j-1],[e,f]=rim[j],n=Math.hypot(e-x,f-z),a=Math.atan2(f-z,e-x);
    for(let i=0;i<n*1.6;i++){
      const t=r(),off=r()*31-15.5;
      rect(x+(e-x)*t-Math.sin(a)*off,z+(f-z)*t+Math.cos(a)*off,1+r()*6,.12+r()*.36,
        r()>.35?'rgba(238,255,254,.44)':'rgba(14,130,151,.16)',-.22);
    }
  }
}
function setRoads(ctx,site){
  const {rect,line,circle}=painter(ctx);
  const ordered=site.roads.slice().sort((a,b)=>a.w-b.w);
  for(let pass=0;pass<3;pass++){
    for(const {name,w,p:axis,paving:p=axis,kind:t} of ordered){
      const walk=t==='walk'||t==='promenade'||t==='plaza';
      if(pass===0)line(p,w+(walk?1.1:5.9),walk?'#93af82':'#c7cac0');
      if(pass===1)line(p,w+(walk?.34:4.9),walk?'#e9e2d4':'#e8e5dc');
      if(pass===2)line(p,w,walk?(t==='walk'?'#ebe5d8':'#d3bbac'):t==='city'?'#aab4bb':t==='bridge'?'#c4ced0':'#8796a2');
    }
  }
  for(const {w,p:axis,paving:p=axis,kind:t,name} of site.roads) {
    if(t==='city'||t==='street'&&w>7.1){
      const main=w>11;
      line(p,main?.35:.29,main?'#fff2c5':'#ecefe3','butt',main?[]:[2.5,3.5]);
      if(name==='晨曦路'||name==='中央大道'||t==='city'){
        for(let s of [-1,1]){
          const offset=(d)=>p.map(([x,z],i)=>{
            const [px,pz]=p[i?i-1:i],[nx,nz]=p[Math.min(p.length-1,i+1)],a=Math.atan2(nz-pz,nx-px);
            return [x-s*d*Math.sin(a),z+s*d*Math.cos(a)];
          });
          line(offset(w/2-.66),.26,'#f7f7e8','butt');
          if(w>=16)line(offset(w/4),.32,'#fff','butt',[2.7,3.5]);
        }
      }
    }
    if(t==='promenade'||t==='plaza'){
      line(p,w*.66,'#ebdfcc','butt');line(p,w*.28,'#dfd6ca','butt');
    }
  }
  for(const [x,z,w,across] of [[0,529,22,1],[0,559,22,1],[0,385,13,1],[1,247,14,1],[-15,235,11,0],[17,234,11,0],
   [-140,240,12,0],[-248,236,12,0],[-270,235,12,0],[197,227,12,0],[220,227,12,0],[209,217,8,1],
   [57,116,7,1],[-56,118,7,1],[-382,341,8,1],[-382,249,8,1],[115,438,7,0]]){
    for(let i=-w/2+.8;i<w/2;i+=1.35)rect(x+(across?i:0),z+(across?0:i),across?.7:4.5,across?4.5:.7,'#fffbed');
  }
  circle(0,143,11.85,'#d29d88','#eee5d9',1);
  circle(0,143,9.7,'#f0eadc','#ead5bd',.57);
  circle(0,143,7,'#b6c5c2','#dcad94',.69);
  circle(0,143,4.5,'#ede7df');
  rect(0,177,22.6,14,'#e4d8c6',0,3);
  rect(0,177,17,6,'#e7d3bc',0,2);
  circle(-164,364,20,'#abc277','#eae3d6',1.3);
}
function courts(ctx) {
  const {rect}=painter(ctx);
  stadium(ctx,139,295);stadium(ctx,-253,-161);
  for(let i=0;i<6;i++)pitch(ctx,'basket',29,253.4+i*16.63,29,16.28);
  for(let i=0;i<7;i++)pitch(ctx,'basket',-337+i*28.4,-87,28.2,16.8);
  for(let i=0;i<3;i++)pitch(ctx,'basket',-535,262+i*20,32,19);
  for(let i=0;i<2;i++)pitch(ctx,'basket',382,424+i*20,35,18);
  rect(114,469,37,47,'#69aaa0');
  for(let i=0;i<2;i++)pitch(ctx,'tennis',105.7+i*16.6,469,41,16.46,true);
  for(let i=0;i<2;i++)pitch(ctx,'basket',87,377.4+i*28.7,27.7,16.45,true);
  rect(0,388,12,22,'#abb6bd');
}
function buildings(ctx,k) {
  const {rect}=painter(ctx);
  for(const {x,z,w,d,a,kind} of k.bases)rect(x,z,w+4.2,d+4.2,kind==='plaza'?'#e9e5db':paver,a,1.25);
  for(const {x,z,w,d,a} of k.bases){
    for(let i=6;i>0;i--)rect(x,z,w+i*2.27,d+i*2.27,'rgba(24,50,61,'+(.104-i*.013)+')',a,i*1.05);
  }
}
function treeMap(ctx,k){
  const r=randomFrom(2257),{rect,circle}=painter(ctx);
  const {w,d,x:lx,z:lz}=extent;
  const px=ctx.getImageData(0,0,w*2,d*2).data,grid=new Uint8Array(w*d);
  const treePts=[];
  function available(x,z,room=1) {
    let xx=Math.round(x-lx),zz=Math.round(z-lz);
    if(xx<room||xx>w-room||zz<room||zz>d-room)return false;
    for(const [i,j] of [[0,0],[room,0],[-room,0],[0,room],[0,-room]]){
      const a=((xx+i)*2+(zz+j)*4*w)*4;
      const rr=px[a],g=px[a+1],b=px[a+2];
      if(!(g>rr+9&&g>b+28&&rr<210&&b>98&&b<172))return false;
    }
    return !grid[xx+zz*w]
  }
  function tree(x,z,h=8,forced=false,kind='mixed'){
    if(Math.hypot(x-357.9,z-486.4)<20.4||Math.hypot(x+307,z-49.7)<17.5)return;
    if(x> -113&&x< -92&&z>72&&z<87)return;
    if(x>0&&x<59&&z>=498&&z<=504)return;
    if(Math.hypot(x+164,z-364)<27||x>=-211&&x<=-158&&z>=324&&z<=355)return;
    if(x>88&&x<141&&z>444&&z<491||x>13&&x<242&&z>247&&z<351||x> -350&&x< -156&&z> -211&&z<-105)return;
    if(k.bases.some(b=>Math.abs(x-b.x)<b.w/2+1&&Math.abs(z-b.z)<b.d/2+1&&b.kind!=='plaza'))return;
    if(!forced&&!available(x,z,2))return;
    const half=Math.round(h*.49),xx=Math.round(x-lx),zz=Math.round(z-lz);
    if(grid[xx+zz*w]&&!forced)return;
    for(let i=-half;i<=half;i++)for(let j=-half;j<=half;j++)if(i*i+j*j<half*half)grid[xx+i+(zz+j)*w]=1;
    treePts.push([x,z,h,kind]);
  }
  return {tree,treePts,available}
}
export function ground(k,site){
  const canvas=makeCanvas(extent.w*2,extent.d*2),ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(2,2);ctx.translate(-extent.x,-extent.z);
  relief(ctx,site,randomFrom(319));buildings(ctx,k);courts(ctx);setRoads(ctx,site);
  const land=treeMap(ctx,k);
  return {canvas,ctx,land}
}
export function groundMeshes(scene,canvas) {
  const {x,z,w,d}=extent;
  const base=planeAt(scene,canvas,x+w/2,z+d/2,w,d,0);
  // High-resolution inserts preserve the eight lane markings on close inspection.
  const field=makeCanvas(1512,816),ctx=field.getContext('2d');
  ctx.scale(8,8);ctx.translate(94.5,51);ctx.fillStyle='#e0dfd4';ctx.fillRect(-95,-52,190,104);stadium(ctx,0,0);
  for(const [u,v] of [[139,295],[-253,-161]])planeAt(scene,field,u,v,189,102,.056);
  return base;
}
export {painter};

