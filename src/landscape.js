import {painter,extent} from './ground.js';
import {randomFrom,around,distance,shade} from './geometry.js';
const PI=Math.PI;
const foliage=['#548c4c','#478358','#7fab51','#78a34a','#669b4d','#9fb951','#7ea954','#569454','#8ab84f','#478a62','#90b859'];
const bark='#826647';
// Preserve a clear corridor along the centre of each walkway, including
// junctions where lamps on one road would be in the middle of another.
function pathDistance(edges,x,z,limit){
  let best=limit*limit;
  for(const edge of edges){
    const a=edge[0],b=edge[1];
    if(Math.max(a[0],b[0])<x-limit||Math.min(a[0],b[0])>x+limit||
       Math.max(a[1],b[1])<z-limit||Math.min(a[1],b[1])>z+limit)continue;
    const u=b[0]-a[0],v=b[1]-a[1],s=x-a[0],t=z-a[1];
    const f=Math.max(0,Math.min(1,(u*s+v*t)/(u*u+v*v||1)));
    best=Math.min(best,(s-f*u)**2+(t-f*v)**2)
  }
  return Math.sqrt(best)
}
export function plant(k,g,site){
  const {tree,treePts,available}=g.land,ctx=g.ctx;
  const {circle,rect}=painter(ctx),rand=randomFrom(7583);
  k.owner('');
  const row=(x,z,x2,z2,n,h,kind)=>{
    for(let j=0;j<=n;j++){const t=j/n;tree(x*(1-t)+x2*t,z*(1-t)+z2*t,h*(.85+rand()*.32),true,kind)}
  };
  // Reinforce the paired rows of trees at the boulevard, plaza and promenade.
  for(const sign of [-1,1]){
    row(17*sign,461,17*sign,539,10,9.7,'avenue');
    row(29*sign,491,29*sign,532,5,11.4,'avenue');
    row(42*sign,99,42*sign,129,4,6.9,'round');
    row(42*sign,155,42*sign,191,5,7.5,'round');
    row(36*sign,11,36*sign,44,4,5.2,'round');
    row(12*sign,256,12*sign,347,10,7.7,'avenue');
    row(-352,72+sign*9,-271,72+sign*9,9,7.5,'spire');
    row(-236,72+sign*8,-164,72+sign*8,7,8.45,'spire');
    row(70,74+sign*7.5,177,74+sign*7.5,10,8.4,'spire');
  }
  for(const [x,z,x2,z2,n,h] of [[-365,216,-273,223,10,9.8],[-243,224,-167,227,9,8.6],
    [-127,226,-68,223,6,7.9],[-128,252,-20,246,12,9.4],[20,246,198,239,19,8.1],[19,222,198,215,18,7.95],
    [225,215,271,216,6,8.4],[295,217,342,220,6,8],[255,243,240,340,10,7.9],
    [-282,364,-367,350,10,8.7],[-537,347,-390,377,16,8.45],[92,358,230,354,15,6.4],
    [-161,-110,-161,-191,8,8.7],[98,-196,351,-185,28,8],[-142,-200,92,-199,24,7.82],
    [-107,-110,40,-112,17,6.1],[86,-95,182,-94,11,7.3],[225,-86,317,-85,9,6.9],
    [378,246,475,264,11,8],[302,456,397,477,9,8.8],[369,548,404,598,6,9.6],
    [422,602,497,617,9,8.2],[534,590,596,530,11,7.2],[-531,411,-409,444,13,8.2],
    [-342,456,-223,487,13,7.4],[-379,422,-246,451,12,7.3],[-544,522,-319,535,26,7.6]]){
    for(let j=0;j<n;j++){
      const t=(j+.5)/n;const x0=x+(x2-x)*t,z0=z+(z2-z)*t;
      if(available(x0,z0,1))tree(x0,z0,h*(.84+rand()*.34),true,'avenue');
    }
  }
  for(const {p,w,kind} of site.roads) {
    if(kind==='bridge'||kind==='city')continue;
    for(let i=1;i<p.length;i++){
      const u=p[i-1],v=p[i],len=distance(u,v),a=Math.atan2(v[1]-u[1],v[0]-u[0]);
      if(len<8)continue;
      const place=around(u[0],u[1],a);
      for(let j=4;j<len-1;j+=kind==='walk'?11.5:8.2){
        for(let sign of [-1,1]){
          const [x,z]=place(j,sign*(w/2+(kind==='walk'?3.8:5.3)));
          if(Math.abs(x)<50&&z>73&&z<223)continue;
          if(x>20&&x<238&&z>237&&z<351||x< -144&&x> -361&&z< -67)continue;
          if(rand()<.84&&available(x,z,2))tree(x,z,5.8+rand()*4.6,false,'avenue');
        }
      }
    }
  }
  // Vary canopy size and density, keeping roofs, courts and circulation clear.
  for(let i=0;i<16800;i++){
    const x=-555+rand()*1194,z=-231+rand()*871;
    if(Math.abs(x)<49&&z>69&&z<228||Math.abs(x)<17&&z>369&&z<620)continue;
    if(x>12&&x<244&&z>233&&z<361||x< -146&&x> -364&&z< -61||x>90&&x<140&&z>440&&z<495)continue;
    if(x>354&&x<410&&z>406&&z<470||x>2&&x<220&&z>435&&z<445||x< -508&&z>245&&z<323)continue;
    const woods=z>336||(x>205&&z>170)||x< -383;
    if(!woods&&rand()>.56)continue;
    tree(x,z,(woods?6.9:4.9)+rand()*6.8);
  }
  for(let [x,z,h,kind] of treePts){
    const conifer=kind==='spire'||(kind==='mixed'&&rand()<.13);
    const radius=h*(conifer?.19:kind==='avenue'?.385:.324+.162*rand());
    const clear=pathDistance(site.edges,x,z,10);
    const r=Math.min(radius,Math.max(.65,(clear-.88)/(conifer?1.1:1.45)));
    const color=conifer?(rand()<.6?'#417d61':'#53884d'):foliage[Math.floor(rand()*foliage.length)];
    const autumn=kind==='mixed'&&rand()<.055;
    const c=autumn?['#ddb450','#d7964a','#c87545','#e59f6b'][Math.floor(rand()*4)]:color;
    // Contact shading remains when hardware shadow mapping is disabled.
    for(let i=1;i<5;i++)circle(x+.24*i,z-.19*i,r*(.65+i*.23),'rgba(35,81,51,.103)');
    k.cyl(x,z,h*.021,h*.64,0,bark,'trunk');
    if(conifer){
      k.add('pine',x,h*.55,z,r,h*.64,r,c,rand()*PI);
      k.add('pine',x,h*.77,z,r*.73,h*.55,r*.8,shade(c,1.14),rand()*PI);
    } else {
      k.add('leaves',x,h*.695,z,r,h*(kind==='round'?.32:.392),r*.956,c,rand()*PI);
      if(h>6.1){
        const a=rand()*PI*2;
        for(let l=0;l<2;l++){
          k.add('leaves2',x+r*.56*Math.cos(a+3*l),h*(.64+rand()*.18),z+r*.58*Math.sin(a+3*l),r*.72,h*.25,r*.66,shade(c,.86+.51*rand()),rand()*PI,.2);
        }
      }
    }
  }
  // Small clipped hedges and shrub islands around the reading plaza.
  for(let sign of [-1,1]){
    for(const z of [105,173]){
      k.detail(sign*45,z,1.2,41,1.08,.08,'#638f36');
      for(let i=0;i<6;i++)k.add('leaves',sign*37,1.25,z-18+i*7,1.64,1.14,1.66,'#70983e');
    }
    k.detail(sign*11.7,497,1.25,55,.12,.05,'#828575');
    for(let i=0;i<13;i++)k.add('leaves',sign*15.6,1.5,461.1+i*6.23,2.17,1.62,2.22,i%3===0?'#629048':'#8bb256');
  }
  for(let j=0;j<16;j++){
    const a=j*PI/8;k.add('leaves',-164+15.7*Math.cos(a),1.31,364+15.7*Math.sin(a),1.72,1.19,1.83,'#79a445');
  }
  return treePts.length;
}
export function furnishings(k,site,g) {
  const r=randomFrom(991),{circle,rect}=painter(g.ctx);k.owner('');
  function lamp(x,z,angle,i){
    if(pathDistance(site.edges,x,z,2)<1.43)return;
    k.cyl(x,z,.091,5.2,0,'#677579','pipe');k.cyl(x,z,.18,.65,0,'#475e6b','pipe');
    const px=x+.74*Math.cos(angle),pz=z+.74*Math.sin(angle);
    k.pipe([x,5,z],[px,5.31,pz],.063,'#647680');
    k.add('lamp',px,5.32,pz,.21,.16,.24,'#fff7cf');
    if(i%3===0)k.detail(x,z+.17,.67,.15,1.5,2.84,'#2885a9',angle);
  }
  const details=randomFrom(2718);
  function person(x,z,a=0){
    const s=.89+r()*.16;
    const shirt=['#234778','#f8f2da','#ce614c','#e6ae31','#589eac','#ffffff'][Math.floor(r()*6)];
    if(Math.abs(x)<7&&Math.abs(z-177)<2.2)z+=3.6;
    const yaw=a+(details()>.5?PI:0)+(details()-.5)*.42,pt=around(x,z,yaw);
    const pos=(u,y,v)=>{const [px,pz]=pt(u*s,v*s);return [px,y*s,pz]};
    const stride=(details()-.5)*.58,denim=details()<.38?'#567696':'#30415a';
    const skin=details()<.7?'#ca9774':'#edbb92',hair=details()<.7?'#362a2c':'#51423f';
    k.add('coat',...pos(0,1.174,0),.16*s,.607*s,.248*s,shirt,yaw,0,-.035);
    k.add('figure',...pos(.018,1.625,0),.145*s,.174*s,.148*s,skin,yaw);
    k.add('figure',...pos(-.008,1.69,0),.161*s,.143*s,.16*s,hair,yaw);
    for(const side of [-1,1]){
      const d=side*stride,v=side*.10;
      const knee=pos(d*.48+.071,.51,v),ankle=pos(d,.11,v);
      k.beam(pos(0,.93,v),knee,.174*s,.158*s,denim);
      k.beam(knee,ankle,.136*s,.135*s,denim);
      k.detail(...pt((d+.036)*s,v*s),.25*s,.135*s,.12*s,0,'#f0ece2',yaw);
      const elbow=pos(-d*.67,1.124,v*2.63);
      k.pipe(pos(0,1.397,v*1.94),elbow,.074*s,shirt);
      k.pipe(elbow,pos(-d+.101,.868,v*2.61),.049*s,skin);
    }
    if(details()<.54)k.add('figure',...pos(-.18,1.23,0),.137*s,.296*s,.215*s,details()<.5?'#5b5351':'#243f61',yaw);
    circle(x+.17,z,.47,'rgba(45,70,79,.21)');
  }
  for(const {p,w,kind,name} of site.roads){
    if(kind==='bridge'||kind==='walk'||kind==='plaza')continue;
    for(let i=1;i<p.length;i++){
      const [x,z]=p[i-1],len=distance(p[i-1],p[i]),a=Math.atan2(p[i][1]-z,p[i][0]-x),pt=around(x,z,a);
      if(len<10)continue;
      for(let j=10;j<len-5;j+=28){
        if(kind!=='city'&&w>=7&&!(name==='晨曦路'&&z+j>418&&z+j<457)){
          for(let s of [-1,1])lamp(...pt(j,s*(w*.5+1.1)),a-s*PI/2,Math.round(j/28));
        }
      }
      if(kind==='city'||w<6)continue;
      for(let j=r()*9+4;j<len-5;j+=8+r()*27){
        if(r()>.62)continue;
        const dz=(r()<.5?-1:1)*(w*.5+(kind==='promenade'?-1.5:.88));
        person(...pt(j,dz),a);if(r()>.7)person(...pt(j+.85,dz+.73),a);
      }
    }
  }
  for(let i=0;i<29;i++)person((r()-.5)*13,76+r()*127,PI*.5);
  function car(x,z,a,i){
    const c=['#53738c','#eff2f7','#f7f8fa','#73858c','#bb483b','#f9f8f1','#475e7c','#e69c33'][i%8],pt=around(x,z,a);
    rect(x+.36,z-.38,5.3,2.35,'rgba(72,90,99,.34)',a,.32);
    k.detail(x,z,4.38,1.83,.78,.26,c,a);
    k.detail(x,z,2.83,1.63,.53,1.05,'#395362',a);
    k.detail(x,z,2.21,1.65,.16,1.54,c,a);
    for(let s of [-1,1])for(let t of [-1,1]){
      k.detail(...pt(s*1.41,t*.86),.63,.24,.53,.08,'#2e3d45',a);
      k.detail(...pt(s*2.2,t*.6),.069,.38,.18,.67,s>0?'#fff5c6':'#d45439',a);
    }
  }
  for(let j=0;j<16;j++){
    if(j%5!==1)car(-366+j*3.28,342,PI/2,j);
    if(j%7!==1)car(-228+j*3.78,256,PI/2,j+6);
    if(j%3!==0)car(210+j*3.34,203,PI/2,j+4);
  }
  for(let j=0;j<12;j++)car(295+j*23.8,674+Math.sin((j-4)*.21)*7.2+(j%2)*8,.083,j+3);
  car(-336,226,.035,4);car(-67,239,-.014,5);car(113,227,-.04,3);
  car(-147,166,-1.55,1);car(208,-29,1.57,0);
  for(const [x,z] of [[-29,134],[26,132],[-39,198],[39,198],[-37,99],[32,96]]){
    for(let j=0;j<4;j++)k.detail(x,z+j*.25,3,.2,.19,.6,'#a67850');
    k.detail(x,z,3,.19,.84,.3,'#8b6545');
    for(let i of [-1,1])k.detail(x+i*1.1,z+.3,.23,.64,.54,.07,'#505963');
  }
}
function inside(ring,x,z){
  let yes=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [x0,z0]=ring[i],[x1,z1]=ring[j];
    if((z0>z)!==(z1>z)&&x<(x1-x0)*(z-z0)/(z1-z0)+x0)yes=!yes;
  }
  return yes
}
export function city(k,site,g){
  const {rect}=painter(g.ctx),rng=randomFrom(755);
  k.owner('');
  const insideCampus=(x,z)=>inside(site.boundary,x,z)||inside(site.east,x,z);
  const onRiver=(x,z)=>site.river.some((p,i)=>{
    if(!i)return false;
    const [px,pz]=site.river[i-1],dx=p[0]-px,dz=p[1]-pz;
    const t=Math.max(0,Math.min(1,((x-px)*dx+(z-pz)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-px-t*dx,z-pz-t*dz)<57;
  });
  for(let i=-19;i<=19;i++)for(let j=-15;j<=17;j++){
    let bx=i*99,bz=j*90;
    const sparse=bz<-224||bx>390||bz>640;
    const tall=rng()>.7;
    for(let ix=-1;ix<=1;ix++){
      const x=bx+ix*26+rng()*2,z=bz+5+rng()*7;
      if(x>-620&&x<721&&z>-337&&z<738&&(x<350||z>33||x<535))continue;
      if(z>490&&z<748||z>605&&x>0&&x<240||onRiver(x,z))continue;
      if(x>370&&x<698&&z<90&&z>-335&&rng()<.85)continue;
      if(insideCampus(x,z)||rng()<(sparse?.34:.10))continue;
      const w=14+rng()*8,d=32+rng()*30;
      let h=(tall?25:9)+rng()*(tall?41:21);
      if(z>450||Math.abs(x)<610&&z>-324)h*=.52;
      const c=['#e5edef','#f0f3f3','#f3f6f5','#e6edec','#eef3f1'][Math.floor(rng()*5)];
      k.box(x,z,w,d,h,0,c,0,'city');
      if(h>29)k.box(x,z,w*.72,d*.7,1.8,h,c,0,'city');
      rect(x+1,z-1,w+5,d+5,'rgba(152,170,185,.25)',0,3);
    }
  }
  // Soft context to the south is for orientation only.
  for(let j=0;j<5;j++)for(let i=0;i<4;i++){
    let x=-594-j*35,z=-49+i*84;
    if(x>-617&&z<60)continue;
    k.box(x,z,18,62,15+rng()*12,0,'#e4eae7',.045,'city');
  }
}

