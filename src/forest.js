import * as T from 'three';

// A single instanced draw uses four Cycles views per species. Roots stay at the
// coordinates exported from the .blend. The original meshes keep casting real
// sun shadows and remain available for the portable glTF export.
export function installForest(view,atlas){
  const points=view.kit.plants;
  if(!view.renderer||!atlas||!points?.length)return;
  const stamp=new T.PlaneGeometry(1,1);
  const geo=new T.InstancedBufferGeometry();
  geo.index=stamp.index;geo.attributes=stamp.attributes;
  const locations=[],forms=[];
  for(const [x,y,z,span,h,kind,seed] of points){
    // Break in the illustrative avenue outside the campus, along the gate axis.
    if(z>63600&&z<70200&&Math.abs(x+200)<2460)continue;
    const phase=Math.sin(seed*43.18+x*.224+z*1.312);
    locations.push(x*.01,y*.01,z*.01,kind);
    forms.push(span*.001,h*.001,phase<0?-1:1,.87+.28*Math.abs(phase))
  }
  geo.setAttribute('plant',new T.InstancedBufferAttribute(new Float32Array(locations),4));
  geo.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(forms),4));
  geo.instanceCount=locations.length/4;
  const tex=new T.TextureLoader().load(atlas,()=>{
    if(!view.renderer)return;
    const proxy=new T.ShaderMaterial({
      colorWrite:false,depthWrite:false,
      vertexShader:'void main(){gl_Position=vec4(0.,0.,2.,1.);}',
      fragmentShader:'void main(){discard;}'
    });
    for(const m of view.park)m.material=proxy;
    const shadows=contactShadows(geo,view.kit.probes.light);
    shadows.visible=mesh.visible=view.treesOn;
    view.park.push(mesh,shadows);view.scene.add(mesh,shadows);
    view.renderer.shadowMap.needsUpdate=true;view.invalidate()
  });
  tex.name='Cycles · 香樟、灌木与垂柳';
  tex.anisotropy=2;tex.colorSpace=T.SRGBColorSpace;
  const m=new T.ShaderMaterial({
    uniforms:{
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      atlas:{value:tex},daylight:view.kit.probes.light,
    },
    fog:true,alphaToCoverage:true,
    vertexShader:`
      #include <fog_pars_vertex>
      attribute vec4 plant;
      attribute vec4 shape;
      varying vec2 uv0;
      varying vec2 uv1;
      varying float tilt;
      varying float exposure;
      vec2 frame(float i, float ct, float base){
        float angle=i<.5?0.:i<1.5?24.:i<2.5?46.:77.;
        float shift=(ct-cos(radians(angle)))*base;
        vec2 local=vec2(.5+position.x*shape.z,uv.y+shift);
        local=clamp(local,.009,.991);
        return vec2((i+local.x)*.25,1.-(plant.w+1.-local.y)*.125);
      }
      void main(){
        float angle=degrees(asin(clamp(viewMatrix[1].z,0.,.9998)));
        float f=angle<24.?angle/24.:angle<46.?1.+(angle-24.)/22.:2.+(angle-46.)/31.;
        float i=min(2.,floor(f));
        tilt=smoothstep(.06,.94,f-i);
        float ct=cos(radians(angle));
        float aspect=mix(shape.y,shape.x,smoothstep(30.,89.,angle));
        float base=5.*shape.y/13.6/aspect;
        uv0=frame(i,ct,base);uv1=frame(i+1.,ct,base);
        exposure=shape.w;
        vec4 mvPosition=modelViewMatrix*vec4(plant.xyz,1.);
        mvPosition.xy+=vec2(0.,ct*5.*shape.y)+position.xy*vec2(shape.x,aspect)*13.6;
        // Give the crown a little depth. Keep the trunk at the planting point.
        mvPosition.z+=shape.x*max(0.,1.-length(position.xy*2.2))*1.24;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec2 uv0;
      varying vec2 uv1;
      varying float tilt;
      varying float exposure;
      uniform sampler2D atlas;
      uniform float daylight;
      void main(){
        vec4 a=texture2D(atlas,uv0),b=texture2D(atlas,uv1);
        float alpha=mix(a.a,b.a,tilt);
        if(alpha<.176)discard;
        vec3 rgb=mix(a.rgb*a.a,b.rgb*b.a,tilt)/max(alpha,.001);
        vec3 day=mix(vec3(.11,.16,.26),vec3(.98,.95,.89),daylight);
        rgb*=.79+.24*smoothstep(.03,.56,uv0.y*8.-floor(uv0.y*8.));
        gl_FragColor=vec4(rgb*day*exposure,smoothstep(.18,.58,alpha));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  const mesh=new T.Mesh(geo,m);
  mesh.name='Blender · 多角度植被';mesh.frustumCulled=false;mesh.renderOrder=1;
}

function contactShadows(geometry,light){
  const penumbra=new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{daylight:light},
    vertexShader:`
      attribute vec4 plant;
      attribute vec4 shape;
      varying vec2 coord;
      varying float fade;
      void main(){
        vec3 p=plant.xyz;
        coord=position.xy*2.;
        p.xz+=coord*shape.x*vec2(4.8,4.15);
        p.y+=plant.z>636.?.07:.042;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        fade=1.-smoothstep(450.,1100.,-mv.z);
        gl_Position=projectionMatrix*mv;
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      varying float fade;
      uniform float daylight;
      void main(){
        float r=length(coord);
        float k=(.18*(1.-smoothstep(.0,1.,r))+.26*(1.-smoothstep(.0,.32,r)))*fade;
        if(k<.012)discard;
        gl_FragColor=vec4(.016,.057,.048,k*(.54+.46*daylight));
      }
    `
  });
  const shadow=new T.Mesh(geometry,penumbra);
  shadow.frustumCulled=false;shadow.name='树木 · 基部阴影';
  return shadow
}

