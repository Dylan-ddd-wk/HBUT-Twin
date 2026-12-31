// Portable glTF 2.0 binary export. See the Khronos glTF specification, §4.
// Instanced draw groups are expanded once into ordinary indexed geometry,
// batched by campus id. This keeps the separate landmarks editable without
// requiring instancing, external files or proprietary shaders in the viewer.
import * as T from 'three';
import {byId,places} from './places.js';
const {min,max,round}=Math;
function documentBuilder(){
  const gltf={
    asset:{version:'2.0',generator:'HBUT-Twin / campus model exporter',
      copyright:'Spatial data © OpenStreetMap contributors, ODbL 1.0. www.openstreetmap.org/copyright'},
    scene:0,scenes:[{name:'湖北工业大学 · 南李路校园',nodes:[]}],nodes:[],meshes:[],
    materials:[],accessors:[],bufferViews:[],buffers:[],textures:[],images:[],
    samplers:[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}]
  };
  const chunks=[];let bytes=0;
  const push=(arr,a)=>arr.push(a)-1;
  const material=(name,roughness=.83,metallic=0)=>push(gltf.materials,{name,pbrMetallicRoughness:{roughnessFactor:roughness,metallicFactor:metallic}});
  const baseMat=material('砖石与混凝土');
  const glassMat=material('幕墙与窗玻璃',.29,.14);
  const plantMat=material('绿化');
  const metalMat=material('设施与栏杆',.6,.08);
  function binary(raw,target){
    const byteLength=raw.byteLength??raw.size;
    const i=push(gltf.bufferViews,{buffer:0,byteOffset:bytes,byteLength,...(target?{target}:{})});
    chunks.push(raw);
    const pad=(4-byteLength%4)%4;if(pad)chunks.push(new Uint8Array(pad));
    bytes+=byteLength+pad;return i;
  }
  function accessor(data,n,extra={}){
    return push(gltf.accessors,{
      bufferView:binary(data,n===1?34963:34962),
      componentType:data instanceof Float32Array?5126:data instanceof Uint16Array?5123:data instanceof Uint32Array?5125:5121,
      count:data.length/n,type:n===1?'SCALAR':'VEC'+n,...extra
    })
  }
  function positions(data){
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(()=>-Infinity);
    for(let i=0;i<data.length;i+=3)for(let d=0;d<3;d++){
      const v=data[i+d];lo[d]=min(lo[d],v);hi[d]=max(hi[d],v)
    }
    return accessor(data,3,{min:lo,max:hi})
  }
  const addNode=(attrs,parent)=>{
    const id=push(gltf.nodes,attrs);
    if(parent!=null)(gltf.nodes[parent].children??=[]).push(id);
    else gltf.scenes[0].nodes.push(id);
    return id
  };
  const mesh=(name,primitives)=>push(gltf.meshes,{name,primitives});
  function baked(instances,origin,mat){
    let nv=0,ni=0;
    for(const [m] of instances){
      const g=m.geometry;nv+=g.attributes.position.count;ni+=g.index?.count||g.attributes.position.count;
    }
    const xyz=new Float32Array(nv*3),normals=new Float32Array(nv*3),col=new Uint8Array(nv*4);
    const indices=nv>65534?new Uint32Array(ni):new Uint16Array(ni);
    const matrix=new T.Matrix4(),normal=new T.Matrix3(),p=new T.Vector3(),v=new T.Vector3();
    let offset=0,index=0;
    for(const [obj,idx] of instances){
      const {attributes:a,index:ix}=obj.geometry;
      obj.getMatrixAt(idx,matrix);normal.getNormalMatrix(matrix);
      const det=matrix.determinant();
      const base=obj.baseColors;
      for(let j=0;j<a.position.count;j++){
        const k=offset+j;
        p.fromBufferAttribute(a.position,j).applyMatrix4(matrix).sub(origin).toArray(xyz,3*k);
        v.fromBufferAttribute(a.normal,j).applyNormalMatrix(normal).toArray(normals,3*k);
        for(let c=0;c<3;c++){
          const gradient=a.color?a.color.array[3*j+c]:1;
          col[4*k+c]=min(255,max(0,round(255*gradient*base[idx*3+c])))
        }
        col[4*k+3]=255;
      }
      for(let j=0;j<(ix?.count||a.position.count);j+=3){
        const b0=j,b1=det>=0?j+1:j+2,b2=det>=0?j+2:j+1;
        indices[index++]=offset+(ix?ix.getX(b0):b0);
        indices[index++]=offset+(ix?ix.getX(b1):b1);
        indices[index++]=offset+(ix?ix.getX(b2):b2)
      }
      offset+=a.position.count
    }
    return {attributes:{POSITION:positions(xyz),NORMAL:accessor(normals,3),COLOR_0:accessor(col,4,{normalized:true})},indices:accessor(indices,1),material:mat};
  }
  function refined(geometry,origin){
    const a=geometry.attributes;
    const xyz=a.position.array.slice();
    for(let v=0;v<xyz.length;v+=3){
      xyz[v]-=origin.x;xyz[v+1]-=origin.y;xyz[v+2]-=origin.z;
    }
    return {attributes:{POSITION:positions(xyz),NORMAL:accessor(a.normal.array,3),
      COLOR_0:accessor(a.color.array,4,{normalized:true})},material:baseMat};
  }
  const cache=new Map();
  async function plane(m,sign,name,origin,parent){
    let mat=cache.get(m.material.map.image);
    if(mat==null){
      const blob=await new Promise((ok,fail)=>m.material.map.image.toBlob(b=>b?ok(b):fail(Error('纹理导出失败')),'image/png'));
      const image=push(gltf.images,{name,mimeType:'image/png',bufferView:binary(blob)});
      const tex=push(gltf.textures,{name,sampler:0,source:image});
      mat=push(gltf.materials,{name,pbrMetallicRoughness:{baseColorTexture:{index:tex},metallicFactor:0,roughnessFactor:1},
        ...(sign?{alphaMode:'BLEND',doubleSided:true}:{})});
      cache.set(m.material.map.image,mat)
    }
    const geo=m.geometry,uv=geo.attributes.uv.array.slice();
    for(let j=1;j<uv.length;j+=2)uv[j]=1-uv[j];
    const geom={attributes:{POSITION:positions(geo.attributes.position.array),
      NORMAL:accessor(geo.attributes.normal.array,3),TEXCOORD_0:accessor(uv,2)},indices:accessor(geo.index.array,1),material:mat};
    addNode({name,mesh:mesh(name,[geom]),translation:m.position.clone().sub(origin).toArray(),rotation:m.quaternion.toArray()},parent);
  }
  function finish(){
    gltf.buffers.push({byteLength:bytes});
    const json=new TextEncoder().encode(JSON.stringify(gltf));
    const blanks=' '.repeat((4-json.length%4)%4);
    const jsonSize=json.length+blanks.length,total=28+jsonSize+bytes;
    const head=new Uint32Array([0x46546c67,2,total,jsonSize,0x4e4f534a]);
    const block=new Uint32Array([bytes,0x004e4942]);
    return new Blob([head,json,blanks,block,...chunks],{type:'model/gltf-binary'})
  }
  return {gltf,baseMat,glassMat,plantMat,metalMat,baked,refined,mesh,addNode,plane,finish}
}
export async function campusGLB(view,site,progress=()=>{}){
  const doc=documentBuilder();
  const root=doc.addNode({name:'湖北工业大学 HBUT',extras:{unit:'metre',reference:'WGS84',origin:site.origin,axisRotation:site.yaw,
    axes:'Y up. X is 7.52 degrees west of north. Z is 7.52 degrees north of east.',attribution:site.attribution,
    note:'Campus illustration. Not surveyed. No live measurements.'}});
  const zones={},owners=new Map(),buckets=new Map();
  const groups={vegetation:'校园绿化',furniture:'道路设施与配景',other:'辅助建筑',ground:'地面与道路'};
  function owner(id){
    if(!owners.has(id)){
      const poi=byId[id],zone=poi?.zone||'校园环境';
      const parent=zones[zone]??=doc.addNode({name:zone},root);
      const name=poi?.name||groups[id]||id;
      const [x,z]=poi?.p||[0,0],origin=new T.Vector3(x,0,z);
      const node=doc.addNode({name,translation:origin.toArray(),extras:{id,category:poi?.kind||'环境'}},parent);
      owners.set(id,{node,origin,name})
    }
    return owners.get(id)
  }
  for(const p of places)owner(p.id);
  for(const m of view.kit.meshes){
    if(m.name==='city')continue;
    const leaves=['leaves','pine','leaves2','trunk'].includes(m.name);
    const mat=leaves?doc.plantMat:['pane','lit'].includes(m.name)?doc.glassMat:['pipe','lamp'].includes(m.name)?doc.metalMat:doc.baseMat;
    for(let i=0;i<m.count;i++){
      let id=m.userData.owners[i];
      if(!id){
        id=leaves?'vegetation':['pipe','lamp','detail'].includes(m.name)?'furniture':'other'
      }
      const node=owner(id);
      if(!buckets.has(node))buckets.set(node,new Map());
      const sets=buckets.get(node);
      if(!sets.has(mat))sets.set(mat,[]);
      sets.get(mat).push([m,i])
    }
  }
  progress('整理建筑与景观…');
  let done=0;
  for(const [entry,sets] of buckets){
    const primitives=[];
    for(const [material,list] of sets)primitives.push(doc.baked(list,entry.origin,material));
    doc.gltf.nodes[entry.node].mesh=doc.mesh(entry.name,primitives);
    if(++done%12===0)await new Promise(r=>setTimeout(r,0))
  }
  for(const mesh of view.kit.studio){
    const {origin,node}=owner(mesh.userData.owner);
    const geom=doc.refined(mesh.geometry,origin);
    doc.addNode({name:mesh.name,mesh:doc.mesh(mesh.name,[geom])},node)
  }
  progress('封装地面纹理与建筑标识…');
  for(const m of view.scene.children.filter(x=>x.isMesh&&!x.isInstancedMesh&&x.material?.map)){
    const sign=view.kit.labels.includes(m);
    const id=sign?m.userData.owner||'other':m.material.map.image===view.model.canvas?'ground':m.position.x>0?'track':'westtrack';
    const {origin,node,name}=owner(id);
    await doc.plane(m,sign,name+(sign?' · 标识':' · 地面'),origin,node)
  }
  const camera=new T.PerspectiveCamera(33,1.6,.8,6800);
  camera.position.set(-365,755,1065);camera.lookAt(0,0,200);
  doc.gltf.cameras=[{name:'校园总览',type:'perspective',perspective:{yfov:33*Math.PI/180,znear:.8,zfar:6800,aspectRatio:1.6}}];
  doc.addNode({name:'校园总览',camera:0,translation:camera.position.toArray(),rotation:camera.quaternion.toArray()},root);
  return doc.finish()
}
