import * as THREE from 'three';
import {bindProbe,envSource} from './reflections.js';

export function randomFrom(seed=1952){
  let value=seed>>>0;
  return ()=>{value=(Math.imul(1664525,value)+1013904223)>>>0;return value/4294967296};
}
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const distance=([x,z],[a,b])=>Math.hypot(x-a,z-b);
export const turn=(x,z,a)=>[x*Math.cos(a)-z*Math.sin(a),x*Math.sin(a)+z*Math.cos(a)];
export function around(x,z,angle=0) {
  let c=Math.cos(angle),s=Math.sin(angle);
  return (dx,dz)=>[x+c*dx-s*dz,z+c*dz+s*dx];
}
export function makeCanvas(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas;
}
export function texture(canvas,aniso=4) {
  const t=new THREE.CanvasTexture(canvas);
  t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t;
}
export function planeAt(scene,canvas,x,z,w,d,y=0,rotation=0){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshLambertMaterial({map:texture(canvas,8)}));
  mesh.rotation.order='YXZ';mesh.rotation.set(-Math.PI/2,-rotation,0);
  mesh.position.set(x,y,z);mesh.receiveShadow=true;scene.add(mesh);return mesh;
}
const palette=new Map();
const readColor=c=>{
  if(typeof c==='object')return c;
  if(!palette.has(c))palette.set(c,new THREE.Color(c));
  return palette.get(c);
};
const shade=(c,k)=>readColor(c).clone().multiplyScalar(k);
const vY=new THREE.Vector3(0,1,0);
const FORWARD=new THREE.Vector3(0,0,1);

