import {around,turn} from './geometry.js';
const PI=Math.PI;
const white='#f9f7ed', silver='#c6ced2', navy='#385974',red='#b45338';
export function bridges(k,site){
  const ids={'厚德桥':'he','求实桥':'qiu','创新桥':'chuang','博学桥':'bo'};
  for(const r of site.roads.filter(r=>r.kind==='bridge')){
    k.owner(ids[r.name]);
    const [x,z]=r.p[0],[x2,z2]=r.p.at(-1),w=r.w,span=Math.hypot(x2-x,z2-z);
    const angle=Math.atan2(x-x2,z2-z);
    const p=around(x,z,angle);
    k.box(...p(0,span/2),w+.3,span,.47,-.25,'#98a4ad',angle);
    k.detail(...p(0,span/2),w*.64,span,.048,.22,'#85939d',angle);
    k.detail(...p(0,span/2),.20,span,.08,.25,'#ffe0a3',angle);
    for(const sign of [-1,1]) {
      k.detail(...p(sign*w*.41,span/2),w*.156,span,.18,.22,'#d4d9db',angle);
      for(const h of [.54,.99,1.42]) k.detail(...p(sign*w*.481,span/2),.18,span,.15,h,white,angle);
      const n=Math.round(span/2.45);
      for(let j=0;j<=n;j++){
        const [xx,zz]=p(sign*w*.481,span*j/n);
        k.detail(xx,zz,.29,.29,1.55,.16,silver,angle);
        k.detail(xx,zz,.38,.38,.19,1.64,white,angle);
      }
      for(let j=0;j<3;j++){
        const [xx,zz]=p(sign*w*.34,span*(j+.5)/3);
        k.cyl(xx,zz,.107,6.1,.28,'#718093','pipe');
        k.cyl(xx,zz,.23,.53,.25,'#54607b','pipe');
        k.add('lamp',xx,6.6,zz,.26,.35,.26,white);
      }
    }
  }
  k.owner('gate');
  const x=-2,z=611;
  for(const s of [-1,1]){
    for(const edge of [false,true]){
      const dx=edge?14.88:8.74,x0=x+dx*s,h=edge?10.4:12.2;
      k.box(x0,z,1.04,1.26,h,0,'#c9cccb');
      k.box(x0,z,1.32,1.47,1.12,0,'#9fa8ab');
      k.detail(x0,z,1.22,1.43,.15,h-.19,'#eeece5');
      for(const sa of [-1,1])k.detail(x0+.43*sa,z+.646,.085,.04,h-.3,0,'#aab1b4');
      if(!edge){
        k.box(x0+s*1.03,z+2.7,.88,.8,1.3,0,stoneColor);
        k.cyl(x0+s*1.03,z+2.7,.48,.7,1.3,silver);
        k.add('cap',x0+s*1.03,2.18,z+2.7,.41,.46,.38,silver);
      }
    }
    k.box(x+11.81*s,z,5.5,1.04,2.05,6.79,'#d7dbd9');
    for(const h of [6.62,8.84])k.detail(x+11.81*s,z,5.73,1.34,.22,h,'#adb6b6');
    for(let j=0;j<8;j++){
      const xx=x+s*(9.75+j*.57);
      k.detail(xx,z+.535,.32,.066,.72,7.47,'#c4cbca',0);
    }
    k.box(x+s*8,z,1.7,1.05,.59,6.96,silver);
  }
  k.box(x,z,16.76,1.04,2.15,7.52,'#d9dbd7');
  k.detail(x,z,17.65,1.33,.23,7.36,'#9ba7ab');
  k.detail(x,z,17.78,1.64,.24,9.71,'#93705c');
  for(const s of [-1,1])k.add('roof',x,10.15,z+s*.43,17.4,.16,1.17,'#b5754e',0,s*.52);
  for(let i=-32;i<=32;i++)k.pipe([x+i*.267,10.5,z],[x+i*.267,9.93,z+1.04],.062,'#d29569');
  k.label('湖  北  工  业  大  学',x,8.65,z+.551,14.48,1.64,0,'#c28823',null,'KaiTi,STKaiti,serif');
  k.label('厚德博学    求实创新',x,8.6,z-.552,14.12,1.47,PI,'#b67c2b',null,'KaiTi,STKaiti,serif');
  k.owner('metro');
  k.detail(399,662,10,4,3,.06,'#4d7891');
  k.box(399,662,10.5,5,.45,3.04,white);
  k.label('M  7   湖工大站',399,2.4,664.12,8.3,1.05,0,white,'#de7421');
  k.owner('south');k.box(-548,220,9,6,4,0,white);
  k.owner('northgate');k.box(565,580,6,7,4,0,white,.65);
  k.owner('');
}
const stoneColor='#b4b9b9';
function pavilion(k,x,z,r,levels) {
  const burgundy='#983c2e';
  k.cyl(x,z,r+.75,.55,0,stoneColor);
  for(let i=0;i<6;i++){
    const a=i*PI/3;
    k.cyl(x+Math.cos(a)*r*.74,z+Math.sin(a)*r*.74,.168,4.14,.55,burgundy,'pipe');
  }
  for(let j=0;j<levels;j++){
    const R=r*(1-j*.31),h=4.7+j*3.4;
    for(let i=0;i<6;i++){
      const a=Math.PI*i/3;
      const p=(u,t)=>[x+Math.cos(t)*u,h,z+Math.sin(t)*u];
      k.pipe(p(R*.79,a),p(R*.79,a+PI/3),.22,burgundy);
      k.pipe(p(R*.78,a),[x+Math.cos(a)*R*1.27,h+.68,z+Math.sin(a)*R*1.27],.12,navy);
    }
    k.add('canopy',x,h+1.04,z,R*1.22,2,R*1.22,'#3a4d5a');
    if(j===0&&levels===2)k.cyl(x,z,r*.53,2.61,h+1.09,burgundy);
    k.cyl(x,z,.12,1,h+1.83,'#c1a96a','pipe');
  }
  k.footprint(x,z,2*r,2*r);
}
export function culture(k) {
  const pi=PI;
  k.owner('river');
  pavilion(k,-255,393,3.35,1);pavilion(k,-211,470,3.1,2);
  k.box(-294,441,29,7,.38,.04,'#b88861',.22);
  k.owner('walk');
  // Two asymmetric sections of a bronze gear form the corridor gateway.
  const x=187,z=74;
  for(const s of [-1,1]){
    const begin=s===1?.07:.04,end=s===1?1.43:1.18;
    const r=s===1?8.2:6.7;
    const pt=(angle,d=0,offset=0)=>[x+offset,.06+(r+d)*Math.sin(angle),z+s*(.58+(r+d)*Math.cos(angle))];
    for(let i=0;i<17;i++){
      const a=begin+(end-begin)*i/17,b=begin+(end-begin)*(i+1)/17;
      k.beam(pt(a),pt(b),.8,1.5,'#934726','mass');
      for(const far of [-.41,.41])k.beam(pt(a,-.54,far),pt(b,-.54,far),.083,.25,'#6b301b');
      if(i%2===0)k.beam(pt(a,.49),pt(a,1.11),.69,.51,'#a9542b','mass');
    }
    k.detail(x,z+s*(r+.58),1.64,2.18,.62,.03,stoneColor);
  }
  const title='工业文化长廊';
  for(let j=0;j<6;j++){
    const a=.42+j*.159;
    k.label(title[j],x+.43,8.21*Math.sin(a),z+.58+8.21*Math.cos(a),.93,.92,-PI/2,'#f5d9a0');
    k.labels.at(-1).rotateZ(PI/2-a);
  }
  for(let j=0;j<10;j++){
    const u=j<5?-21:21, v=[104,121,132,160,181][j%5];
    k.box(u,v,2.15,1.95,.86,.04,'#a26b51');
    k.cyl(u,v,.38,.9,.89,'#776251','pipe');k.cyl(u,v,.57,.92,1.76,'#7c6350','pipe');
    k.add('leaves2',u,2.86,v,.26,.34,.25,'#99765b',0);
  }
  k.owner('steam');locomotive(k);
  k.owner('walk');
  for(let i=0;i<5;i++){
    const xx=-210+i*3.3;
    k.cyl(xx,64,.71,.9,0,'#69523b');
    for(let j=0;j<9;j++){
      const t=j*pi/4,tt=(j+1)*pi/4;
      k.pipe([xx+Math.cos(t)*.66,1.64+Math.sin(t)*.86,64],[xx+Math.cos(tt)*.66,1.64+Math.sin(tt)*.86,64],.114,'#c78d39');
    }
  }
  for(let i=0;i<21;i++){
    const a=i*.31,b=a+.31;
    for(let j=0;j<2;j++){
      const pt=(v,y)=>[-326+Math.sin(v+pi*j)*1.56,y,77+Math.cos(v+pi*j)*1.56];
      k.pipe(pt(a,i*.43),pt(b,(i+1)*.43),.45,'#9b8972');
    }
  }
  k.owner('');
}
export function sportsBuildings(k,arch){
  k.owner('gym');
  arch.block(138,384,54,37,6,1,'hall',{type:'ribbon',unit:false});
  arch.block(138,384,57,42,11.58,1,'hall',{type:'column',unit:false,b:6});
  k.box(138,384,58,43,.48,17.8,white);
  k.detail(138,384,48,33,.41,18.28,'#d1d6d7');
  k.detail(138,384,33,19,.45,18.82,'#88a8ba');
  for(let j=0;j<7;j++)k.detail(121.5+j*5.5,384,.23,19,.23,19.3,white);
  arch.steps(138,403,33,8.5,3.6,0,14);
  arch.entry(138,402.81,12,0,'体育馆');
  for(let i=-4;i<=4;i++)k.detail(138+i*6.3,364,.5,1.5,6.5,0,white);
  k.owner('basket');
  arch.block(201.3,388,34,48,14.53,2,'hall',{type:'column',unit:false});
  k.label('H B U T',201,9.6,363.78,24,6,PI,'#2761be','#eff0ee');
  k.detail(201.3,388,30,42,1.35,15.23,silver);
  for(let i=0;i<8;i++)k.detail(187.3+4*i,388,.25,42,.2,16.58,white);
  k.owner('track');
  for(const [x,z] of [[57,246],[221,246],[57,343],[221,343],[-333,-211],[-173,-211],[-333,-109],[-173,-109]]){
    k.owner(x<0?'westtrack':'track');
    k.cyl(x,z,.29,21,0,'#c0cace','pipe');k.box(x,z,4,.72,2.3,20.3,'#7c8e9b');
    for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++)k.add('lamp',x+i*.71,21.4+j*.71,z+.38,.26,.27,.23,white);
  }
  for(const [x,z] of [[139,295],[-253,-161]]){
    k.owner(x>0?'track':'westtrack');
    for(const sign of [-1,1]){
      const a=x+sign*52.5;
      for(const end of [-1,1]){
        k.pipe([a,.1,z+3.66*end],[a,2.64,z+3.66*end],.113,white);
        k.pipe([a+sign*2.2,.1,z+3.66*end],[a,2.64,z+3.66*end],.083,white);
      }
      k.pipe([a,2.64,z-3.66],[a,2.64,z+3.66],.111,white);
    }
  }
  k.owner('westtrack');
  for(let j=0;j<7;j++){
    k.box(-253,-211-j,106,1,.49*(j+1),0,'#cdcfc7');
    for(let l=0;l<4;l++)k.detail(-293+l*26.6,-211-j,24,.74,.49,.49*(j+1),j===0?'#2e70a2':l%2?'#bc7555':'#5796ba');
  }
  for(let i=0;i<6;i++)k.box(-302+i*19.4,-216,.35,.36,9,0,white);
  k.box(-253,-214,111,11,.48,8.81,white);
  k.owner('tennis');
  for(let i=0;i<2;i++)k.detail(112+i*15,469,.11,11,.94,.14,navy);
  k.owner('');
}


