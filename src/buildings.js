import {around,shade} from './geometry.js';
const PI=Math.PI;
const plaster='#f9f4e6', stone='#d6d9d6', marble='#fcf9ec', glass='#5284a2',dark='#335774',metal='#52748b';
const palettes={
  cream:['#f5ebd7','#7895a2','#ded8cb','#efebd9'],
  hall:['#f2f4f1','#648ba4','#c4cdd0','#ffffff'],
  green:['#e3ebdf','#5e8d8d','#bfcfcd','#fcfcf3'],
  red:['#c77455','#54809e','#bd583d','#f4c4a1'],
  peach:['#eba67b','#62839d','#bc755c','#ffecd3'],
  blue:['#d5e1ec','#457293','#b3c6d3','#f1f7ff'],
  tan:['#efcca0','#5c8391','#af6044','#fff2d6'],
  brick:['#cc7969','#477690','#a44534','#ffe5cf'],
  stone:['#f4f0e6','#496781','#c2cacf','#faf9f6'],
};
const dorm=new Set(['west','east','north','foreign','grad','north2']);
export class Architecture {
  constructor(k){this.k=k;this.r=k.random}
  // Window positions follow a local facade axis. Open edges and podiums keep
  // the passage beneath Teaching Building 1 unobstructed.
  face(x,z,len,h,base,floors,angle,palette,type='class',blank=false) {
    const {k,r}=this;const [body,window,roof,trim]=palette;
    const pt=around(x,z,angle);
    const line=(u,y,l,d,t,c,delta=.09)=>k.detail(...pt(u,delta),l,d,t,base+y,c,angle);
    if(blank||len<5){
      line(0,h-.9,len,.18,.18,trim);
      return;
    }
    const mod={class:4.1,dorm:3.55,brick:4.25,glass:3.2,column:3.4,ribbon:4.25,shop:4.6,grad:3.35}[type]||4;
    let cols=Math.max(2,Math.floor((len-1)/mod));
    let margin=type==='glass'?.14:Math.min(1.55,len*.085);
    let span=(len-2*margin)/cols,fh=(h-.72)/floors;
    if(fh<2)return;
    const curtain=type==='glass',vertical=type==='column';
    const ribbon=type==='ribbon',balcony=type==='dorm'||type==='grad';
    const width=curtain?.987:ribbon?.966:vertical?.84:balcony?.69:.74;
    for(let level=0;level<floors;level++){
      const windowH=fh*(curtain?.96:vertical?.85:ribbon?.66:balcony?.57:.60);
      const bottom=base+.32+level*fh+(fh-windowH)*.52;
      if(ribbon||curtain||type==='shop')line(0,level*fh+.35,len+.15,.38,.22,trim,.12);
      else if(!vertical&&type!=='brick')line(0,level*fh+.15,len+.1,.22,.17,trim);
      for(let j=0;j<cols;j++) {
        const u=(j+.5-cols/2)*span;
        let ww=span*width;
        let color=shade(window,.72+r()*.28+.28*level/floors);
        if(!curtain&&!ribbon&&r()<.12) color.multiplyScalar(1.28);
        const [a,b]=pt(u,.076);
        k.add(r()<.29?'lit':'pane',a,bottom+windowH/2,b,ww,windowH,1,color,angle);
        if((curtain||ribbon||vertical)&&len>9&&j<cols-1&&level===0){
          const thick=curtain?.097:ribbon?.12:(j%4===1?.82:.48);
          line(u+span/2,.27,thick,vertical?.56:.18,h-.64,vertical?body:trim,.16);
        }
        if(vertical&&j%3===1)line(u,level*fh+.2,span*.83,.18,.38,metal);
        if(balcony&&j%3===1&&level>0){
          line(u,level*fh+.45,span*.85,.66,.55,type==='grad'?metal:trim,.29);
        }
        if((curtain||ribbon||type==='shop'||type==='class')&&ww>2.6&&len>=10){
          line(u,bottom-base,.082,.08,windowH,curtain?'#b3cfda':stone,.104);
        }
      }
    }
    if(vertical)line(0,h-1.1,len,.4,.93,trim);
    else line(0,h-.46,len,.28,.34,trim);
    if(base<1)line(0,.06,len,.21,.33,shade(body,.63));
  }
  block(x,z,w,d,h,n,style='hall',opt={}) {
    const {k,r}=this;
    const {a=0,b=0,type='class',roof=true,unit=true,trim=true,side=true,blank=[],pedestal=true}=opt;
    const palette=Array.isArray(style)?style:palettes[style];
    const [body,win,cap,lip]=palette,pt=around(x,z,a);
    if(b<1&&pedestal)k.footprint(x,z,w,d,a);
    k.box(x,z,w,d,h,b,body,a);
    if(n>0){
      const sides=[[[0,d/2],w,0],[[-w/2,0],d,PI/2],[[0,-d/2],w,PI],[[w/2,0],d,-PI/2]];
      sides.forEach(([[dx,dz],len,angle],i)=>{
        const omit=blank.includes(i)||(!side&&len<=Math.min(w,d)+.01);
        this.face(...pt(dx,dz),len,h,b,n,angle+a,palette,type,omit);
      });
    }
    if(roof){
      k.box(x,z,w+.75,d+.75,.46,b+h,lip,a,'roof');
      k.box(x,z,Math.max(.5,w-.55),Math.max(.5,d-.55),.13,b+h+.47,cap,a,'roof');
      if(trim){
        for(let sign of [-1,1]){
          k.detail(...pt(0,sign*(d/2-.13)),w,.28,.64,b+h+.48,lip,a);
          k.detail(...pt(sign*(w/2-.13),0),.25,d,.64,b+h+.48,lip,a);
        }
      }
      if(unit&&Math.min(w,d)>9){
        const t=Math.min(7.4,w*.29),u=Math.min(5.6,d*.30);
        const [fx,fz]=pt(w*(r()-.5)*.45,d*(r()-.5)*.5);
        k.box(fx,fz,t,u,1.65,b+h+.58,stone,a);
        k.detail(fx,fz,t+.66,u+.66,.21,b+h+2.21,marble,a);
        for(let j=0;j<Math.min(4,Math.floor((w-3)/3));j++){
          const [gx,gz]=pt(-w/2+2.5+2.48*j,-d/2+2.3);
          k.detail(gx,gz,1.93,1.56,.68,b+h+.59,'#a4b1b4',a);
          k.detail(gx,gz,1.57,1.16,.16,b+h+1.24,'#778c98',a);
        }
      }
      if(trim&&Math.min(w,d)>14&&w*d>510&&h>14){
        const count=Math.min(10,Math.floor(Math.max(w,d)/5.7));
        for(let j=0;j<count;j++){
          const t=(j-(count-1)/2)*4.3;
          const [cx,cz]=pt(w>d?t:w*.24,w>d?d*.24:t);
          k.detail(cx,cz,w>d?4.05:2.85,w>d?2.85:4.05,.35,b+h+.71,'#9aafbc',a);
          k.detail(cx,cz,w>d?3.84:2.55,w>d?2.55:3.84,.14,b+h+1.07,'#7293a9',a);
        }
      }
    }
  }
  pitched(x,z,w,d,b,a,color,height){
    const {k}=this,pt=around(x,z,a);
    const half=Math.min(w,d)/2+.48,angle=Math.atan2(height,half),broad=w>=d;
    for(let i of [-1,1]){
      let [xx,zz]=pt(broad?0:half*i/2,broad?half*i/2:0);
      k.add('roof',xx,b+height*.5,zz,Math.max(w,d)+1.23,.43,Math.hypot(height,half)+.12,color,a+(broad?0:PI/2),i*angle);
    }
    k.detail(x,z,broad?w+1:.37,broad?.37:d+1,.36,b+height,shade(color,.85),a);
    // Recessed gables preserve the depth of the eaves.
    for(let j=0;j<9;j++){
      const depth=(1-j/9)*Math.min(w,d);
      k.detail(x,z,broad?w-.14:depth,broad?depth:d-.14,height/9+.024,b+j*height/9,color,a);
    }
  }
  steps(x,z,w,depth,height,a=0,count=10){
    const at=around(x,z,a);
    for(let i=0;i<count;i++){
      this.k.detail(...at(0,(i+.5)*depth/count),w,depth/count+.016,height*(count-i)/count,.12,i%2?stone:'#e4e2dc',a);
    }
  }
  entry(x,z,w,a=0,label='',over='#3d6178',level=4.3){
    const k=this.k,pt=around(x,z,a);
    k.footprint(...pt(0,1.1),w,4,a);
    k.detail(...pt(0,.25),w-.3,1,level,0,dark,a);
    k.detail(...pt(0,1.65),w+1.6,3.5,.52,level,plaster,a);
    k.detail(...pt(0,3.39),w+1.4,.15,.99,level-.42,over,a);
    for(let sign of [-1,1])k.cyl(...pt(sign*(w/2-.49),2.7),.23,level,0,stone,'pipe');
    for(let i=1;i<6;i++)k.detail(...pt(w*(i/6-.5),.78),.11,.1,level,0,'#b0bec2',a);
    if(label)k.label(label,...this.signPt(pt,0,3.5,level+.07),Math.min(w-.35,label.length*1.28),.87,a,'#fffef3');
  }
  signPt(pt,dx,dz,y){const [x,z]=pt(dx,dz);return [x,y,z]}
  library(){
    const {k}=this;k.owner('lib');
    k.footprint(0,0,82,110,0,'plaza');
    this.block(0,-1,78,103,6.2,1,'stone',{roof:false,type:'ribbon'});
    this.block(0,-37,78,27,25.5,6,'blue',{type:'glass',b:6.22});
    this.block(0,-4,19,92,25.2,6,'blue',{b:6.21,type:'glass',unit:false});
    for(const s of [-1,1]){
      for(const z of [-2,30]){
        const w=28.4,d=z===30?39:24;
        this.block(s*24.7,z,w,d,25,6,['#97bacc','#417397','#bbcbd3',marble],{b:6.21,type:'glass',unit:false,trim:false});
        for(let j=0;j<=6;j++){
          const y=6.18+4.18*j;
          k.box(s*24.7,z,w+1.8,d+1.94,j%2?.52:.94,y,j%2?'#d3dfe3':marble,0,'roof');
          k.detail(s*24.7,z,w+1.84,d+1.96,.15,y+.16,'#cad9dc');
        }
        k.box(s*24.7,z,22,d-4,1.15,32.12,stone);
        k.detail(s*24.7,z,20,d-5,.13,33.25,'#b3c4cb');
      }
      k.box(s*34,15,8,54,2.35,32,plaster);
      k.detail(s*34,15,7.25,53,.2,34.34,stone);
      k.detail(s*10.42,48.8,.54,2,24.65,6.35,marble);
      k.box(s*23,51.2,22,2.6,3.5,0,stone);
      this.steps(s*24,52,7.4,7,3.52);
      for(let j=0;j<4;j++)k.detail(s*25,-33+3*j,14,1.52,.6,32.3,'#8cabb9');
    }
    k.box(0,-2,15,43,1.7,31.7,'#bad2dc');
    for(let i=-2;i<=2;i++)k.detail(i*2.8,-2,.15,43,.24,33.35,marble);
    k.detail(0,42.4,19.5,1.5,27,4.47,'#416c87');
    for(let i=-6;i<=6;i++)k.detail(1.47*i,43.3,.086,.15,26.8,4.5,'#99c1cf');
    for(let i=0;i<11;i++)k.detail(0,43.3,19.4,.15,.071,5+i*2.52,'#a8c4cf');
    k.detail(0,48,17,11,.49,7.42,marble);
    k.detail(0,49,16,7,3.3,4.1,glass);
    for(let s of [-1,1])k.box(8*s,52,.45,1,3.4,4.1,marble);
    this.steps(0,52,29,13,4.2,0,19);
    // The entrance signs and motto stone use the actual sculpted Blender mesh.
    k.owner('square');
  }
  first(){
    const {k}=this;
    for(const s of [-1,1]){
      k.owner(s===1?'electric':'t1');
      this.block(s*56,420,18,55,22,5,'hall',{type:'ribbon',blank:[0,2]});
      this.block(s*69,466,17,43,22,5,'hall',{type:'ribbon',blank:[0,2]});
      this.block(s*60,445,25,11,21,5,'hall',{type:'ribbon',unit:false,blank:[1,3]});
      this.block(s*29.75,429,35.4,10.6,17.7,4,'hall',{type:'ribbon',unit:false,blank:[1,3]});
      k.box(s*11.5,432,6.3,14.6,23.1,0,marble);
      k.box(s*11.5,432,5,13,.28,23.1,stone);
      if(s<0)k.label('教一楼',s*69,15.9,487.61,8.5,1.93,0,'#364f66');
      this.entry(s*69,487.6,6);
      k.detail(s*59.9,449.7,.5,8,22,0,stone);
      for(let j=0;j<6;j++)k.detail(s*69,466,12.6,.28,.16,22.68,stone);
    }
    k.owner('t1');
    this.block(0,437,16.3,28.5,12.7,3,'blue',{type:'glass',b:7.1,unit:false,blank:[0]});
    k.box(0,450,17,4,13.45,7.05,plaster);
    k.detail(0,438,16.6,28.6,.51,6.76,'#836d55');
    for(const s of [-1,1]){
      for(const z of [426,446.8])k.box(s*6.8,z,1.05,1.38,7.25,0,marble);
      k.box(s*8.12,435,1.22,23,14,7.03,marble);
    }
    for(let i=-3;i<4;i++)k.detail(i*2.42,452.024,.033,.05,13.3,7.1,'#c0c8bf');
    for(let i=0;i<6;i++)k.detail(0,452.025,16.95,.05,.03,8.86+1.95*i,'#c0c8bf');
    for(const s of [-1,1]){
      for(let j=0;j<27;j++){
        const z=420+j*1.55;
        k.cyl(s*5.8,z,.071,.81,0,metal,'pipe');
      }
      k.pipe([s*5.8,.8,419],[s*5.8,.8,461],.064,metal);
    }
  }
  admin(){
    const {k}=this;k.owner('admin');
    this.block(-211,319,16,71,19.2,4,'red',{type:'brick'});
    this.block(-190,287,50,15.2,19.4,4,'red',{type:'brick'});
    this.block(-173,301.9,15,52,20.2,4,'red',{type:'brick'});
    this.block(-191,318,32,11.5,17.2,4,'red',{type:'ribbon',unit:false});
    // Arc of the old library lobby, aligned with the fountain.
    const cx=-164,cz=364,r=40;
    for(let i=0;i<13;i++){
      const a=3.41+i*.087,xx=cx+Math.cos(a)*r,zz=cz+Math.sin(a)*r;
      k.box(xx,zz,3.75,3.3,7.1,0,'#477380',a+PI/2);
      k.detail(xx,zz,3.78,3.8,.38,3.2,'#c3c9be',a+PI/2);
      k.detail(xx,zz,3.83,4.5,.44,7.13,plaster,a+PI/2);
    }
    k.cyl(-204,351,5.1,22,0,'#c46943');
    k.cyl(-203,352,4.72,18,.6,'#507d97');
    for(let i=0;i<13;i++){
      let t=2*PI*i/13;
      k.cyl(-203+Math.cos(t)*4.75,352+Math.sin(t)*4.75,.12,17.8,.6,'#d1d4d2','pipe');
    }
    for(let i=0;i<5;i++)k.cyl(-203,352,4.85,.25,.32+i*4.41,stone);
    k.cyl(-204,351,5.62,.64,22,'#e6aa7c');
    k.box(-172.9,325,14.7,9,21.5,0,'#ce714e');
    k.detail(-172.9,325,15.4,10,.5,21.5,'#964831');
    k.label('湖北工业大学',-173,15.4,329.55,11.9,1.91,0,'#325a85');
    k.label('行 政 楼',-172.93,13.4,329.56,6.8,1.31,0,'#364765');
    k.owner('fountain');
    for(const [r,h,b,c] of [[17,.5,0,'#e5d6be'],[14,.56,.45,'#f7f8f0'],[13.2,.12,.99,'#5ec1db'],[5,.5,1,'#e2d9c6'],[4.4,.1,1.5,'#6bc6db'],[1.25,1.6,1.55,'#c2cabe'],[3,.4,3.05,'#fcfefc']])k.cyl(-164,364,r,h,b,c);
    for(let j=0;j<14;j++){
      const a=j*PI/7;
      for(let s=0;s<6;s++){
        const pt=i=>[-164+Math.cos(a)*(3+i*1.2),3.45+Math.sin(i*PI/6)*1.73-i*.38,364+Math.sin(a)*(3+i*1.2)];
        k.pipe(pt(s),pt(s+1),.082,'#e5ffff');
      }
    }
  }
  tech(){
    const {k}=this;k.owner('tech');
    for(const s of [-1,1]){
      this.block(-340+s*22,281,32,15,33.8,9,'cream',{type:'ribbon',a:-s*.22,unit:false});
    }
    this.block(-340,292,23,36,35.1,9,'stone',{type:'column',unit:false});
    k.cyl(-340,286,7,8,35.1,glass);
    k.cyl(-340,286,9,.86,42.75,plaster);
    k.cyl(-340,286,6.8,.75,43.58,stone);
    k.cyl(-340,286,.14,7,44.3,dark,'pipe');
    for(let j=0;j<18;j++){
      const a=j*PI/9;
      k.cyl(-340+Math.cos(a)*7,286+Math.sin(a)*7,.17,6.4,36.7,stone,'pipe');
    }
    k.cyl(-340,317,17,10.7,0,'#6595ae');
    k.cyl(-340,317,17.45,1.4,10.68,plaster);
    k.cyl(-340,317,15.93,.35,12.07,stone);
    this.block(-340,315,51,13,10,2,'cream',{unit:false});
    for(let j=-4;j<=4;j++)k.box(-340+j*2.5,310,.66,2,21,12,plaster);
    this.entry(-340,334,11,0,'综合科技楼');
  }
  quad(id,x,z,w,d,h,n,style='stone',type='class',t=16,opts={}){
    const {k}=this;k.owner(id);
    const a=opts.a||0,pt=around(x,z,a);
    for(const s of [-1,1]){
      this.block(...pt(s*(w-t)/2,0),t,d,h,n,style,{a,type,blank:opts.ends||[]});
      const cross=opts.frontH&&s===1?opts.frontH:h-.6;
      let floor=opts.open&&s===1?h*.22:0;
      this.block(...pt(0,s*(d-t)/2),w-t*2+.08,t,cross-floor,n-(floor>0?1:0),style,{type:opts.front||type,blank:[1,3],a,unit:false,b:floor});
    }
    if(opts.entry)this.entry(...pt(0,d/2),Math.min(w-2*t-2,14),a,opts.entry);
    if(opts.side)this.entry(...pt(-w/2,0),13,a+PI/2,opts.side);
  }
  learning(){
    const k=this.k;
    this.quad('bio',-79,300,78,80,23,5,'hall','ribbon',15,{entry:'生化楼',a:.025});
    this.quad('t5',-105.2,146,66,108,26,6,'cream','class',17,{entry:'轻工楼',front:'column'});
    this.quad('t7',111.1,147.7,76,105,31.2,8,'stone','column',19,{entry:'机械楼',side:'教七楼',front:'column'});
    k.box(80,110,14,9,32,0,plaster);
    k.detail(70.56,147.5,.9,91,1.23,15.7,plaster);
    k.detail(70.56,147.5,.9,91,1.11,23.5,plaster);
    k.detail(70.56,147.5,.9,91,1.03,30.55,plaster);
    this.quad('t6',-199,149,81,117,24.8,6,'stone','column',17,{entry:'实验实训中心',open:true});
    this.block(-199,204,43,11,8.2,2,'blue',{type:'glass',unit:false});
    this.quad('eng1',-200,0,72,91,21.2,5,'peach','class',16,{entry:'工程一号楼'});
    this.quad('eng2',-99,-21,72,145,24,5,'peach','ribbon',18,{entry:'工程二号楼'});
    k.cyl(-99,-22,14.8,20,0,'#6095a4');k.cyl(-99,-22,15.42,1.1,20,marble);
    this.block(-99,-22,40,7,11,2,'peach',{b:5,unit:false});
    k.owner('t2');
    for(const s of [-1,1])this.block(-320+s*26,130,15.4,48,20.5,5,'stone',{type:'class'});
    this.block(-320,152,110,15,20.5,5,'hall',{type:'ribbon'});
    this.block(-320,100,40,16,19.3,4,'stone',{type:'column'});
    this.block(-320,157,33,12,22,5,'blue',{type:'glass',unit:false});
    for(const s of [-1,1])k.box(-320+s*15,161,5,5,24,0,marble);
    this.entry(-320,163,12,0,'教二楼');
    this.quad('arts',-312,0,98,106,21,5,'hall','class',18,{front:'glass'});
    this.block(-311,-13,9.7,70,18,4,'blue',{type:'ribbon'});
    // A curved entrance drum, two projecting fins and the glazed foyer.
    const ex=-307,ez=49.7;
    k.cyl(ex,ez,12.48,6.3,0,'#31596b');
    k.cyl(ex,ez,14.55,11.53,6.3,'#dedbd3');
    k.cyl(ex,ez,14.91,.41,6.3,plaster);
    k.cyl(ex,ez,14.86,.47,17.63,plaster);
    k.cyl(ex,ez,13.97,.19,18.1,stone);
    for(const s of [-1,1]){
      k.box(ex+s*20,55,1.5,13,22.8,0,plaster,s*.13);
      k.detail(ex+s*20.1,55,1.8,13.2,.29,22.81,marble,s*.13);
    }
    for(let j=-7;j<=7;j++){
      const a=j*.145,pt=around(ex,ez,a);
      k.cyl(...pt(0,13.63),.22,6.35,0,marble,'pipe');
      k.detail(...pt(0,14.53),.041,.04,10.8,6.77,'#bdbebc',a);
    }
    for(let j=0;j<6;j++){
      const a=(2.5-j)*.159,pt=around(ex,ez,a);
      const [u,v]=pt(0,14.66);
      k.label('艺术设计学院'[j],u,12.9,v,2.16,2.36,a,'#243542')
    }
    k.label('SCHOOL OF ART & DESIGN',ex,10.53,ez+14.64,11.61,.78,0,'#272f34');
    this.steps(ex,61.7,17,3.9,.96,0,5);
    k.owner('makers');
    this.block(135,-67,114,52,33.8,8,'stone',{type:'column'});
    this.block(134,-27,32,74,24.6,6,'hall',{type:'glass'});
    for(const s of [-1,1]){
      const x=135+s*32;
      this.block(x,21,54,71,8,2,'stone',{type:'ribbon'});
      this.block(x,21,54.7,72,24.3,6,'stone',{type:s===-1?'class':'column',b:8.15});
      this.entry(x,57,12,0,s===1?'创新创业学院':'双创中心');
      for(const sign of [-1,1]) k.detail(x+sign*26,57.18,3,1.4,24.1,8.35,marble);
      k.detail(x,57.2,54,1.5,2,30.63,marble);
      k.detail(x,57.2,54,1.5,2,8.33,marble);
    }
    k.label('创',85,26.45,57.95,7.15,7.6,0,'#f8f7f4','#444e55');
    this.block(85,-16,11,47,15.3,4,'blue',{type:'glass'});
    this.block(185,-16,11,47,15.3,4,'blue',{type:'glass'});
    k.owner('grad');
    for(const s of [-1,1]){
      const x=279+34.5*s;
      this.block(x,-42,25,67,48.8,15,'hall',{type:'grad'});
      this.block(x+s*5,-73,13.5,8,51.5,14,'stone',{type:'ribbon',blank:[0,2],unit:false});
      k.detail(x+s*9,-8.44,5,1.2,49,0,marble);
    }
    this.block(279,-51,47,17,15.2,4,'blue',{type:'ribbon',unit:false});
    this.entry(279,-42,11,0,'研究生公寓');
    k.owner('civil');
    const p=around(431.6,283.8,.183);
    this.block(...p(0,-17),72,17,22.8,5,'hall',{a:.183,type:'ribbon'});
    for(const sign of [-1,1])this.block(...p(sign*26,7),18,38,22,5,'hall',{a:.183});
    this.entry(...p(0,-8),11,.183,'土建楼');
  }
  neighbors(features){
    const k=this.k;
    for(const f of features){
      const i=f.i;let [x,z,w,d,a]=f.box;
      // Calibrate the simplified rectangular envelopes to the campus paths.
      if(i===102)continue;
      if(i===36)d-=7;
      if(i===61){x+=4;z-=1;w=19;d=104}
      if(i===41){x+=7;z+=6;w*=.65;d*=.79}
      let id='',style='cream',n=6,h,type='class',hip=false;
      if(i<=13&&![2,5].includes(i)){id='west';style=i>=10?'hall':'tan';hip=i<=4}
      else if(i>=77&&i<=86&&i!==82){id='east';style='peach';hip=true;}
      else if((i>=47&&i<=55)||i===95){id='north';style=i>51?'cream':'hall';hip=true}
      else if(i>=38&&i<=41){id='north';style='brick';n=7;hip=true}
      else if(i>=71&&i<=74){id='foreign';style='red';hip=true;}
      else if(i===68||i===82||i===2){
        id={2:'westfood',68:'northfood',82:'eastfood'}[i];style=i===68?'peach':'hall';n=3;h=13.2;type='shop';
      }else if([99,100,101,103,107].includes(i)){
        id='canteen';n=i===99?3:2;style=i===99?'peach':'red';type='shop';h=n*4.6;
      }else if([61,121,66,67,64,63,62,42,36,37,43].includes(i)){
        id={61:'agri',121:'solar'}[i]||'';style=i===61?'hall':i===62?'stone':'red';n=i===61?5:4;hip=i!==61&&i!==62;
      }else if(i===65){
        id='hall';style='red';n=2;hip=true;h=9.15;
      }else if(i===88||i===89){id=i===88?'t3':'human';n=i===88?6:10;style='hall';type=i===88?'ribbon':'column'}
      else if([112,113].includes(i)){
        k.owner('human');this.block(x,z,w,d,6,2,'blue',{a,b:8,type:'glass',unit:false});continue;
      }else if(i===117){id='lab';n=2;type='column';h=13.5;style='red';}
      else if(i===75){id='club';n=4;type='ribbon';style='peach'}
      else if(i===115){
        k.owner('club');
        k.cyl(x,z,15.79,12.2,0,'#bc6f59');
        k.cyl(x,z,16.06,.51,12.2,'#e9e5d9');
        k.cyl(x,z,15.33,.29,12.72,stone);
        const angle=2.61,t='大学生活动中心';
        for(let j=-8;j<=8;j++){
          const a=angle-j*.124,position=around(x,z,a);
          k.detail(...position(0,15.8),1.98,.36,5.29,.28,'#405b6c',a);
          k.detail(...position(0,15.93),1.99,.35,3.59,8.19,'#e5e1d6',a);
          k.box(...position(0,16.05),.27,.47,5.88,0,plaster,a);
          k.detail(...position(0,16.73),2.17,2.35,.55,5.69,plaster,a);
          k.detail(...position(0,15.64),2.04,.52,.37,14.28,'#ba6556',a);
          if(j%2===0)k.detail(...position(0,15.64),.18,.46,1.95,12.53,'#b66050',a);
          if(Math.abs(j)<=3){
            const [u,v]=position(0,16.22);
            k.label(t[j+3],u,10.09,v,1.7,1.85,a,'#353d44')
          }
        }
        continue
      }
      else if(i===70){id='bads';n=2;type='column';style='tan';h=11.2}
      else if([105,69,102,108,5].includes(i)){n=2;style='green'}
      else continue;
      if(dorm.has(id))type='dorm';
      k.owner(id);
      const height=h||(dorm.has(id)?n*3.29:n*3.81);
      const front=around(x,z,a);
      const opts={a,type,unit:!hip,trim:!hip,side:!dorm.has(id)};
      if(i===99)this.block(x,z+2,w*.9,d*.74,height,n,style,opts);
      else if(i===100)this.block(x,z,w*.77,d*.6,height,n,style,opts);
      else if(i===107)this.block(x,z-10,w,11,height,n,style,opts);
      else if(i===42)this.block(x,z,w*.55,d*.83,height,n,style,opts);
      else this.block(x,z,w,d,height,n,style,opts);
      if(hip)this.pitched(x,z,w,d,height+.54,a,i<56&&i>=47?'#83919e':(i<42&&i>=38)||i===65?'#aa4635':'#bd6551',i===65?3.7:2.1);
      if(i===65){
        const p=around(x,z,a);
        for(let j=-1;j<=1;j++){
          const [u,v]=p(j*5,d/2+.12);
          k.detail(u,v,3.8,.45,6.2,0,'#8b3b2f',a);
          k.detail(u,v,3.2,.52,5.75,0,'#512e2c',a);
        }
        k.label('大 礼 堂',...this.signPt(p,0,d/2+.46,8),7,1.4,a,'#fbcb7a');
      } else if([2,68,82,88,89,99].includes(i)){
        this.entry(...front(0,i===99?d*.37+2:d/2),9,a,{2:'西苑食堂',68:'北苑食堂',82:'东苑食堂',88:'教三楼',89:'文科楼',99:'中苑食堂'}[i]);
      }
    }
    k.owner('clinic');this.block(327,433,49,23,12.6,3,'peach',{a:.2});
    this.entry(326,444,10,.2,'校医院','#bd5142');
    k.owner('bads');this.block(413,502,14,43,11.6,2,'tan',{a:.17,type:'column'});
    k.owner('');
    for(const [x,z,w,d,n,style,angle] of [[270,295,11,73,2,'red',.31],[275,48,71,22,3,'brick',.01],[302,19,18,33,4,'hall',0],[164,147,14,89,7,'stone',0],[184,148,22,91,7,'stone',0],[-249,300,13,56,3,'cream',0]]){
      if(x===164||x===184)k.owner('t7');else k.owner('');
      this.block(x,z,w,d,n*3.68,n,style,{a:angle,type:x===184?'column':'class'});
    }
    k.owner('t7');
    this.block(151,115,35,9,9,2,'blue',{b:8,type:'glass',unit:false});
    this.block(151,181,35,9,9,2,'blue',{b:8,type:'glass',unit:false});
    k.owner('');
  }
  build(site){
    this.library();this.first();this.admin();this.tech();this.learning();this.neighbors(site.features);
  }
}