function crownGeo(level,seed){
  const g=new THREE.IcosahedronGeometry(1,level),pos=g.attributes.position,col=[];
  const rand=randomFrom(seed),mp=new Map();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const id=[x,y,z].map(n=>Math.round(n*1000)).join();
    if(!mp.has(id))mp.set(id,.87+.25*rand());
    const h=mp.get(id);pos.setXYZ(i,x*h,y*h,z*h);
    const k=(.85+.34*y)*(.94+.12*rand());
    col.push(k,k,k*.98);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  for(let i=0;i<pos.count;i++){
    const n=g.attributes.normal;
    const v=new THREE.Vector3().fromBufferAttribute(pos,i).normalize();
    v.lerp(new THREE.Vector3().fromBufferAttribute(n,i),.55).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
const mat=opts=>new THREE.MeshLambertMaterial(opts);
const unitBox=()=>new THREE.BoxGeometry(1,1,1);
const libraries={
  mass:()=>[unitBox(),mat(),true,true],
  detail:()=>[unitBox(),mat(),false,true],
  pane:()=>[new THREE.PlaneGeometry(1,1),mat(),false,true],
  lit:()=>[new THREE.PlaneGeometry(1,1),mat(),false,true],
  roof:()=>[unitBox(),mat(),true,true],
  cap:()=>[new THREE.CylinderGeometry(1,1,1,32),mat(),true,true],
  pipe:()=>[new THREE.CylinderGeometry(1,1,1,7),mat(),false,true],
  trunk:()=>[new THREE.CylinderGeometry(1,1,1,7),mat(),false,true],
  figure:()=>[new THREE.IcosahedronGeometry(1,0),mat(),false,true],
  coat:()=>[new THREE.CylinderGeometry(.98,.88,1,7),mat(),true,true],
  canopy:()=>[new THREE.CylinderGeometry(.04,1,1,6),mat(),true,true],
  city:()=>[unitBox(),mat(),false,true],
  leaves:()=>[crownGeo(1,24),mat({vertexColors:true}),true,true],
  leaves2:()=>[crownGeo(0,830),mat({vertexColors:true}),true,true],
  pine:()=>[new THREE.CylinderGeometry(.04,1,1,8),mat(),true,true],
  lamp:()=>[new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:0xffefae}),false,false],
  seats:()=>[unitBox(),mat(),false,true],
};
// Dimensioned facade shaders give glazing, masonry joints, and roof edges
// different responses without individual texture files or more draw calls.
function finish(mat,kind,probes) {
  const glass=kind==='pane'||kind==='lit';
  if(!glass&&kind!=='mass'&&kind!=='roof')return;
  mat.customProgramCacheKey=()=>kind;
  mat.onBeforeCompile=shader=>{
    const vars='varying vec2 vLocal; varying vec3 vDims; varying vec3 vSite;\n';
    shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vLocal=uv;
       vSite=(instanceMatrix*vec4(position,1.)).xyz;
       vDims=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    `);
    const expression=glass?`
      vec2 windowEdge=min(vLocal,1.0-vLocal);
      float panel=1.0-smoothstep(.012,.016+fwidth(vLocal.y),abs(vLocal.y-.72));
      float edge=smoothstep(.005,.055,min(windowEdge.x,windowEdge.y));
      float reflection=.08*sin(vSite.x*.118+vSite.z*.081+vSite.y*.15)+.08*sin(vSite.x*.36+vSite.z*.44);
      diffuseColor.rgb *= (.73+.47*vLocal.y+reflection)*(.66+.34*edge)*(1.-panel*.39);
      diffuseColor.rgb+=vec3(.006,.014,.026)*smoothstep(6.,22.,vSite.y);
    `:kind==='roof'?`
      vec2 q=vLocal*vDims.xz;
      vec2 seam=abs(fract(q/2.5)-.5)/max(fwidth(q/2.5),vec2(.001));
      vec2 edge=min(vLocal,1.0-vLocal)*vDims.xz;
      float ao=smoothstep(.0,1.35,min(edge.x,edge.y));
      float width=1.-smoothstep(.0,.69,min(seam.x,seam.y));
      diffuseColor.rgb*=.81+.19*ao-width*.075;
    `:`
      float baseShade=0.68+.32*smoothstep(.0,7.5,vSite.y);
      vec2 q=vec2((vSite.x+vSite.z)*.78,vSite.y*1.03);
      vec2 seam=abs(fract(q)-.5)/max(fwidth(q),vec2(.001));
      float detail=1.-smoothstep(.0,.58,min(seam.x,seam.y));
      float fade=1.-smoothstep(.19,.73,max(fwidth(q.x),fwidth(q.y)));
      diffuseColor.rgb*=baseShade-detail*fade*.14;
    `;
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n'+expression);
    if(glass&&probes){
      bindProbe(shader,probes,'field');
      shader.fragmentShader=envSource+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 gaze=normalize(vSite-cameraPosition);
        vec3 reflected=reflect(gaze,n);
        reflected.y+=.164-.11*vLocal.y;
        float shine=1.-abs(dot(n,gaze));
        vec3 sky=reflectionMap(normalize(reflected),1.6);
        float cutout=smoothstep(.01,.075,min(windowEdge.x,windowEdge.y))*(1.-.72*panel);
        outgoingLight=mix(outgoingLight,sky*vec3(.71,.85,.94),max(.42,daylight)*(.36+.24*shine)*cutout);
        #include <opaque_fragment>
      `)
    }
  };
}
// All static parts of one kind use one instanced draw. A small parallel array
// preserves the owner of each instance for picking, telemetry and export.
export class Kit {
  constructor(scene) {
    this.scene=scene; this.random=randomFrom(1782); this.groups={};this.meshes=[];this.targets=[];
    this.key='';this.labels=[];this.bases=[];this.extra=[];this.colors={};
    this.dummy=new THREE.Object3D();this.day=true;this.active='';this.hover='';
  }
  owner(key){this.key=key}
  add(kind,x,y,z,w,h,d,c,angle=0,rx=0,rz=0){
    const obj=this.dummy;
    obj.position.set(x,y,z);
    if(typeof angle==='number')obj.rotation.set(rx,-angle,rz,'YXZ');
    else obj.quaternion.copy(angle);
    obj.scale.set(w,h,d);obj.updateMatrix();
    const g=this.groups[kind]??={matrices:[],colors:[],owners:[]};
    g.matrices.push(...obj.matrix.elements);
    g.colors.push(...readColor(c).toArray());
    g.owners.push(this.key);
  }
  box(x,z,w,d,h,base,c,a=0,kind='mass'){
    this.add(kind,x,base+h/2,z,w,h,d,c,a)
  }
  detail(x,z,w,d,h,b,c,a=0){this.box(x,z,w,d,h,b,c,a,'detail')}
  cyl(x,z,r,h,b,c,kind='cap'){this.add(kind,x,b+h/2,z,r,h,r,c)}
  pipe(u,v,r,c,kind='pipe') {
    const [x,y,z]=u,dir=new THREE.Vector3(v[0]-x,v[1]-y,v[2]-z),len=dir.length();
    if(len<.001)return;
    this.add(kind,(x+v[0])/2,(y+v[1])/2,(z+v[2])/2,r,len,r,c,
      new THREE.Quaternion().setFromUnitVectors(vY,dir.normalize()));
  }
  beam(u,v,width,thick,c,kind='detail'){
    const [x,y,z]=u; const dir=new THREE.Vector3(v[0]-x,v[1]-y,v[2]-z);
    const len=dir.length();if(len<.001)return;
    const q=new THREE.Quaternion().setFromUnitVectors(FORWARD,dir.normalize());
    this.add(kind,(x+v[0])/2,(y+v[1])/2,(z+v[2])/2,width,thick,len,c,q)
  }
  footprint(x,z,w,d,a=0,kind='stone'){
    this.bases.push({x,z,w,d,a,kind,id:this.key})
  }
  label(text,x,y,z,w,h,angle=0,fg='#2D4864',bg=null,font='"Microsoft YaHei",sans-serif',weight=700) {
    const cw=Math.max(128,Math.round(112*w/h)),cv=makeCanvas(Math.min(1600,cw),112);
    const ctx=cv.getContext('2d');if(bg){ctx.fillStyle=bg;ctx.fillRect(0,0,cv.width,112)}
    ctx.fillStyle=fg;ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font=weight+' 91px '+font;
    if(!bg){ctx.shadowColor='rgba(9,29,51,.48)';ctx.shadowOffsetX=1.5;ctx.shadowOffsetY=2;ctx.shadowBlur=3}
    ctx.fillText(text,cv.width/2,60,cv.width-5);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture(cv),transparent:true,depthWrite:false}));
    m.position.set(x,y,z);m.rotation.y=-angle;
    m.userData.owner=this.key;m.renderOrder=2;
    this.labels.push(m);this.scene.add(m)
  }
  compile(){
    for(const [kind,g] of Object.entries(this.groups)){
      const [geo,material,cast,receive]=libraries[kind]();
      finish(material,kind,this.probes);
      const mesh=new THREE.InstancedMesh(geo,material,g.owners.length);
      mesh.name=kind;mesh.instanceMatrix.array.set(g.matrices);
      mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(g.colors),3);
      mesh.userData.owners=g.owners;mesh.baseColors=mesh.instanceColor.array.slice();
      mesh.castShadow=cast;mesh.receiveShadow=receive;
      mesh.canSelect=g.owners.some(Boolean);
      if(mesh.canSelect&&['mass','roof','cap'].includes(kind))this.targets.push(mesh);
      mesh.computeBoundingSphere();
      this.meshes.push(mesh);this.scene.add(mesh);
    }
    this.groups={};
  }
  setView({active=this.active,hover=this.hover,day=this.day,colors=this.colors}={}){
    this.active=active;this.hover=hover;this.day=day;this.colors=colors;
    this.refreshDetails?.();
    const pick=new THREE.Color(0x398cff),hoverC=new THREE.Color(0x65c5ff);
    const warm=new THREE.Color(0xffce77);
    const scratch=new THREE.Color();
    for(const m of this.meshes){
      const glowing=!day&&m.name==='lit';
      if(m.name==='lit'){
        if(!m.dayMat)m.dayMat=m.material;
        if(!m.nightMat)m.nightMat=new THREE.MeshBasicMaterial();
        m.material=glowing?m.nightMat:m.dayMat;
      }
      if(!m.canSelect&&m.name!=='lit') continue;
      const a=m.instanceColor.array;
      const glass=m.name==='pane'||m.name==='lit';
      a.set(m.baseColors);
      for(let i=0;i<m.count;i++){
        const id=m.userData.owners[i];
        if(!glowing&&!id)continue;
        if(glowing){scratch.copy(warm).multiplyScalar(.46+(i*431%389)/778).toArray(a,3*i)}
        if(id&&colors[id]!=null){
          scratch.fromArray(a,3*i).lerp(readColor(colors[id]),glass?.48:.88).toArray(a,3*i)
        }else if(id&&(id===active||id===hover)){
          const big=m.name==='mass'||m.name==='roof';
          scratch.fromArray(a,3*i).lerp(id===active?pick:hoverC,big?(id===active?.13:.15):.07).toArray(a,3*i);
        }
      }
      m.instanceColor.needsUpdate=true;
    }
  }
}
export {shade};

