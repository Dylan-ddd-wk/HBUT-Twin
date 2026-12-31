import * as T from 'three';
// The sky follows only the camera position. Use the same solar vector and
// horizon colour as the main scene so the day/night switch also works here.
export function skyDome(){
  const shader=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{horizon:{value:new T.Color()},sun:{value:new T.Vector3()},sunHeight:{value:0},skyImage:{value:null},skyDusk:{value:null}},
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 direction;
      uniform vec3 horizon;
      uniform vec3 sun;
      uniform float sunHeight;
      uniform sampler2D skyImage,skyDusk;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1013,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),t=fract(p);t=t*t*(3.-2.*t);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),
          mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);
      }
      void main(){
        vec3 v=normalize(direction);
        float up=max(v.y,0.);
        float day=smoothstep(-.035,.05,sunHeight);
        float sunCos=max(0.,dot(v,normalize(sun)));
        vec3 zenith=mix(vec3(.002,.006,.024),vec3(.062,.345,.74),day);
        vec3 color=mix(horizon,zenith,1.-exp(-up*3.74));
        if(up>.017&&day>.01){
          vec2 p=v.xz/(up+.12)*vec2(1.18,2.31);
          float veil=noise(p)*.47+noise(p*1.84)*.28+noise(p*4.3)*.17+noise(p*8.)*.08;
          float clouds=smoothstep(.48,.69,veil)*smoothstep(.025,.17,up);
          color=mix(color,vec3(1.,.975,.939),clouds*day*.56);
          vec2 skyPoint=vec2(.5+atan(v.x,-v.z)*.159154943,.5+asin(clamp(up,0.,1.))*.318309886);
          vec3 fromCycles=textureLod(skyImage,skyPoint,0.).rgb;
          color=mix(color,fromCycles,.84*smoothstep(.085,.23,up)*smoothstep(.06,.31,sunHeight));
          color+=vec3(.65,.48,.32)*pow(sunCos,32.)*day;
          color+=vec3(1.,.85,.65)*smoothstep(.99967,.99983,sunCos)*day;
        }else if(day<.2){
          vec2 skyPoint=vec2(.5+atan(v.x,-v.z)*.159154943,.5+asin(clamp(up,0.,1.))*.318309886);
          vec3 lateSky=textureLod(skyDusk,skyPoint,1.).rgb;
          float afterSunset=smoothstep(-.33,-.05,sunHeight);
          color=mix(color,lateSky*(.21+.64*afterSunset),.74*smoothstep(.1,.32,up));
          vec2 pos=vec2(atan(v.x,v.z),asin(clamp(v.y,-1.,1.)))*203.;
          float star=step(.994,hash(floor(pos)))*(1.-smoothstep(.03,.22,length(fract(pos)-.5)));
          color+=star*.39*smoothstep(.018,.284,up)*(1.-.85*afterSunset);
        }
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const dome=new T.Mesh(new T.SphereGeometry(2100,32,14),shader);
  dome.renderOrder=-10;dome.frustumCulled=false;
  dome.visible=false;
  return dome
}

// Fine-grained paving for low camera positions. Fades to the cartographic
// texture at altitude. Geometry and GLB remain in the original metric frame.
export function pavement(material){
  material.customProgramCacheKey=()=> 'localGround';
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vPoint=(modelMatrix*vec4(position,1.)).xyz;
    `);
    shader.fragmentShader='varying vec3 vPoint;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 metres=vPoint.xz;
      float local=1.-smoothstep(20.,96.,distance(vPoint,cameraPosition));
      vec2 freq=fwidth(metres);
      if(local>0.){
        vec3 col=diffuseColor.rgb;
        vec2 p=metres*vec2(1.45,2.9);
        p.x+=.5*step(1.,mod(floor(p.y),2.));
        vec2 gap=abs(fract(p+.5)-.5)/max(freq*vec2(1.45,2.9),vec2(.0005));
        float joint=1.-smoothstep(.0,.77,min(gap.x,gap.y));
        float tiles=smoothstep(.38,.63,col.r)*smoothstep(-.07,.09,col.r-col.b);
        float ax=1.-smoothstep(.05,.34,max(freq.x,freq.y));
        vec3 q=fract(floor(metres.xyx*29.)*vec3(.1071,.1031,.1239));
        q+=dot(q,q.yzx+33.33);
        float grain=fract((q.x+q.y)*q.z)-.5;
        float fine=1.-smoothstep(.022,.087,max(freq.x,freq.y));
        diffuseColor.rgb*=1.+local*(grain*.167*fine-joint*.23*tiles*ax);
        // Sharp centre and edge stripes inside the central boulevard.
        float z=metres.y;
        if(z>242.&&z<565.){
          float cx=z>455.?-1.:z>372.?-(z-372.)/83.:(372.-z)/138.;
          float edge=z>455.?10.84:6.84;
          float dx=abs(metres.x-cx);
          float feather=clamp(freq.x,.008,.34);
          float strength=local*(1.-smoothstep(.12,.42,freq.x));
          float centre=1.-smoothstep(.093,.119+feather,dx);
          float lane=1.-smoothstep(.066,.11+feather,abs(dx-edge));
          if(z>455.)lane=max(lane,(1.-smoothstep(.069,.11+feather,abs(dx-5.75)))*step(mod(z-455.,6.2),2.7));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.81,.49),centre*strength*.88);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.94,.89),lane*strength*.93);
        }
      }
    `)
  };
}

