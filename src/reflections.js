import * as T from 'three';

// Three pairs of Cycles panoramas supply the reflections for the 3D map.
// Mipmapping sets the apparent roughness of the reflecting surface.
export function probes(images,invalidate){
  const loader=new T.TextureLoader();
  const result={light:{value:1}};
  for(const [key,uri] of Object.entries(images)){
    if(key==='trees')continue;
    const tex=loader.load(uri,()=>invalidate());
    tex.wrapS=T.RepeatWrapping;
    tex.colorSpace=T.SRGBColorSpace;
    tex.name='Cycles / '+key;
    result[key]={value:tex}
  }
  return result
}
export const envSource=`
  uniform sampler2D probe,probeDusk;
  uniform float daylight;
  vec3 reflectionMap(vec3 dir, float blur){
    vec2 pt=vec2(.5+atan(dir.x,-dir.z)*.159154943,.5+asin(clamp(dir.y,-1.,1.))*.318309886);
    float sun=smoothstep(.04,.62,daylight);
    vec3 reflected=vec3(0.);
    if(sun>0.)reflected+=sun*textureLod(probe,pt,blur).rgb;
    if(sun<1.)reflected+=(1.-sun)*textureLod(probeDusk,pt,blur).rgb;
    return reflected;
  }
`;
export function bindProbe(shader,maps,key){
  shader.uniforms.probe=maps[key];
  shader.uniforms.probeDusk=maps[key+'Dusk'];
  shader.uniforms.daylight=maps.light
}

