import * as T from 'three';
import {reference} from './geo.js';
import {nightLights} from './lights.js';
import {skyDome,pavement} from './atmosphere.js';
import {probes} from './reflections.js';
import envMaps from 'campus:reflections';
import {installStudio,tintStudio} from './studio.js';
import {installForest} from './forest.js';
import {solar,wuhanDate} from './sun.js';
import site from './site.json' with {type:'json'};
import {Kit,clamp,makeCanvas,planeAt,randomFrom} from './geometry.js';
import {Architecture} from './buildings.js';
import {bridges,culture,sportsBuildings} from './landmarks.js';
import {ground,groundMeshes,extent,painter} from './ground.js';
import {plant,furnishings,city} from './landscape.js';
import {places,byId} from './places.js';
export {site};
export const NORTH=reference(site).north;
const PI=Math.PI;
const rgba=(n,a)=>'rgba('+[(n>>16)&255,(n>>8)&255,n&255,a].join(',')+')';
function onPlane(point,p){
  const x=point[0]-p.x,z=point[1]-p.z;
  return [p.ox+(x*Math.cos(p.yaw)-z*Math.sin(p.yaw))*p.scale,
        p.oy+(x*Math.sin(p.yaw)+z*Math.cos(p.yaw))*p.scale];
}
const smooth=t=>t*t*(3-2*t);
const betweenAngle=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
function fitHome(width,height) {
  const tall=width<730;
  return {x:-4,z:251,y:6,framing:1,range:tall?Math.min(2900,Math.max(1160,920*height/width)):Math.max(1030,1470*height/width),
    yaw:-.41,pitch:.685};
}
function buildScene(scene,invalidate) {
  const kit=new Kit(scene);
  kit.probes=probes(envMaps,invalidate);
  kit.refreshDetails=()=>tintStudio(kit);
  const arch=new Architecture(kit);
  arch.build(site);
  bridges(kit,site);culture(kit);sportsBuildings(kit,arch);
  const g=ground(kit,site);
  city(kit,site,g);
  const trees=plant(kit,g,site);
  furnishings(kit,site,g);
  kit.compile();
  installStudio(kit);
  pavement(groundMeshes(scene,g.canvas).material);
  const bed=new T.Mesh(new T.PlaneGeometry(9600,9600),new T.MeshLambertMaterial({color:0xe4ecee}));
  bed.rotation.x=-PI/2;bed.position.y=-.07;bed.receiveShadow=true;scene.add(bed);
  return {kit,canvas:g.canvas,treePts:g.land.treePts,trees};
}
const cameraFov=32.5;
export class CampusView {
  constructor(element,events={}) {
    this.el=element;this.events=events;this.anchor=[0,0];this.keyState=new Set();
    this.motion=matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.orbit=false;this.planar=false;this.pointers=new Map();this.need=true;this.tween=null;this.last=0;
    this.active='';this.hover='';this.day=true;this.path=[];this.routes=[];this.labelsOn=true;
    this.buildingColors={};this.quality=true;this.clockTime=10.5;
    this.canvas=element.querySelector('canvas.webgl');
    this.mapCanvas=element.querySelector('canvas.flat');
    this.ctx=this.mapCanvas.getContext('2d');
    this.scene=new T.Scene();
    this.camera=new T.PerspectiveCamera(cameraFov,1,1,6500);
    this.ray=new T.Raycaster();
    this.vector=new T.Vector3();
    this.renderer=null;
    try{
      const canvas=this.canvas;
      const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
      if(!gl)throw new Error('WebGL 2 unavailable');
      this.renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false});
      this.renderer.shadowMap.enabled=true;
      this.renderer.shadowMap.type=T.PCFSoftShadowMap;
      this.renderer.shadowMap.autoUpdate=false;
      this.renderer.shadowMap.needsUpdate=true;
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();this.handleLoss();
      });
    }catch(e){console.info('使用平面视图',e.message);this.renderer=null;this.planar=true}
    this.scene.fog=new T.Fog(0xeaf4fb,1000,2000);
    this.scene.background=new T.Color(0xeaf4fb);
    this.sky=skyDome();this.scene.add(this.sky);this.street=null;
    this.hemi=new T.HemisphereLight(0xf2f8ff,0xf2e3ce,1.92);
    const sun=new T.DirectionalLight(0xffefd1,2.03);this.sun=sun;
    this.scene.add(this.hemi,sun,sun.target);
    Object.assign(sun.shadow.camera,{left:-780,right:780,bottom:-710,top:710,near:70,far:3000});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(this.isSmall()?2048:4096,this.isSmall()?2048:4096);
    sun.shadow.normalBias=.29;sun.shadow.bias=-.00012;sun.shadow.radius=2;sun.castShadow=true;
    this.model=buildScene(this.scene,()=>this.invalidate());
    this.kit=this.model.kit;
    this.sky.material.uniforms.skyImage=this.kit.probes.field;
    this.sky.material.uniforms.skyDusk=this.kit.probes.fieldDusk;
    this.night=nightLights(this.kit);this.scene.add(this.night);
    this.solarDate=wuhanDate();
    this.park=this.kit.meshes.filter(m=>['leaves','leaves2','pine','trunk'].includes(m.name));
    this.treesOn=true;this.contextOn=true;
    installForest(this,envMaps.trees);
    this.routeGroup=new T.Group();this.scene.add(this.routeGroup);
    this.flatBase=null;
    this.resize();
    this.pose=this.homePose();
    this.setLighting(10.5);
    this.bindInputs();
    this.reframe(true);
    this.resizeObserver=new ResizeObserver(()=>{this.resize();this.invalidate()});
    this.resizeObserver.observe(this.el);
    document.addEventListener('visibilitychange',()=>{this.last=0;this.keyState.clear();this.invalidate()});
    this.drawFrame=this.frame.bind(this);this.invalidate()
  }
  handleLoss(){
    if(this.street)this.streetMode(false);
    this.renderer=null;this.planar=true;this.stop();this.resize();this.home(0);this.events.fallback?.();this.invalidate()
  }
  isSmall(){return this.el.clientWidth<=760}
  resize(){
    const w=this.el.clientWidth||1,h=this.el.clientHeight||1;
    this.width=w;this.height=h;
    this.camera.aspect=w/h;
    const ratio=Math.min(2,Math.max(1,window.devicePixelRatio),Math.sqrt(3900000/(w*h)));
    this.dpr=ratio;
    if(this.renderer){this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false)}
    this.mapCanvas.width=Math.floor(w*ratio);this.mapCanvas.height=Math.floor(h*ratio);
    this.mapCanvas.hidden=!this.planar;this.canvas.hidden=this.planar;
    if(this.pose&&this.isHome&&!this.tween)this.pose=this.homePose()
  }
  get bounds(){return this.events.padding?.()||[0,0,0,0]}
  homePose(){
    const [l,r,t,b]=this.bounds;
    const w=this.width-l-r,h=this.height-t-b;
    if(this.planar)return {x:27,z:225,framing:1,range:Math.min(4900,Math.max(1660*this.height/Math.max(250,h),2180*this.height/Math.max(295,w))),y:0,yaw:0,pitch:PI/2};
    return fitHome(w,this.height);
  }
  home(ms=800){this.fly(this.homePose(),ms);this.isHome=true}
  streetMode(enabled){
    if(enabled&&(!this.renderer||this.planar))return;
    if(enabled===!!this.street)return;
    this.stop();this.isHome=false;
    if(enabled){
      this.beforeStreet={...this.pose};
      this.street={x:0,y:3.65,z:0,pitch:0,yaw:0,turn:0,tilt:0,zoom:1};
      this.canvas.setAttribute('aria-label','沿路漫游，拖动或用方向键查看四周，滚轮缩放，空格键播放或暂停');
    }else{
      this.pose=this.beforeStreet;this.street=null;
      this.canvas.setAttribute('aria-label','三维校园模型，方向键移动，A 和 D 旋转，W 和 S 调整俯仰，加减号缩放')
    }
    this.routeGroup.visible=!enabled;this.sky.visible=enabled;
    this.invalidate()
  }
  faceAhead(){
    if(!this.street)return;
    Object.assign(this.street,{turn:0,tilt:0,zoom:1});this.invalidate();
  }
  streetPoint(point,returning=false){
    const eye=this.street;if(!eye)return;
    if(returning){
      const fade=this.motion?0:Math.exp(-Math.min(120,performance.now()-(eye.tick||0))*.0048);
      eye.turn=Math.atan2(Math.sin(eye.turn),Math.cos(eye.turn))*fade;eye.tilt*=fade;
    }
    Object.assign(eye,point);eye.tick=performance.now();this.invalidate()
  }
  lookAround(dx,dy){
    const eye=this.street;
    eye.turn+=dx*.0042/eye.zoom;
    eye.tilt=clamp(eye.tilt-dy*.0042/eye.zoom,-1.14,.68);
    this.invalidate()
  }
  setMode(flat,reset=false){
    if(!this.renderer&&!flat)return;
    if(this.planar===flat&&!reset)return;
    this.stop();this.planar=flat;this.resize();
    if(reset||this.isHome||!this.pose)this.home(0);
    else{
      this.pose={...this.pose,pitch:flat?PI/2:.72,y:0,framing:1,
        yaw:flat?0:.35,range:this.pose.range*(flat?1.06/this.pose.framing:.94)};
      this.invalidate()
    }
  }
  focus(id,ms=1000){
    const p=byId[id];if(!p)return;
    const [l,r,t,b]=this.bounds,w=this.width-l-r,h=this.height-t-b;
    const factor=Math.max(1,this.height/Math.max(248,h)*.9,this.height/Math.max(275,w)*1.18);
    // Keep the camera within the open corridor on narrow screens by widening
    // the field of view instead of backing through a neighbouring building.
    const framing=!this.planar&&p.range<55?1/Math.min(2.9,factor):1;
    const range=p.range*factor*framing*(this.planar?1.32:1);
    this.fly({x:p.p[0],z:p.p[1],range,framing,y:this.planar?0:p.h*.36,yaw:this.planar?this.pose.yaw:p.yaw,pitch:this.planar?PI/2:p.pitch},ms);
  }
  frameRoute(route,ms=870){
    if(!route?.length)return;
    const [l,r,t,b]=this.bounds,w=this.width-l-r,h=this.height-t-b;
    const xs=route.map(a=>a[0]),zs=route.map(a=>a[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    const range=Math.max(220,((x1-x0)*1.14+126)*this.height/Math.max(215,w)/.57,((z1-z0)*1.12+132)*this.height/Math.max(200,h)/.57);
    this.fly({x:(x0+x1)/2,z:(z0+z1)/2,range,framing:1,y:0,yaw:0,pitch:this.planar?PI/2:1.18},ms)
  }
  reframe(immediate=false){
    const [l,r,t,b]=this.bounds;
    this.anchorGoal=[(l-r)/2,(t-b)/2];
    if(immediate||this.motion)this.anchor=this.anchorGoal.slice();
    this.invalidate()
  }
  setOrbit(orbit){this.orbit=orbit;this.events.orbit?.(orbit);this.invalidate()}
  stop(){this.tween=null;this.setOrbit(false);this.keyState.clear()}
  fly(target,ms=900){
    this.tween=null;this.isHome=false;
    const current={...this.pose},to={...current,...target};
    to.yaw=betweenAngle(current.yaw,to.yaw);
    to.range=clamp(to.range,12,5400);
    if(ms===0||this.motion)this.pose=to;
    else this.tween={current,to,ms,time:performance.now(),lift:Math.min(345,.31*Math.hypot(to.x-current.x,to.z-current.z))};
    this.invalidate();
  }
  setLighting(hour,date=this.solarDate){
    this.clockTime=hour;this.solarDate=date;
    const pos=this.solar=solar(site,date,hour);
    const day=this.day=pos.altitude>0;
    this.night.visible=!day;
    const strength=day?Math.min(1,pos.direction[1]*1.7):0;
    const c=day?new T.Color(0xffd3a7).lerp(new T.Color(0xe3f2fc),Math.min(1,strength*2.1)):new T.Color(0x142c51);
    this.scene.background.copy(c);this.scene.fog.color.copy(c);
    this.hemi.color.set(day?0xf0f7ff:0x829dd6);
    this.hemi.groundColor.set(day?0xe1dfd4:0x364e88);
    this.hemi.intensity=day?1.19+.31*strength:.64;
    this.sun.color.set(day?(strength<.4?0xffb073:0xfff0d7):0x6c8ad3);
    this.sun.intensity=day?1.6+1.45*strength:.58;
    this.sun.target.position.set(-15,0,192);
    const direction=day?new T.Vector3(...pos.direction):new T.Vector3(-.95,1.45,.42).normalize();
    this.sun.position.copy(direction.multiplyScalar(1440)).add(this.sun.target.position);
    if(this.renderer)this.renderer.shadowMap.needsUpdate=true;
    this.kit.probes.light.value=day?.32+.68*strength:0;
    this.kit.setView({day});
    this.kit.meshes.forEach(m=>{if(m.name==='lamp')m.material.color.set(day?0xf5f3e6:0xffcb57)});
    this.invalidate()
  }
  setLayer(key,yes){
    if(key==='trees'){this.treesOn=yes;this.park.forEach(m=>m.visible=yes);this.flatBase=null}
    if(key==='context'){this.contextOn=yes;this.kit.meshes.find(m=>m.name==='city').visible=yes}
    if(key==='shadow'&&this.renderer){this.sun.castShadow=yes;this.renderer.shadowMap.enabled=yes}
    if(key==='labels')this.labelsOn=yes;
    if(this.renderer)this.renderer.shadowMap.needsUpdate=true;
    this.invalidate()
  }
  setSelection(active='',hover=''){
    if(this.hover===hover&&this.active===active)return;
    this.hover=hover;this.active=active;this.kit.setView({active,hover});this.invalidate();
  }
  colorBy(colors={}){this.buildingColors=colors;this.kit.setView({colors});this.invalidate()}
  cameraUpdate(){
    const eye=this.street;
    if(eye){
      const a=eye.yaw+eye.turn,t=clamp(eye.pitch+eye.tilt,-1.2,.79),r=12;
      this.pose={x:eye.x-r*Math.sin(a)*Math.cos(t),z:eye.z-r*Math.cos(a)*Math.cos(t),
        y:eye.y-r*Math.sin(t),yaw:a,pitch:t,range:r,framing:clamp(.815*this.width/this.height,.36,.54)*eye.zoom};
    }
    const p=this.pose,C=this.camera,r=p.range,t=p.pitch;
    this.proj={x:p.x,z:p.z,ox:this.width/2+this.anchor[0],oy:this.height/2+this.anchor[1],
      yaw:p.yaw,scale:p.framing*this.height/(2*Math.tan(cameraFov*PI/360)*r)};
    if(this.routeWidth)this.routeWidth.value=clamp(1.5/this.proj.scale,.275,4.8);
    if(this.planar)return;
    C.zoom=p.framing;C.near=Math.max(.24,r*.016);C.far=Math.max(3300,r+2830);
    C.position.set(p.x+r*Math.sin(p.yaw)*Math.cos(t),p.y+r*Math.sin(t),p.z+r*Math.cos(p.yaw)*Math.cos(t));
    C.lookAt(p.x,p.y,p.z);
    C.setViewOffset(this.width,this.height,eye?0:-this.anchor[0],eye?0:-this.anchor[1],this.width,this.height);
    C.updateMatrixWorld(true);
    this.scene.fog.near=Math.max(94,r-43);this.scene.fog.far=r+Math.max(775,r*.69);
    if(eye){
      this.sky.position.copy(C.position);
      const u=this.sky.material.uniforms;
      u.horizon.value.copy(this.scene.background);
      u.sun.value.fromArray(this.solar.direction);u.sunHeight.value=this.solar.direction[1];
    }
  }
  project(x,z,y=0){
    if(this.planar)return onPlane([x,z],this.proj);
    const vec=this.vector.set(x,y,z).project(this.camera);
    return vec.z>1||vec.z< -1?[-1000,-1000]:[(vec.x+1)*.5*this.width,(1-vec.y)*.5*this.height];
  }
  groundPoint(px,py,level=0){
    const p=this.proj;
    if(this.planar){
      const dx=(px-p.ox)/p.scale,dz=(py-p.oy)/p.scale;
      return [p.x+dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),p.z-dx*Math.sin(p.yaw)+dz*Math.cos(p.yaw)];
    }
    this.ray.setFromCamera({x:2*px/this.width-1,y:1-2*py/this.height},this.camera);
    const {origin,direction}=this.ray.ray;
    if(direction.y>-.02)return;
    const d=(level-origin.y)/direction.y;
    return [origin.x+d*direction.x,origin.z+d*direction.z];
  }
  getTarget(px,py){
    if(this.measuring||this.street)return '';
    if(!this.planar){
      this.ray.setFromCamera({x:2*px/this.width-1,y:1-2*py/this.height},this.camera);
      const hit=this.ray.intersectObjects(this.kit.targets,false)[0];
      if(hit&&hit.object.userData.owners[hit.instanceId])return hit.object.userData.owners[hit.instanceId];
    }
    const v=this.groundPoint(px,py);if(!v)return '';
    const [x,z]=v;
    for(const f of this.kit.bases){
      if(!f.id)continue;
      const a=Math.cos(f.a),b=Math.sin(f.a),dx=x-f.x,dz=z-f.z;
      if(Math.abs(a*dx+b*dz)<f.w/2+1&&Math.abs(-b*dx+a*dz)<f.d/2+1)return f.id;
    }
    if(x>49&&x<230&&z>242&&z<348)return 'track';
    if(x> -349&&x< -158&&z> -212&&z< -108)return 'westtrack';
    if(z>73-7&&z<73+7&&x> -379&&x<212)return 'walk';
    if(Math.abs(x)<48&&z>66&&z<219)return 'square';
    if(Math.abs(x)<15&&z>565&&z<610)return 'he';
    let best='',limit=16;
    for(const p of places){
      const d=Math.hypot(p.p[0]-x,p.p[1]-z);
      if(d<limit){best=p.id;limit=d}
    }
    return best;
  }
  makeFlat(){
    const c=makeCanvas(this.model.canvas.width,this.model.canvas.height),ctx=c.getContext('2d');
    ctx.drawImage(this.model.canvas,0,0);ctx.scale(2,2);ctx.translate(-extent.x,-extent.z);
    const {rect,circle}=painter(ctx);
    if(this.treesOn)for(const [x,z,h] of this.model.treePts){
      circle(x,z,h*.34,h%2<1?'#6ea05a':'#87b366');
    }
    for(const f of this.kit.bases){
      rect(f.x+.9,f.z+1.3,f.w+1,f.d+1,'#a8b5bc',f.a,1);
      rect(f.x,f.z,f.w,f.d,'#eaf0f2',f.a,1);
      rect(f.x,f.z,Math.max(.2,f.w-2),Math.max(.2,f.d-2),'#d2dde4',f.a,1);
    }
    this.flatBase=c
  }
  drawFlat(){
    if(!this.flatBase)this.makeFlat();
    const c=this.ctx,p=this.proj,{rect,circle,line}=painter(c);
    c.save();c.scale(this.dpr,this.dpr);c.fillStyle='#e5edee';c.fillRect(0,0,this.width,this.height);
    c.translate(p.ox,p.oy);c.scale(p.scale,p.scale);c.rotate(p.yaw);c.translate(-p.x,-p.z);
    c.drawImage(this.flatBase,extent.x,extent.z,extent.w,extent.d);
    circle(-164,364,11.8,'#c9cecb');circle(-164,364,10.2,'#62c1cf');
    circle(-164,364,5.6,'#b8ebed');circle(-164,364,3.6,'#62c1cf');
    for(const f of this.kit.bases){
      if(!f.id)continue;
      const color=this.buildingColors[f.id];
      if(color||this.active===f.id||this.hover===f.id)rect(f.x,f.z,f.w,f.d,color?rgba(color,.84):'rgba(39,109,249,.76)',f.a);
    }
    for(const [id,x,z,w,d] of [['track',139,295,190,103],['westtrack',-253,-161,190,103],['walk',-84,72,580,11],['gate',-2,611,31,3]]){
      if(this.active===id||this.hover===id)rect(x,z,w,d,'rgba(27,110,245,.22)');
    }
    if(this.path.length){
      const th=clamp(5/p.scale,.88,9);
      line(this.path,th*1.68,'#fff');line(this.path,th,'#1866fa')
    }
    c.restore();
  }
  setRoute(points=[]){
    this.path=points;
    for(const obj of [...this.routeGroup.children]){
      obj.geometry.dispose();obj.material.dispose();this.routeGroup.remove(obj)
    }
    if(points.length>=2){
      const width=this.routeWidth={value:1};
      for(let i=0;i<2;i++){
        const ps=points.map(([x,z])=>new T.Vector3(x,i===1?1.9:1.7,z));
        const curve=new T.CurvePath();
        for(let j=1;j<ps.length;j++)if(ps[j].distanceTo(ps[j-1])>.01)curve.add(new T.LineCurve3(ps[j-1],ps[j]));
        if(!curve.curves.length)continue;
        const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.max(48,Math.ceil(curve.getLength()/1.17)),i===1?1.85:2.8,7,false),
          new T.MeshBasicMaterial({color:i===1?0x1760fc:0xffffff,depthTest:false,depthWrite:false,fog:false,transparent:true,opacity:i?.99:.9}));
        mesh.material.onBeforeCompile=shader=>{
          shader.uniforms.uWidth=width;
          shader.vertexShader='uniform float uWidth;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            'vec3 transformed = position + normal * (uWidth - 1.) * '+(i?1.85:2.8)+';')
        };
        mesh.material.customProgramCacheKey=()=>'path'+i;
        mesh.renderOrder=11+i;this.routeGroup.add(mesh)
      }
    }
    this.invalidate()
  }
  frame(now){
    this.queued=false;if(document.hidden)return;
    const dt=Math.min(.065,this.last?(now-this.last)/1000:.017);this.last=now;
    this.need=false;
    if(this.tween){
      const {current,to,ms,time,lift}=this.tween,t=clamp((now-time)/ms,0,1),v=smooth(t);
      for(const k of Object.keys(to))this.pose[k]=current[k]+(to[k]-current[k])*v;
      if(!this.planar)this.pose.range+=Math.sin(PI*v)*lift;
      if(t>=1)this.tween=null;else this.need=true;
    }else if(this.orbit){this.pose.yaw+=dt*.127;this.isHome=false;this.need=true}
    if(this.keyState.size){this.keys(dt);this.need=true}
    for(let i=0;i<2;i++){
      const d=this.anchorGoal[i]-this.anchor[i];
      if(Math.abs(d)>.43){this.anchor[i]+=d*(1-Math.exp(-dt*14));this.need=true}
      else this.anchor[i]=this.anchorGoal[i]
    }
    this.cameraUpdate();
    if(this.planar)this.drawFlat();
    else this.renderer.render(this.scene,this.camera);
    this.events.draw?.(this);
    if(this.need)this.invalidate()
  }
  invalidate(){
    if(this.drawFrame&&!this.queued){this.queued=true;requestAnimationFrame(this.drawFrame)}
  }
  manual(){
    this.isHome=false;this.tween=null;if(this.orbit)this.setOrbit(false);
    this.events.manual?.();
  }
  zoom(f,px,py){
    this.manual();
    if(this.street){this.street.zoom=clamp(this.street.zoom/f,.77,2.4);this.invalidate();return}
    const p=this.pose,anchor=px==null?null:this.groundPoint(px,py,0),r=p.range;
    p.range=clamp(r*f,this.planar?20:12,Math.max(2680,this.homePose().range*1.2));
    if(anchor){const t=clamp(1-p.range/r,-.3,.35);p.x+=(anchor[0]-p.x)*t;p.z+=(anchor[1]-p.z)*t}
    if(p.range>265)p.y*=.72;
    this.restrict();this.invalidate()
  }
  pan(dx,dy){
    const p=this.pose;
    const r=1/this.proj.scale;
    const u=-dx*r,v=-dy*r/Math.max(.26,Math.sin(p.pitch));
    p.x+=u*Math.cos(p.yaw)+v*Math.sin(p.yaw);
    p.z+=-u*Math.sin(p.yaw)+v*Math.cos(p.yaw);this.restrict();
  }
  restrict(){
    const p=this.pose;
    p.x=clamp(p.x,-615,676);p.z=clamp(p.z,-285,688);
    p.pitch=this.planar?PI/2:clamp(p.pitch,.145,1.533);
    if(Math.abs(p.yaw)>PI*3)p.yaw%=2*PI;
  }
  keys(dt){
    const move=dt*500;
    if(this.street){
      for(const key of this.keyState){
        if(key==='ArrowLeft'||key==='a')this.lookAround(move*.55,0);
        if(key==='ArrowRight'||key==='d')this.lookAround(-move*.55,0);
        if(key==='ArrowUp'||key==='w')this.lookAround(0,move*.48);
        if(key==='ArrowDown'||key==='s')this.lookAround(0,-move*.48);
        if(key==='='||key==='+')this.zoom(1-dt*1.08);
        if(key==='-')this.zoom(1+dt*1.08);
      }
      return
    }
    for(const key of this.keyState){
      if(key==='ArrowLeft')this.pan(move,0);if(key==='ArrowRight')this.pan(-move,0);
      if(key==='ArrowUp')this.pan(0,move);if(key==='ArrowDown')this.pan(0,-move);
      if(key==='a')this.pose.yaw+=dt;
      if(key==='d')this.pose.yaw-=dt;
      if(key==='w')this.pose.pitch+=dt*.71;
      if(key==='s')this.pose.pitch-=dt*.71;
      if(key==='='||key==='+')this.zoom(1-dt*1.08);
      if(key==='-')this.zoom(1+dt*1.08);
    }
    this.restrict()
  }
  bindInputs(){
    for(const c of [this.canvas,this.mapCanvas]){
      const local=e=>{const b=c.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
      c.addEventListener('contextmenu',e=>e.preventDefault());
      c.addEventListener('keydown',e=>{
        if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','=','+','-','a','w','s','d'].includes(e.key)){
          e.preventDefault();this.manual();this.keyState.add(e.key);this.invalidate();
        }
      });
      c.addEventListener('keyup',e=>this.keyState.delete(e.key));
      c.addEventListener('blur',()=>this.keyState.clear());
      c.addEventListener('pointerdown',e=>{
        if(e.button>2)return;
        this.manual();const [x,y]=local(e);this.pointers.set(e.pointerId,[x,y]);
        if(this.pointers.size===1){this.lastTap=[x,y];this.rotating=e.button!==0||e.shiftKey;this.dragging=false}
        else this.dragging=true;
        c.setPointerCapture(e.pointerId);c.classList.add('grabbing');
      });
      c.addEventListener('pointermove',e=>{
        const [x,y]=local(e),prev=this.pointers.get(e.pointerId);
        if(!prev){
          if(e.pointerType!=='mouse'||this.tween||this.orbit||this.street)return;
          if(this.hoverFrame)cancelAnimationFrame(this.hoverFrame);
          this.hoverFrame=requestAnimationFrame(()=>{
            if(this.pointers.size)return;
            const id=this.getTarget(x,y);c.classList.toggle('clickable',!!id);
            this.events.hover?.(id,x,y)
          });
          return;
        }
        const dx=x-prev[0],dy=y-prev[1];
        this.pointers.set(e.pointerId,[x,y]);
        if(!this.dragging&&Math.hypot(x-this.lastTap[0],y-this.lastTap[1])<4.2)return;
        this.dragging=true;this.events.hover?.('');
        if(this.pointers.size>1){
          const [xx,yy]=[...this.pointers].find(([id])=>id!==e.pointerId)[1];
          const before=Math.hypot(xx-prev[0],yy-prev[1]),after=Math.hypot(xx-x,yy-y);
          if(before>10&&after>10){
            this.zoom(before/after);
            if(this.street)return;
            const a0=Math.atan2(yy-prev[1],xx-prev[0]),a1=Math.atan2(yy-y,xx-x);
            this.pose.yaw+=Math.atan2(Math.sin(a1-a0),Math.cos(a1-a0));
            if(!this.planar)this.pose.pitch+=dy*.0028;
          }
        }else if(this.street){this.lookAround(dx,-dy);return}
        else if(this.rotating){
          this.pose.yaw-=dx*.006;this.pose.pitch+=dy*.005;
        }else this.pan(dx,dy);
        this.restrict();this.invalidate();
      });
      const end=e=>{
        if(!this.pointers.has(e.pointerId))return;
        const [x,y]=local(e);this.pointers.delete(e.pointerId);
        if(this.pointers.size===0){
          c.classList.remove('grabbing');
          if(e.type==='pointerup'&&e.button===0&&!this.dragging&&this.lastTap&&Math.hypot(x-this.lastTap[0],y-this.lastTap[1])<6){
            this.events.pick?.(this.getTarget(x,y),x,y);
          }
        }
      };
      c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);c.addEventListener('lostpointercapture',end);
      c.addEventListener('pointerleave',()=>{if(this.hoverFrame)cancelAnimationFrame(this.hoverFrame);this.events.hover?.('')});
      c.addEventListener('wheel',e=>{e.preventDefault();this.zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.034:.00165),-.54,.54)),...local(e))},{passive:false});
    }
  }
  snapshot(description=''){
    this.cameraUpdate();if(this.planar)this.drawFlat();else this.renderer.render(this.scene,this.camera);
    const img=this.planar?this.mapCanvas:this.canvas;
    const c=makeCanvas(img.width,img.height),ctx=c.getContext('2d');
    ctx.drawImage(img,0,0);
    const unit=this.dpr;
    ctx.font='500 '+Math.round(12*unit)+'px Arial';
    const caption='HBUT  ·  校园示意模型    © OpenStreetMap contributors  |  www.openstreetmap.org/copyright';
    const small=c.width<ctx.measureText(caption).width+22*unit;
    const lines=small?['HBUT · 校园示意模型    © OpenStreetMap contributors','www.openstreetmap.org/copyright']:[caption];
    const width=Math.min(c.width,Math.max(...lines.map(t=>ctx.measureText(t).width))+22*unit);
    ctx.fillStyle='#ffffffdf';ctx.fillRect(0,c.height-(12+17*lines.length)*unit,width,(13+17*lines.length)*unit);
    ctx.fillStyle='#28415b';
    lines.forEach((line,i)=>ctx.fillText(line,10*unit,c.height-(9+17*(lines.length-i-1))*unit,c.width-20*unit));
    if(description){
      ctx.font='600 '+Math.round(14*unit)+'px "Microsoft YaHei",sans-serif';
      ctx.fillStyle='#132946e6';ctx.fillRect(12*unit,12*unit,Math.min(c.width-24*unit,ctx.measureText(description).width+24*unit),34*unit);
      ctx.fillStyle='#ffffff';ctx.fillText(description,24*unit,34*unit,c.width-48*unit)
    }
    return c
  }
}

