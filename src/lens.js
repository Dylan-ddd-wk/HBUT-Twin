// Rectilinear view into a Blender equirectangular panorama.
// Yaw is measured clockwise from Blender +Y and pitch is positive above the horizon.
export const RAD=Math.PI/180;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function optics(width,height,hfov,offset=0) {
  const fx=Math.tan(hfov*RAD/2),fy=fx*height/width;
  return {fx,fy,offset};
}
export function project(direction,yaw,pitch,{fx,fy,offset}){
  const [x,y,z]=direction;
  const forward=x*Math.sin(yaw)+y*Math.cos(yaw);
  const depth=forward*Math.cos(pitch)+z*Math.sin(pitch);
  if(depth<=.01)return null;
  const right=x*Math.cos(yaw)-y*Math.sin(yaw);
  const up=z*Math.cos(pitch)-forward*Math.sin(pitch);
  return [.5+.5*right/depth/fx,.5-.5*up/depth/fy-offset]
}
export function makeLens(canvas){
  const gl=canvas.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false,powerPreference:'low-power'});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    out vec2 coords;
    void main(){
      vec2 q=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      coords=q*2.-1.;
      gl_Position=vec4(coords,0.,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec2 coords;
    out vec4 pixel;
    uniform sampler2D scene,twilight;
    uniform float splitAt;
    uniform vec4 axis;
    uniform vec3 lens;
    const float TAU=6.28318530718;
    void main(){
      vec2 q=vec2(coords.x,coords.y-2.*lens.z)*lens.xy;
      float f=axis.z-q.y*axis.w;
      vec3 v=normalize(vec3(f*axis.y+q.x*axis.x, f*axis.x-q.x*axis.y, axis.w+q.y*axis.z));
      vec2 uv=vec2(.5+atan(v.x,v.y)/TAU,.5-asin(clamp(v.z,-1.,1.))*2./TAU);
      vec3 color=coords.x>splitAt?texture(twilight,uv).rgb:texture(scene,uv).rgb;
      pixel=vec4(color,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const axis=gl.getUniformLocation(program,'axis'),lens=gl.getUniformLocation(program,'lens');
  const split=gl.getUniformLocation(program,'splitAt');
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  // Share camera coordinates and the projection across the two lighting passes.
  // Keep a complete 1-pixel texture on unit 1 when only one panorama is in use.
  const layers=['scene','twilight'].map((name,i)=>{
    const image=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,image);
    gl.uniform1i(gl.getUniformLocation(program,name),i);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    return image
  });
  function upload(i,source,max){
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,layers[i]);
    if(!source){
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      return
    }
    let im=source;
    if(source.width>max){
      im=document.createElement('canvas');im.width=max;im.height=max/2;
      const ctx=im.getContext('2d',{alpha:false});
      ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,im.width,im.height);
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
    if(im!==source)im.width=im.height=1;
    if(gl.getError()!==gl.NO_ERROR)throw Error('全景纹理不可用')
  }
  return {
    load(source,index,dual){
      const max=Math.min(limit,dual&&navigator.deviceMemory<=4?4096:6144);
      if(index===0)upload(1,null);
      upload(index,source,max)
    },
    clear(){upload(1,null);upload(0,null)},
    draw(yaw,pitch,config,pct=100){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform1f(split,pct*.02-1);
      gl.uniform4f(axis,Math.cos(yaw),Math.sin(yaw),Math.cos(pitch),Math.sin(pitch));
      gl.uniform3f(lens,config.fx,config.fy,config.offset);
      gl.drawArrays(gl.TRIANGLES,0,3)
    },
    release(){
      for(const image of layers)gl.deleteTexture(image);
      gl.deleteProgram(program);
      canvas.width=canvas.height=1;
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}

