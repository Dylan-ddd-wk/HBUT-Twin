import * as T from 'three';
import {makeCanvas} from './geometry.js';

function glowMap(core){
  const c=makeCanvas(96,96),ctx=c.getContext('2d');
  const g=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [u,a] of core?[[0,1],[.09,.97],[.17,.55],[.36,.23],[.7,.05],[1,0]]:
    [[0,.92],[.14,.7],[.39,.38],[.69,.125],[1,0]]){
    g.addColorStop(u,'rgba(255,255,255,'+a+')');
  }
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return new T.CanvasTexture(c)
}
// A shared sprite texture and one instanced ground pass add pools of warm
// light at the actual model lamp positions, without hundreds of shadow maps.
export function nightLights(kit){
  const group=new T.Group();group.name='night-lights';group.visible=false;
  const matrix=new T.Matrix4(),pt=new T.Vector3(),tmp=new T.Object3D(),rgb=new T.Color();
  const centers=[],colors=[],pools=[];
  const add=(x,y,z,r,color,intensity,bulb=true)=>{
    rgb.set(color);
    pools.push({x,y,z,r,c:rgb.clone().multiplyScalar(intensity)});
    if(!bulb)return;
    centers.push(x,y,z);colors.push(...rgb.toArray())
  };
  const poles=kit.meshes.find(o=>o.name==='lamp');
  for(let i=0;i<poles.count;i++){
    poles.getMatrixAt(i,matrix);pt.setFromMatrixPosition(matrix);
    const [x,y,z]=pt.toArray(),bridge=['bo','qiu','he','chuang'].includes(poles.userData.owners[i]);
    if(y>12){
      if(Math.abs(y-21.4)<.05&&Math.abs(x-Math.round(x))<.02)add(x,y,z,20,'#d3eaff',.13);
      continue
    }
    add(x,y,z,bridge?9:13,bridge?'#ffdfa5':'#ffcb70',bridge?.51:.41)
  }
  for(const [x,z,r] of [[0,63,21],[0,452,23],[-188,364,19],[-2,615,15],[-340,345,16],[155,72,17],[0,143,20]]){
    add(x,0,z,r,'#ffe1a6',.53,false)
  }
  for(const [x,z] of [[139,295],[-253,-161]]){
    for(const sx of [-1,1])for(const sz of [-1,1])add(x+sx*55,.2,z+sz*24,68,'#cde7ff',.205,false)
  }
  add(-164,0,364,25,'#66efff',.62,false);
  for(let s of [-1,1]){
    for(let z=95;z<217;z+=25)add(42*s,0,z,11,'#ffe290',.38,false);
    for(let z=463;z<536;z+=16)add(13*s,0,z,12,'#ffbe73',.41,false)
  }
  const options={transparent:true,blending:T.AdditiveBlending,depthWrite:false,fog:false,toneMapped:false};
  const ground=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:glowMap(false),...options}),pools.length);
  for(let i=0;i<pools.length;i++){
    const {x,z,r,c}=pools[i];
    tmp.position.set(x,.6,z);tmp.rotation.set(-Math.PI/2,0,0);tmp.scale.set(2*r,2*r,1);
    tmp.updateMatrix();ground.setMatrixAt(i,tmp.matrix);ground.setColorAt(i,c);
  }
  ground.renderOrder=3;group.add(ground);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(centers,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const lights=new T.Points(geo,new T.PointsMaterial({map:glowMap(true),size:14,vertexColors:true,...options}));
  lights.renderOrder=4;group.add(lights);return group
}
