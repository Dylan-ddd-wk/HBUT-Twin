// Companion to blender/export_web.py. Three uses metres and Y up.
// The binary already incorporates the axis change from Blender.
import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import packed from '../media/landmarks.bin.gz';
import {envSource,bindProbe} from './reflections.js';

export function decodeStudio(){
  const bytes=gunzipSync(packed);
  const length=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true);
  const meta=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+length)));
  if(meta.version!==1)throw Error('Unknown mesh format');
  let offset=4+length;
  function read(Type,count){
    const chunk=new Type(bytes.buffer,bytes.byteOffset+offset,count);
    offset+=chunk.byteLength;
    return chunk
  }
  const data=[];
  for(const [id,n,m] of meta.parts){
    const coords=read(Int32Array,n*3),indices=read(Uint32Array,m*3),palette=read(Uint8Array,m*4);
    const positions=new Float32Array(m*9),colors=new Uint8Array(m*3*4),types=new Uint8Array(m*3);
    for(let v=0;v<m*3;v++){
      const k=indices[v],a=Math.floor(v/3)*4;
      positions[v*3]=coords[k]/meta.scale;
      positions[v*3+1]=coords[k+n]/meta.scale;
      positions[v*3+2]=coords[k+n*2]/meta.scale;
      colors[v*4]=palette[a];colors[v*4+1]=palette[a+1];colors[v*4+2]=palette[a+2];colors[v*4+3]=255;
      types[v]=palette[a+3]
    }
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.BufferAttribute(positions,3));
    geom.setAttribute('color',new T.BufferAttribute(colors,4,true));
    geom.setAttribute('coating',new T.BufferAttribute(types,1));
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
    data.push([id,geom])
  }
  if(offset!==bytes.byteLength)throw Error('Invalid landmark buffer');
  return {data,plants:meta.trees}
}

function surface(probes,group){
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  mat.customProgramCacheKey=()=> 'studioLayer';
  const selected=new T.Vector4(0,0,0,0);
  mat.userData.selection=selected;
  mat.onBeforeCompile=shader=>{
    bindProbe(shader,probes,group==='river'?'river':group==='lib'?'field':'gate');
    shader.uniforms.overlay={value:selected};
    const common='varying vec3 sitePt; varying float finishId;\n';
    shader.vertexShader=common+'attribute float coating;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      sitePt=position;finishId=coating;
    `);
    shader.fragmentShader=common+envSource+`
      uniform vec4 overlay;
      float speck(vec2 p){
        vec3 a=fract(p.xyx*vec3(.1051,.1143,.1223));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=vec2(sitePt.x+sitePt.z*.69,sitePt.z+sitePt.y*1.23);
      float detail=1.-smoothstep(.04,.34,max(fwidth(uv.x),fwidth(uv.y)));
      if(finishId==2.||finishId==7.||finishId==8.){
        float grain=speck(floor(uv*26.))-.5;
        vec2 q=finishId==8.?vec2(sitePt.x+sitePt.z,sitePt.y)*vec2(1.,1.7):sitePt.xz*vec2(1.44,2.88);
        vec2 edges=abs(fract(q+.5)-.5)/max(fwidth(q),vec2(.0001));
        float seam=finishId==2.?0.:1.-smoothstep(.03,.84,min(edges.x,edges.y));
        diffuseColor.rgb*=1.+detail*(grain*.23-.21*seam);
      }else if(finishId==5.){
        float textureFactor=sin(sitePt.x*1.6+sin(sitePt.y*3.)*1.38+sin(sitePt.x*5.+sitePt.z*3.4));
        diffuseColor.rgb*=.98+textureFactor*.13+(speck(floor(uv*24.))-.5)*.16*detail;
      }else if(finishId==9.){
        vec2 turf=sitePt.xz;
        float broad=sin(turf.x*.47+sin(turf.y*.2)*2.)*cos(.34*turf.y+turf.x*.09);
        float blades=speck(floor(turf*16.))-.5;
        diffuseColor.rgb*=1.+broad*.074+detail*.31*blades;
      }
      if(finishId!=6.&&finishId!=9.&&finishId!=2.&&finishId!=7.)diffuseColor.rgb=mix(diffuseColor.rgb,overlay.xyz,overlay.w);
    `).replace('#include <opaque_fragment>',`
      vec3 eyesight=normalize(sitePt-cameraPosition);
      float dist=length(sitePt-cameraPosition);
      if(finishId==1.){
        vec3 n=inverseTransformDirection(normal,viewMatrix);
        vec3 r=reflect(eyesight,n);
        vec3 sky=reflectionMap(r,.75+smoothstep(110.,540.,dist)*1.7);
        float grazing=1.-abs(dot(n,eyesight));
        outgoingLight=mix(outgoingLight,sky*vec3(.68,.83,.91),max(.49,daylight)*(.47+.23*grazing));
        if(daylight<.1){
          float lit=step(.51,speck(floor(vec2((sitePt.x+sitePt.z)*.55,sitePt.y*.231))));
          outgoingLight+=vec3(.93,.61,.25)*lit*.51;
        }
      }else if(finishId==6.){
        vec2 p=sitePt.xz;
        float ripples=sin(.85*p.x+cos(p.y*3.2))*.35+cos(p.y*6.23+p.x*.44)*.41+sin(p.y*14.3+cos(p.x))*.24;
        vec3 n=normalize(vec3(.041*sin(p.x*3.5+p.y*.36),1.,.065*ripples));
        vec3 sky=reflectionMap(reflect(eyesight,n),1.+smoothstep(100.,610.,dist)*2.);
        float fresnel=pow(1.-abs(dot(n,eyesight)),2.);
        vec3 waterTint=mix(vec3(.91,.96,1.),vec3(.48,.77,.87),daylight);
        outgoingLight=mix(outgoingLight,sky*waterTint,mix(.36+.58*fresnel,.16+.7*fresnel,daylight));
        outgoingLight+=vec3(.013,.071,.085)*daylight*(.72+.23*ripples);
      }else if(finishId==3.)outgoingLight+=diffuseColor.rgb*(.24+.24*(1.-daylight));
      else if(finishId==4.)outgoingLight+=vec3(.94,.74,.45)*(.76-.53*daylight);
      #include <opaque_fragment>
    `)
  };
  return mat
}

export function installStudio(kit){
  kit.studio=[];
  const {data,plants}=decodeStudio();
  kit.plants=plants;
  for(const [owner,geometry] of data){
    const mesh=new T.Mesh(geometry,surface(kit.probes,owner));
    mesh.name='Blender · '+owner;
    mesh.userData.owner=owner;
    mesh.castShadow=!['ground','river'].includes(owner);
    mesh.receiveShadow=true;
    kit.scene.add(mesh);kit.studio.push(mesh);
  }
}
export function tintStudio(kit){
  for(const mesh of kit.studio||[]){
    const id=mesh.userData.owner;
    const c=kit.colors[id];
    const selected=id===kit.active;
    const hover=id===kit.hover;
    const shade=new T.Color(c??(selected?0x398cff:0x65c5ff));
    mesh.material.userData.selection.set(shade.r,shade.g,shade.b,c!=null?.7:selected?.102:hover?.085:0)
  }
}

