new GLTFLoader().load('campus.glb',gltf=>{
 const scene=new T.Scene(),cam=gltf.cameras[0],renderer=new T.WebGLRenderer({antialias:true});
 const rows=[];gltf.scene.traverse(n=>{if(n.userData.id)rows.push(n.userData.id)});
 console.log('loaded nodes',rows.length);
 scene.background=new T.Color('#dfe9ed');scene.add(gltf.scene);
 scene.add(new T.HemisphereLight(0xf2f9ff,0xffebd7,1.64));
 const sun=new T.DirectionalLight(0xfff0dd,2.75);sun.position.set(-5,7,4.7);scene.add(sun);
 renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement);
 cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
 renderer.render(scene,cam);window.complete=true;
 window.libView=()=>{cam.position.set(61,79,226);cam.lookAt(0,13,0);renderer.render(scene,cam)}
},undefined,e=>console.log('error',e.message))
