import {CampusView,site} from './src/scene.js';
import {places,byId} from './src/places.js';
import {network,followLine} from './src/routes.js';
import {demoDay,valuesAt,colorsAt} from './src/telemetry.js';

const view=new CampusView(document.querySelector('main'));
const W=1920,H=1080,c=document.querySelector('#movie'),g=c.getContext('2d',{alpha:false});
const logo=new Image();logo.src='assets/logo.png';
await logo.decode();
const shots=[
 [4.3,'数字孪生校园','湖北工业大学  ·  武汉南湖畔','home',[-25,240,6,1200,-.49,.70],[-9,235,7,1068,-.30,.68]],
 [3.2,'东门 · 厚德桥','从南李路跨过巡司河，沿晨曦路走进校园','gate',[-2,605,5.7,94,.22,.25],[-2,601,6.2,64,.015,.19]],
 [3.7,'晨曦路','穿过厚德桥，正前方是教一楼的架空门厅','street',[-1.2,589,3.65,12,.005,-.049],[-1,507,3.65,12,-.005,-.08]],
 [3.1,'教一楼','架空门厅让晨曦路从楼群中央穿过','t1',[0,435,9,217,-.14,.271],[0,435,11,153,.075,.188]],
 [3.6,'图书馆','层层挑出的檐口，像叠放的书页','lib',[0,9,12,245,.37,.345],[0,12,13,181,-.115,.225]],
 [3.2,'行政楼','红砖外墙与弧形门厅，面向喷泉广场','admin',[-188,332,8,199,.55,.47],[-189,330,9,169,1.01,.36]],
 [3.2,'工业文化长廊','从古代科技到信息时代，长廊全长 590 米','walk',[187,74,3.77,36,1.57,.18],[187,74,3.57,24,1.61,.093]],
 [2.8,'蒸汽机车','透过车轮和连杆，走近蒸汽时代','steam',[-102,80.4,2,14.9,-2.50,.235],[-102,80.4,2,13.05,-2.98,.194]],
 [3.2,'中区操场','中央大道旁的田径场与体育馆','track',[138,295,1,317,-.39,.87],[140,295,1,273,-.68,.69]],
 [3.2,'巡司河','沿河步道串起校园两岸的学习与生活空间','river',[-258,421,0,325,1.32,.578],[-211,442,0,306,1.15,.445]],
 [4.3,'东门至图书馆','沿示意路网约 550 米，步行约 8 分钟','route',[5,342,0,1373,-.763,1.14],[4,342,0,1232,-.995,1.09]],
 [3.9,'图书馆广场','校训石与图书馆位于同一条校园中轴线上','plaza',[-3.3,215,4.25,12,-.058,-.035],[1.2,196,3.65,12,.026,-.023]],
 [5.0,'楼宇用电功率','35 个点位的逐时模拟，非学校实测数据','data',[0,221,3,1187,-.07,.77],[7,214,4,1049,-.24,.73]],
 [3.1,'夜行晨曦路','切换至晚间九点，沿路预览灯光效果','streetNight',[-.92,527,3.7,12,0,-.073],[-.9,482,3.7,12,-.014,-.127]],
 [4.2,'校园夜景','日照方向随日期与时刻变化，夜间灯光为展示效果','night',[-5,252,2,1058,-.34,.62],[0,247,8,1241,-.53,.75]]
];
const total=shots.reduce((n,r)=>n+r[0],0);
window.seconds=total;
const route=network(site,places).route('gate','lib');
const demo=demoDay(),comma=v=>v.toLocaleString('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:1});
const font=(n,bold=500)=>bold+' '+n+'px "Microsoft YaHei",sans-serif';
const paintText=(txt,x,y,size,bold=500,color='#fff',align='left')=>{g.textAlign=align;g.font=font(size,bold);g.fillStyle=color;g.fillText(txt,x,y)};
function bgPanel(x,y,w,h,r,c){
  g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()
}
function point(p,r,color){
  g.beginPath();g.arc(...p,r,0,Math.PI*2);g.fillStyle=color;g.fill()
}
function pin(name,pt,color){
  const [u,v]=pt;g.font=font(22,650);const w=g.measureText(name).width+36;
  if(u<w*.5+3||u>W-w*.5-3||v<86||v>H-45)return;
  g.save();g.shadowBlur=7;g.shadowColor='#14213a53';g.fillStyle='#fff';g.fillRect(u-1.4,v-35,2.8,36);
  bgPanel(u-w*.5,v-76,w,45,11,color);point([u,v],7,'white');point([u,v],4.5,color);g.shadowBlur=0;
  paintText(name,u,v-46,22,650,'#ffffff','center');g.restore();
}
function shade(y0,y1,edge){
  const fill=g.createLinearGradient(0,y0,0,y1);fill.addColorStop(0,edge);fill.addColorStop(1,'rgba(6,20,40,0)');
  g.fillStyle=fill;g.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0))
}
let lastScene=-1,slot=-1,rMode=false;
function drawShot(i,p){
  const [duration,title,desc,id,a,b]=shots[i];
  const f=.4*p+.6*p*p*(3-2*p);
  const [x,z,y,range,yaw,pitch]=a.map((v,k)=>v+(b[k]-v)*f);
  if(i!==lastScene){
    if(shots[lastScene]?.[3]==='data'){view.colorBy({});slot=-1}
    if(shots[lastScene]?.[3]==='route')view.setRoute([]);
    if(id==='route')view.setRoute(route.points);
    const night=id==='night'||id==='streetNight';
    view.streetMode(['street','plaza','streetNight'].includes(id));
    if(lastScene<0||view.day===night)view.setLighting(night?21:10.5,'2026-10-20');
    lastScene=i
  }
  if(id==='data'){
    const h=7+Math.min(13,Math.floor(p*14));
    if(h!==slot){slot=h;view.colorBy(colorsAt(valuesAt(demo,h).rows,'power'))}
  }
  if(view.street)view.streetPoint({x,y,z,yaw,pitch});
  else Object.assign(view.pose,{x,z,y,range,yaw,pitch,framing:1});
  view.cameraUpdate();view.renderer.render(view.scene,view.camera);
  g.drawImage(view.canvas,0,0,W,H);
  shade(H,H-360,'rgba(5,19,39,.81)');
  shade(0,173,'rgba(6,24,45,.57)');
  if(id==='route'){
    pin('东门',view.project(...route.points[0],2),'#177663');
    pin('图书馆',view.project(...route.points.at(-1),2),'#ae411e');
    const [u,v]=followLine(route.points,Math.max(0,Math.min(1,p*1.23-.105)));
    const pt=view.project(u,v,2.2);
    point(pt,23,'rgba(31,110,254,.33)');point(pt,15,'white');point(pt,10,'#175aeb')
  }
  if(id==='data'){
    for(const key of ['lib','admin','north','tech','t1','t7','arts']){
      const poi=byId[key],v=demo[key][slot];
      pin((poi.short||poi.name)+'   '+Math.round(v.power)+' kW',view.project(...poi.p,poi.h+1),'#113d74')
    }
    bgPanel(1464,860,370,127,20,'#0a2545e6');
    paintText('已上报楼宇合计   ·   '+String(slot).padStart(2,'0')+':00',1490,902,23,500,'#d1e8ff');
    paintText(comma(valuesAt(demo,slot).power)+' kW',1490,960,42,700);
  }
  g.save();g.shadowColor='#001632ab';g.shadowBlur=8;g.drawImage(logo,78,54,258,63.56);
  paintText('校园三维示意',W-84,91,22,500,'#ffffffed','right');
  g.restore();
  const t=Math.min(1,p*8),rise=12*(1-t)**2;
  g.save();g.translate(0,rise);g.globalAlpha=.76+.24*t;
  g.fillStyle='#64d3f4';g.fillRect(82,H-260,73,5);g.shadowColor='#04182a95';g.shadowBlur=7;g.shadowOffsetY=2;
  paintText(title,78,H-159,i===0?82:67,700);paintText(desc,82,H-98,30,500,'#edf5ff');g.restore();
  paintText('© OpenStreetMap contributors   ·   www.openstreetmap.org/copyright',W-78,H-29,16,500,'#ffffffde','right');
}
const other=document.createElement('canvas');other.width=W;other.height=H;const back=other.getContext('2d');
window.sample=t=>{
  let i=0;
  while(i<shots.length-1&&t>=shots[i][0]){t-=shots[i][0];i++}
  const fade=.26;
  if(i&&t<fade){
    drawShot(i-1,1);back.drawImage(c,0,0);
    drawShot(i,t/shots[i][0]);g.save();g.globalAlpha=.5+.5*Math.cos(Math.PI*t/fade);g.drawImage(other,0,0);g.restore()
  }else drawShot(i,Math.min(t/shots[i][0],1));
  return c.toDataURL('image/jpeg',.955).split(',')[1]
};
window.proof=()=>{
  const page=document.createElement('canvas');page.width=1440;page.height=Math.ceil(shots.length/3)*270;
  const ctx=page.getContext('2d');
  for(let i=0;i<shots.length;i++){
    drawShot(i,.51);ctx.drawImage(c,i%3*480,Math.floor(i/3)*270,480,270)
  }
  return page.toDataURL('image/jpeg',.96).split(',')[1]
};