// Visual interpretation of the yellow display locomotive and coal tender.
// The valve gear and pipes convey scale, not mechanical specifications.
function locomotive(k){
  const z=80.4,ochre='#b77317',gold='#ffbf19',amber='#eba31a',light='#ffd04a',steel='#955c26';
  k.box(-102,z,14,4,.23,.04,stoneColor);
  for(let i=-9;i<=9;i++)k.detail(-102+i*.67,z,.26,2.45,.12,.28,'#7e7166');
  for(const s of [-1,1])k.detail(-102,z+s*.83,12.7,.13,.15,.39,'#5d6060');
  function wheel(x,r){
    const y=.54+r;
    k.pipe([x,y,z-1],[x,y,z+1],.1,ochre);
    for(const s of [-1,1]){
      const point=(a,d)=>[x+Math.cos(a)*d,y+Math.sin(a)*d,z+.84*s];
      for(let j=0;j<24;j++){
        const a=Math.PI*j/12;
        k.pipe(point(a,r-.056),point(a+Math.PI/12,r-.056),.071,gold);
        if(j%2===0)k.pipe(point(a,.065),point(a,r-.073),.037,light)
      }
      k.pipe([x,y,z+.72*s],[x,y,z+.98*s],.147,ochre);
      k.pipe([x,y,z+.97*s],[x,y,z+1.04*s],.089,light)
    }
  }
  for(const x of [-105.64,-103.91])wheel(x,.67);
  for(const x of [-101.05,-98.55])wheel(x,.94);
  k.box(-104.77,z,3.3,1.51,.2,1.38,ochre);
  k.box(-104.77,z,3.19,1.43,.82,1.55,amber);
  k.box(-105.47,z,1.68,1.52,.93,2.35,gold);
  k.detail(-105.47,z,1.82,1.62,.11,3.26,light);
  k.detail(-106.32,z,.05,1.22,.63,2.49,'#a14522');
  for(const s of [-1,1]){
    for(let j=0;j<5;j++)k.detail(-105.45+(j-2)*.35,z+s*.774,.027,.07,.9,2.36,ochre);
    for(let i=0;i<3;i++)k.detail(-104.77,z+s*.745,3.18,.056,.022,1.77+i*.21,ochre);
    k.pipe([-101.1,1.38,z+1.04*s],[-98.55,1.38,z+1.04*s],.063,steel)
  }
  k.detail(-102.68,z,1.13,.67,.14,1.52,steel);
  k.box(-100.1,z,4.25,1.46,.22,1.73,amber);
  k.pipe([-102.13,2.58,z],[-97.78,2.58,z],.718,gold,'cap');
  for(const x of [-102.13,-101.68,-100.03,-98.22,-97.78])k.pipe([x-.046,2.58,z],[x+.046,2.58,z],.76,ochre,'cap');
  k.pipe([-102.21,2.58,z],[-102.24,2.58,z],.54,amber,'cap');
  for(const [x,r,h] of [[-98.25,.17,1.75],[-99.61,.23,.51],[-101.17,.18,.65]]){
    k.cyl(x,z,r,h,3.14,amber);k.cyl(x,z,r+.07,.135,3.11+h,light)
  }
  for(const s of [-1,1]){
    k.pipe([-101.94,3.44,z+s*.74],[-98.31,3.44,z+s*.74],.052,ochre);
    for(let j=0;j<4;j++)k.pipe([-101.89+1.18*j,3.45,z+s*.74],[-101.89+1.18*j,2.4,z+s*.74],.037,light);
    k.pipe([-100.52,3.29,z+s*.39],[-100.52,4.34,z+s*.39],.075,amber);
    k.beam([-100.67,4.27,z+s*.39],[-98.79,3.95,z+s*.39],.124,.13,gold);
    k.pipe([-98.91,4,z+s*.39],[-98.55,1.48,z+1.08*s],.045,steel)
  }
  k.cyl(-100.52,z,.27,.44,3.36,ochre);k.cyl(-100.52,z,.33,.12,3.72,light)
}
